# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=2.1.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR downstream port switch (DTB) for the H3C HM2004-DU
LUCI_DESCRIPTION:=Selects between the FTTR and no-FTTR FIT configuration of \
	the same image, i.e. switches the device tree the kernel boots with.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# The package name is kept from the earlier boot-selector version so that the
# package can be upgraded in place and keeps its menu key, ACL key and ubus
# object.  Everything it ships is still namespaced to fttr-bootsel, so it does
# not collide with luci-app-fttr (the FTTR management UI) or with its "fttr"
# ubus object.
#
# luci-base: the view is a LuCI JS view (view/rpc/ui/dom), luci.mk does not
# add it implicitly.  uboot-envtools: fw_printenv/fw_setenv, used to point the
# bootloader at the other FIT configuration.
LUCI_DEPENDS:=+luci-base +uboot-envtools
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
