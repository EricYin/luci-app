#!/usr/bin/env python3
"""Compile a LuCI .po file into a LuCI .lmo, without the OpenWrt SDK.

LuCI does not use GNU .mo: a flat string pool, then a big-endian index of
(key_hash, val_id, offset, length) sorted by key_hash, then a u32 holding the
pool length.  The header entry (key 0) carries the Plural-Forms line, which
the loader reads verbatim - the catalogs on this firmware all say
"nplurals=1; plural=0", not the GNU default.

Strings are written as raw UTF-8; passing them through latin-1 mangling turns
every Chinese string into mojibake.

Usage: tools/mklmo.py po/zh_Hans/fttr-bootsel.po fttr-bootsel.zh-cn.lmo
"""

import re, struct, sys, codecs

def signed8(b):
    # lmo.c reads the trailing bytes of the odd-length tail as (signed char);
    # without this a key ending in a UTF-8 continuation byte (e.g. the U+2026
    # in "Checking...") hashes differently from what the loader computes.
    return b - 256 if b > 127 else b

def sfh_hash(data):
    if isinstance(data, str):
        data = data.encode('utf-8')
    n = len(data); h = n & 0xffffffff; M = 0xffffffff
    i = 0; blocks = n >> 2; rem = n & 3
    for _ in range(blocks):
        h = (h + (data[i] | (data[i+1] << 8))) & M
        tmp = (((data[i+2] | (data[i+3] << 8)) << 11) ^ h) & M
        h = ((h << 16) ^ tmp) & M
        i += 4
        h = (h + (h >> 11)) & M
    if rem == 3:
        h = (h + (data[i] | (data[i+1] << 8))) & M
        h ^= (h << 16) & M
        h ^= (signed8(data[i+2]) << 18) & M
        h = (h + (h >> 11)) & M
    elif rem == 2:
        h = (h + (data[i] | (data[i+1] << 8))) & M
        h ^= (h << 11) & M
        h = (h + (h >> 17)) & M
    elif rem == 1:
        h = (h + signed8(data[i])) & M
        h ^= (h << 10) & M
        h = (h + (h >> 1)) & M
    h ^= (h << 3) & M
    h = (h + (h >> 5)) & M
    h ^= (h << 4) & M
    h = (h + (h >> 17)) & M
    h ^= (h << 25) & M
    h = (h + (h >> 6)) & M
    return h

def key_id(key):
    b = key.encode('utf-8')
    return sfh_hash(b)          # init = length, exactly as sfh_hash(key, len)

ESC = {'n': '\n', 't': '\t', 'r': '\r', '"': '"', '\\': '\\', "'": "'", '0': '\0'}

def unquote(s):
    s = s.strip()
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        s = s[1:-1]
    out = []
    i = 0
    while i < len(s):
        c = s[i]
        if c == '\\' and i + 1 < len(s):
            nxt = s[i+1]
            if nxt in ESC:
                out.append(ESC[nxt]); i += 2; continue
            if nxt == 'x' and i + 3 < len(s):
                out.append(chr(int(s[i+2:i+4], 16))); i += 4; continue
            out.append(nxt); i += 2; continue
        out.append(c); i += 1
    return ''.join(out)

def parse_po(path):
    txt = codecs.open(path, encoding='utf-8').read()
    entries = []
    for block in re.split(r'\n\s*\n', txt.strip()):
        mid = mstr = None; field = None
        for line in block.splitlines():
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            if line.startswith('msgid '):
                field, mid = 'id', unquote(line[6:])
            elif line.startswith('msgstr '):
                field, mstr = 'str', unquote(line[7:])
            elif line.startswith('"'):
                if field == 'id':
                    mid += unquote(line)
                elif field == 'str':
                    mstr += unquote(line)
        if mid is not None and mstr is not None:
            entries.append((mid, mstr))
    return entries

def build(po_path, out_path):
    entries = parse_po(po_path)
    header = [e for e in entries if e[0] == '']
    rest = [e for e in entries if e[0] != '']

    pool = bytearray()
    idx = []

    def add(kid, vid, value):
        raw = value.encode('utf-8')
        off = len(pool)
        pool.extend(raw)
        pool.extend(b'\0' * ((4 - len(raw) % 4) % 4))
        idx.append((kid, vid, off, len(raw)))

    plural = 'nplurals=1; plural=0;'
    if header:
        m = re.search(r'Plural-Forms:\s*([^\n\\]*)', header[0][1])
        if m:
            plural = m.group(1).strip()
    add(0, 0, plural)

    skipped = 0
    for mid, mstr in rest:
        if not mstr or mstr == mid or key_id(mid) == key_id(mstr):
            skipped += 1
            continue
        add(key_id(mid), 1, mstr)

    idx.sort(key=lambda e: e[0])
    out = bytearray(pool)
    for k, v, o, l in idx:
        out.extend(struct.pack('>4I', k, v, o, l))
    out.extend(struct.pack('>I', len(pool)))
    open(out_path, 'wb').write(bytes(out))
    print('%d entries (%d skipped), pool %d B, file %d B, header %r'
          % (len(idx), skipped, len(pool), len(out), plural))

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2])
