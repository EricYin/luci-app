# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr
PKG_VERSION:=1.1.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI app for switching the HM2004-DU downstream FTTR port
LUCI_DESCRIPTION:=Selects between the FTTR and no-FTTR FIT configuration by \
	rewriting the U-Boot environment, then reboots.
LUCI_URL:=https://github.com/qwe-qaq/luci-app
# luci-base: the view is a LuCI JS view (view/rpc/ui/dom), luci.mk does not
# add it implicitly.  uboot-envtools: provides fw_printenv/fw_setenv, and the
# /etc/fw_env.config conffile this app regenerates for the ubootenv volumes.
LUCI_DEPENDS:=+luci-base +uboot-envtools
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
