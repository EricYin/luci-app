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

var callEnvExport = rpc.declare({
	object: 'fttr-bootsel',
	method: 'env_export',
	expect: { }
});

var callEnvBegin = rpc.declare({
	object: 'fttr-bootsel',
	method: 'env_upload_begin',
	expect: { }
});

var callEnvChunk = rpc.declare({
	object: 'fttr-bootsel',
	method: 'env_upload_chunk',
	params: [ 'data' ],
	expect: { }
});

var callEnvCommit = rpc.declare({
	object: 'fttr-bootsel',
	method: 'env_upload_commit',
	params: [ 'format', 'dryrun' ],
	expect: { }
});

var callReboot = rpc.declare({
	object: 'system',
	method: 'reboot',
	expect: { }
});

/* A raw image is 127 KiB, more than one ubus message should carry, so the
 * payload goes up in slices that are a multiple of four base64 characters. */
var CHUNK = 24576;

var ERROR = {
	'volumes-missing': _('The ubootenv / ubootenv2 UBI volumes are missing, so there is nowhere to store the selection.'),
	'env-tools-missing': _('uboot-envtools is not installed, so the environment cannot be read or written.'),
	'volume-set-missing': _('The fit UBI volume is missing.'),
	'boot-var-missing': _('The boot script reads neither $fit_conf nor $bootconf, so there is no variable to switch.'),
	'conf-missing': _('One of the two FIT configurations was not found in the running FIT. Writing a selection that does not exist would leave the board at the bootloader prompt, so it was refused.'),
	'write-failed': _('Writing the U-Boot environment failed. The previously stored copy is still valid, so the board keeps booting the way it does now.'),
	'verify-failed': _('The environment was written but does not read back as expected; nothing else was changed.'),
	'invalid-mode': _('Invalid mode.'),
	'unknown-method': _('Unknown method.'),
	'upload-unsupported': _('This build cannot move the environment: uboot-envtools or a base64 decoder is missing.'),
	'no-decoder': _('No base64 decoder (base64 or openssl) on the device.'),
	'empty-upload': _('The uploaded file is empty.'),
	'upload-not-started': _('No upload in progress; select a file again.'),
	'upload-too-large': _('The uploaded file is larger than this environment can hold.'),
	'size-mismatch': _('A whole-image upload must be exactly the environment size; this one is not.'),
	'image-unbootable': _('The image carries no boot command. Writing it would leave the board at the U-Boot prompt, so it was refused.'),
	'text-too-large': _('The text is larger than the environment.'),
	'no-variables': _('No name=value line was found in the file.'),
	'unbootable': _('The file would delete the boot chain, so it was refused.'),
	'env-invalid-partial': _('The stored environment does not check out, so only a complete set (with bootcmd and boot_production) can be written.'),
	'env-unreadable': _('The environment could not be read.'),
	'serial-wrap': _('The copy was written but its serial is not higher than the other copy, so U-Boot still prefers the old one.'),
	'ubiupdatevol-missing': _('ubiupdatevol is not installed, so a whole image cannot be written.'),
	'tmp-failed': _('Could not write to /tmp.'),
	'ubus-error': _('The request did not reach the device.')
};

/* Presentation only, scoped to .fttr-page.  Everything is expressed with the
 * theme tokens so the page follows light and dark mode without a second
 * palette; the few tints mix those tokens instead of hardcoding colours. */
var CSS = [
	'.fttr-page { width: 100%; }',
	'.fttr-page .fttr-section {',
	'\tmargin: 1.5rem 0 0;',
	'\tpadding: 0;',
	'\tfont-size: 1.05rem;',
	'\tfont-weight: 600;',
	'\tline-height: 1.4;',
	'\tcolor: var(--text-strong);',
	'\tbackground: none;',
	'\tborder-radius: 0;',
	'\t}',
	'.fttr-page .fttr-section:first-child { margin-top: 0; }',
	'',
	'.fttr-page .fttr-card {',
	'\tpadding: 1rem 1.15rem;',
	'\tborder: 1px solid var(--border-subtle);',
	'\tborder-radius: 12px;',
	'\tbackground: var(--surface-color);',
	'}',
	'',
	'.fttr-page .fttr-hero {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: 1rem 1.5rem;',
	'\talign-items: center;',
	'\tjustify-content: space-between;',
	'}',
	'.fttr-page .fttr-hero__main { flex: 1 1 17rem; min-width: 0; }',
	'.fttr-page .fttr-hero__label {',
	'\tfont-size: .8rem;',
	'\tcolor: var(--muted-text);',
	'}',
	'.fttr-page .fttr-hero__value {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\talign-items: center;',
	'\tgap: .55rem;',
	'\tmargin: .1rem 0 .45rem;',
	'\tfont-size: 1.5rem;',
	'\tfont-weight: 700;',
	'\tline-height: 1.35;',
	'\tcolor: var(--text-strong);',
	'}',
	'.fttr-page .fttr-hero__hint {',
	'\tfont-size: .85rem;',
	'\tline-height: 1.65;',
	'\tcolor: var(--muted-text);',
	'\tmax-width: 36rem;',
	'}',
	'',
	'.fttr-page .fttr-stats {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .55rem;',
	'}',
	'.fttr-page .fttr-stat {',
	'\tmin-width: 7.4rem;',
	'\tmax-width: 11rem;',
	'\tpadding: .55rem .75rem .6rem;',
	'\tborder: 1px solid var(--border-color);',
	'\tborder-radius: 9px;',
	'\tbackground: var(--surface-muted);',
	'}',
	'.fttr-page .fttr-stat__label {',
	'\tfont-size: .72rem;',
	'\tline-height: 1.5;',
	'\tcolor: var(--muted-text);',
	'}',
	'.fttr-page .fttr-stat__value {',
	'\tmargin-top: .15rem;',
	'\tfont-size: .9rem;',
	'\tline-height: 1.5;',
	'\tcolor: var(--text-color);',
	'\toverflow: hidden;',
	'\ttext-overflow: ellipsis;',
	'\twhite-space: nowrap;',
	'}',
	'.fttr-page .fttr-stat__value--mono {',
	'\tfont-family: var(--font-mono, monospace);',
	'\tfont-size: .85rem;',
	'}',
	'',
	'.fttr-page .fttr-pill {',
	'\tdisplay: inline-block;',
	'\tpadding: 1px 9px;',
	'\tborder-radius: 999px;',
	'\tfont-size: .74rem;',
	'\tfont-weight: 600;',
	'\tline-height: 1.7;',
	'\twhite-space: nowrap;',
	'\tbackground: rgba(45, 206, 137, .15);',
	'\tcolor: var(--success);',
	'\tbackground: color-mix(in srgb, var(--success) 15%, transparent);',
	'\tcolor: color-mix(in srgb, var(--success) 55%, var(--text-strong));',
	'}',
	'.fttr-page .fttr-pill--warn {',
	'\tbackground: rgba(251, 99, 64, .14);',
	'\tcolor: var(--warning);',
	'\tbackground: color-mix(in srgb, var(--warning) 14%, transparent);',
	'\tcolor: color-mix(in srgb, var(--warning) 70%, var(--text-strong));',
	'}',
	'.fttr-page .fttr-pill--plain {',
	'\tbackground: transparent;',
	'\tborder: 1px solid var(--border-subtle);',
	'\tcolor: var(--muted-text);',
	'}',
	'',
	'.fttr-page .fttr-notice {',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .6rem 1rem;',
	'\talign-items: center;',
	'\tjustify-content: space-between;',
	'\tmargin: .9rem 0 0;',
	'\tpadding: .7rem .9rem;',
	'\tborder: 1px solid rgba(251, 99, 64, .3);',
	'\tborder-left-width: 3px;',
	'\tborder-radius: 10px;',
	'\tbackground: rgba(251, 99, 64, .08);',
	'\tborder-color: color-mix(in srgb, var(--warning) 32%, transparent);',
	'\tbackground: color-mix(in srgb, var(--warning) 9%, transparent);',
	'}',
	'.fttr-page .fttr-notice__text {',
	'\tflex: 1 1 16rem;',
	'\tfont-size: .87rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--text-color);',
	'}',
	'.fttr-page .fttr-notice .cbi-button { margin: 0; }',
	'',
	'.fttr-page .fttr-alert {',
	'\tmargin: 0 0 .9rem;',
	'\tpadding: .6rem .8rem;',
	'\tborder: 1px solid var(--border-subtle);',
	'\tborder-left: 3px solid var(--warning);',
	'\tborder-radius: 8px;',
	'\tbackground: var(--surface-muted);',
	'\tfont-size: .85rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--text-color);',
	'}',
	'',
	'.fttr-page .fttr-form {',
	'\tdisplay: grid;',
	'\tgrid-template-columns: 5.5rem minmax(0, 1fr);',
	'\tgap: .85rem 1rem;',
	'\talign-items: start;',
	'}',
	'.fttr-page .fttr-form__label {',
	'\tpadding-top: .45rem;',
	'\tfont-size: .87rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--muted-text);',
	'\ttext-align: right;',
	'}',
	'.fttr-page .fttr-form__control { min-width: 0; }',
	'.fttr-page .fttr-form__control .cbi-input-select {',
	'\twidth: 100%;',
	'\tmax-width: 30rem;',
	'\tbox-sizing: border-box;',
	'}',
	'.fttr-page .fttr-form__hint {',
	'\tmargin-top: .4rem;',
	'\tfont-size: .8rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--muted-text);',
	'}',
	'.fttr-page .fttr-check {',
	'\tdisplay: inline-flex;',
	'\tflex-wrap: wrap;',
	'\talign-items: center;',
	'\tgap: .5rem;',
	'\tpadding-top: .35rem;',
	'\tfont-size: .85rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--text-color);',
	'\tcursor: pointer;',
	'}',
	'.fttr-page .fttr-form__actions {',
	'\tgrid-column: 2 / 3;',
	'\tdisplay: flex;',
	'\tflex-wrap: wrap;',
	'\tgap: .6rem;',
	'\talign-items: center;',
	'\tmargin-top: .35rem;',
	'}',
	'.fttr-page .fttr-form__actions .cbi-button { margin: 0; }',
	'.fttr-page .fttr-file { font-size: .85rem; max-width: 100%; }',
	'.fttr-page .fttr-report:empty { display: none; }',
	'.fttr-page .fttr-report { margin-top: .9rem; }',
	'.fttr-page .fttr-progress {',
	'\tfont-size: .82rem;',
	'\tline-height: 1.6;',
	'\tcolor: var(--muted-text);',
	'}',
	'',
	'.fttr-page .fttr-table {',
	'\twidth: 100%;',
	'\tborder-collapse: collapse;',
	'\tfont-size: .85rem;',
	'}',
	'.fttr-page .fttr-table th,',
	'.fttr-page .fttr-table td {',
	'\tpadding: .62rem 1.15rem;',
	'\tline-height: 1.6;',
	'\ttext-align: left;',
	'\tvertical-align: top;',
	'\tborder-top: 1px solid var(--separator-color);',
	'\tborder-top-color: color-mix(in srgb, var(--border-subtle) 80%, transparent);',
	'}',
	'.fttr-page .fttr-table tr:first-child th,',
	'.fttr-page .fttr-table tr:first-child td { border-top: none; }',
	'.fttr-page .fttr-table th {',
	'\twidth: 9.5rem;',
	'\tfont-weight: 400;',
	'\tcolor: var(--muted-text);',
	'\twhite-space: nowrap;',
	'}',
	'.fttr-page .fttr-table td { color: var(--text-color); }',
	'.fttr-page .fttr-mono {',
	'\tfont-family: var(--font-mono, monospace);',
	'\tfont-size: .86em;',
	'\tword-break: break-all;',
	'\twhite-space: pre-wrap;',
	'}',
	'.fttr-page .fttr-card--flush { padding: 0; overflow: hidden; }',
	'',
	'.fttr-page .fttr-notes {',
	'\tmargin: 0;',
	'\tpadding-left: 1.1rem;',
	'\tfont-size: .84rem;',
	'\tline-height: 1.75;',
	'\tcolor: var(--muted-text);',
	'}',
	'.fttr-page .fttr-notes li + li { margin-top: .3rem; }',
	'',
	'@media (max-width: 48rem) {',
	'\t.fttr-page .fttr-form { grid-template-columns: minmax(0, 1fr); gap: .45rem; }',
	'\t.fttr-page .fttr-form__label { padding-top: 0; text-align: left; }',
	'\t.fttr-page .fttr-form__actions { padding-left: 0; margin-top: .2rem; }',
	'\t.fttr-page .fttr-stat { flex: 1 1 8rem; max-width: none; }',
	'\t.fttr-page .fttr-table th, .fttr-page .fttr-table td { padding: .55rem .9rem; }',
	'\t.fttr-page .fttr-table th {',
	'\t\tdisplay: block;',
	'\t\twidth: auto;',
	'\t\tpadding-bottom: .1rem;',
	'\t\tborder-top: none;',
	'\t}',
	'\t.fttr-page .fttr-table td { display: block; padding-top: .1rem; }',
	'\t.fttr-page .fttr-table tr { display: block; border-top: 1px solid var(--separator-color); }',
	'\t.fttr-page .fttr-table tr:first-child { border-top: none; }',
	'}'
].join('\n');

function pill(text, kind) {
	return E('span', { 'class': 'fttr-pill' + (kind ? ' fttr-pill--' + kind : '') }, [ text ]);
}

function mono(text) {
	return E('span', { 'class': 'fttr-mono' }, [ text ]);
}

function stat(label, value, monoValue) {
	return E('div', { 'class': 'fttr-stat' }, [
		E('div', { 'class': 'fttr-stat__label' }, [ label ]),
		E('div', { 'class': 'fttr-stat__value' + (monoValue ? ' fttr-stat__value--mono' : '') }, [ value ])
	]);
}

function table(rows) {
	return E('table', { 'class': 'fttr-table' }, rows.map(function(row) {
		return E('tr', {}, [ E('th', {}, [ row[0] ]), E('td', {}, [ row[1] ]) ]);
	}));
}

function confName(conf) {
	return (conf || '').replace(/^#/, '');
}

function truthy(v) {
	return v === true || v === 1 || v === '1';
}

function fileToBase64(file) {
	return new Promise(function(resolve, reject) {
		var reader = new FileReader();
		reader.onload = function() {
			var s = String(reader.result || '');
			var i = s.indexOf(',');
			resolve({ b64: i >= 0 ? s.substring(i + 1) : s, size: file.size, name: file.name });
		};
		reader.onerror = function() { reject(new Error('read-failed')); };
		reader.readAsDataURL(file);
	});
}

function renderPage(data, handlers, env) {
	var on = (data.variant === 'fttr');
	var off = (data.variant === 'no-fttr');
	var ready = truthy(data.ready);
	var applied = truthy(data.applied);
	var pending = (data.selected === 'on' || data.selected === 'off') && !applied;

	var selectedWord = { 'on': _('Port enabled'), 'off': _('Port disabled') }[data.selected] || _('Unknown');
	var interfaceWord = on ? _('Interface present') : (off ? _('Interface absent') : _('Unknown'));

	var hero = E('div', { 'class': 'fttr-card fttr-hero' }, [
		E('div', { 'class': 'fttr-hero__main' }, [
			E('div', { 'class': 'fttr-hero__label' }, [ _('Downstream FTTR status') ]),
			E('div', { 'class': 'fttr-hero__value' }, [
				E('span', {}, [ on ? _('Port enabled') : (off ? _('Port disabled') : _('Unknown')) ]),
				pending ? pill(_('Takes effect after reboot'), 'warn')
					: (ready && applied ? pill(_('In effect')) : pill(_('Unavailable'), 'plain'))
			]),
			E('div', { 'class': 'fttr-hero__hint' }, [
				on
					? _('The device tree describes the downstream port, so the kernel created fttr0. The FPGA and the downstream laser stay powered either way.')
					: _('The device tree has no downstream port, so there is no fttr0 at all. The FPGA and the downstream laser stay powered either way.')
			])
		]),
		E('div', { 'class': 'fttr-stats' }, [
			stat(_('Running configuration'), (data.bootconf || _('Unknown')), true),
			stat(_('Bootloader selection'), selectedWord),
			stat(_('fttr0 interface'), interfaceWord)
		])
	]);

	var parts = [ hero ];

	if (pending) {
		parts.push(E('div', { 'class': 'fttr-notice' }, [
			E('div', { 'class': 'fttr-notice__text' }, [
				_('Saved. The new configuration becomes active after a reboot.')
			]),
			E('button', {
				'class': 'btn cbi-button cbi-button-apply',
				'click': function(ev) { ev.preventDefault(); return handlers.reboot(); }
			}, [ _('Reboot now') ])
		]));
	}

	var force = E('input', { 'type': 'checkbox', 'id': 'fttr-force' });
	var select = E('select', { 'class': 'cbi-input-select', 'id': 'fttr-conf' }, [
		E('option', { 'value': 'on' }, [ _('Turn on (boot %s)').format(confName(data.conf_on)) ]),
		E('option', { 'value': 'off' }, [ _('Turn off (boot %s)').format(confName(data.conf_off)) ])
	]);
	select.value = (data.selected === 'on' || data.selected === 'off') ? data.selected : 'on';

	var save = E('button', {
		'class': 'btn cbi-button cbi-button-apply',
		'click': function(ev) {
			ev.preventDefault();
			return handlers.save(select.value, force.checked);
		}
	}, [ _('Save configuration') ]);

	function refresh() {
		var canForce = (data.reason === 'conf-missing');
		var writable = ready || (canForce && force.checked);
		save.disabled = !writable || (select.value === data.selected);
		force.disabled = !canForce;
	}

	select.addEventListener('change', refresh);
	force.addEventListener('change', refresh);

	var formCard = E('div', { 'class': 'fttr-card' }, [
		(!ready && data.reason && ERROR[data.reason])
			? E('div', { 'class': 'fttr-alert' }, [ ERROR[data.reason] ]) : '',
		E('div', { 'class': 'fttr-form' }, [
			E('label', { 'class': 'fttr-form__label', 'for': 'fttr-conf' }, [ _('Configuration') ]),
			E('div', { 'class': 'fttr-form__control' }, [
				select,
				(!ready && data.reason)
					? E('div', { 'class': 'fttr-form__hint' }, [ _('Cannot switch right now, see the message above.') ])
					: (data.selected === 'unknown'
						? E('div', { 'class': 'fttr-form__hint' }, [ _('The selection in the U-Boot environment is neither configuration; pick one below.') ])
						: (applied
							? E('div', { 'class': 'fttr-form__hint' }, [ _('The configuration in effect already matches the selection.') ])
							: E('div', { 'class': 'fttr-form__hint' }, [ _('The bootloader will use the selected configuration on the next boot.') ])))
			]),
			E('label', { 'class': 'fttr-form__label', 'for': 'fttr-force' }, [ _('Force') ]),
			E('div', { 'class': 'fttr-form__control' }, [
				E('label', { 'class': 'fttr-check', 'for': 'fttr-force' }, [
					force,
					E('span', {}, [ _('Skip the check that the target configuration exists in the FIT') ])
				])
			]),
			E('div', { 'class': 'fttr-form__actions' }, [ save ])
		])
	]);

	parts.push(E('h3', { 'class': 'fttr-section' }, [ _('Switch configuration') ]), formCard);

	/* --- environment backup / restore ------------------------------------ */

	var envWritable = truthy(data.can_upload);
	var envRaw = truthy(data.can_raw);

	var fmt = E('select', { 'class': 'cbi-input-select', 'id': 'fttr-envfmt' }, [
		E('option', { 'value': 'auto' }, [ _('Auto-detect from the size') ]),
		E('option', { 'value': 'text' }, [ _('Text, name=value per line') ]),
		E('option', { 'value': 'raw' }, [
			_('Whole image, %s bytes').format(data.env_size)
		])
	]);
	fmt.value = env.format || 'auto';
	if (!envRaw) {
		var rawOpt = fmt.querySelector('option[value="raw"]');
		if (rawOpt) rawOpt.disabled = true;
	}

	var checkBtn = E('button', {
		'class': 'btn cbi-button',
		'click': function(ev) { ev.preventDefault(); return handlers.envCheck(); }
	}, [ _('Check file') ]);
	checkBtn.disabled = !envWritable || !env.file;

	var writeBtn = E('button', {
		'class': 'btn cbi-button cbi-button-apply',
		'click': function(ev) { ev.preventDefault(); return handlers.envWrite(); }
	}, [ _('Write to the environment') ]);
	writeBtn.disabled = !envWritable || !env.checked || env.busy;

	var report = E('div', { 'class': 'fttr-report' });

	function paintReport() {
		if (env.busy) {
			dom.content(report, E('div', { 'class': 'fttr-progress' }, [ env.progress || _('Working…') ]));
			return;
		}

		var r = env.report;
		if (!r) {
			dom.content(report, '');
			return;
		}

		if (!truthy(r.ok)) {
			dom.content(report, E('div', { 'class': 'fttr-alert' }, [
				(ERROR[r.error] || (_('Refused') + ': ' + r.error)) +
					(r.detail ? ' — ' + r.detail : '')
			]));
			return;
		}

		var rows = [
			[ _('File'), mono(_('%s (%s bytes)').format(env.name, env.size)) ],
			[ _('Detected as'), r.format === 'raw' ? _('Whole image') : _('Text, name=value per line') ],
			[ _('Variables'), String(r.vars) + (r.added ? '  ' + _('(+%d new)').format(r.added) : '') ],
			[ _('Would go to'), mono(r.volume + '   ' + _('serial %s').format(r.serial)) ],
			[ _('bootcmd'), mono(r.bootcmd || _('(empty)')) ],
			[ _('boot_production'), mono(r.boot_production || _('(empty)')) ]
		];

		var warnings = (r.warnings || []).filter(function(w) { return typeof w === 'string' && w.length; });
		if (warnings.length) {
			rows.push([ _('Warnings'), E('div', {}, warnings.map(function(w) {
				return E('div', { 'class': 'fttr-form__hint' }, [ w ]);
			})) ]);
		}

		dom.content(report, [
			E('div', { 'class': 'fttr-form__hint' }, [
				_('Nothing has been written yet. The check only parses the file.')
			]),
			table(rows)
		]);
	}

	var downloadBtn = E('button', {
		'class': 'btn cbi-button',
		'click': function(ev) { ev.preventDefault(); return handlers.envDownload(); }
	}, [ _('Download current environment') ]);
	downloadBtn.disabled = !envWritable;

	var input = env.input;
	input.classList.add('fttr-file');

	var envCard = E('div', { 'class': 'fttr-card' }, [
		!envWritable
			? E('div', { 'class': 'fttr-alert' }, [ ERROR['upload-unsupported'] ])
			: E('div', { 'class': 'fttr-form__hint', 'style': 'margin:0 0 .9rem' }, [
				_('The environment is what U-Boot reads before it boots: bootcmd, the boot chain and, on this board, the variable that picks the FIT configuration. Download it, change it in an editor, upload it back.')
			]),
		E('div', { 'class': 'fttr-form' }, [
			E('label', { 'class': 'fttr-form__label' }, [ _('Backup') ]),
			E('div', { 'class': 'fttr-form__control' }, [
				downloadBtn,
				E('div', { 'class': 'fttr-form__hint' }, [
					_('Saved as name=value text. Keep a copy before you upload anything.')
				])
			]),
			E('label', { 'class': 'fttr-form__label', 'for': 'fttr-envfile' }, [ _('File') ]),
			E('div', { 'class': 'fttr-form__control' }, [
				input,
				E('div', { 'class': 'fttr-form__hint' }, [
					_('A text file with one name=value per line, or a whole %s-byte image.').format(data.env_size)
				])
			]),
			E('label', { 'class': 'fttr-form__label', 'for': 'fttr-envfmt' }, [ _('Format') ]),
			E('div', { 'class': 'fttr-form__control' }, [
				fmt,
				E('div', { 'class': 'fttr-form__hint' }, [
					_('Text is merged into the stored copy: variables you leave out stay as they are. An image replaces the copy as a whole.')
				])
			]),
			E('div', { 'class': 'fttr-form__actions' }, [ checkBtn, writeBtn ])
		]),
		report
	]);

	/* The <input type="file"> node is reused across repaints, so its change
	 * handler lives in render() and only reads env from here. */
	fmt.addEventListener('change', function() {
		env.format = fmt.value;
		env.checked = false;
		env.report = null;
		paintReport();
		writeBtn.disabled = true;
	});

	paintReport();

	parts.push(
		E('h3', { 'class': 'fttr-section' }, [ _('Environment variables') ]),
		envCard
	);

	/* --- diagnostics ------------------------------------------------------ */

	var envLabel = {
		'ok': _('valid, in use'),
		'default': _('bad CRC: U-Boot is using the environment built into it'),
		'missing': _('volumes not found'),
		'missing-tools': _('uboot-envtools is not installed')
	}[data.env] || data.env;

	parts.push(
		E('h3', { 'class': 'fttr-section' }, [ _('Boot diagnostics') ]),
		E('div', { 'class': 'fttr-card fttr-card--flush' }, [
			table([
				[ _('Device tree in use'), mono((data.variant || '?') + '  (' + (data.bootconf || _('(unreported)')) + ')') ],
				[ _('Selection for next boot'), mono((data.envvar || 'fit_conf') + '=' + (data.fit_conf || _('(empty)')) + (data.wired ? '' : '  [' + _('boot script not wired') + ']')) ],
				[ _('Environment volumes'), mono(data.volumes + '  ' + data.env_size + ' B each') ],
				[ _('Copy serials'), mono((data.serials || '?') + '   ' + _('(ubootenv / ubootenv2)')) ],
				[ _('Environment state'), mono(envLabel) ],
				[ _('Configurations in the FIT'), mono(data.conf_on + ' / ' + data.conf_off) ]
			])
		])
	);

	parts.push(
		E('h3', { 'class': 'fttr-section' }, [ _('About this switch') ]),
		E('div', { 'class': 'fttr-card' }, [
			E('ul', { 'class': 'fttr-notes' }, [
				E('li', {}, [ _('Both configurations are packed into the same FIT and share one kernel and one rootfs; only the device tree differs.') ]),
				E('li', {}, [ _('The switch changes one variable in the U-Boot environment, which is read at boot time, so a reboot is required. Nothing is written to the FIT itself.') ]),
				E('li', {}, [ _('The write goes through fw_setenv, the same code U-Boot\'s saveenv uses: only the selected variable changes, and it lands in the spare copy, so the previous one stays as a fallback.') ]),
				E('li', {}, [ _('Uploads never touch the copy that is in use: they replace the spare one, bump its serial and read it back, and put the old content back if that fails.') ]),
				E('li', {}, [ _('A text upload is merged, so it can change a single variable. A whole image replaces everything, including ethaddr and other board data, which is why it is worth thinking twice before restoring an image from another machine.') ]),
				E('li', {}, [ _('The FIT volume is mapped read-only while the system runs (it carries the running rootfs), so the configuration cannot be changed in place from Linux.') ]),
				E('li', {}, [ _('If the stored environment does not check out, U-Boot falls back to the one built into it, so a failed write can only mean that the switch did not happen.') ])
			])
		])
	);

	refresh();

	return parts;
}

function renderError(err) {
	return E('div', { 'class': 'fttr-card' }, [
		E('div', { 'class': 'fttr-alert' }, [ ERROR[err] || (_('Request failed') + ': ' + err) ])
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

		/* Kept outside the render tree so the chosen file survives a repaint. */
		var env = {
			file: null,
			b64: '',
			name: '',
			size: 0,
			format: 'auto',
			report: null,
			checked: false,
			busy: false,
			progress: '',
			input: E('input', { 'type': 'file', 'id': 'fttr-envfile',
				'accept': '.txt,.env,.img,.bin,text/plain,application/octet-stream' })
		};

		var current = data;

		function paint(d) {
			if (d) current = d;
			dom.content(root, (d && d.ok)
				? renderPage(d, handlers, env)
				: renderError(d && d.error ? d.error : 'unknown'));
		}

		/* begin -> chunk... -> commit, because a raw image does not fit in one
		 * ubus message. */
		function transfer(format, dryrun) {
			var total = Math.max(1, Math.ceil(env.b64.length / CHUNK));
			var sent = 0;

			env.busy = true;
			env.progress = _('Uploading…');
			paintReportSafely();

			return callEnvBegin().then(function(res) {
				if (!res || !res.ok)
					throw new Error((res && res.error) || 'ubus-error');

				function step() {
					if (sent >= total)
						return Promise.resolve();
					var part = env.b64.substring(sent * CHUNK, (sent + 1) * CHUNK);
					sent++;
					env.progress = _('Uploading… %d/%d').format(sent, total);
					paintReportSafely();
					return callEnvChunk(part).then(function(r) {
						if (!r || !r.ok)
							throw new Error((r && r.error) || 'ubus-error');
						return step();
					});
				}

				return step();
			}).then(function() {
				env.progress = dryrun ? _('Checking…') : _('Writing…');
				paintReportSafely();
				return callEnvCommit(format, dryrun ? 1 : 0);
			}).then(function(res) {
				env.busy = false;
				return res;
			}).catch(function(e) {
				env.busy = false;
				return { ok: false, error: e.message || 'ubus-error', detail: '' };
			});
		}

		function paintReportSafely() {
			var box = root.querySelector('.fttr-report');
			if (box) {
				if (env.busy)
					dom.content(box, E('div', { 'class': 'fttr-progress' }, [ env.progress ]));
			}
		}

		var handlers = {
			save: function(mode, force) {
				var run = function() {
					Array.prototype.forEach.call(root.querySelectorAll('button, select, input'), function(el) {
						el.disabled = true;
					});
					return callSetMode(mode, force ? 1 : 0).then(function(res) {
						if (!res || !res.ok)
							throw new Error((res && res.error) || 'unknown');
						return callStatus();
					}).then(function(d) {
						paint(d);
						ui.addNotification(null, E('p', {}, [ _('Saved. Reboot to apply.') ]));
					}).catch(function(e) {
						ui.addNotification(null, E('p', {}, [
							ERROR[e.message] || (_('Request failed') + ': ' + e.message)
						]), 'danger');
						return callStatus().then(paint);
					});
				};

				if (force) {
					return ui.showModal(_('Force write'), [
						E('p', {}, [ _('The forced selection skips the check that the target configuration exists in the FIT. If it really is missing, the bootloader will stop at its prompt and the board has to be recovered over the serial console. Continue anyway?') ]),
						E('div', { 'class': 'right' }, [
							E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('Cancel') ]),
							' ',
							E('button', {
								'class': 'btn cbi-button cbi-button-negative',
								'click': function() { ui.hideModal(); run(); }
							}, [ _('Continue') ])
						])
					]);
				}

				return run();
			},

			reboot: function() {
				ui.showModal(_('Reboot now?'), [
					E('p', {}, [ _('The board reboots into the selected configuration. The page reloads in about a minute.') ]),
					E('div', { 'class': 'right' }, [
						E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('Cancel') ]),
						' ',
						E('button', {
							'class': 'btn cbi-button cbi-button-apply',
							'click': function() { callReboot(); }
						}, [ _('Reboot') ])
					])
				]);
			},

			envDownload: function() {
				return callEnvExport().then(function(res) {
					if (!res || !res.ok)
						throw new Error((res && res.error) || 'unknown');

					var d = new Date();
					var pad = function(n) { return (n < 10 ? '0' : '') + n; };
					var name = 'uboot-env-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
						'-' + pad(d.getHours()) + pad(d.getMinutes()) + '.txt';

					var blob = new Blob([ res.text + '\n' ], { type: 'text/plain' });
					var url = URL.createObjectURL(blob);
					var a = E('a', { 'href': url, 'download': name });
					document.body.appendChild(a);
					a.click();
					window.setTimeout(function() {
						URL.revokeObjectURL(url);
						a.parentNode && a.parentNode.removeChild(a);
					}, 1000);

					ui.addNotification(null, E('p', {}, [ _('Environment saved as %s').format(name) ]));
				}).catch(function(e) {
					ui.addNotification(null, E('p', {}, [
						ERROR[e.message] || e.message
					]), 'danger');
				});
			},

			envCheck: function(format) {
				if (!env.file)
					return;

				env.format = format || env.format || 'auto';
				env.checked = false;

				return transfer(env.format, true).then(function(res) {
					env.report = res;
					env.checked = truthy(res && res.ok);
					paint(current);
				});
			},

			envWrite: function() {
				var r = env.report;
				if (!env.checked || !r)
					return;

				var warnings = (r.warnings || []).filter(function(w) { return typeof w === 'string' && w.length; });

				return ui.showModal(_('Write the U-Boot environment'), [
					E('p', {}, [ _('The file is written into the spare copy of the environment, its serial is bumped, and the copy is read back afterwards. The copy in use is not touched.') ]),
					(r.format === 'raw')
						? E('p', {}, [ _('This replaces the whole copy, including every variable the image carries.') ])
						: E('p', {}, [ _('Variables the file does not mention keep their current value.') ]),
					warnings.length ? E('div', { 'class': 'fttr-alert' }, [
						E('ul', { 'class': 'fttr-notes' }, warnings.map(function(w) { return E('li', {}, [ w ]); }))
					]) : '',
					E('p', {}, [ _('If the boot chain ends up wrong, the board stops at the U-Boot prompt and needs a serial console. Keep the downloaded backup.') ]),
					E('div', { 'class': 'right' }, [
						E('button', { 'class': 'btn', 'click': ui.hideModal }, [ _('Cancel') ]),
						' ',
						E('button', {
							'class': 'btn cbi-button cbi-button-negative',
							'click': function() {
								if (env.busy)
									return;
								ui.hideModal();
								return transfer(env.format, false).then(function(res) {
									if (!res || !res.ok) {
										env.report = res;
										env.checked = false;
										paint(current);
										ui.addNotification(null, E('p', {}, [
											(ERROR[(res || {}).error] || _('Write failed')) +
												((res && res.detail) ? ' — ' + res.detail : '')
										]), 'danger');
										return;
									}

									ui.addNotification(null, E('p', {}, [
										_('Environment written to %s (serial %d). Reboot to apply.').format(res.volume, res.serial)
									]));

									env.input.value = '';
									env.file = null;
									env.b64 = '';
									env.name = '';
									env.size = 0;
									env.report = null;
									env.checked = false;

									return callStatus().then(paint);
								});
							}
						}, [ _('Write') ])
					])
				]);
			}
		};

		/* Attached once: the file input node survives every repaint. */
		env.input.addEventListener('change', function() {
			var f = env.input.files && env.input.files[0];
			if (!f)
				return;

			env.file = f;
			env.checked = false;
			env.report = null;

			return fileToBase64(f).then(function(res) {
				env.b64 = res.b64;
				env.name = res.name;
				env.size = res.size;
				return handlers.envCheck(env.format);
			}).catch(function(e) {
				ui.addNotification(null, E('p', {}, [
					_('Could not read the file') + ': ' + (e.message || e)
				]), 'danger');
			});
		});

		paint(data || {});

		return root;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
