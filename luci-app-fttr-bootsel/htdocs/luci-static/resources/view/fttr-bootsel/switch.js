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
	params: [ 'mode', 'force' ],
	expect: { }
});

var callRepair = rpc.declare({
	object: 'fttr-bootsel',
	method: 'repair',
	expect: { }
});

var callReboot = rpc.declare({
	object: 'system',
	method: 'reboot',
	expect: { }
});

var REASON = {
	'ok': null,
	'no-env': _('No ubootenv UBI volume was found, so there is nothing to read or write. Check that uboot-envtools is installed and that this board really keeps its environment in UBI.'),
	'env-single': _('Only one of the two ubootenv volumes exists. This U-Boot keeps a redundant pair (crc + flags + data), so a single-volume configuration would write an image the bootloader cannot validate.'),
	'env-invalid': _('The ubootenv volumes do not hold a valid environment yet: the bootloader has never saved one and falls back to its built-in defaults. Run saveenv once in the U-Boot console, then reload this page.'),
	'no-setenv': _('fw_setenv is missing. Install the uboot-envtools package.'),
	'unknown-script': _('boot_production does not look like the an758x default script, so it is not safe to modify automatically. Inspect it before switching.'),
	'conf-missing': _('The target configuration was not found inside the running FIT. Flashing an older image would make the bootloader fall back to Web recovery, so the switch was refused. Tick "force" only if you are sure the configuration exists.'),
	'write-failed': _('Writing the U-Boot environment failed. The previously valid copy was left untouched, so the boot configuration did not change.'),
	'repair-failed': _('Repairing boot_production failed.'),
	'invalid-mode': _('Invalid mode.'),
	'unknown-method': _('Unknown method.')
};

/* Presentation only. Scoped to .fttr-page so nothing else in the theme is
 * affected; colours come from the theme variables released by cascade.css,
 * with plain fallbacks for older themes. */
var CSS = [
	'.fttr-page { max-width: 58rem; }',
	'.fttr-page .cbi-map-descr { line-height: 1.65; }',
	'',
	/* section rhythm: the theme leaves .cbi-section unstyled */
	'.fttr-page .cbi-section { margin: 1.5rem 0 0; }',
	'.fttr-page .cbi-section > h3 {',
	'\tmargin: 0 0 .8rem;',
	'\tpadding: 0 0 .4rem;',
	'\tfont-size: 1.125rem;',
	'\tline-height: 1.6;',
	'\tborder-bottom: 1px solid var(--border-color-low, #eee);',
	'}',
	'',
	/* status card */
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
	'.fttr-page .fttr-state--on { border-left-color: var(--success-color-high, #00ac59); }',
	'.fttr-page .fttr-state--off { border-left-color: var(--border-color-high, #ccc); }',
	'.fttr-page .fttr-state--warn { border-left-color: var(--warn-color-high, #efbd0b); }',
	'.fttr-page .fttr-state--error { border-left-color: var(--error-color-high, #f62b12); }',
	'',
	'.fttr-page .fttr-hero__main { flex: 1 1 17rem; min-width: 0; }',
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
	'.fttr-page .fttr-badge--off {',
	'\tbackground: transparent;',
	'\tborder-color: var(--border-color-high, #ccc);',
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'',
	/* key facts */
	'.fttr-page .fttr-stats {',
	'\tflex: 1 1 21rem;',
	'\tdisplay: grid;',
	'\tgrid-template-columns: repeat(3, minmax(0, 1fr));',
	'\tgap: .5rem;',
	'\tmin-width: 0;',
	'}',
	'.fttr-page .fttr-stat {',
	'\tmin-width: 0;',
	'\tpadding: .45rem .55rem;',
	'\tborder: 1px solid var(--border-color-low, #eee);',
	'\tborder-radius: 3px;',
	'\tbackground: var(--background-color-high, #fff);',
	'}',
	'.fttr-page .fttr-stat__k {',
	'\tdisplay: block;',
	'\tmargin-bottom: .15rem;',
	'\tfont-size: .72rem;',
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'.fttr-page .fttr-stat__v {',
	'\tdisplay: block;',
	'\tfont-size: .82rem;',
	'\tfont-weight: 500;',
	'\tline-height: 1.45;',
	'\tword-break: break-word;',
	'}',
	'',
	'.fttr-page .fttr-alerts { display: flex; flex-direction: column; gap: .5rem; }',
	'.fttr-page .fttr-alerts:empty { display: none; }',
	'',
	/* "saved, reboot needed" notice: stays on the page after the modal closes */
	'.fttr-page .fttr-notice {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .6rem 1rem;',
	'\talign-items: center;',
	'\tjustify-content: space-between;',
	'\tpadding: .7rem .9rem;',
	'\tborder: 1px solid var(--border-color-low, #eee);',
	'\tborder-left: 3px solid var(--success-color-high, #00ac59);',
	'\tborder-radius: 3px;',
	'\tbackground: var(--background-color-high, #fff);',
	'}',
	'.fttr-page .fttr-notice--warn { border-left-color: var(--warn-color-high, #efbd0b); }',
	'.fttr-page .fttr-notice__text { flex: 1 1 18rem; min-width: 0; }',
	'.fttr-page .fttr-notice__text strong { font-size: .9rem; line-height: 1.5; }',
	'.fttr-page .fttr-notice__hint {',
	'\tmargin-top: .15rem;',
	'\tfont-size: .8rem;',
	'\tline-height: 1.5;',
	'\tcolor: var(--text-color-medium, #808080);',
	'}',
	'.fttr-page .fttr-notice__actions { flex: 0 0 auto; }',
	'',
	/* diagnostics list */
	'.fttr-page .fttr-kv {',
	'\tborder: 1px solid var(--border-color-low, #eee);',
	'\tborder-radius: 3px;',
	'\toverflow: hidden;',
	'}',
	'.fttr-page .fttr-kv__row {',
	'\tdisplay: grid;',
	'\tgrid-template-columns: minmax(8.5rem, 12rem) minmax(0, 1fr);',
	'\tgap: .2rem 1rem;',
	'\tpadding: .55rem .7rem;',
	'\tborder-bottom: 1px solid var(--border-color-low, #eee);',
	'}',
	'.fttr-page .fttr-kv__row:nth-child(odd) { background: var(--background-color-low, #f5f5f5); }',
	'.fttr-page .fttr-kv__row:last-child { border-bottom: 0; }',
	'.fttr-page .fttr-kv__k { font-size: .78rem; color: var(--text-color-medium, #808080); }',
	'.fttr-page .fttr-kv__v { min-width: 0; font-size: .82rem; word-break: break-word; }',
	'',
	'.fttr-page .fttr-code {',
	'\tdisplay: inline-block;',
	'\tmax-width: 100%;',
	'\tpadding: 0 4px;',
	'\tborder: 1px solid var(--border-color-low, #eee);',
	'\tborder-radius: 2px;',
	'\tbackground: var(--background-color-high, #fff);',
	'\tfont-family: var(--font-mono, ui-monospace, Menlo, Consolas, monospace);',
	'\tfont-size: .78rem;',
	'\tline-height: 1.6;',
	'\twhite-space: pre-wrap;',
	'\tword-break: break-all;',
	'}',
	'',
	'.fttr-page .fttr-select { width: 100%; max-width: 22rem; }',
	'.fttr-page .cbi-value-field { min-width: 0; }',
	'.fttr-page .fttr-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin: .25rem 0; }',
	'.fttr-page pre {',
	'\tmargin: .6rem 0 0;',
	'\tpadding: .65rem .75rem;',
	'\tborder: 1px solid var(--border-color-low, #eee);',
	'\tborder-radius: 3px;',
	'\tbackground: var(--background-color-low, #f5f5f5);',
	'\tfont-family: var(--font-mono, ui-monospace, Menlo, Consolas, monospace);',
	'\tfont-size: .78rem;',
	'\tline-height: 1.7;',
	/* pre-wrap so a long boot command cannot widen the whole page on mobile;
	 * min-content sizing ignores overflow, so overflow-x alone is not enough. */
	'\twhite-space: pre-wrap;',
	'\tword-break: break-word;',
	'\toverflow-wrap: anywhere;',
	'}',
	'',
	'@media (max-width: 40rem) {',
	'\t.fttr-page .fttr-hero { gap: .6rem 1rem; padding: .75rem .8rem; }',
	'\t.fttr-page .fttr-hero__value { font-size: 1.2rem; }',
	'\t.fttr-page .fttr-stats { grid-template-columns: 1fr; flex-basis: 100%; }',
	'\t.fttr-page .fttr-stat {',
	'\t\tdisplay: flex;',
	'\t\talign-items: baseline;',
	'\t\tjustify-content: space-between;',
	'\t\tgap: .75rem;',
	'\t\tpadding: .35rem .5rem;',
	'\t}',
	'\t.fttr-page .fttr-stat__k { margin-bottom: 0; }',
	'\t.fttr-page .fttr-stat__v { text-align: right; }',
	'\t.fttr-page .cbi-value { flex-direction: column; align-items: stretch; }',
	'\t.fttr-page .cbi-value label.cbi-value-title {',
	'\t\tflex: 0 0 auto;',
	'\t\tpadding-top: 0;',
	'\t\ttext-align: left;',
	'\t}',
	'\t.fttr-page .cbi-value-field { margin-left: 0; }',
	'\t.fttr-page .fttr-kv__row { grid-template-columns: 1fr; gap: .1rem; padding: .45rem .55rem; }',
	'\t.fttr-page .fttr-kv__k { font-size: .72rem; }',
	'\t.fttr-page .fttr-select { max-width: none; }',
	'\t.fttr-page .fttr-actions { flex-direction: column; }',
	'\t.fttr-page .fttr-actions .btn { width: 100%; }',
	'\t.fttr-page .fttr-notice__actions, .fttr-page .fttr-notice__actions .btn { width: 100%; }',
	'\t.fttr-page .fttr-notice__text { flex-basis: 100%; }',
	'}'
].join('\n');

function ensureStyle() {
	if (document.getElementById('fttr-app-style'))
		return;

	document.head.appendChild(E('style', { 'id': 'fttr-app-style' }, CSS));
}

function truthy(v) {
	return v === true || v === 1 || v === '1' || v === 'true';
}

function shortMode(mode) {
	if (mode === 'fttr')
		return _('Enabled');
	if (mode === 'nofttr')
		return _('Disabled');
	if (mode === 'other')
		return _('Not recognised');
	return _('Not set');
}

function scriptText(state) {
	if (state === 'stock')
		return _('stock (not patched yet)');
	if (state === 'patched')
		return _('patched (appends $fit_conf)');
	return _('unknown');
}

function code(v) {
	return E('code', { 'class': 'fttr-code' }, v);
}

function stat(k, v) {
	return E('div', { 'class': 'fttr-stat' }, [
		E('span', { 'class': 'fttr-stat__k' }, k),
		E('span', { 'class': 'fttr-stat__v' }, v)
	]);
}

function kv(k, v) {
	return E('div', { 'class': 'fttr-kv__row' }, [
		E('div', { 'class': 'fttr-kv__k' }, k),
		E('div', { 'class': 'fttr-kv__v' }, v)
	]);
}

return view.extend({
	load: function() {
		return callStatus();
	},

	/* Derived view state, shared by the hero, the alerts and the handlers. */
	statusView: function(st) {
		var known = (st && (st.mode_env === 'fttr' || st.mode_env === 'nofttr'));

		return {
			capable: !!truthy(st && st.capable),
			reason: (st && st.reason && st.reason !== 'ok') ? st.reason : null,
			known: !!known,
			/* st.pending compares mode_env against mode_running; when the
			 * environment cannot be read mode_env is "other" and that
			 * comparison is meaningless, so only surface "reboot to apply"
			 * for a recognised selection. */
			pending: !!truthy(st && st.pending) && !!known
		};
	},

	handleApply: function(sel, forceCb, btn) {
		var self = this;
		var mode = sel.value;
		var force = forceCb ? !!forceCb.checked : false;

		function done() {
			if (btn)
				btn.disabled = false;
		}

		if (btn)
			btn.disabled = true;

		return callSetMode(mode, force).then(function(res) {
			if (!res || !truthy(res.ok)) {
				var key = (res && res.error) || 'unknown-method';
				ui.addNotification(null, E('p', {}, REASON[key] || _('Switch failed: ') + key), 'danger');
				return;
			}

			var changed = truthy(res.changed);

			/* Re-read the status before saying anything about a reboot: the
			 * saved configuration may already be the running one, in which
			 * case asking for a reboot would be wrong. */
			return self.refresh(changed).then(function(v) {
				if (!changed) {
					ui.addNotification(null, E('p', {},
						_('The bootloader is already set to this configuration.')), 'info');
					return;
				}

				if (v.pending) {
					ui.addNotification(null, E('p', {},
						_('Saved. A reboot is required for the new configuration to take effect.')), 'warning');
					self.showRebootModal();
				}
				else {
					ui.addNotification(null, E('p', {},
						_('Saved. The running configuration already matches the selection.')), 'success');
				}
			});
		}).then(done, function(err) {
			done();
			ui.addNotification(null, E('p', {}, _('Switch failed: ') + String(err)), 'danger');
		});
	},

	handleRepair: function(btn) {
		var self = this;

		if (btn)
			btn.disabled = true;

		return callRepair().then(function(res) {
			if (btn)
				btn.disabled = false;

			if (!res || !truthy(res.ok)) {
				var key = (res && res.error) || 'repair-failed';
				ui.addNotification(null, E('p', {}, REASON[key] || key), 'danger');
				return;
			}
			ui.addNotification(null, E('p', {},
				_('boot_production now appends $fit_conf. Reload the page.')), 'info');
			return self.refresh(self._saved);
		}, function(err) {
			if (btn)
				btn.disabled = false;
			ui.addNotification(null, E('p', {}, _('Switch failed: ') + String(err)), 'danger');
		});
	},

	doReboot: function() {
		return callReboot().then(function() {
			ui.showModal(_('Rebooting'), [
				E('p', { 'class': 'spinning' }, _('Waiting for the device to reboot...'))
			]);
		}, function(err) {
			ui.addNotification(null, E('p', {}, _('Reboot request failed: ') + String(err)), 'danger');
		});
	},

	showRebootModal: function() {
		ui.showModal(_('Reboot required'), [
			E('p', {}, _('Saved. A reboot is required for the new configuration to take effect, because the FIT configuration is chosen by the bootloader before Linux starts.')),
			E('div', { 'class': 'right' }, [
				E('button', {
					'class': 'btn',
					'click': ui.hideModal
				}, _('Later')),
				' ',
				E('button', {
					'class': 'btn cbi-button-negative important',
					'click': ui.createHandlerFn(this, function() {
						ui.hideModal();
						return this.doReboot();
					})
				}, _('Reboot now'))
			])
		]);
	},

	renderSavedNotice: function(pending) {
		if (pending) {
			return E('div', { 'class': 'fttr-notice fttr-notice--warn' }, [
				E('div', { 'class': 'fttr-notice__text' }, [
					E('strong', {}, _('Saved. A reboot is required for the new configuration to take effect.')),
					E('div', { 'class': 'fttr-notice__hint' },
						_('The bootloader switches to the new FIT configuration on the next boot.'))
				]),
				E('div', { 'class': 'fttr-notice__actions' }, [
					E('button', {
						'class': 'btn cbi-button cbi-button-action',
						'click': ui.createHandlerFn(this, function() {
							return this.doReboot();
						})
					}, _('Reboot now'))
				])
			]);
		}

		return E('div', { 'class': 'fttr-notice' }, [
			E('div', { 'class': 'fttr-notice__text' }, [
				E('strong', {}, _('Saved. The running configuration already matches the selection.')),
				E('div', { 'class': 'fttr-notice__hint' }, _('No reboot is needed.'))
			])
		]);
	},

	renderNotices: function(saved) {
		var v = this.statusView(this._st);
		var out = [];

		if (v.reason)
			out.push(E('div', { 'class': 'alert-message danger' }, [ REASON[v.reason] || v.reason ]));
		if (v.pending)
			out.push(E('div', { 'class': 'alert-message warning' }, [
				_('A different configuration is selected in the bootloader than the one currently running. Reboot to apply it.')
			]));
		if (saved)
			out.push(this.renderSavedNotice(v.pending));

		return out;
	},

	/* Re-read the backend state and rebuild the parts of the page that depend
	 * on it, so the hero and the notices cannot disagree after a save. */
	refresh: function(saved) {
		var self = this;

		this._saved = !!saved;

		return callStatus().then(function(st) {
			self._st = st;
			dom.content(self._heroWrap, [ self.renderHero(st) ]);
			dom.content(self._noticeWrap, self.renderNotices(self._saved));
			return self.statusView(st);
		}, function() {
			return self.statusView(self._st);
		});
	},

	renderHero: function(st) {
		var v = this.statusView(st);
		var on = (st.mode_running === 'fttr');
		var off = (st.mode_running === 'nofttr');

		var stateClass = v.pending ? 'fttr-state--warn'
			: on ? 'fttr-state--on'
			: off ? 'fttr-state--off'
			: 'fttr-state--error';

		var badgeClass = v.pending ? 'fttr-badge fttr-badge--warn'
			: on ? 'fttr-badge fttr-badge--on'
			: 'fttr-badge fttr-badge--off';

		var hint;
		if (v.pending)
			hint = _('The bootloader is set to a different configuration. The running data path stays as it is until the next reboot.');
		else if (on)
			hint = _('NBQ1 is allocated and fttr0 exists. The FPGA and the downstream optical interface stay powered either way.');
		else
			hint = _('NBQ1 is not allocated and no fttr0 netdev is created. The FPGA and the downstream optical interface are still initialised by the bootloader.');

		var envText;
		if (v.known)
			envText = shortMode(st.mode_env);
		else if (v.reason === 'env-invalid')
			envText = _('Invalid environment');
		else if (v.reason === 'no-env' || v.reason === 'env-single')
			envText = _('Environment unreadable');
		else
			envText = shortMode(st.mode_env);

		return E('div', { 'class': 'fttr-hero ' + stateClass }, [
			E('div', { 'class': 'fttr-hero__main' }, [
				E('div', { 'class': 'fttr-hero__label' }, _('Downstream FTTR state')),
				E('div', { 'class': 'fttr-hero__value' }, [
					shortMode(st.mode_running),
					E('span', { 'class': badgeClass }, v.pending ? _('Reboot to apply') : _('In effect'))
				]),
				E('div', { 'class': 'fttr-hero__hint' }, hint)
			]),
			E('div', { 'class': 'fttr-stats' }, [
				stat(_('Running configuration'), shortMode(st.mode_running)),
				stat(_('Bootloader selection'), envText),
				stat(_('fttr0 interface'), truthy(st.fttr0) ? _('present') : _('absent'))
			])
		]);
	},

	render: function(st) {
		ensureStyle();

		if (!st)
			st = { capable: false, reason: 'no-env' };

		this._st = st;
		this._saved = false;

		var v = this.statusView(st);
		var curMode = v.known ? st.mode_env : 'fttr';

		var sel = E('select', {
			'id': 'fttr-mode',
			'class': 'cbi-input-select fttr-select',
			'disabled': v.capable ? null : 'disabled'
		}, [
			E('option', { 'value': 'fttr' }, _('Enabled - boot config-1')),
			E('option', { 'value': 'nofttr' }, _('Disabled - boot the no-FTTR configuration'))
		]);
		sel.value = curMode;

		var forceCb = E('input', {
			'type': 'checkbox',
			'id': 'fttr-force',
			'disabled': v.capable ? null : 'disabled'
		});

		var self = this;
		var saveBtn = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'disabled': v.capable ? null : 'disabled',
			'click': ui.createHandlerFn(this, function() {
				return self.handleApply(sel, forceCb, saveBtn);
			})
		}, _('Save configuration'));

		var repairBtn = (st.script_state === 'stock') ? E('button', {
			'class': 'btn cbi-button',
			'click': ui.createHandlerFn(this, function() {
				return self.handleRepair(repairBtn);
			})
		}, _('Repair boot script')) : '';

		this._heroWrap = E('div', { 'class': 'fttr-hero-slot' }, [ this.renderHero(st) ]);
		this._noticeWrap = E('div', { 'class': 'fttr-alerts' }, this.renderNotices(false));

		return E('div', { 'class': 'fttr-page cbi-map' }, [
			E('h2', {}, _('FTTR status')),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('Selects which FIT configuration the bootloader boots.'),
				' ',
				_('Two configurations are shipped in the same FIT: config-1 with the downstream FTTR port (NBQ1, fttr0, USB HSGMII to the FMCS FPGA), and one without it.'),
				E('br'),
				E('strong', {}, _('Note: this only changes the Linux-side data path. The FPGA and the downstream optical interface are initialised by the bootloader and cannot be powered off from here.'))
			]),

			this._heroWrap,
			this._noticeWrap,

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Switch configuration')),
				E('div', { 'class': 'cbi-section-node' }, [
					E('div', { 'class': 'cbi-value' }, [
						E('label', { 'class': 'cbi-value-title', 'for': 'fttr-mode' }, _('Configuration')),
						E('div', { 'class': 'cbi-value-field' }, [
							sel,
							E('div', { 'class': 'cbi-value-description' }, [
								v.capable
									? _('Saved to the bootloader environment and applied on the next reboot.')
									: _('Switching is unavailable. See the message above for the reason.')
							])
						])
					]),
					E('div', { 'class': 'cbi-value' }, [
						E('label', { 'class': 'cbi-value-title', 'for': 'fttr-force' }, _('Force')),
						E('div', { 'class': 'cbi-value-field' }, [
							E('label', {}, [
								forceCb, ' ',
								_('Skip the check that the configuration exists in the FIT')
							])
						])
					]),
					E('div', { 'class': 'fttr-actions' }, [
						saveBtn,
						repairBtn
					])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('Diagnostics')),
				E('div', { 'class': 'cbi-section-node' }, [
					E('div', { 'class': 'fttr-kv' }, [
						kv(_('fit_conf variable'), code(st.fit_conf || _('(empty)'))),
						kv(_('boot_production'), code(st.boot_production || _('(unreadable)'))),
						kv(_('boot script'), scriptText(st.script_state)),
						kv(_('env volumes'), code(st.volumes || _('(none found)'))),
						kv(_('env size'), code(st.env_size || _('(unknown)'))),
						kv(_('env config file'), code(st.env_conf || _('(none)')))
					])
				])
			]),

			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, _('How the switch works')),
				E('div', { 'class': 'cbi-section-node' }, [
					E('p', {}, _('The stock an758x boot script runs `bootm $loadaddr`, which always uses the FIT default configuration. This page appends $fit_conf to that command once, and afterwards only rewrites the variable:')),
					E('pre', {}, 'boot_production=led $bootled_status on ; run ubi_read_production && bootm $loadaddr$fit_conf\nfit_conf=#config-1\nfit_conf=#an7581-h3c-hm2004-du-nofttr'),
					E('p', {}, _('The environment lives in a redundant pair of UBI volumes (ubootenv and ubootenv2) with a crc and a flags byte per copy; fw_setenv writes the inactive copy and bumps its flags, so an interrupted write can never leave the board without a valid environment.'))
				])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
