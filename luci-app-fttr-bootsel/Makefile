# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=3.3.1
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR downstream port switch (DTB) for the H3C HM2004-DU
LUCI_DESCRIPTION:=Points U-Boot at the no-FTTR FIT configuration, i.e. switches \
	the device tree the kernel boots with, so the downstream port is neither \
	described nor created. Takes effect on the next boot. Also backs up the \
	whole U-Boot environment as text and writes it back, either merged from a \
	name=value file or as a complete image into the spare volume.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# uboot-envtools carries fw_setenv, which edits one variable in the U-Boot
# environment the way saveenv does.  root/etc/fw_env.config tells it where the
# redundant env volumes are.
LUCI_DEPENDS:=+luci-base +uboot-envtools
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
