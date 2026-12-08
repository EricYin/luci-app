'use strict';
'require view';
'require rpc';
'require ui';
'require dom';

var callStatus = rpc.declare({
	object: 'fttr-bootsel',
	method: 'status',
	expect: { }
});

var callSetMode = rpc.declare({
	object: 'fttr-bootsel',
	method: 'set_mode',
	params: [ 'mode' ],
	expect: { }
});

var callReboot = rpc.declare({
	object: 'system',
	method: 'reboot',
	expect: { }
});

var ERROR = {
	'volumes-missing': _('The ubootenv / ubootenv2 UBI volumes are missing, so there is nowhere to store the selection.'),
	'volume-set-missing': _('The fit UBI volume is missing.'),
	'image-missing': _('The environment image shipped with this package is missing.'),
	'image-bad': _('The environment image shipped with this package has the wrong size.'),
	'conf-missing': _('One of the two FIT configurations was not found in the running FIT. Writing a selection that does not exist would leave the board at the bootloader prompt, so it was refused.'),
	'write-failed': _('Writing the U-Boot environment failed. The previously stored copy is still valid, so the board keeps booting the way it does now.'),
	'verify-failed': _('The environment was written but does not read back as expected; nothing else was changed.'),
	'invalid-mode': _('Invalid mode.'),
	'unknown-method': _('Unknown method.')
};

/* Presentation only, scoped to .fttr-page.  Colours come from the theme
 * variables; no light-theme fallbacks, so dark themes stay readable. */
var CSS = [
	'.fttr-page { max-width: 58rem; }',
	'.fttr-page .cbi-map-descr { line-height: 1.65; }',
	'.fttr-page .cbi-section { margin: 1.5rem 0 0; }',
	'.fttr-page .cbi-section > h3 {',
	'\tmargin: 0 0 .8rem;',
	'\tpadding: 0 0 .4rem;',
	'\tfont-size: 1.125rem;',
	'\tline-height: 1.6;',
	'\tborder-bottom: 1px solid var(--border-color-low);',
	'}',
	'',
	'.fttr-page .fttr-hero {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .9rem 1.4rem;',
	'\talign-items: center;',
	'\tmargin: .75rem 0 1.1rem;',
	'\tpadding: .9rem 1rem;',
	'\tborder: 1px solid var(--border-color-medium);',
	'\tborder-left: 3px solid var(--border-color-high);',
	'\tborder-radius: 3px;',
	'}',
	'.fttr-page .fttr-hero--on { border-left-color: var(--success-color-high, #00ac59); }',
	'.fttr-page .fttr-hero--off { border-left-color: var(--border-color-high); }',
	'.fttr-page .fttr-hero--warn { border-left-color: var(--warn-color-high, #efbd0b); }',
	'.fttr-page .fttr-hero__label {',
	'\tfont-size: .72rem;',
	'\tfont-weight: 600;',
	'\tletter-spacing: .06em;',
	'\tcolor: var(--text-color-medium);',
	'}',
	'.fttr-page .fttr-hero__value {',
	'\tdisplay: flex;',
	'\talign-items: center;',
	'\tflex-wrap: wrap;',
	'\tgap: .5rem;',
	'\tmargin: .25rem 0 .35rem;',
	'\tfont-size: 1.35rem;',
	'\tfont-weight: 600;',
	'\tline-height: 1.25;',
	'}',
	'.fttr-page .fttr-hero__hint {',
	'\tfont-size: .82rem;',
	'\tline-height: 1.55;',
	'\tcolor: var(--text-color-medium);',
	'}',
	'',
	'.fttr-page .fttr-badge {',
	'\tdisplay: inline-block;',
	'\tpadding: 1px 8px;',
	'\tborder: 1px solid transparent;',
	'\tborder-radius: 10px;',
	'\tfont-size: .72rem;',
	'\tfont-weight: 600;',
	'\tline-height: 1.6;',
	'\twhite-space: nowrap;',
	'}',
	'.fttr-page .fttr-badge--on {',
	'\tbackground: var(--success-color-high, #00ac59);',
	'\tborder-color: var(--success-color-high, #00ac59);',
	'\tcolor: var(--on-success-color, #fff);',
	'}',
	'.fttr-page .fttr-badge--warn {',
	'\tbackground: var(--warn-color-high, #efbd0b);',
	'\tborder-color: var(--warn-color-high, #efbd0b);',
	'\tcolor: var(--on-warn-color, #000);',
	'}',
	'.fttr-page .fttr-badge--plain {',
	'\tborder-color: var(--border-color-low);',
	'\tcolor: var(--text-color-medium);',
	'}',
	'',
	'.fttr-page .fttr-actions {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .6rem;',
	'\talign-items: center;',
	'}',
	'.fttr-page .fttr-actions .cbi-button { margin: 0; }',
	'.fttr-page .fttr-actions__note {',
	'\tflex: 1 1 16rem;',
	'\tmin-width: 0;',
	'\tfont-size: .82rem;',
	'\tline-height: 1.55;',
	'\tcolor: var(--text-color-medium);',
	'}',
	'',
	'.fttr-page .fttr-rows { width: 100%; border-collapse: collapse; font-size: .85rem; }',
	'.fttr-page .fttr-rows th,',
	'.fttr-page .fttr-rows td {',
	'\tpadding: .5rem .6rem;',
	'\ttext-align: left;',
	'\tvertical-align: top;',
	'\tborder-bottom: 1px solid var(--border-color-low);',
	'}',
	'.fttr-page .fttr-rows th {',
	'\twidth: 12rem;',
	'\tfont-weight: 500;',
	'\tcolor: var(--text-color-medium);',
	'}',
	'.fttr-page .fttr-rows tr:last-child th,',
	'.fttr-page .fttr-rows tr:last-child td { border-bottom: none; }',
	'.fttr-page .fttr-mono {',
	'\tfont-family: var(--font-mono, monospace);',
	'\tfont-size: .85em;',
	'\twhite-space: pre-wrap;',
	'\tword-break: break-all;',
	'}',
	'.fttr-page .fttr-notes {',
	'\tmargin: .8rem 0 0;',
	'\tpadding-left: 1.2rem;',
	'\tfont-size: .85rem;',
	'\tline-height: 1.7;',
	'\tcolor: var(--text-color-medium);',
	'}',
	'',
	'@media (max-width: 40rem) {',
	'\t.fttr-page .fttr-rows th { display: block; width: auto; padding-bottom: 0; border-bottom: none; }',
	'\t.fttr-page .fttr-rows td { display: block; padding-top: .15rem; }',
	'\t.fttr-page .fttr-rows tr { display: block; border-bottom: 1px solid var(--border-color-low); }',
	'\t.fttr-page .fttr-rows tr:last-child { border-bottom: none; }',
	'\t.fttr-page .fttr-actions .cbi-button { flex: 1 1 100%; }',
	'}'
].join('\n');

function badge(text, kind) {
	return E('span', { 'class': 'fttr-badge fttr-badge--' + kind }, [ text ]);
}

function rows(pairs) {
	return E('table', { 'class': 'fttr-rows' }, pairs.map(function(p) {
		return E('tr', {}, [ E('th', {}, [ p[0] ]), E('td', {}, [ p[1] ]) ]);
	}));
}

function mono(text) {
	return E('span', { 'class': 'fttr-mono' }, [ text ]);
}

function renderPage(data, handlers) {
	var on = (data.variant === 'fttr');
	var ready = (data.ready === true || data.ready === 1 || data.ready === '1');
	var applied = (data.applied === true || data.applied === 1 || data.applied === '1');
	var pending = ready && (data.selected === 'on' || data.selected === 'off') && !applied;

	var hero = E('div', {
		'class': 'fttr-hero ' + (on ? 'fttr-hero--on' : 'fttr-hero--off') +
			(pending ? ' fttr-hero--warn' : '')
	}, [
		E('div', { 'style': 'flex:1 1 18rem;min-width:0' }, [
			E('div', { 'class': 'fttr-hero__label' }, [ _('Downstream FTTR port') ]),
			E('div', { 'class': 'fttr-hero__value' }, [
				E('span', {}, [ on ? _('Port present') : _('Port absent') ]),
				badge(data.variant || _('unknown'), on ? 'on' : 'plain'),
				pending ? badge(_('Takes effect after reboot'), 'warn') : E('span', {})
			]),
			E('div', { 'class': 'fttr-hero__hint' }, [
				on
					? _('Booted with config-1: the device tree describes the downstream port, so the kernel created fttr0.')
					: _('Booted with the no-FTTR configuration: the device tree has no downstream port, so there is no fttr0 at all.')
			])
		])
	]);

	var btnOn = E('button', {
		'class': 'btn cbi-button cbi-button-apply',
		'disabled': (!ready || data.selected === 'on') ? '' : null,
		'click': function(ev) { ev.preventDefault(); return handlers.set('on'); }
	}, [ _('Turn on') ]);

	var btnOff = E('button', {
		'class': 'btn cbi-button cbi-button-reset',
		'disabled': (!ready || data.selected === 'off') ? '' : null,
		'click': function(ev) { ev.preventDefault(); return handlers.set('off'); }
	}, [ _('Turn off') ]);

	var note;
	if (!ready)
		note = _('Unavailable') + ': ' + (ERROR[data.reason] || data.reason);
	else if (pending)
		note = _('The bootloader will use the selected configuration on the next boot.');
	else if (data.selected === 'unknown')
		note = _('The selection in the U-Boot environment is neither configuration; pick one below.');
	else
		note = _('The configuration in effect already matches the selection.');

	var actions = E('div', { 'class': 'fttr-actions' }, [
		btnOn,
		btnOff,
		E('div', { 'class': 'fttr-actions__note' }, [ note ])
	]);

	var envLabel = {
		'ok': _('already stored, will be rewritten'),
		'seed': _('blank or unknown: the first switch installs the stock environment'),
		'missing': _('volumes not found')
	}[data.env] || data.env;

	var diag = rows([
		[ _('Device tree in use'), mono((data.variant || '?') + '  (' + (data.bootconf || _('(unreported)')) + ')') ],
		[ _('Selection for next boot'), mono('fit_conf=' + (data.fit_conf || _('(empty)')) + (data.wired ? '' : '  [' + _('boot script not wired') + ']')) ],
		[ _('Environment volumes'), mono(data.volumes + '  ' + data.env_size + ' B each') ],
		[ _('Environment state'), mono(envLabel) ],
		[ _('Configurations in the FIT'), mono(data.conf_on + ' / ' + data.conf_off) ]
	]);

	var notes = E('ul', { 'class': 'fttr-notes' }, [
		E('li', {}, [ _('Both configurations are packed into the same FIT and share one kernel and one rootfs; only the device tree differs.') ]),
		E('li', {}, [ _('Switching rewrites the U-Boot environment, which is read at boot time, so a reboot is required. Nothing is written to the FIT itself.') ]),
		E('li', {}, [ _('The FIT volume is mapped read-only while the system runs (it carries the running rootfs), so the configuration cannot be changed in place from Linux.') ]),
		E('li', {}, [ _('If the stored environment does not check out, U-Boot falls back to the one built into it, so a failed write can only mean that the switch did not happen.') ]),
		E('li', {}, [ _('Only the Linux data path disappears. The FMCS FPGA and the downstream laser are initialised by the bootloader and stay powered either way.') ])
	]);

	var parts = [
		hero,
		E('div', { 'class': 'cbi-section' }, [ E('h3', {}, [ _('Control') ]), actions ])
	];

	if (pending) {
		parts.push(E('div', { 'class': 'cbi-section' }, [
			E('div', { 'class': 'alert-message warning' }, [
				E('p', {}, [ _('Saved. The new configuration becomes active after a reboot.') ]),
				E('button', {
					'class': 'btn cbi-button cbi-button-apply',
					'click': function(ev) { ev.preventDefault(); return handlers.reboot(); }
				}, [ _('Reboot now') ])
			])
		]));
	}

	parts.push(E('div', { 'class': 'cbi-section' }, [ E('h3', {}, [ _('Boot diagnostics') ]), diag ]));
	parts.push(E('div', { 'class': 'cbi-section' }, [ E('h3', {}, [ _('About this switch') ]), notes ]));

	return parts;
}

function renderError(err) {
	return E('div', { 'class': 'cbi-section' }, [
		E('div', { 'class': 'alert-message error' }, [ ERROR[err] || (_('Request failed') + ': ' + err) ])
	]);
}

return view.extend({
	load: function() {
		return callStatus();
	},

	render: function(data) {
		if (!document.getElementById('fttr-page-style'))
			document.head.appendChild(E('style', { 'id': 'fttr-page-style' }, [ CSS ]));

		var root = E('div', { 'class': 'fttr-page' });

		function paint(d) {
			dom.content(root, (d && d.ok)
				? renderPage(d, handlers)
				: renderError(d && d.error ? d.error : 'unknown'));
		}

		var handlers = {
			set: function(mode) {
				Array.prototype.forEach.call(root.querySelectorAll('button'), function(b) { b.disabled = true; });
				ui.showModal(null, [ E('p', { 'class': 'spinning' }, [ _('Saving…') ]) ]);
				return callSetMode(mode).then(function(res) {
					ui.hideModal();
					if (!res || !res.ok)
						throw new Error((res && res.error) || 'unknown');
					return callStatus();
				}).then(function(d) {
					paint(d);
					ui.addNotification(null, E('p', {}, [ _('Saved. Reboot to apply.') ]));
				}).catch(function(e) {
					ui.hideModal();
					ui.addNotification(null, E('p', {}, [
						ERROR[e.message] || (_('Request failed') + ': ' + e.message)
					]), 'danger');
					return callStatus().then(paint);
				});
			},
			reboot: function() {
				ui.showModal(null, [
					E('p', {}, [ _('Reboot now?') ]),
					E('div', { 'class': 'right' }, [
						E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('Cancel') ]),
						' ',
						E('button', {
							'class': 'btn cbi-button cbi-button-apply',
							'click': function() { callReboot(); }
						}, [ _('Reboot') ])
					])
				]);
			}
		};

		paint(data || {});

		return root;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
