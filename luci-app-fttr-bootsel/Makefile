# SPDX-License-Identifier: Apache-2.0
#
# Copyright (C) 2026

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-fttr-bootsel
PKG_VERSION:=3.1.0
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
# luci-base brings the view, uboot-envtools brings fw_setenv / fw_printenv,
# which carry tools/env/fw_env.c from the same U-Boot tree this board runs.
# They edit the environment the way saveenv does - one variable, written to the
# inactive copy with a bumped serial - instead of replacing the whole blob.
# The config file they need is shipped by this package (root/etc/fw_env.config).
LUCI_DEPENDS:=+luci-base +uboot-envtools
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
