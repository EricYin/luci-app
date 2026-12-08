#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""
Regenerate root/usr/share/fttr-bootsel/env-on.bin and env-off.bin.

These are the two U-Boot environments this app writes into the ubootenv /
ubootenv2 UBI volumes.  They are the stock an758x environment of the H3C
HM2004-DU, taken verbatim from the U-Boot tree the board was built from
(version 2026.07-g339ff442536a):

    board/airoha/an7581/an7581_h3c_hm2004-du.env   (included below as board.env)
    include/env/airoha/an758x.env                  (serial, network, recovery)
    include/env/airoha/an758x-ubi.env              (ubi lifecycle, bootmenu)

with two changes and nothing else:

    boot_production=... && bootm $loadaddr$fit_conf    (was: bootm $loadaddr)
    fit_conf=#config-1 | #an7581-h3c-hm2004-du-nofttr

On-disk encoding, as implemented by this U-Boot (env/ubi.c + env/common.c):

    [u32 crc32(data), little endian][u8 flags][data, NUL separated, zero padded]

    CONFIG_ENV_SIZE = 0x1f000 = 126976 = one UBI eraseblock here, and
    ENV_SIZE        = CONFIG_ENV_SIZE - 5.

The CRC covers the data area only: env_export() computes
crc32(0, env_out->data, ENV_SIZE) and only afterwards sets env_out->flags, and
env_check_redund() verifies it the same way.  Getting that off by one byte is
what silently sends U-Boot back to its built-in environment.

Both volumes are written with the same image; when the flags are equal
env_check_redund() simply takes copy 1 ("flags are equal - almost impossible"),
so there is no need for two distinct flag values.
"""

import os
import re
import zlib

ENV_SIZE_TOTAL = 0x1F000
ENV_HDR = 5                      # u32 crc + u8 flags
ENV_DATA = ENV_SIZE_TOTAL - ENV_HDR
CONF_ON = "#config-1"
CONF_OFF = "#an7581-h3c-hm2004-du-nofttr"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, os.pardir, "root", "usr", "share", "fttr-bootsel")


def load(path, httpd=True):
    """Flatten one .env file, honouring the #ifdef CONFIG_CMD_HTTPD guards."""
    src = open(path, encoding="utf-8").read()
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    keep = [True]
    out = []
    for raw in src.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("#ifdef"):
            keep.append(line.split()[1] == "CONFIG_CMD_HTTPD" and httpd)
        elif line.startswith("#ifndef"):
            keep.append(not (line.split()[1] == "CONFIG_CMD_HTTPD" and httpd))
        elif line.startswith("#else"):
            keep[-1] = not keep[-1]
        elif line.startswith("#endif"):
            keep.pop()
        elif line.startswith("#"):
            continue
        elif all(keep):
            out.append(line)
    return out


def variables():
    pairs = []

    def add(lines):
        for line in lines:
            key, _, val = line.partition("=")
            pairs.append([key, val])

    add(load(os.path.join(HERE, "an758x.env")))
    add(load(os.path.join(HERE, "an758x-ubi.env")))
    add(load(os.path.join(HERE, "board.env")))

    def setvar(key, value):
        for p in pairs:
            if p[0] == key:
                p[1] = value
                return
        pairs.append([key, value])

    setvar("boot_production",
           "led $bootled_status on ; run ubi_read_production && bootm $loadaddr$fit_conf")
    setvar("fit_conf", CONF_ON)
    return pairs


def build(pairs, conf):
    copy = [list(p) for p in pairs]
    for p in copy:
        if p[0] == "fit_conf":
            p[1] = conf
    text = b"".join(("%s=%s" % (k, v)).encode() + b"\0" for k, v in copy)
    if len(text) > ENV_DATA:
        raise SystemExit("environment does not fit: %d > %d" % (len(text), ENV_DATA))
    data = text + b"\0" * (ENV_DATA - len(text))
    crc = zlib.crc32(data) & 0xFFFFFFFF          # data only, flags byte excluded
    return crc.to_bytes(4, "little") + bytes([0]) + data


def main():
    pairs = variables()
    for conf, name in ((CONF_ON, "env-on.bin"), (CONF_OFF, "env-off.bin")):
        img = build(pairs, conf)
        assert len(img) == ENV_SIZE_TOTAL
        with open(os.path.join(OUT, name), "wb") as fh:
            fh.write(img)
        print("%-12s %d vars, %d bytes, fit_conf=%s" % (name, len(pairs), len(img), conf))


if __name__ == "__main__":
    main()
