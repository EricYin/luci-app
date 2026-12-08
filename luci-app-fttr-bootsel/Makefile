# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=2.0.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR downstream on/off switch for the H3C HM2004-DU
LUCI_DESCRIPTION:=Turns the downstream GPON transmitter of the FTTR micro-OLT \
	on or off at runtime through the openwrt-fttr daemon, no reboot needed.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# The package name is kept from the earlier boot-selector version so that the
# package can be upgraded in place and keeps its menu key, ACL key and ubus
# object.  Everything it ships is still namespaced to fttr-bootsel, so it does
# not collide with luci-app-fttr (the FTTR management UI) or with its "fttr"
# ubus object.
#
# luci-base: the view is a LuCI JS view (view/rpc/ui/dom); luci.mk does not add
# it implicitly.  Nothing else is needed - uboot-envtools is gone because this
# version never touches the U-Boot environment.
LUCI_DEPENDS:=+luci-base
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
