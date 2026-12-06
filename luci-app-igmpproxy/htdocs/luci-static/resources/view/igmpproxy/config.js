// SPDX-License-Identifier: Apache-2.0

'use strict';
'require view';
'require form';
'require uci';
'require fs';
'require ui';

var RUNTIME_PATH = '/var/etc/igmpproxy.conf';
var INIT_SCRIPT = '/etc/init.d/igmpproxy';

function escapeHtml(s) {
	return String(s == null ? '' : s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function runtimeStyle() {
	return E('style', {}, [`
.igmp-runtime { margin-bottom: 18px; }
.igmp-card {
	background: var(--card-bg, var(--background-color-high, rgba(127,127,127,.08)));
	border: 1px solid var(--border-color, rgba(127,127,127,.25));
	border-radius: 12px;
	box-shadow: var(--card-shadow, none);
	padding: 14px 16px;
	margin-bottom: 12px;
}
.igmp-card.spinning { opacity: .6; pointer-events: none; }
.igmp-card-head {
	display: flex; align-items: center; justify-content: space-between;
	gap: 10px; flex-wrap: wrap; margin-bottom: 10px;
}
.igmp-card-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
.igmp-card-title strong { font-size: 1.02rem; font-weight: 650; }
.igmp-badge {
	display: inline-flex; align-items: center; border-radius: 999px;
	padding: 2px 9px; font-size: .75rem; font-weight: 650; line-height: 1.5;
	white-space: nowrap; border: 1px solid transparent;
}
.igmp-badge-ok   { color: var(--success, #2e7d32); background: var(--success-bg, rgba(46,125,50,.12)); border-color: var(--success, #2e7d32); }
.igmp-badge-warn { color: var(--warning, #b26a00); background: var(--warning-bg, rgba(178,106,0,.12)); border-color: var(--warning, #b26a00); }
.igmp-badge-err  { color: var(--danger, #c62828); background: var(--danger-bg, rgba(198,40,40,.12)); border-color: var(--danger, #c62828); }
.igmp-badge-idle { color: var(--muted-text, #777); background: rgba(127,127,127,.1); border-color: rgba(127,127,127,.3); }
.igmp-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.igmp-btn { padding: 3px 10px !important; font-size: .8rem !important; line-height: 1.5 !important; }
.igmp-code {
	margin: 0; padding: 12px 14px; border-radius: 8px;
	background: var(--command-bg, rgba(0,0,0,.14));
	color: var(--code-text, var(--text-color, inherit));
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: .84rem; line-height: 1.55; overflow-x: auto;
}
.igmp-code-line { display: block; white-space: pre; }
.igmp-k { color: var(--primary-bright, var(--accent-text, #4ea1ff)); font-weight: 650; }
.igmp-dev { color: var(--text-strong, var(--text-color, inherit)); }
.igmp-dir-upstream   { color: var(--success, #2e7d32); font-weight: 650; }
.igmp-dir-downstream { color: var(--info, #1f8ab1); font-weight: 650; }
.igmp-dir-disabled   { color: var(--muted-text, #888); }
.igmp-net { color: var(--info, #1f8ab1); font-weight: 600; }
.igmp-meta { color: var(--muted-text, #888); font-size: .78rem; margin-bottom: 8px; }
.igmp-status-line { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .9rem; }
.igmp-hint {
	margin: 8px 0 0; padding: 8px 10px; border-left: 3px solid var(--warning, #b26a00);
	background: var(--warning-bg, rgba(178,106,0,.08)); border-radius: 0 6px 6px 0;
	font-size: .82rem; color: var(--text-secondary, var(--text-color, inherit));
}
.igmp-empty { color: var(--muted-text, #888); font-style: italic; }
`]);
}

function badge(text, kind) {
	return E('span', { 'class': 'igmp-badge igmp-badge-%s'.format(kind || 'idle') }, text);
}

function iconButton(label, title, click) {
	var attrs = {
		'class': 'btn cbi-button igmp-btn',
		'type': 'button',
		'title': title
	};
	if (typeof click === 'function')
		attrs.click = click;
	return E('button', attrs, label);
}

function card(title, badgeNode, body, actions) {
	var head = E('div', { 'class': 'igmp-card-head' }, [
		E('div', { 'class': 'igmp-card-title' }, [ badgeNode, E('strong', {}, title) ])
	]);
	if (actions && actions.length)
		head.appendChild(E('div', { 'class': 'igmp-actions' }, actions));

	return E('div', { 'class': 'igmp-card' }, [
		head,
		E('div', { 'class': 'igmp-card-body' }, body)
	]);
}

function highlightConfig(text) {
	return String(text || '').split(/\r?\n/).map(function(line) {
		var html = escapeHtml(line);
		var m;

		if (/^\s*quickleave\b/.test(html)) {
			html = html.replace(/^(quickleave)/, '<span class="igmp-k">$1</span>');
		}
		else if ((m = html.match(/^(\s*)(phyint)\s+(\S+)\s+(upstream|downstream|disabled)(.*)$/))) {
			html = m[1] + '<span class="igmp-k">' + m[2] + '</span> '
				+ '<span class="igmp-dev">' + m[3] + '</span> '
				+ '<span class="igmp-dir igmp-dir-' + m[4] + '">' + m[4] + '</span>' + m[5];
		}
		else if ((m = html.match(/^(\s*)(altnet)\s+(\S+)(.*)$/))) {
			html = m[1] + '<span class="igmp-k">' + m[2] + '</span> '
				+ '<span class="igmp-net">' + m[3] + '</span>' + m[4];
		}

		var node = E('span', { 'class': 'igmp-code-line' });
		node.innerHTML = html || '&nbsp;';
		return node;
	});
}

function copyText(text, btn) {
	var old = btn.textContent;
	var done = function() {
		btn.textContent = _('已复制');
		window.setTimeout(function() { btn.textContent = old; }, 1500);
	};
	var fallback = function() {
		var ta = document.createElement('textarea');
		ta.value = text;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); done(); }
		catch (e) { btn.textContent = _('复制失败'); }
		document.body.removeChild(ta);
	};

	if (navigator.clipboard && navigator.clipboard.writeText)
		navigator.clipboard.writeText(text).then(done, fallback);
	else
		fallback();
}

function fetchRuntime() {
	return Promise.all([
		fs.read(RUNTIME_PATH).then(
			function(text) { return { ok: true, text: text || '' }; },
			function(err) { return { ok: false, error: err }; }
		),
		fs.exec(INIT_SCRIPT, [ 'status' ]).then(
			function(res) { return { ok: true, res: res }; },
			function(err) { return { ok: false, error: err }; }
		)
	]).then(function(r) {
		return { effective: r[0], status: r[1] };
	});
}

function effectiveCard(info, refreshBtn) {
	if (!info || !info.ok) {
		return card(_('当前生效配置 (/var/etc/igmpproxy.conf)'), badge(_('读取失败'), 'err'), [
			E('p', { 'class': 'igmp-hint' },
				_('rpcd 无法读取该文件。请确认 ACL 同时授权 /var/etc/igmpproxy.conf 与 /tmp/etc/igmpproxy.conf（/var 指向 /tmp）。'))
		], [ refreshBtn ]);
	}

	var text = info.text || '';
	if (!text.trim()) {
		return card(_('当前生效配置 (/var/etc/igmpproxy.conf)'), badge(_('尚未生成'), 'warn'), [
			E('p', { 'class': 'igmp-empty' }, _('文件为空，请确认 igmpproxy 已安装并至少有一条有效的 upstream 配置。'))
		], [ refreshBtn ]);
	}

	var copyBtn = iconButton(_('复制'), _('复制生效配置'), null);
	copyBtn.addEventListener('click', function() { copyText(text, copyBtn); });

	return card(_('当前生效配置 (/var/etc/igmpproxy.conf)'), badge(_('已生成'), 'ok'), [
		E('div', { 'class': 'igmp-meta' }, _('只读 · 由 init 脚本自动生成，修改请编辑下方 UCI 配置')),
		E('pre', { 'class': 'igmp-code' }, highlightConfig(text))
	], [ copyBtn, refreshBtn ]);
}

function statusCard(info, refreshBtn) {
	if (!info || !info.ok) {
		return card(_('服务状态'), badge(_('读取失败'), 'err'), [
			E('p', { 'class': 'igmp-hint' }, _('无法通过 ubus 读取服务状态，请检查 rpcd 权限。'))
		], [ refreshBtn ]);
	}

	var out = ((info.res && (info.res.stdout || info.res.stderr)) || '').trim();
	var kind = 'idle';
	var label = _('未知');
	var hint = null;

	if (/^running\b/i.test(out)) {
		kind = 'ok';
		label = _('运行中');
	}
	else if (/active with no instances/i.test(out)) {
		kind = 'warn';
		label = _('未拉起实例');
		hint = _('配置存在但没有有效的 upstream：检查上行接口是否 UP、network 是否填 UCI 网络别名。');
	}
	else if (!out || /inactive|stopped|not running/i.test(out)) {
		kind = 'err';
		label = _('未运行');
		hint = _('可执行 /etc/init.d/igmpproxy restart 并查看 logread | grep igmpproxy。');
	}
	else {
		kind = 'warn';
		label = _('异常');
	}

	var body = [ E('div', { 'class': 'igmp-status-line' }, E('code', {}, out || '-')) ];
	if (hint)
		body.push(E('p', { 'class': 'igmp-hint' }, hint));

	return card(_('服务状态'), badge(label, kind), body, [ refreshBtn ]);
}

return view.extend({
	load: function() {
		return Promise.all([
			L.resolveDefault(uci.load('igmpproxy'), null),
			L.resolveDefault(uci.load('network'), null),
			L.resolveDefault(uci.load('firewall'), null),
			fetchRuntime()
		]).then(function(res) {
			var nets = [], zones = [];
			try {
				nets = (uci.sections('network', 'interface') || []).map(function(s) {
					return s['.name'];
				}).filter(function(n) { return !!n; });
			} catch (e) {}
			try {
				zones = (uci.sections('firewall', 'zone') || []).map(function(s) {
					return s.name || s['.name'];
				}).filter(function(n) { return !!n; });
			} catch (e) {}

			return {
				nets: nets,
				zones: zones,
				runtime: res[3]
			};
		});
	},

	render: function(data) {
		data = data || { nets: [], zones: [], runtime: {} };

		var m = new form.Map('igmpproxy', _('IGMP Proxy 设置'),
			_('配置 igmpproxy 实现 IPv4 组播转发（常用于运营商 IPTV）。')
			+ _('本页只写 UCI 配置；点「保存并应用」后会自动重启 igmpproxy。')
			+ _('防火墙放行、IGMP Snooping、udpxy / msd_lite 需另行配置。'));

		// ---------- 常规设置 ----------
		var s = m.section(form.TypedSection, 'igmpproxy', _('常规设置'));
		s.anonymous = true;
		s.addremove = false;

		var o = s.option(form.Flag, 'quickleave', _('快速离开'),
			_('下游设备离开组播组时立即向上游发送 IGMP Leave，缩短换台延迟。'));
		o.default = '1';
		o.rmempty = false;

		// ---------- 接口设置 ----------
		var s2 = m.section(form.TypedSection, 'phyint', _('接口配置'),
			_('上行连接组播来源，下行连接接收设备。')
			+ _('network 请填 UCI 网络别名（wan / lan / iptv），不要直接填 br-lan：')
			+ _('官方 init 通过 ubus 按网络名解析 l3_device，填错会静默跳过该行。'));
		s2.addremove = true;
		s2.anonymous = false;

		o = s2.option(form.ListValue, 'direction', _('方向'),
			_('只有 upstream / downstream 会写进 /var/etc/igmpproxy.conf。'));
		o.value('upstream', _('上行（连接组播来源）'));
		o.value('downstream', _('下行（连接接收设备）'));
		o.value('disabled', _('禁用（不参与组播）'));
		o.default = 'downstream';
		o.rmempty = false;

		o = s2.option(form.Value, 'network', _('网络接口'),
			_('可自由输入。可用网络别名：')
			+ (data.nets.length ? data.nets.join(', ') : _('（读取失败）')));
		o.placeholder = 'wan / lan / iptv';
		o.rmempty = true;

		o = s2.option(form.Value, 'zone', _('防火墙区域'),
			_('可自由输入。可用区域：')
			+ (data.zones.length ? data.zones.join(', ') : _('（读取失败）'))
			+ _('。官方 init 会据此生成 IGMP ACCEPT 与 224.0.0.0/4 放行规则，留空可能导致无法播放。'));
		o.placeholder = 'wan / lan';
		o.rmempty = true;

		o = s2.option(form.DynamicList, 'altnet', _('放行网络段'),
			_('仅对上行接口有效，可填多个。')
			+ _('建议先看 logread 里 "The source address ... is not in any valid net"')
			+ _(' 拿到运营商真实源网段后收紧；排障阶段可临时用 0.0.0.0/0，正常后务必收窄。'));
		o.placeholder = '例如: 10.0.0.0/8';
		o.rmempty = true;
		o.depends('direction', 'upstream');

		// ---------- 保存并应用后重启服务 ----------
		var origApply = (ui.changes && typeof ui.changes.apply === 'function')
			? ui.changes.apply : null;

		if (origApply && !ui.changes.__igmpproxyRestartHooked) {
			ui.changes.__igmpproxyRestartHooked = true;
			ui.changes.apply = function() {
				var args = arguments;
				return origApply.apply(ui.changes, args).then(function(res) {
					return L.resolveDefault(
						fs.exec(INIT_SCRIPT, [ 'restart' ]), null)
						.then(function(r) {
							if (!r || r.code !== 0)
								ui.addNotification(null,
									E('p', _('配置已保存，但重启 igmpproxy 失败，请手动执行 /etc/init.d/igmpproxy restart')),
									'warning');
							else
								ui.addNotification(null,
									E('p', _('配置已保存，igmpproxy 已重启。')), 'success');
						})
						.catch(function() {
							ui.addNotification(null,
								E('p', _('配置已保存，但无法调用重启（rpcd 权限不足），请手动重启 igmpproxy')),
								'warning');
						})
						.then(function() { return res; });
				});
			};
		}

		// ---------- 运行时信息卡片 ----------
		var state = data.runtime || {};
		var effHost = E('div');
		var statusHost = E('div');

		function paint() {
			effHost.innerHTML = '';
			statusHost.innerHTML = '';
			effHost.appendChild(effectiveCard(state.effective,
				iconButton(_('刷新'), _('重新读取生效配置'), refresh)));
			statusHost.appendChild(statusCard(state.status,
				iconButton(_('刷新'), _('重新读取服务状态'), refresh)));
		}

		function refresh(btn) {
			var target = btn && btn.closest ? btn.closest('.igmp-card') : null;
			if (target)
				target.classList.add('spinning');

			return fetchRuntime().then(function(rt) {
				state = rt;
				paint();
			}).catch(function() {
				ui.addNotification(null, E('p', _('刷新运行时信息失败')), 'warning');
			});
		}

		paint();

		return m.render().then(function(nodes) {
			var kids = [ runtimeStyle(), E('div', { 'class': 'igmp-runtime' }, [ effHost, statusHost ]) ];
			if (Array.isArray(nodes))
				kids = kids.concat(nodes);
			else if (nodes != null)
				kids.push(nodes);
			return E('div', { 'class': 'igmpproxy-page' }, kids);
		});
	}
});
