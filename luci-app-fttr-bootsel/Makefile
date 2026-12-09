# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=3.4.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR downstream port switch (DTB) for the H3C HM2004-DU
LUCI_DESCRIPTION:=Points U-Boot at the no-FTTR FIT configuration, i.e. switches \
	the device tree the kernel boots with, so the downstream port is neither \
	described nor created. Takes effect on the next boot. Also backs up the \
	whole U-Boot environment as text and writes it back through fw_setenv, \
	merged from a name=value text.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# uboot-envtools carries fw_printenv and fw_setenv.  Nothing else is needed:
# the environment travels as plain text, not base64.
LUCI_DEPENDS:=+luci-base +uboot-envtools
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
