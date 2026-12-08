# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=3.0.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR downstream port switch (DTB) for the H3C HM2004-DU
LUCI_DESCRIPTION:=Points U-Boot at the no-FTTR FIT configuration, i.e. switches \
	the device tree the kernel boots with, so the downstream port is neither \
	described nor created. Takes effect on the next boot.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# The package keeps the name of the earlier boot-selector version so it upgrades
# in place and keeps its menu key, ACL key and ubus object.  Everything it ships
# is namespaced to fttr-bootsel and does not collide with luci-app-fttr (the
# FTTR management UI) or its "fttr" ubus object.
#
# luci-base is the only dependency: the view is a LuCI JS view, and the switch
# needs nothing beyond ubiupdatevol from mtd-utils, which every image ships.
# uboot-envtools is deliberately NOT used - its fw_printenv cannot read the
# redundant environment used here ("end of data on ubi volume"), so the backend
# reads the variable text straight off the volume and writes whole env images.
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
