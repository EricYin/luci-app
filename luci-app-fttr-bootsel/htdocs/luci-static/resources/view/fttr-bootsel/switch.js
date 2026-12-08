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

var ERROR = {
	'no-daemon': _('The FTTR daemon (fttrd) is not running, so the downstream transmitter cannot be controlled from here.'),
	'no-target': _('Neither the fttr daemon nor the fttr0 interface exists on this device.'),
	'uci-failed': _('Saving /etc/config/fttr failed.'),
	'verify-failed': _('The daemon rejected the change or reported a different state afterwards; the previous setting was restored.'),
	'link-failed': _('Changing the fttr0 link state failed.'),
	'invalid-mode': _('Invalid mode.'),
	'unknown-method': _('Unknown method.')
};

/* Presentation only, scoped to .fttr-page.  Colours come from the theme
 * variables released by cascade.css, with plain fallbacks for older themes. */
var CSS = [
	'.fttr-page { max-width: 58rem; }',
	'.fttr-page .cbi-map-descr { line-height: 1.65; }',
	'.fttr-page .cbi-section { margin: 1.5rem 0 0; }',
	'.fttr-page .cbi-section > h3 {',
	'\tmargin: 0 0 .8rem;',
	'\tpadding: 0 0 .4rem;',
	'\tfont-size: 1.125rem;',
	'\tline-height: 1.6;',
	'\tborder-bottom: 1px solid var(--border-color-low, #eee);',
	'}',
	'',
	'.fttr-page .fttr-hero {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .9rem 1.4rem;',
	'\talign-items: center;',
	'\tmargin: .75rem 0 1.1rem;',
	'\tpadding: .9rem 1rem;',
	'\tborder: 1px solid var(--border-color-medium, #ddd);',
	'\tborder-left: 3px solid var(--border-color-high, #ccc);',
	'\tborder-radius: 3px;',
	'\tbackground: var(--background-color-low, #f5f5f5);',
	'}',
	'.fttr-page .fttr-hero--on { border-left-color: var(--success-color-high, #00ac59); }',
	'.fttr-page .fttr-hero--off { border-left-color: var(--border-color-high, #999); }',
	'.fttr-page .fttr-hero--warn { border-left-color: var(--warn-color-high, #efbd0b); }',
	'.fttr-page .fttr-hero__label {',
	'\tfont-size: .72rem;',
	'\tfont-weight: 600;',
	'\tletter-spacing: .06em;',
	'\tcolor: var(--text-color-medium, #808080);',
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
	'\tcolor: var(--text-color-high, #000);',
	'}',
	'.fttr-page .fttr-hero__hint {',
	'\tfont-size: .82rem;',
	'\tline-height: 1.55;',
	'\tcolor: var(--text-color-medium, #808080);',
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
	'\tbackground: var(--background-color-high, #eee);',
	'\tborder-color: var(--border-color-low, #ddd);',
	'\tcolor: var(--text-color-medium, #666);',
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
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'',
	'.fttr-page .fttr-rows { width: 100%; border-collapse: collapse; font-size: .85rem; }',
	'.fttr-page .fttr-rows th,',
	'.fttr-page .fttr-rows td {',
	'\tpadding: .5rem .6rem;',
	'\ttext-align: left;',
	'\tvertical-align: top;',
	'\tborder-bottom: 1px solid var(--border-color-low, #eee);',
	'}',
	'.fttr-page .fttr-rows th {',
	'\twidth: 12rem;',
	'\tfont-weight: 500;',
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'.fttr-page .fttr-rows tr:last-child th,',
	'.fttr-page .fttr-rows tr:last-child td { border-bottom: none; }',
	'.fttr-page .fttr-mono {',
	'\tfont-family: var(--font-mono, monospace);',
	'\tfont-size: .85em;',
	'\twhite-space: pre-wrap;',
	'\toverflow-wrap: anywhere;',
	'}',
	'.fttr-page .fttr-notes {',
	'\tmargin: .8rem 0 0;',
	'\tpadding-left: 1.2rem;',
	'\tfont-size: .85rem;',
	'\tline-height: 1.7;',
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'',
	'@media (max-width: 40rem) {',
	'\t.fttr-page .fttr-rows th { display: block; width: auto; padding-bottom: 0; border-bottom: none; }',
	'\t.fttr-page .fttr-rows td { display: block; padding-top: .15rem; }',
	'\t.fttr-page .fttr-rows tr { display: block; border-bottom: 1px solid var(--border-color-low, #eee); }',
	'\t.fttr-page .fttr-rows tr:last-child { border-bottom: none; }',
	'\t.fttr-page .fttr-actions .cbi-button { flex: 1 1 100%; }',
	'}'
].join('\n');

function badge(text, kind) {
	return E('span', { 'class': 'fttr-badge fttr-badge--' + kind }, [ text ]);
}

function hint(text) {
	return E('div', { 'class': 'fttr-hero__hint' }, [ text ]);
}

function rows(pairs) {
	return E('table', { 'class': 'fttr-rows' }, pairs.map(function(p) {
		return E('tr', {}, [
			E('th', {}, [ p[0] ]),
			E('td', {}, [ p[1] ])
		]);
	}));
}

function renderPage(data, handleMode) {
	var on = (data.mode === 'on');
	var drift = (data.reason === 'drift');
	var capable = (data.capable === true || data.capable === 1 || data.capable === '1');

	var hero = E('div', {
		'class': 'fttr-hero ' + (on ? 'fttr-hero--on' : 'fttr-hero--off') +
			(drift ? ' fttr-hero--warn' : '')
	}, [
		E('div', { 'style': 'flex:1 1 17rem;min-width:0' }, [
			E('div', { 'class': 'fttr-hero__label' }, [ _('Downstream FTTR') ]),
			E('div', { 'class': 'fttr-hero__value' }, [
				E('span', {}, [ on ? _('Enabled') : _('Disabled') ]),
				on ? badge(_('In effect'), 'on') : badge(_('Transmitter off'), 'plain'),
				drift ? badge(_('Not applied'), 'warn') : E('span', {})
			]),
			on
				? hint(_('The micro-OLT is transmitting downstream, so slave gateways can register and come online.'))
				: hint(_('The downstream GPON transmitter is off. All slave gateways stay disconnected until it is turned back on.'))
		])
	]);

	var btnOn = E('button', {
		'class': 'btn cbi-button cbi-button-apply',
		'disabled': (on || !capable) ? '' : null,
		'click': function(ev) { ev.preventDefault(); return handleMode('on'); }
	}, [ _('Turn on') ]);

	var btnOff = E('button', {
		'class': 'btn cbi-button cbi-button-reset',
		'disabled': (!on || !capable) ? '' : null,
		'click': function(ev) { ev.preventDefault(); return handleMode('off'); }
	}, [ _('Turn off') ]);

	var actions = E('div', { 'class': 'fttr-actions' }, [
		btnOn,
		btnOff,
		E('div', { 'class': 'fttr-actions__note' }, [
			capable
				? _('Takes effect immediately, no reboot. The setting is stored in /etc/config/fttr and survives reboots and upgrades.')
				: _('Unavailable') + ': ' + (ERROR[data.reason] || data.reason)
		])
	]);

	var diag = rows([
		[ _('Saved setting'), E('span', { 'class': 'fttr-mono' }, [
			'fttr.optical.downstream_tx_enabled=' + (data.uci_dtx ? '1' : '0')
		]) ],
		[ _('Daemon readback'), E('span', { 'class': 'fttr-mono' }, [
			(data.actual === '' || data.actual === undefined || data.actual === null)
				? _('unavailable')
				: 'downstream_tx_enabled: ' + data.actual
		]) ],
		[ _('Downstream netdev'), E('span', { 'class': 'fttr-mono' }, [
			'fttr0: ' + (data.fttr0 || _('absent'))
		]) ],
		[ _('ONU discovery'), E('span', { 'class': 'fttr-mono' }, [
			data.discovery === 'true' ? _('running') : (data.discovery === 'false' ? _('idle') : _('unknown'))
		]) ],
		[ _('PON MAC TX'), E('span', { 'class': 'fttr-mono' }, [
			data.pon_tx === 'true' ? 'on' : (data.pon_tx === 'false' ? 'off' : _('unknown'))
		]) ]
	]);

	var notes = E('ul', { 'class': 'fttr-notes' }, [
		E('li', {}, [ _('This switches the downstream GPON transmitter of the micro-OLT. It is the only runtime control the hardware offers; the FPGA keeps its bitstream loaded either way.') ]),
		E('li', {}, [ _('The daemon gates the PON MAC transmitter together with the downstream laser, so both show off. On a deployment with an upstream OLT, check that the uplink is not affected before leaving it off.') ]),
		E('li', {}, [ _('Turning it back on re-runs ONU discovery; slave gateways need roughly half a minute to register again.') ])
	]);

	return [
		hero,
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ _('Switch') ]),
			actions
		]),
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ _('Diagnostics') ]),
			diag
		]),
		E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ _('Notes') ]),
			notes
		])
	];
}

function renderError(err) {
	return E('div', { 'class': 'cbi-section' }, [
		E('div', { 'class': 'alert-message error' }, [
			ERROR[err] || (_('Request failed') + ': ' + err)
		])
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
				? renderPage(d, handleMode)
				: renderError(d && d.error ? d.error : 'unknown'));
		}

		function handleMode(mode) {
			Array.prototype.forEach.call(root.querySelectorAll('button'), function(b) {
				b.disabled = true;
			});
			ui.showModal(null, [
				E('p', { 'class': 'spinning' }, [ _('Applying…') ])
			]);
			return callSetMode(mode).then(function(res) {
				ui.hideModal();
				if (!res || !res.ok)
					throw new Error((res && res.error) || 'unknown');
				return callStatus();
			}).then(function(d) {
				paint(d);
				ui.addNotification(null, E('p', {}, [
					mode === 'on'
						? _('Downstream FTTR turned on.')
						: _('Downstream FTTR turned off.')
				]));
			}).catch(function(e) {
				ui.hideModal();
				ui.addNotification(null, E('p', {}, [
					ERROR[e.message] || (_('Request failed') + ': ' + e.message)
				]), 'danger');
				return callStatus().then(paint).catch(function() {
					Array.prototype.forEach.call(root.querySelectorAll('button'), function(b) {
						b.disabled = false;
					});
				});
			});
		}

		paint(data || {});

		return root;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
