# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

# Deliberately not "luci-app-fttr": that name belongs to the FTTR management
# UI in LazuliKao/luci-app-fttr, and the two packages would then claim the
# same package name, package/<name>.json menu + ACL files, /etc/init.d/<name>,
# the "fttr" ubus object and the fttr.zh-cn.lmo catalog.  Everything shipped
# by this package is namespaced to fttr-bootsel for that reason.
PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=1.2.0
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=FTTR boot configuration selector for the H3C HM2004-DU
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
