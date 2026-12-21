/* ExpenseCheck page views — each data-exp-view section gets a renderer.
 * All data flows through the JSON API (same contract as the companion). */
(function () {
	'use strict';
	var E = window.EXP;
	if (!E) return;
	var t = E.t, el = E.el, api = E.api, esc = E.esc, fmtDate = E.fmtDate, fmtDateTime = E.fmtDateTime;

	// Plural-aware translate — window.n resolves the _sg_::_pl_ combined
	// catalog key and substitutes %n. Singular msgids carry the literal '1',
	// plurals carry %n (same convention as transfer.js).
	function n(singular, plural, count) {
		var c = Number.isFinite(Number(count)) ? Number(count) : 0;
		if (typeof window.n === 'function') {
			return window.n('expensecheck', singular, plural, c);
		}
		return String(c === 1 ? singular : plural).replace('%n', String(c));
	}

	function money(minor, cur) {
		if (minor === null || minor === undefined) return '—';
		var n = Number(minor) / 100;
		try { return n.toLocaleString(undefined, { style: 'currency', currency: cur || 'EUR' }); }
		catch (e) { return n.toFixed(2) + ' ' + (cur || ''); }
	}
	var STATUS_VARIANT = {
		draft: 'neutral', submitted: 'info', changes_requested: 'warn',
		approved: 'success', rejected: 'danger', settled: 'success', cancelled: 'neutral'
	};
	var STATUS_LABEL = {
		draft: 'Draft', submitted: 'Submitted', changes_requested: 'Changes requested',
		approved: 'Approved', rejected: 'Rejected', settled: 'Settled', cancelled: 'Cancelled'
	};
	var EVENT_LABEL = {
		created: 'Created', line_added: 'Line added', submitted: 'Submitted',
		decision: 'Decision', settled: 'Settled', erasure: 'Data erased', withdrawn: 'Withdrawn'
	};
	function statusLabel(s) { return STATUS_LABEL[s] ? t(STATUS_LABEL[s]) : (s || ''); }
	function eventLabel(s) { return EVENT_LABEL[s] ? t(EVENT_LABEL[s]) : (s || ''); }
	var RATE_TYPE_LABEL = { receipt: 'Receipt', mileage: 'Mileage', per_diem: 'Per diem', flat: 'Flat rate' };
	function rateTypeLabel(r) { return RATE_TYPE_LABEL[r] ? t(RATE_TYPE_LABEL[r]) : (r || ''); }
	function adminDeleteBtn(confirmText, endpoint, onDone) {
		var del = el('button', { type: 'button', class: 'exp-btn exp-btn--danger exp-btn--sm', text: t('Delete') });
		del.addEventListener('click', function () {
			E.confirmDialog(confirmText).then(function (ok) {
				if (!ok) return;
				api(endpoint, { method: 'DELETE' }).then(function () {
					E.toast('success', t('Deleted.'));
					onDone();
				}, E.handleError);
			});
		});
		return del;
	}

	/* ---------- §3.7 list tables (canonical family pattern) ----------
	 * .exp-table-wrap > table.exp-table.exp-table--cards — a real table on
	 * desktop that reflows to labeled cards below 768 px (each td carries
	 * its header back via data-cell). Row actions live in
	 * td.actions-cell > .exp-table-actions. */
	function tableWrap(headers, withActions) {
		var wrap = el('div', { class: 'exp-table-wrap' });
		var table = el('table', { class: 'exp-table exp-table--cards' });
		var hr = el('tr');
		headers.forEach(function (h) {
			hr.appendChild(el('th', { scope: 'col', text: h }));
		});
		if (withActions) {
			hr.appendChild(el('th', { scope: 'col', class: 'exp-table-actions-col' }, [
				el('span', { class: 'exp-sr-only', text: t('Actions') })
			]));
		}
		table.appendChild(el('thead', {}, [hr]));
		var tbody = el('tbody');
		table.appendChild(tbody);
		wrap.appendChild(table);
		return { wrap: wrap, tbody: tbody };
	}
	function tc(label, content) {
		var cell = el('td', { 'data-cell': label });
		if (content && content.nodeType) {
			cell.appendChild(content);
		} else {
			cell.textContent = (content === null || content === undefined || content === '') ? '—' : String(content);
		}
		return cell;
	}
	function actionsCell(buttons) {
		return el('td', { class: 'actions-cell' }, [
			el('div', { class: 'exp-table-actions' }, buttons)
		]);
	}
	function claimHref(c) {
		return E.appBase() + '/claims/' + (c.claim && c.claim.id ? c.claim.id : c.id);
	}
	function claimsTable(items, opts) {
		opts = opts || {};
		var heads = [];
		if (opts.selectLabel) heads.push(opts.selectLabel);
		heads.push(t('Claim'), t('Title'), t('Status'), t('Total'), t('Date'));
		if (opts.claimant) heads.push(t('Claimant'));
		var w = tableWrap(heads, true);
		items.forEach(function (c) {
			var cells = [];
			if (opts.selectLabel) {
				var lab = el('label', { class: 'exp-checkbox' });
				var cb = el('input', { type: 'checkbox' });
				cb.addEventListener('change', function () { opts.select(c, cb.checked); });
				lab.appendChild(cb);
				lab.appendChild(el('span', {
					class: 'exp-sr-only',
					text: t('Select claim {claim}', { claim: c.claim_no || c.claimNo || ('#' + c.id) })
				}));
				cells.push(tc(opts.selectLabel, lab));
			}
			cells.push(tc(t('Claim'), el('strong', { text: c.claim_no || c.claimNo || ('#' + c.id) })));
			cells.push(tc(t('Title'), c.title));
			cells.push(tc(t('Status'), E.badge(STATUS_VARIANT[c.status] || 'neutral', statusLabel(c.status))));
			cells.push(tc(t('Total'), el('span', { class: 'exp-num', text: money(c.total_minor, c.currency) })));
			cells.push(tc(t('Date'), fmtDate(c.submitted_at || c.updated_at)));
			if (opts.claimant) cells.push(tc(t('Claimant'), c.owner));
			cells.push(actionsCell([el('a', { class: 'exp-btn exp-btn--secondary exp-btn--sm', href: claimHref(c), text: t('Open') })]));
			w.tbody.appendChild(el('tr', {}, cells));
		});
		return w.wrap;
	}
	function renderList(host, emptyEl, items, opts) {
		host.innerHTML = '';
		if (items.length) host.appendChild(claimsTable(items, opts));
		if (emptyEl) emptyEl.hidden = items.length > 0;
	}

		/* Six-state surfaces (M1.6): every async list renders Loading →
	 * Populated | Empty | Error(with retry) via the shared
	 * CheckViewComponents.listFetch — aria-busy marks the fetch, a failed
	 * load shows an inline error panel + retry, never a blank page. */
	var EXP_LIST_CLASSES = {
		loading: 'exp-loading',
		errorBox: 'exp-empty-state exp-empty-state--error',
		errorTitle: 'exp-empty-state__title',
		errorText: 'exp-empty-state__text',
		retryBtn: 'exp-btn exp-btn--secondary'
	};
	function listFetch(host, emptyEl, fetcher, render, countEl) {
		return CheckViewComponents.listFetch(host, {
			fetch: fetcher,
			render: function (data) {
				var cnt = render(data);
				if (countEl && typeof cnt === 'number') {
					countEl.textContent = n('1 result', '%n results', cnt);
					countEl.hidden = cnt === 0;
				}
			},
			emptyEl: emptyEl,
			onError: E.handleError,
			classes: EXP_LIST_CLASSES,
			strings: {
				loading: t('Loading…'),
				errorTitle: t('Could not load this list.'),
				errorText: t('Check your connection and try again.'),
				retry: t('Retry')
			}
		});
	}

	var views = {};
	views.claims = function (root) {
		var list = document.getElementById('exp-claims-list');
		var empty = document.getElementById('exp-claims-empty');
		var bar = root.querySelector('[data-exp-filter="status"]');
		var status = '';
		var group = window.CheckViewComponents && window.CheckViewComponents.pillGroup(bar, function (v) {
			status = v;
			load();
		});
		function load() {
			var qs = status ? '?status=' + encodeURIComponent(status) : '';
			return listFetch(list, empty, function () { return api('/claims' + qs); },
				function (data) { var items = (data && data.claims) || []; renderList(list, empty, items); return items.length; },
				document.getElementById('exp-claims-count'))();
		}

		// pillGroup's initial activation already fired the first load via
		// onSelect; without the pack (missing sync) the bar stays inert —
		// fall back to an unfiltered load so the list still renders.
		if (!group || !bar) { load(); }
	};

	views['claim-form'] = function () {
		var form = document.getElementById('exp-claim-form');
		var linesHost = document.getElementById('exp-lines');
		var addBtn = document.getElementById('exp-add-line');
		var seq = 0;
		// One lookup fetch for the whole form — per-line/per-row fetches
		// turned every added line into an N+1 waterfall.
		var lookupsCache = {};
		var lookupsP = api('/lookups').then(function (d) { lookupsCache = d || {}; return lookupsCache; });
		var lineRefs = {};
		function lineFields() {
			var row = el('fieldset', { class: 'exp-line' });
			var i = seq++;
			row.appendChild(el('legend', { text: t('Line') + ' ' + (i + 1) }));
			var grid = el('div', { class: 'exp-line__grid' });
			function fld(name, label, type, attrs, wide) {
				var wrap = el('div', { class: 'exp-field' + (wide ? ' exp-field--wide' : '') });
				var id = 'exp-line-' + i + '-' + name;
				wrap.appendChild(el('label', { class: 'exp-label', 'for': id, text: label }));
				var input = el('input', Object.assign({ class: 'exp-input', id: id, name: 'lines[' + i + '][' + name + ']', type: type }, attrs || {}));
				wrap.appendChild(input);
				grid.appendChild(wrap);
				return input;
			}
			var typeWrap = el('div', { class: 'exp-field' });
			var typeId = 'exp-line-' + i + '-type';
			typeWrap.appendChild(el('label', { class: 'exp-label', 'for': typeId, text: t('Type') }));
			var typeSel = el('select', { class: 'exp-select', id: typeId, name: 'lines[' + i + '][line_type]' });
			[['receipt', t('Receipt')], ['mileage', t('Mileage')], ['per_diem', t('Per diem')], ['flat', t('Flat rate')]].forEach(function (o) {
				typeSel.appendChild(el('option', { value: o[0], text: o[1] }));
			});
			typeWrap.appendChild(typeSel);
			grid.appendChild(typeWrap);
			fld('description', t('Description'), 'text', { required: 'required', maxlength: '191' }, true);
			var occ = fld('occurred_on', t('Date'), 'date', { required: 'required', value: E.todayYmd() });
			var amt = fld('amount', t('Amount'), 'text', { inputmode: 'decimal', 'aria-describedby': 'exp-line-' + i + '-amt-h' });
			amt.classList.add('exp-input--amount');
			var amtHint = el('p', { class: 'exp-hint', id: 'exp-line-' + i + '-amt-h', hidden: 'hidden' });
			amt.insertAdjacentElement('afterend', amtHint);
			var qty = fld('qty', t('Quantity'), 'text', { inputmode: 'decimal' });
			var rateWrap = el('div', { class: 'exp-field' });
			var rateId = 'exp-line-' + i + '-rate';
			rateWrap.appendChild(el('label', { class: 'exp-label', 'for': rateId, text: t('Rate') }));
			var rate = el('select', { class: 'exp-select', id: rateId, name: 'lines[' + i + '][rate_code]' });
			rateWrap.appendChild(rate);
			grid.appendChild(rateWrap);
			// receipt uses amount; rated types use qty + rate_code — same gate
			// server-side, mirrored here so the user gets a clear signal.
			function refillRates() {
				var prev = rate.value;
				var date = occ.value || '';
				var opts = (lookupsCache.rates || []).filter(function (rt) {
					return rt.rate_type === typeSel.value
						&& (!rt.effective_from || !date || rt.effective_from <= date);
				});
				rate.innerHTML = '';
				rate.appendChild(el('option', { value: '', text: t('Choose…') }));
				opts.forEach(function (rt) {
					var label = rt.name + (rt.rate_minor ? ' · ' + money(rt.rate_minor, rt.currency || cur()) : '');
					rate.appendChild(el('option', { value: rt.code, text: label }));
				});
				rate.value = prev;
				if (rate.value !== prev) rate.value = '';
				if (rate.options.length === 2) rate.selectedIndex = 1;
			}
			function syncTypeFields() {
				var isReceipt = typeSel.value === 'receipt';
				amt.disabled = !isReceipt;
				amt.required = isReceipt;
				qty.disabled = isReceipt;
				qty.required = !isReceipt;
				rate.disabled = isReceipt;
				rate.required = !isReceipt;
				// Progressive disclosure: a receipt has an amount, a rated line
				// has quantity × rate. Showing both sets at once is the clutter
				// this form exists to avoid.
				amt.closest('.exp-field').hidden = !isReceipt;
				qty.closest('.exp-field').hidden = isReceipt;
				rate.closest('.exp-field').hidden = isReceipt;
				fxWrap.hidden = !isReceipt;
				refillRates();
				if (typeof refillCats === 'function') refillCats();
			}
			occ.addEventListener('change', refillRates);
			typeSel.addEventListener('change', syncTypeFields);
			var catWrap = el('div', { class: 'exp-field' });
			var catId = 'exp-line-' + i + '-category';
			catWrap.appendChild(el('label', { class: 'exp-label', 'for': catId, text: t('Category') }));
			var sel = el('select', { class: 'exp-select', id: catId, name: 'lines[' + i + '][category_id]', required: 'required' });
			sel.appendChild(el('option', { value: '', text: t('Choose…') }));
			catWrap.appendChild(sel);
			grid.appendChild(catWrap);
			// Category-gated fields (server contract): attendees when the
			// category demands it, justification above its threshold,
			// original currency when the receipt was paid in foreign money.
			var attWrap = el('div', { class: 'exp-field exp-field--wide', hidden: 'hidden' });
			var attId = 'exp-line-' + i + '-attendees';
			attWrap.appendChild(el('label', { class: 'exp-label', 'for': attId, text: t('Attendees') }));
			var attIn = el('input', { class: 'exp-input', id: attId, name: 'lines[' + i + '][attendees]', maxlength: '2000' });
			attWrap.appendChild(attIn);
			attWrap.appendChild(el('p', { class: 'exp-hint', text: t('Names of everyone present — legally required for entertainment expenses.') }));
			var occWrap = el('div', { class: 'exp-field exp-field--wide', hidden: 'hidden' });
			var occId = 'exp-line-' + i + '-occasion';
			occWrap.appendChild(el('label', { class: 'exp-label', 'for': occId, text: t('Occasion') }));
			var occIn = el('input', { class: 'exp-input', id: occId, name: 'lines[' + i + '][occasion]', maxlength: '2000' });
			occWrap.appendChild(occIn);
			occWrap.appendChild(el('p', { class: 'exp-hint', text: t('The business reason — legally required for entertainment expenses.') }));
			var justWrap = el('div', { class: 'exp-field exp-field--wide', hidden: 'hidden' });
			var justId = 'exp-line-' + i + '-justification';
			justWrap.appendChild(el('label', { class: 'exp-label', 'for': justId, text: t('Justification') }));
			var justIn = el('textarea', { class: 'exp-input', id: justId, name: 'lines[' + i + '][justification]', maxlength: '2000', rows: '2' });
			justWrap.appendChild(justIn);
			var justHint = el('p', { class: 'exp-hint' });
			justWrap.appendChild(justHint);
			var fxWrap = el('div', { class: 'exp-field exp-field--wide', hidden: 'hidden' });
			var fxAmtId = 'exp-line-' + i + '-fxamt';
			fxWrap.appendChild(el('label', { class: 'exp-label', 'for': fxAmtId, text: t('Foreign receipt? Original amount') }));
			var fxAmt = el('input', { class: 'exp-input', id: fxAmtId, name: 'lines[' + i + '][foreign_amount]', inputmode: 'decimal' });
			var fxCur = el('input', { class: 'exp-input', id: 'exp-line-' + i + '-fxcur', name: 'lines[' + i + '][foreign_currency]', maxlength: '3', placeholder: 'USD', style: 'text-transform:uppercase', 'aria-label': t('Currency') });
			var fxRate = el('input', { class: 'exp-input', id: 'exp-line-' + i + '-fxrate', name: 'lines[' + i + '][foreign_fx]', inputmode: 'decimal', placeholder: t('FX rate'), 'aria-label': t('Exchange rate') });
			fxAmt.addEventListener('input', function () {
				var on = fxAmt.value.trim() !== '';
				fxCur.required = on;
				fxRate.required = on;
			});
			fxWrap.appendChild(fxAmt);
			fxWrap.appendChild(el('p', { class: 'exp-hint', text: t('Paid in another currency — original amount, currency code and exchange rate are recorded for the audit.') }));
			var fxRow = el('div', { class: 'exp-line__grid' });
			fxRow.appendChild(fxCur);
			fxRow.appendChild(fxRate);
			fxWrap.appendChild(fxRow);
			var cats = [];
			var lastAutoAmount = '';
			function curCat() {
				return cats.filter(function (x) { return String(x.id) === sel.value; })[0] || null;
			}
			function amtMinor() {
				return Math.round(parseFloat((amt.value || '0').replace(',', '.')) * 100) || 0;
			}
			function syncCat() {
				var c = curCat();
				var needAtt = !!(c && c.requires_attendees);
				attWrap.hidden = !needAtt;
				attIn.required = needAtt;
				occWrap.hidden = !needAtt;
				occIn.required = needAtt;
				// Standardkosten: prefill the category's default amount, but
				// never overwrite what the claimant typed themselves.
				var def = c && c.default_amount_minor;
				if (def !== null && def !== undefined && (amt.value === '' || amt.value === lastAutoAmount)) {
					amt.value = (Number(def) / 100).toFixed(2);
					lastAutoAmount = amt.value;
					amtHint.textContent = t('Standard amount from the category — change it if your receipt differs.');
					amtHint.hidden = false;
				} else if (!c || def === null || def === undefined) {
					amtHint.hidden = true;
				}
				var th = c && c.justification_threshold_minor;
				var needJust = !!(c && th !== null && amtMinor() >= th);
				justWrap.hidden = !needJust;
				justIn.required = needJust;
				if (needJust) {
					var n = Math.max(1, c.justification_min_length || 1);
					justIn.minLength = n;
					justHint.textContent = t('Required above {amount} — at least {n} characters.', { amount: money(th, cur()), n: n });
				}
			}
			function refillCats() {
				var cur = sel.value;
				sel.innerHTML = '';
				sel.appendChild(el('option', { value: '', text: t('Choose…') }));
				cats.filter(function (c) {
					return (c.allow_lines || '').indexOf(typeSel.value) !== -1;
				}).forEach(function (c) {
					sel.appendChild(el('option', { value: String(c.id), text: c.name }));
				});
				sel.value = cur;
				if (sel.value !== cur) sel.value = '';
				syncCat();
			}
			sel.addEventListener('change', syncCat);
			amt.addEventListener('input', syncCat);
			function cur() {
				var f = document.querySelector('[name="currency"]');
				return ((f && f.value) || 'EUR').toUpperCase();
			}
			var reimbWrap = el('label', { class: 'exp-check' });
			var cb = el('input', { type: 'checkbox', name: 'lines[' + i + '][reimbursable]', checked: 'checked' });
			reimbWrap.appendChild(cb);
			reimbWrap.appendChild(document.createTextNode(' ' + t('Reimbursable to me')));
			grid.appendChild(attWrap);
			grid.appendChild(occWrap);
			grid.appendChild(justWrap);
			grid.appendChild(fxWrap);
			row.appendChild(grid);
			row.appendChild(reimbWrap);
			// Allocations — required server-side; percent shares must sum to 100.
			var allocHost = el('div', { class: 'exp-alloc' });
			var allocSeq = 0;
			function allocRow() {
				var a = el('div', { class: 'exp-alloc__row' });
				var ccId = 'exp-line-' + i + '-cc-' + allocSeq;
				a.appendChild(el('label', { class: 'exp-sr-only', 'for': ccId, text: t('Cost center') }));
				var ccSel = el('select', { class: 'exp-select exp-alloc__cc', id: ccId, name: 'lines[' + i + '][alloc_cc][]', required: 'required' });
				ccSel.appendChild(el('option', { value: '', text: t('Cost center…') }));
				var pctId = 'exp-line-' + i + '-pct-' + allocSeq;
				a.appendChild(el('label', { class: 'exp-sr-only', 'for': pctId, text: t('Percent') }));
				var pct = el('input', { class: 'exp-input exp-alloc__pct', id: pctId, name: 'lines[' + i + '][alloc_pct][]', value: '100', inputmode: 'decimal', required: 'required', 'aria-label': t('Percent share') });
				allocSeq++;
				var delA = el('button', { type: 'button', class: 'exp-btn exp-btn--danger exp-alloc__del', text: '×', 'aria-label': t('Remove allocation') });
				delA.addEventListener('click', function () { a.remove(); });
				a.appendChild(ccSel);
				a.appendChild(pct);
				a.appendChild(delA);
				allocHost.appendChild(a);
				lookupsP.then(function (lk2) {
					var list = (lk2 && lk2.cost_centers) || [];
					list.forEach(function (c) {
						ccSel.appendChild(el('option', { value: String(c.id), text: c.code + ' — ' + c.name }));
					});
					if (list.length === 1) ccSel.selectedIndex = 1;
				});
			}
			var allocWrap = el('fieldset', { class: 'exp-fieldset' });
			allocWrap.appendChild(el('legend', { text: t('Where does this cost go?') }));
			allocWrap.appendChild(el('p', { class: 'exp-hint', text: t('Allocations must cover a cost center and total 100% per line.') }));
			allocWrap.appendChild(allocHost);
			var addAlloc = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary', text: t('Split allocation') });
			addAlloc.addEventListener('click', allocRow);
			allocWrap.appendChild(addAlloc);
			var allocErr = el('p', { class: 'exp-field-error', 'data-alloc-error': '1', hidden: 'hidden' });
			allocWrap.appendChild(allocErr);
			allocHost.addEventListener('input', function () { allocErr.hidden = true; });
			row.appendChild(allocWrap);
			allocRow();
			var del = el('button', { type: 'button', class: 'exp-btn exp-btn--danger exp-line__del', text: t('Remove') });
			del.addEventListener('click', function () {
				row.remove();
				delete lineRefs[i];
				syncDelBtns();
			});
			row.appendChild(del);
			linesHost.appendChild(row);
			lineRefs[i] = { row: row, allocErr: allocErr };
			E.clearFieldError(addBtn);
			syncDelBtns();
			syncTypeFields();
			lookupsP.then(function (lk2) {
				cats = (lk2 && lk2.categories) || [];
				refillCats();
				refillRates();
			});
		}
		function syncDelBtns() {
			var rows = linesHost.querySelectorAll('fieldset.exp-line');
			rows.forEach(function (r) {
				var b = r.querySelector('.exp-line__del');
				if (b) b.disabled = rows.length === 1;
			});
		}
		addBtn.addEventListener('click', lineFields);
		lineFields();
		// Sibling integration surface (F21/F25/F26 + §0.1 hints): only
		// rendered when the summary endpoint reports an installed sibling —
		// standalone installs keep the form exactly as before.
		(function integrations() {
			var wrap = document.getElementById('exp-integrations');
			if (!wrap) return;
			api('/integrations/summary').then(function (s) {
				var sib = (s && s.siblings) || {};
				var azc = sib.arbeitszeitcheck || {};
				var mc = sib.mobilitycheck || {};
				if (azc.installed) {
					var tripWrap = document.getElementById('exp-f-trip-wrap');
					if (tripWrap) tripWrap.hidden = false;
					var link = document.getElementById('exp-f-trip-link');
					if (link && azc.trips_list_url) link.href = azc.trips_list_url;
				}
			if (!mc.installed) return;
			lookupsP.then(function (lk) {
				var cats = (lk && lk.categories) || [];
				var rates = (lk && lk.rates) || [];
				var ccs = (lk && lk.cost_centers) || [];
				// Same gate on both sides: the server requires category +
				// cost-center allocation on every imported line (mileage also a
				// rate) — money fields are user-confirmed, never auto-guessed.
				var pickSeq = 0;
				function labeled(label, opts, valKey, labelKey) {
					var id = 'exp-imp-' + (++pickSeq);
					var s = el('select', { class: 'exp-input', id: id });
					opts.forEach(function (o) {
						var op = document.createElement('option');
						op.value = String(o[valKey]);
						op.textContent = String(o[labelKey]);
						s.appendChild(op);
					});
					var w = el('div', { class: 'exp-field' });
					w.appendChild(el('label', { class: 'exp-label', 'for': id, text: t(label) }));
					w.appendChild(s);
					return { wrap: w, sel: s };
				}
				function catsFor(lineType) {
					return cats.filter(function (c) { return (c.allow_lines || '').indexOf(lineType) !== -1; });
				}
				// F25 — claimable drive segments → draft mileage claims.
				api('/integrations/mc/segments').then(function (r) {
					var host = document.getElementById('exp-integrations-seg-list');
					var box = document.getElementById('exp-integrations-seg');
					var claimed = (r && r.claimed) || {};
					var segs = ((r && r.segments) || []).filter(function (g) { return g.claimable; });
					if (!segs.length) return;
					wrap.hidden = false;
					box.hidden = false;
					segs.forEach(function (g) {
						var ref = String(g.segment_id);
						var item = el('div', { class: 'exp-pick', role: 'listitem' });
						var title = fmtDate(g.date) + ' · ' + g.distance_km + ' km';
						var route = (g.from || '') + ' → ' + (g.to || '');
						item.appendChild(el('div', { class: 'exp-pick__head' }, [
							el('strong', { text: title }),
							claimed[ref] ? E.badge('info', t('Already in claim {number}', { number: claimed[ref] })) : null
						]));
						item.appendChild(el('p', { class: 'exp-pick__meta', text: route + (g.vehicle_label ? ' · ' + g.vehicle_label : '') }));
						if (!claimed[ref]) {
							var catF = labeled('Category', catsFor('mileage'), 'id', 'name');
							var rateF = labeled('Rate', rates.filter(function (rt) {
								return rt.rate_type === 'mileage' && (!rt.effective_from || rt.effective_from <= g.date);
							}), 'code', 'name');
							var ccF = labeled('Cost center', ccs, 'id', 'name');
							item.appendChild(el('div', { class: 'exp-pick__fields' }, [catF.wrap, rateF.wrap, ccF.wrap]));
							var btn = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary', text: t('Create mileage draft') });
							btn.addEventListener('click', function () {
								btn.disabled = true;
								api('/integrations/mc/segments/claim', { method: 'POST', json: {
									segment_id: g.segment_id,
									category_id: Number(catF.sel.value) || 0,
									rate_code: rateF.sel.value || '',
									cost_center_id: Number(ccF.sel.value) || 0
								} })
									.then(function (r2) {
										E.toast('success', t('Draft created.'));
										location.href = E.appBase() + '/claims/' + r2.claim.id;
									}, function (err) { btn.disabled = false; E.handleError(err); });
							});
							item.appendChild(btn);
						}
						host.appendChild(item);
					});
				}, function () {});
				// F26 — counter-signed charge-backs → deduction drafts.
				api('/integrations/mc/chargebacks').then(function (r) {
					var host = document.getElementById('exp-integrations-cb-list');
					var box = document.getElementById('exp-integrations-cb');
					var claimed = (r && r.claimed) || {};
					var cbs = (r && r.chargebacks) || [];
					if (!cbs.length) return;
					wrap.hidden = false;
					box.hidden = false;
					cbs.forEach(function (cb) {
						var ref = 'chargeback:' + cb.chargeback_id;
						var item = el('div', { class: 'exp-pick', role: 'listitem' });
						item.appendChild(el('div', { class: 'exp-pick__head' }, [
							el('strong', { text: fmtDate(cb.entry_date) + ' · −' + money(cb.amount_minor, 'EUR') }),
							claimed[ref] ? E.badge('info', t('Already in claim {number}', { number: claimed[ref] })) : null
						]));
						item.appendChild(el('p', { class: 'exp-pick__meta', text: (cb.vehicle_label || '') + (cb.notes ? ' — ' + cb.notes : '') }));
						if (!claimed[ref]) {
							var catF = labeled('Category', catsFor('receipt'), 'id', 'name');
							var ccF = labeled('Cost center', ccs, 'id', 'name');
							item.appendChild(el('div', { class: 'exp-pick__fields' }, [catF.wrap, ccF.wrap]));
							var btn = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary', text: t('Create deduction draft') });
							btn.addEventListener('click', function () {
								btn.disabled = true;
								api('/integrations/mc/chargebacks/claim', { method: 'POST', json: {
									chargeback_id: cb.chargeback_id,
									category_id: Number(catF.sel.value) || 0,
									cost_center_id: Number(ccF.sel.value) || 0
								} })
									.then(function (r2) {
										E.toast('success', t('Draft created.'));
										location.href = E.appBase() + '/claims/' + r2.claim.id;
									}, function (err) { btn.disabled = false; E.handleError(err); });
							});
							item.appendChild(btn);
						}
						host.appendChild(item);
					});
				}, function () {});
			}, function () {});
			}, function () {});
		})();
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			var fd = new FormData(form);
			var lines = {};
			for (var pair of fd.entries()) {
				var m = /^lines\[(\d+)\]\[(\w+)\](\[\])?$/.exec(pair[0]);
				if (m) {
					lines[m[1]] = lines[m[1]] || {};
					if (m[3]) {
						lines[m[1]][m[2]] = lines[m[1]][m[2]] || [];
						lines[m[1]][m[2]].push(pair[1]);
					} else {
						lines[m[1]][m[2]] = pair[1];
					}
				}
			}
			var lineKeys = Object.keys(lines);
			if (lineKeys.length === 0) {
				E.markFieldError(addBtn, t('Add at least one expense line to save the claim.'));
				addBtn.focus();
				return;
			}
			// Client-side mirror of the server's allocation gate: percent
			// shares must sum to exactly 100 — and the message lands on the
			// offending line itself, not only a toast.
			var allocBad = [];
			lineKeys.forEach(function (k) {
				var l = lines[k];
				var sum = 0;
				(l.alloc_pct || []).forEach(function (p) { sum += parseFloat(p) || 0; });
				if (!l.alloc_cc || !l.alloc_cc.length || l.alloc_cc.indexOf('') !== -1 || Math.abs(sum - 100) > 0.005) {
					allocBad.push(k);
				}
			});
			if (allocBad.length) {
				var firstBad = null;
				allocBad.forEach(function (k) {
					var ref = lineRefs[k];
					if (!ref) return;
					ref.allocErr.textContent = t('Allocations must cover a cost center and total 100% per line.');
					ref.allocErr.hidden = false;
					var s2 = ref.row.querySelector('.exp-alloc__cc');
					if (!firstBad && s2) firstBad = s2;
				});
				E.toast('error', t('Allocations must cover a cost center and total 100% per line.'));
				if (firstBad) firstBad.focus();
				return;
			}
			var payload = {
				title: fd.get('title'), purpose: fd.get('purpose'),
				currency: (fd.get('currency') || 'EUR').toUpperCase(),
				azc_trip_id: fd.get('azc_trip_id') ? Number(fd.get('azc_trip_id')) : null,
				lines: Object.keys(lines).sort().map(function (k) {
					var l = lines[k];
					var out = {
						line_type: l.line_type || 'receipt',
						description: l.description, occurred_on: l.occurred_on,
						category_id: l.category_id ? Number(l.category_id) : null,
						reimbursable: l.reimbursable === 'on',
						attendees: l.attendees || null,
						occasion: l.occasion || null,
						justification: l.justification || null,
						allocations: (l.alloc_cc || []).map(function (cc, ai) {
							return { cost_center_id: Number(cc), share_percent: (l.alloc_pct || [])[ai] || '0' };
						})
					};
					if (out.line_type === 'receipt') {
						out.amount = l.amount;
						if (l.foreign_amount) {
							out.foreign_amount = l.foreign_amount;
							out.foreign_currency = l.foreign_currency;
							out.foreign_fx = l.foreign_fx;
						}
					} else {
						out.qty = l.qty;
						out.rate_code = l.rate_code;
					}
					return out;
				})
			};
			var submitBtn = form.querySelector('button[type="submit"]');
			if (submitBtn) submitBtn.disabled = true;
			api('/claims', { method: 'POST', json: payload }).then(function (c) {
				E.toast('success', t('Claim created.'));
				location.href = E.appBase() + '/claims/' + (c.claim && c.claim.id ? c.claim.id : c.id);
			}, function (err) {
				if (submitBtn) submitBtn.disabled = false;
				// Server returns flat keys (amount, rate_code, occasion…) while
				// controls are named lines[N][key] — map the suffix so the
				// inline error lands on the actual input, not only a toast.
				var f = err && err.fields;
				if (f) {
					Object.keys(f).forEach(function (key) {
						var input = form.querySelector('[name$="[' + key + ']"]');
						if (input) {
							E.markFieldError(input, f[key] === 'required'
								? t('This field is required') : t('Check this value'));
						}
					});
				}
				E.handleError(err);
			});
		});
	};

	views['claim-detail'] = function (root) {
		var id = root.getAttribute('data-exp-claim-id');
		var body = document.getElementById('exp-detail-body');
		var linesHost = document.getElementById('exp-detail-lines');
		var eventsHost = document.getElementById('exp-detail-events');
		var attachHost = document.getElementById('exp-detail-attachments');
		var decisionsHost = document.getElementById('exp-detail-decisions');
		var actions = document.getElementById('exp-detail-actions');
		function render(c) {
			document.getElementById('exp-detail-no').textContent = c.claim_no || ('#' + c.id);
			body.innerHTML = '';
			var dl = el('dl', { class: 'exp-dl' });
			[[t('Status'), statusLabel(c.status)], [t('Title'), c.title], [t('Purpose'), c.purpose],
			 [t('Reimbursable'), money(c.reimbursable_minor, c.currency)],
			 [t('Non-reimbursable'), money(c.nonreimbursable_minor, c.currency)],
			 [t('Claimant'), c.owner]].forEach(function (p) {
				dl.appendChild(el('div', { class: 'exp-dl__row' }, [
					el('dt', { text: p[0] }),
					el('dd', { text: String(p[1] === null || p[1] === undefined ? '—' : p[1]) })
				]));
			});
			body.appendChild(dl);
			linesHost.innerHTML = '';
			var lines = c.lines || [];
			if (lines.length) {
				var lw = tableWrap([t('Description'), t('Type'), t('Date'), t('Amount')]);
				lines.forEach(function (l) {
					lw.tbody.appendChild(el('tr', {}, [
						tc(t('Description'), l.description),
						tc(t('Type'), rateTypeLabel(l.line_type)),
						tc(t('Date'), l.occurred_on ? fmtDate(l.occurred_on) : '—'),
						tc(t('Amount'), el('span', { class: 'exp-num', text: money(l.amount_minor, l.currency || c.currency) }))
					]));
				});
				linesHost.appendChild(lw.wrap);
			}
			attachHost.innerHTML = '';
			var atts = c.attachments || [];
			var lineById = {};
			lines.forEach(function (ln) { lineById[String(ln.id)] = ln; });
			if (atts.length === 0) {
				attachHost.appendChild(el('p', { class: 'exp-empty', text: t('No attachments filed yet.') }));
			} else {
				var aw = tableWrap([t('Name'), t('Type'), t('Size'), t('Line')], true);
				atts.forEach(function (a) {
					var lineLabel = '—';
					if (a.line_id) {
						var ln2 = lineById[String(a.line_id)];
						lineLabel = (ln2 && ln2.description) || ('#' + a.line_id);
					} else if (a.inbox) {
						lineLabel = t('Unfiled');
					}
					aw.tbody.appendChild(el('tr', {}, [
						tc(t('Name'), el('strong', { text: a.name || ('#' + a.id) })),
						tc(t('Type'), a.mime || '—'),
						tc(t('Size'), a.size ? Math.ceil(a.size / 1024) + ' KB' : '—'),
						tc(t('Line'), lineLabel),
						actionsCell([el('a', {
							class: 'exp-btn exp-btn--secondary exp-btn--sm',
							href: E.appBase() + (E.boot.apiBase || '/api') + '/claims/' + id + '/attachments/' + a.id,
							text: t('Download')
						})])
					]));
				});
				attachHost.appendChild(aw.wrap);
			}
			decisionsHost.innerHTML = '';
			var decs = c.decisions || [];
			if (decs.length === 0) {
				decisionsHost.appendChild(el('p', { class: 'exp-empty', text: t('No decisions yet.') }));
			}
			decs.forEach(function (d) {
				decisionsHost.appendChild(el('div', { class: 'exp-timeline__item' }, [
					el('span', { class: 'exp-timeline__when', text: fmtDateTime(d.created_at) }),
					el('span', { class: 'exp-timeline__sep', text: '·' }),
					el('span', { text: t('step {n}', { n: d.step_no }) + ' · ' + (d.decided_by || '') +
						' · ' + (d.decision || '') + (d.note ? ' · ' + d.note : '') })
				]));
			});
			eventsHost.innerHTML = '';
			var evs = c.events || [];
			if (evs.length === 0) {
				eventsHost.appendChild(el('p', { class: 'exp-empty', text: t('No audit events yet.') }));
			}
			evs.forEach(function (ev2) {
				eventsHost.appendChild(el('div', { class: 'exp-timeline__item' }, [
					el('span', { class: 'exp-timeline__when', text: fmtDateTime(ev2.created_at) }),
					el('span', { class: 'exp-timeline__sep', text: '·' }),
					el('span', { text: (ev2.actor || '') + ' ' + eventLabel(ev2.event) +
						(ev2.from_status ? ' ' + statusLabel(ev2.from_status) + ' → ' + statusLabel(ev2.to_status) : '') })
				]));
			});
			actions.innerHTML = '';
			function act(label, cls, fn) {
				var b = el('button', { type: 'button', class: 'exp-btn ' + cls, text: label });
				b.addEventListener('click', fn);
				actions.appendChild(b);
			}
			var ver = c.version;
			var can = c.can || {};
			if (can.canSubmit) {
				act(t('Submit'), 'exp-btn--primary', function () {
					api('/claims/' + id + '/submit', { method: 'POST', json: { version: ver } })
						.then(reload, E.handleError);
				});
			}
			if (can.canWithdraw) {
				act(t('Withdraw'), 'exp-btn--secondary', function () {
					E.confirmDialog(t('Withdraw this claim?'), t('It goes back to your drafts so you can edit it.'), { confirmLabel: t('Withdraw'), danger: false }).then(function (ok) {
						if (!ok) return;
						api('/claims/' + id + '/withdraw', { method: 'POST', json: { version: ver } }).then(reload, E.handleError);
					});
				});
			}
			function noteDialog(title, decision, danger, submitLabel) {
				var fieldId = 'exp-note-' + decision;
				var wrap = el('div', { class: 'exp-field' });
				wrap.appendChild(el('label', { class: 'exp-label', 'for': fieldId, text: t('Reason') }));
				var note = el('textarea', {
					class: 'exp-input', id: fieldId, required: 'required',
					rows: '3', maxlength: '2000'
				});
				wrap.appendChild(note);
				wrap.appendChild(el('p', {
					class: 'exp-hint',
					text: t('Explain your decision so the claimant knows what to do next.')
				}));
				E.openDialog({
					title: title, body: wrap, danger: danger, submitLabel: submitLabel,
					onSubmit: function () {
						return api('/claims/' + id + '/decisions', {
							method: 'POST',
							json: { decision: decision, note: note.value, version: ver }
						}).then(reload);
					}
				});
			}
			if (can.canDecide) {
				act(t('Approve'), 'exp-btn--primary', function () {
					E.confirmDialog(t('Approve this claim?'), t('It moves to the next approval step, or becomes ready for payout.'),
						{ confirmLabel: t('Approve'), danger: false }).then(function (ok) {
						if (!ok) return;
						api('/claims/' + id + '/decisions', { method: 'POST', json: { decision: 'approved', version: ver } }).then(reload, E.handleError);
					});
				});
				act(t('Request changes'), 'exp-btn--secondary', function () {
					noteDialog(t('Request changes'), 'changes_requested', false, t('Send back'));
				});
				act(t('Reject'), 'exp-btn--danger', function () {
					noteDialog(t('Reject claim'), 'rejected', true, t('Reject'));
				});
			}
			// Receipt attach on own editable claims: goes through the claim
			// attachment endpoint (the receipts-inbox endpoint captures an
			// unfiled receipt and would silently not attach it to this claim).
			if (can.canAttach) {
				var attachBar = el('div', { class: 'exp-attach' });
				var lineSel = el('select', { class: 'exp-select exp-attach__line', 'aria-label': t('Attach to line') });
				lineSel.appendChild(el('option', { value: '', text: t('Whole claim (unfiled)') }));
				lines.forEach(function (ln2, li) {
					lineSel.appendChild(el('option', {
						value: String(ln2.id),
						text: (ln2.description || t('Line') + ' ' + (li + 1)) + ' · ' + money(ln2.amount_minor, ln2.currency || c.currency)
					}));
				});
				var up = el('label', { class: 'exp-btn exp-btn--secondary' });
				up.textContent = t('Attach receipt');
				var fi = el('input', {
					type: 'file', class: 'exp-sr-only',
					accept: 'image/jpeg,image/png,image/webp,image/heic,application/pdf,application/xml,text/xml'
				});
				fi.addEventListener('change', function () {
					if (!fi.files || !fi.files[0]) return;
					var fdata = new FormData();
					fdata.append('file', fi.files[0]);
					if (lineSel.value) fdata.append('line_id', lineSel.value);
					fi.disabled = true;
					up.textContent = t('Uploading…');
					api('/claims/' + id + '/attachments', { method: 'POST', formData: fdata }).then(function () {
						E.toast('success', t('Receipt attached.'));
						reload();
					}, function (err) {
						fi.disabled = false;
						up.textContent = t('Attach receipt');
						E.handleError(err);
					});
				});
				up.appendChild(fi);
				attachBar.appendChild(lineSel);
				attachBar.appendChild(up);
				actions.appendChild(attachBar);
			}
		}
		function reload() {
			return listFetch(body, null,
				function () { return api('/claims/' + id); },
				function (data) { render(data && data.claim ? data.claim : data); })();
		}
		reload();
	};

	views.inbox = function () {
		var list = document.getElementById('exp-inbox-list');
		var empty = document.getElementById('exp-inbox-empty');
		listFetch(list, empty, function () { return api('/inbox'); },
			function (data) { var items = (data && data.claims) || []; renderList(list, empty, items, { claimant: true }); return items.length; },
			document.getElementById('exp-inbox-count'))();
	};

	views.receipts = function () {
		var list = document.getElementById('exp-receipts-list');
		var empty = document.getElementById('exp-receipts-empty');
		var file = document.getElementById('exp-receipt-file');
		function fileIntoClaim(receipt) {
			var wrap = el('div', { class: 'exp-form' });
			var claimField = el('div', { class: 'exp-field' });
			claimField.appendChild(el('label', { class: 'exp-label', 'for': 'exp-file-claim', text: t('Claim') }));
			var claimSel = el('select', { class: 'exp-select', id: 'exp-file-claim', required: 'required' });
			claimSel.appendChild(el('option', { value: '', text: t('Choose a claim…') }));
			claimField.appendChild(claimSel);
			var lineField = el('div', { class: 'exp-field' });
			lineField.appendChild(el('label', { class: 'exp-label', 'for': 'exp-file-line', text: t('Line') }));
			var lineSel = el('select', { class: 'exp-select', id: 'exp-file-line', required: 'required', disabled: 'disabled' });
			lineSel.appendChild(el('option', { value: '', text: t('Choose a line…') }));
			lineField.appendChild(lineSel);
			wrap.appendChild(claimField);
			wrap.appendChild(lineField);
			api('/claims').then(function (d) {
				((d && d.claims) || []).filter(function (c) { return c.can && c.can.canEdit; })
					.forEach(function (c) {
						claimSel.appendChild(el('option', {
							value: String(c.id),
							text: (c.claim_no || '#' + c.id) + ' · ' + (c.title || '')
						}));
					});
			}, function () {});
			claimSel.addEventListener('change', function () {
				lineSel.innerHTML = '';
				lineSel.appendChild(el('option', { value: '', text: t('Choose a line…') }));
				lineSel.disabled = true;
				if (!claimSel.value) return;
				api('/claims/' + claimSel.value).then(function (d) {
					var lines = (d && d.claim && d.claim.lines) || [];
					lines.forEach(function (ln2) {
						lineSel.appendChild(el('option', {
							value: String(ln2.id),
							text: (ln2.description || t('Line')) + ' · ' + money(ln2.amount_minor, ln2.currency)
						}));
					});
					lineSel.disabled = lines.length === 0;
				}, E.handleError);
			});
			E.openDialog({
				title: t('File receipt into a claim'),
				body: wrap,
				submitLabel: t('File receipt'),
				onSubmit: function () {
					return api('/receipts-inbox/' + receipt.id + '/file', {
						method: 'POST',
						json: { claim_id: claimSel.value, line_id: lineSel.value }
					}).then(function () {
						E.toast('success', t('Receipt filed.'));
						load();
					});
				}
			});
		}
		function load() {
			return listFetch(list, empty, function () { return api('/receipts-inbox'); }, function (data) {
				var items = (data && data.receipts) || [];
				if (!items.length) return 0;
				var w = tableWrap([t('Receipt'), t('Captured'), t('Type')], true);
				items.forEach(function (r) {
					var dl = el('a', {
						class: 'exp-btn exp-btn--ghost exp-btn--sm',
						href: E.appBase() + (E.boot.apiBase || '/api') + '/receipts-inbox/' + r.id + '/download',
						text: t('Download')
					});
					var del = el('button', { type: 'button', class: 'exp-btn exp-btn--danger exp-btn--sm', text: t('Delete') });
					del.addEventListener('click', function () {
						E.confirmDialog(t('Delete this receipt? It will not be attached to any claim.')).then(function (ok) {
							if (!ok) return;
							api('/receipts-inbox/' + r.id, { method: 'DELETE' }).then(function () {
								E.toast('success', t('Receipt deleted.'));
								load();
							}, E.handleError);
						});
					});
					var fileBtn = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary exp-btn--sm', text: t('File into claim') });
					fileBtn.addEventListener('click', function () { fileIntoClaim(r); });
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Receipt'), el('strong', { text: r.name || ('#' + r.id) })),
						tc(t('Captured'), fmtDateTime(r.created_at)),
						tc(t('Type'), r.mime || '—'),
						actionsCell([dl, fileBtn, del])
					]));
				});
				list.appendChild(w.wrap);
				return items.length;
			}, document.getElementById('exp-receipts-count'))();
		}
		file.addEventListener('change', function () {
			if (!file.files || !file.files[0]) return;
			var fd = new FormData();
			fd.append('file', file.files[0]);
			api('/receipts-inbox', { method: 'POST', formData: fd }).then(function () {
				E.toast('success', t('Receipt uploaded.'));
				file.value = '';
				load();
			}, E.handleError);
		});
		load();
	};

	views.all = function (root) {
		var list = document.getElementById('exp-all-list');
		var bar = root.querySelector('[data-exp-filter="status"]');
		var status = '';
		var group = window.CheckViewComponents && window.CheckViewComponents.pillGroup(bar, function (v) {
			status = v;
			load();
		});
		function load() {
			var qs = status ? '&status=' + encodeURIComponent(status) : '';
			return listFetch(list, null, function () { return api('/claims?scope=all' + qs); },
				function (data) { var items = (data && data.claims) || []; renderList(list, null, items, { claimant: true }); return items.length; },
				document.getElementById('exp-all-count'))();
		}
		if (!group || !bar) { load(); }
	};

	views.settlements = function (root) {
		var canSettle = !root || root.getAttribute('data-exp-can-settle') !== '0';
		var list = document.getElementById('exp-settle-list');
		var form = document.getElementById('exp-settle-form');
		var batches = document.getElementById('exp-batches-list');
		var selected = {};
		listFetch(list, null, function () { return api('/settlements'); }, function (data) {
			var items = (data && data.claims) || [];
			if (items.length) {
				var opts = { claimant: true };
				// Auditors get the same rows read-only: no selection column and
				// no settle form (the mutation is finance-gated server-side too).
				if (canSettle) {
					opts.selectLabel = t('Select');
					opts.select = function (c, checked) {
						if (checked) selected[c.id] = c.version;
						else delete selected[c.id];
						form.hidden = Object.keys(selected).length === 0;
					};
				}
				list.appendChild(claimsTable(items, opts));
			}
			return items.length;
		}, document.getElementById('exp-settle-count'))();
		var settleBtn = form.querySelector('button[type="submit"]');
		var settleBusy = false;
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			if (settleBusy) return;
			var ref = document.getElementById('exp-paid-ref').value;
			var format = document.getElementById('exp-settle-format').value;
			var ids = Object.keys(selected).map(Number);
			// §9.3 finality gate: payout is documented-irrevocable.
			E.confirmDialog(t('Payout is documented and cannot be undone — corrections need a correction claim. Settle {n} claims?', { n: ids.length })).then(function (ok) {
				if (!ok) return;
				settleBusy = true;
				if (settleBtn) settleBtn.disabled = true;
				api('/settlements', { method: 'POST', json: { claim_ids: ids, paid_ref: ref, format: format } })
					.then(function () { E.toast('success', t('Batch settled.')); location.reload(); },
						E.handleError)
					.finally(function () { settleBusy = false; if (settleBtn) settleBtn.disabled = false; });
			});
		});
		listFetch(batches, null, function () { return api('/settlements/batches'); }, function (data) {
			var bs = (data && data.batches) || [];
			if (!bs.length) return;
			var w = tableWrap([t('Batch'), t('Created'), t('Rows'), t('Format')], true);
			bs.forEach(function (b) {
				w.tbody.appendChild(el('tr', {}, [
					tc(t('Batch'), el('strong', { text: '#' + b.id })),
					tc(t('Created'), fmtDateTime(b.created_at)),
					tc(t('Rows'), n('1 row', '%n rows', b.row_count)),
					tc(t('Format'), String(b.format || 'csv').toUpperCase()),
					actionsCell([el('a', {
						class: 'exp-btn exp-btn--secondary exp-btn--sm',
						href: E.appBase() + '/settlements/' + b.id,
						text: t('Open')
					})])
				]));
			});
			batches.appendChild(w.wrap);
		})();
	};

	views['settlement-detail'] = function (root) {
		var id = root.getAttribute('data-exp-batch-id');
		var body = document.getElementById('exp-batch-body');
		var status = document.getElementById('exp-export-status');
		var fmt = document.getElementById('exp-export-format');

		function saveBlob(blob, filename) {
			var a = document.createElement('a');
			a.href = URL.createObjectURL(blob);
			a.download = filename;
			document.body.appendChild(a);
			a.click();
			setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
		}

		function downloadExport(channel) {
			status.textContent = t('Preparing export…');
			fetch(E.appBase() + '/api/settlements/batches/' + id + '/export?channel=' + channel + '&format=' + fmt.value, {
				credentials: 'same-origin'
			}).then(function (res) {
				if (res.status === 202) {
					return res.json().then(function (d) { return pollExport(d, status); });
				}
				if (!res.ok) {
					return res.json().then(function (d) { throw new Error(d.error || 'EXPORT_FAILED'); });
				}
				var name = (res.headers.get('content-disposition') || '').split('filename=')[1] || ('export.' + fmt.value);
				return res.blob().then(function (blob) {
					saveBlob(blob, name.replace(/"/g, ''));
					status.textContent = '';
				});
			}, E.handleError).catch(function (err) {
				status.textContent = '';
				E.handleError(err);
			});
		}

		function pollExport(d, statusEl) {
			statusEl.textContent = t('Export is being generated…');
			var timer = setInterval(function () {
				fetch(E.appBase() + '/api/settlements/exports/' + encodeURIComponent(d.request_id), { credentials: 'same-origin' })
					.then(function (res) {
						if (res.status === 409) {
							return res.json().then(function (e) {
								if (!e || e.error !== 'EXPORT_NOT_READY') {
									throw new Error((e && e.error) || 'EXPORT_FAILED');
								}
							});
						}
						clearInterval(timer);
						if (!res.ok) {
							return res.json().then(function (e) { throw new Error(e.error || 'EXPORT_FAILED'); });
						}
						statusEl.textContent = '';
						location.href = E.appBase() + '/api/settlements/exports/' + encodeURIComponent(d.request_id)
							+ '/download?token=' + encodeURIComponent(d.token);
					})
					.catch(function (err) { clearInterval(timer); statusEl.textContent = ''; E.handleError(err); });
			}, 2000);
		}

		document.getElementById('exp-export-reimb').addEventListener('click', function () { downloadExport('reimbursable'); });
		document.getElementById('exp-export-nonreimb').addEventListener('click', function () { downloadExport('nonreimbursable'); });
		listFetch(body, null, function () { return api('/settlements/batches/' + id); }, function (d) {
			var b = (d && d.batch) || {};
			var dl = el('dl', { class: 'exp-dl' });
			[[t('Created by'), b.created_by], [t('Created at'), fmtDateTime(b.created_at)],
			 [t('Rows'), b.row_count], [t('Format'), String(b.format || 'csv').toUpperCase()],
			 [t('Integrity (SHA-256)'), b.file_hash]].forEach(function (p) {
				dl.appendChild(el('div', { class: 'exp-dl__row' }, [
					el('dt', { text: p[0] }),
					el('dd', { text: String(p[1] === null || p[1] === undefined || p[1] === '' ? '—' : p[1]) })
				]));
			});
			body.appendChild(dl);
			var rows = (d && d.rows) || [];
			if (rows.length) {
				var w = tableWrap([t('Claim'), t('Payment reference'), t('Paid at')]);
				rows.forEach(function (row) {
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Claim'), el('strong', { text: '#' + row.claim_id })),
						tc(t('Payment reference'), row.paid_ref || '—'),
						tc(t('Paid at'), fmtDateTime(row.paid_at))
					]));
				});
				body.appendChild(w.wrap);
			}
		})();
	};

	views.reports = function () {
		var body = document.getElementById('exp-reports-body');
		var monthLabel = document.getElementById('exp-rep-month-label');
		var cur = new Date();
		var month = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0');
		function shift(d) {
			var p = month.split('-').map(Number);
			var dt = new Date(p[0], p[1] - 1 + d, 1);
			month = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
			load();
		}
		document.getElementById('exp-rep-prev').addEventListener('click', function () { shift(-1); });
		document.getElementById('exp-rep-next').addEventListener('click', function () { shift(1); });
		document.getElementById('exp-rep-today').addEventListener('click', function () {
			var n = new Date();
			month = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
			load();
		});
		function table(headers, rows) {
			var w = tableWrap(headers);
			rows.forEach(function (r) { w.tbody.appendChild(el('tr', {}, r)); });
			return w.wrap;
		}
		var orgCur = '';
		function orgMoney(minor) { return money(minor, orgCur || undefined); }
		function load() {
			return listFetch(body, null, function () { return api('/reports/summary?month=' + month); }, function (data) {
				if (monthLabel) {
					monthLabel.textContent = (data && data.month) || month;
					monthLabel.hidden = false;
				}
				var d = data || {};
				orgCur = d.org_currency || orgCur;
				var t0 = d.totals || {};
				var strip = el('div', { class: 'exp-stat-strip', role: 'list' }, [
					el('div', { class: 'exp-stat-tile', role: 'listitem' }, [
						el('span', { class: 'exp-stat-tile__label', text: t('Submitted claims') }),
						el('span', { class: 'exp-stat-tile__value', text: String(t0.claims || 0) })
					]),
					el('div', { class: 'exp-stat-tile', role: 'listitem' }, [
						el('span', { class: 'exp-stat-tile__label', text: t('Org total') }),
						el('span', { class: 'exp-stat-tile__value', text: orgMoney(t0.org_total_minor || 0) })
					])
				]);
				body.appendChild(strip);
				if (!t0.claims) {
					body.appendChild(el('p', { class: 'exp-empty', text: t('No submitted claims in this month.') }));
					return;
				}
				body.appendChild(el('h3', { class: 'exp-section-h', text: t('By claimant') }));
				body.appendChild(table([t('Claimant'), t('Claims'), t('Total')], (d.by_claimant || []).map(function (r) {
					return [el('td', { 'data-cell': t('Claimant'), text: r.uid || '' }),
						el('td', { 'data-cell': t('Claims'), text: String(r.claims || 0) }),
						el('td', { 'data-cell': t('Total'), text: orgMoney(r.org_total_minor || 0) })];
				})));
				body.appendChild(el('h3', { class: 'exp-section-h', text: t('By cost center') }));
				body.appendChild(table([t('Cost center'), t('Claims'), t('Total')], (d.by_cost_center || []).map(function (r) {
					return [el('td', { 'data-cell': t('Cost center'), text: r.name || t('Unassigned') }),
						el('td', { 'data-cell': t('Claims'), text: String(r.claims || 0) }),
						el('td', { 'data-cell': t('Total'), text: orgMoney(r.org_total_minor || 0) })];
				})));
				body.appendChild(el('h3', { class: 'exp-section-h', text: t('By category') }));
				body.appendChild(table([t('Category'), t('Lines'), t('Total')], (d.by_category || []).map(function (r) {
					return [el('td', { 'data-cell': t('Category'), text: r.name || ('#' + r.id) }),
						el('td', { 'data-cell': t('Lines'), text: String(r.lines || 0) }),
						el('td', { 'data-cell': t('Total'), text: money(r.amount_minor, r.currency) })];
				})));
				if ((d.anomalies || []).length) {
					body.appendChild(el('h3', { class: 'exp-section-h', text: t('Outliers') }));
					body.appendChild(table([t('Claim'), t('Claimant'), t('Total')], d.anomalies.map(function (r) {
						return [el('td', { 'data-cell': t('Claim'), text: r.claim_no || ('#' + r.id) }),
							el('td', { 'data-cell': t('Claimant'), text: r.uid || '' }),
							el('td', { 'data-cell': t('Total'), text: orgMoney(r.org_total_minor || 0) })];
					})));
				}
			})();
		}
		load();
	};

	views['admin-categories'] = function (root) {
		var ep = '/admin/categories';
		var list = document.getElementById('exp-cat-list');
		var form = document.getElementById('exp-cat-form');
		var idIn = document.getElementById('exp-cat-id');
		var cancelBtn = document.getElementById('exp-cat-cancel');
		var LINE_TYPES = ['receipt', 'mileage', 'per_diem', 'flat'];
		function alBox(t2) { return document.getElementById('exp-cat-al-' + t2.replace(/_/g, '-')); }
		function minorToMajor(v) { return v === null || v === undefined ? '' : (v / 100).toFixed(2); }
		var formH = document.getElementById('exp-cat-form-h');
		function resetForm() {
			form.reset();
			idIn.value = '';
			LINE_TYPES.forEach(function (t2) { alBox(t2).checked = true; });
			cancelBtn.hidden = true;
			if (formH) formH.textContent = t('Add category');
		}
		function fillForm(c) {
			idIn.value = c.id;
			if (formH) formH.textContent = t('Edit category');
			document.getElementById('exp-cat-code').value = c.code || '';
			document.getElementById('exp-cat-name').value = c.name || '';
			var allowed = String(c.allow_lines || '').split(',');
			LINE_TYPES.forEach(function (t2) { alBox(t2).checked = allowed.indexOf(t2) !== -1; });
			document.getElementById('exp-cat-receipt-required').checked = !!c.receipt_required;
			document.getElementById('exp-cat-requires-attendees').checked = !!c.requires_attendees;
			document.getElementById('exp-cat-just-threshold').value = minorToMajor(c.justification_threshold_minor);
			document.getElementById('exp-cat-just-minlen').value = c.justification_min_length || '';
			document.getElementById('exp-cat-max-amount').value = minorToMajor(c.max_amount_minor);
			document.getElementById('exp-cat-max-hard').checked = !!c.max_is_hard;
			document.getElementById('exp-cat-default-amount').value = minorToMajor(c.default_amount_minor);
			document.getElementById('exp-cat-sort').value = c.sort || 0;
			document.getElementById('exp-cat-active').checked = !!c.active;
			var more = form.querySelector('details.exp-more');
			if (more && (c.justification_threshold_minor !== null && c.justification_threshold_minor !== undefined
				|| c.max_amount_minor !== null && c.max_amount_minor !== undefined
				|| c.default_amount_minor !== null && c.default_amount_minor !== undefined
				|| (c.sort || 0) !== 0)) {
				more.open = true;
			}
			cancelBtn.hidden = false;
			form.scrollIntoView({ block: 'nearest' });
		}
		function ruleMeta(c) {
			var bits = [];
			if (c.receipt_required) bits.push(t('Receipt required'));
			if (c.requires_attendees) bits.push(t('Requires attendees'));
			if (c.justification_threshold_minor !== null && c.justification_threshold_minor !== undefined) {
				bits.push(t('Justification') + ' ≥ ' + money(c.justification_threshold_minor, 'EUR'));
			}
			if (c.max_amount_minor !== null && c.max_amount_minor !== undefined) {
				bits.push(t('Max amount') + ' ' + money(c.max_amount_minor, 'EUR') + (c.max_is_hard ? ' (' + t('Hard limit') + ')' : ''));
			}
			return bits.join(' · ');
		}
		function load() {
			return listFetch(list, null, function () { return api(ep); }, function (data) {
				var items = ((data && data.categories) || []).filter(function (c) { return !c.deleted; });
				if (!items.length) return;
				var w = tableWrap([t('Code'), t('Name'), t('Line types'), t('Rules'), t('Status')], true);
				items.forEach(function (c) {
					var editBtn = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary exp-btn--sm', text: t('Edit') });
					editBtn.addEventListener('click', function () { fillForm(c); });
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Code'), el('strong', { text: c.code || '—' })),
						tc(t('Name'), c.name),
						tc(t('Line types'), String(c.allow_lines || '').replace(/,/g, ', ')),
						tc(t('Rules'), ruleMeta(c)),
						tc(t('Status'), E.badge(c.active ? 'success' : 'neutral', c.active ? t('Active') : t('Inactive'))),
						actionsCell([
							editBtn,
							adminDeleteBtn(t('Delete {name}? It stays visible on existing claims.', { name: c.name }), ep + '/' + c.id, load)
						])
					]));
				});
				list.appendChild(w.wrap);
			})();
		}
		var submitBtn = form.querySelector('button[type="submit"]');
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			if (submitBtn) submitBtn.disabled = true;
			var fd = new FormData(form);
			var types = LINE_TYPES.filter(function (t2) { return alBox(t2).checked; });
			api(ep, { method: 'POST', json: {
				id: fd.get('id') || null,
				code: fd.get('code'), name: fd.get('name'),
				active: document.getElementById('exp-cat-active').checked,
				receipt_required: document.getElementById('exp-cat-receipt-required').checked,
				requires_attendees: document.getElementById('exp-cat-requires-attendees').checked,
				allow_lines: types.join(','),
				justification_threshold: fd.get('justification_threshold') || '',
				justification_min_length: fd.get('justification_min_length') || 0,
				max_amount: fd.get('max_amount') || '',
				max_is_hard: document.getElementById('exp-cat-max-hard').checked,
				default_amount: fd.get('default_amount') || '',
				sort: fd.get('sort') || 0
			} }).then(function () { resetForm(); load(); }, E.handleError)
				.finally(function () { if (submitBtn) submitBtn.disabled = false; });
		});
		cancelBtn.addEventListener('click', resetForm);
		load();
	};

	views['admin-cost-centers'] = function () {
		var ep = '/admin/cost-centers';
		var list = document.getElementById('exp-cc-list');
		var form = document.getElementById('exp-cc-form');
		var idIn = document.getElementById('exp-cc-id');
		var parentSel = document.getElementById('exp-cc-parent');
		var activeCb = document.getElementById('exp-cc-active');
		var cancelBtn = document.getElementById('exp-cc-cancel');
		var formH = document.getElementById('exp-cc-form-h');
		var byId = {};
		function parentOptions(selfId) {
			var cur = parentSel.value;
			parentSel.innerHTML = '';
			parentSel.appendChild(el('option', { value: '', text: t('None (top level)') }));
			Object.keys(byId).map(Number).sort(function (a, b) { return a - b; }).forEach(function (cid) {
				if (cid === selfId) return;
				var c = byId[cid];
				parentSel.appendChild(el('option', { value: String(cid), text: c.code + ' — ' + c.name }));
			});
			parentSel.value = cur;
		}
		function resetForm() {
			form.reset();
			idIn.value = '';
			activeCb.checked = true;
			document.getElementById('exp-cc-currency').value = 'EUR';
			cancelBtn.hidden = true;
			if (formH) formH.textContent = t('Add cost center');
			parentOptions(0);
		}
		function fillForm(c) {
			idIn.value = c.id;
			document.getElementById('exp-cc-code').value = c.code || '';
			document.getElementById('exp-cc-name').value = c.name || '';
			document.getElementById('exp-cc-budget').value = c.budget_minor === null || c.budget_minor === undefined ? '' : (c.budget_minor / 100).toFixed(2);
			document.getElementById('exp-cc-currency').value = c.currency || 'EUR';
			activeCb.checked = !!c.active;
			parentOptions(c.id);
			parentSel.value = c.parent_id ? String(c.parent_id) : '';
			cancelBtn.hidden = false;
			if (formH) formH.textContent = t('Edit cost center');
			form.scrollIntoView({ block: 'nearest' });
		}
		function load() {
			return listFetch(list, null, function () { return api(ep); }, function (data) {
				var items = ((data && data.cost_centers) || []).filter(function (c) { return !c.deleted; });
				byId = {};
				items.forEach(function (c) { byId[c.id] = c; });
				parentOptions(idIn.value ? Number(idIn.value) : 0);
				if (!items.length) return;
				var w = tableWrap([t('Code'), t('Name'), t('Parent'), t('Budget'), t('Status')], true);
				items.forEach(function (c) {
					var editBtn = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary exp-btn--sm', text: t('Edit') });
					editBtn.addEventListener('click', function () { fillForm(c); });
					var parent = c.parent_id && byId[c.parent_id] ? byId[c.parent_id].code : '—';
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Code'), el('strong', { text: c.code || '—' })),
						tc(t('Name'), c.name),
						tc(t('Parent'), parent),
						tc(t('Budget'), c.budget_minor === null || c.budget_minor === undefined ? '—' : money(c.budget_minor, c.currency)),
						tc(t('Status'), E.badge(c.active ? 'success' : 'neutral', c.active ? t('Active') : t('Inactive'))),
						actionsCell([
							editBtn,
							adminDeleteBtn(t('Delete {name}? It stays visible on existing claims.', { name: c.name }), ep + '/' + c.id, load)
						])
					]));
				});
				list.appendChild(w.wrap);
			})();
		}
		var submitBtn = form.querySelector('button[type="submit"]');
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			if (submitBtn) submitBtn.disabled = true;
			var fd = new FormData(form);
			api(ep, {
				method: 'POST', json: {
					id: idIn.value || null,
					code: fd.get('code'), name: fd.get('name'),
					parent_id: fd.get('parent_id') || '',
					budget: fd.get('budget') || '',
					currency: (fd.get('currency') || '').toUpperCase(),
					active: activeCb.checked ? '1' : ''
				}
			}).then(function () { resetForm(); load(); }, E.handleError)
				.finally(function () { if (submitBtn) submitBtn.disabled = false; });
		});
		cancelBtn.addEventListener('click', resetForm);
		resetForm();
		load();
	};

	views['admin-rates'] = function () {
		var list = document.getElementById('exp-rates-list');
		var form = document.getElementById('exp-rate-form');
		function load() {
			return listFetch(list, null, function () { return api('/admin/rates'); }, function (data) {
				var items = (data && data.rates) || [];
				if (!items.length) return;
				var w = tableWrap([t('Code'), t('Name'), t('Rate'), t('Type'), t('Effective from')], true);
				items.forEach(function (rt) {
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Code'), el('strong', { text: rt.code || '—' })),
						tc(t('Name'), rt.name),
						tc(t('Rate'), el('span', { class: 'exp-num', text: money(rt.rate_minor, rt.currency) })),
						tc(t('Type'), rateTypeLabel(rt.rate_type)),
						tc(t('Effective from'), rt.effective_from ? fmtDate(rt.effective_from) : '—'),
						actionsCell(rt.effective_from && rt.effective_from <= E.todayYmd()
							? [el('span', { class: 'exp-muted', text: t('Locked') })]
							: [adminDeleteBtn(t('Delete rate {name}?', { name: rt.name }), '/admin/rates/' + rt.id, load)])
					]));
				});
				list.appendChild(w.wrap);
			})();
		}
		var submitBtn = form.querySelector('button[type="submit"]');
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			if (submitBtn) submitBtn.disabled = true;
			var fd = new FormData(form);
			api('/admin/rates', { method: 'POST', json: {
				rate_type: fd.get('rate_type'), code: fd.get('code'), name: fd.get('name'),
				rate: fd.get('rate'), currency: (fd.get('currency') || 'EUR').toUpperCase(),
				effective_from: fd.get('effective_from')
			} }).then(function () { form.reset(); load(); }, E.handleError)
				.finally(function () { if (submitBtn) submitBtn.disabled = false; });
		});
		load();
	};

	views['admin-chains'] = function () {
		var list = document.getElementById('exp-chains-list');
		var form = document.getElementById('exp-chain-form');
		var idIn = document.getElementById('exp-chain-id');
		var nameIn = document.getElementById('exp-chain-name');
		var minIn = document.getElementById('exp-chain-min');
		var catSel = document.getElementById('exp-chain-cat');
		var sortIn = document.getElementById('exp-chain-sort');
		var activeCb = document.getElementById('exp-chain-active');
		var stepsHost = document.getElementById('exp-chain-steps');
		var addStep = document.getElementById('exp-chain-add-step');
		var cancelBtn = document.getElementById('exp-chain-cancel');
		var formH = document.getElementById('exp-chain-form-h');
		var stepRefs = [];
		var stepSeq = 0;
		var categories = [];

		api('/lookups').then(function (lk) {
			categories = (lk && lk.categories) || [];
			categories.forEach(function (c) {
				catSel.appendChild(el('option', { value: String(c.id), text: c.name }));
			});
		}, function () { /* standalone form still saves; category stays "all" */ });

		function routingLabel(ch) {
			var bits = [];
			if (ch.min_total_minor !== null && ch.min_total_minor !== undefined) {
				bits.push('≥ ' + (ch.min_total_minor / 100).toFixed(2));
			}
			if (ch.category_id) {
				var cat = categories.filter(function (c) { return String(c.id) === String(ch.category_id); })[0];
				bits.push(cat ? cat.name : '#' + ch.category_id);
			}
			return bits.length ? bits.join(' · ') : t('Any claim');
		}
		function stepLabel(s) {
			if (s.step_type === 'line_manager') return t('Line manager');
			if (s.step_type === 'user') return s.user_id || t('Person');
			return s.group_id || t('Group');
		}
		function addStepRow(prefill) {
			prefill = prefill || {};
			var nth = stepSeq++;
			var row = el('div', { class: 'exp-chain-step' });
			var head = el('div', { class: 'exp-chain-step__head' });
			var typeId = 'exp-chain-step-type-' + nth;
			var stepNo = el('span', { class: 'exp-chain-step__no', text: t('Step') + ' ' + (stepRefs.length + 1) });
			head.appendChild(stepNo);
			var typeSel = el('select', { class: 'exp-select', id: typeId, 'aria-label': t('Step type') });
			[['group', t('Group')], ['user', t('Person')], ['line_manager', t('Line manager')]].forEach(function (o) {
				typeSel.appendChild(el('option', { value: o[0], text: o[1] }));
			});
			typeSel.value = prefill.step_type || 'group';
			head.appendChild(typeSel);
			var rm = el('button', { type: 'button', class: 'exp-btn exp-btn--danger exp-btn--sm', text: t('Remove step') });
			head.appendChild(rm);
			row.appendChild(head);
			var target = el('div', { class: 'exp-chain-step__target' });
			row.appendChild(target);
			var ref = { row: row, typeSel: typeSel, picker: null };
			function renderTarget() {
				target.innerHTML = '';
				ref.picker = null;
				if (typeSel.value === 'line_manager') {
					target.appendChild(el('p', { class: 'exp-hint', text: t('Resolves the claimant’s line manager when the claim is submitted.') }));
					return;
				}
				ref.picker = directoryPicker(
					'exp-chain-step-' + nth + '-' + typeSel.value,
					typeSel.value === 'group' ? t('Approver group') : t('Approver person'),
					typeSel.value === 'group' ? '/admin/directory/groups' : '/admin/directory/users',
					prefill.step_type === typeSel.value ? [prefill.group_id || prefill.user_id] : [],
					{ single: true }
				);
				target.appendChild(ref.picker.wrap);
			}
			typeSel.addEventListener('change', renderTarget);
			rm.addEventListener('click', function () {
				stepRefs = stepRefs.filter(function (r) { return r !== ref; });
				row.remove();
			});
			renderTarget();
			stepsHost.appendChild(row);
			stepRefs.push(ref);
			E.clearFieldError(addStep);
		}
		function resetForm() {
			form.reset();
			idIn.value = '';
			stepsHost.innerHTML = '';
			stepRefs = [];
			activeCb.checked = true;
			sortIn.value = 0;
			cancelBtn.hidden = true;
			if (formH) formH.textContent = t('Add approval chain');
		}
		function fillForm(ch) {
			idIn.value = ch.id;
			nameIn.value = ch.name || '';
			minIn.value = ch.min_total_minor === null || ch.min_total_minor === undefined ? '' : (ch.min_total_minor / 100).toFixed(2);
			catSel.value = ch.category_id ? String(ch.category_id) : '';
			sortIn.value = ch.sort || 0;
			activeCb.checked = !!ch.active;
			stepsHost.innerHTML = '';
			stepRefs = [];
			(ch.steps || []).forEach(function (s) { addStepRow(s); });
			if (!(ch.steps || []).length) addStepRow();
			cancelBtn.hidden = false;
			if (formH) formH.textContent = t('Edit approval chain');
			form.scrollIntoView({ block: 'nearest' });
		}
		function load() {
			return listFetch(list, null, function () { return api('/admin/chains'); }, function (data) {
				var items = (data && data.chains) || [];
				if (!items.length) return;
				var w = tableWrap([t('Chain'), t('Routing'), t('Steps'), t('Status')], true);
				items.forEach(function (ch) {
					var edit = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary exp-btn--sm', text: t('Edit') });
					edit.addEventListener('click', function () { fillForm(ch); });
					var off = el('button', {
						type: 'button', class: 'exp-btn exp-btn--danger exp-btn--sm',
						text: ch.active ? t('Deactivate') : t('Inactive')
					});
					off.disabled = !ch.active;
					off.addEventListener('click', function () {
						E.confirmDialog(t('Deactivate {name}?', { name: ch.name }),
							t('Claims already in flight finish under their frozen routing. The chain stops being used for new claims; its history stays.'),
							{ confirmLabel: t('Deactivate') }).then(function (ok) {
							if (!ok) return;
							api('/admin/chains/' + ch.id, { method: 'DELETE' }).then(function () {
								E.toast('success', t('Chain deactivated.'));
								load();
							}, E.handleError);
						});
					});
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Chain'), el('strong', { text: ch.name })),
						tc(t('Routing'), routingLabel(ch)),
						tc(t('Steps'), (ch.steps || []).map(stepLabel).join(' → ') || '—'),
						tc(t('Status'), E.badge(ch.active ? 'success' : 'neutral', ch.active ? t('Active') : t('Inactive'))),
						actionsCell([edit, off])
					]));
				});
				list.appendChild(w.wrap);
			})();
		}
		addStep.addEventListener('click', function () { addStepRow(); });
		cancelBtn.addEventListener('click', resetForm);
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			var steps = [];
			var bad = false;
			stepRefs.forEach(function (r) {
				var entry = { step_type: r.typeSel.value };
				if (r.typeSel.value === 'group') {
					var gid = r.picker ? r.picker.ids()[0] : '';
					if (!gid) { bad = true; if (r.picker) E.markFieldError(r.picker.input, t('Choose a group.')); }
					entry.group_id = gid;
				} else if (r.typeSel.value === 'user') {
					var uid = r.picker ? r.picker.ids()[0] : '';
					if (!uid) { bad = true; if (r.picker) E.markFieldError(r.picker.input, t('Choose a person.')); }
					entry.user_id = uid;
				}
				steps.push(entry);
			});
			if (!stepRefs.length) {
				bad = true;
				E.markFieldError(addStep, t('Add at least one approval step.'));
			}
			if (bad) {
				var firstBad = form.querySelector('[aria-invalid="true"]');
				if (firstBad) firstBad.focus();
				return;
			}
			var submitBtn = form.querySelector('button[type="submit"]');
			if (submitBtn) submitBtn.disabled = true;
			api('/admin/chains', {
				method: 'POST', json: {
					id: idIn.value || null,
					name: nameIn.value,
					active: activeCb.checked ? '1' : '0',
					min_total: minIn.value,
					category_id: catSel.value,
					sort: sortIn.value,
					steps: steps
				}
			}).then(function () {
				E.toast('success', t('Approval chain saved.'));
				resetForm();
				load();
			}, E.handleError).finally(function () { if (submitBtn) submitBtn.disabled = false; });
		});
		resetForm();
		load();
	};

	/* Accessible directory picker (people-search contract): search combobox →
	 * listbox → removable chips. Used by access settings and approval-chain
	 * steps; every uid/gid field in the admin UI goes through it, never a raw
	 * text input. opts.single keeps exactly one chip (a chain step targets one
	 * approver). */
	function directoryPicker(id, labelText, endpoint, initial, opts) {
		opts = opts || {};
		var wrap = el('div', { class: 'exp-field' });
		wrap.appendChild(el('label', { class: 'exp-label', 'for': id, text: labelText }));
		var chips = el('ul', { class: 'exp-chip-list' });
		var sel = {};
		function addChip(cid) {
			if (!cid || sel[cid] !== undefined) return;
			if (opts.single) {
				sel = {};
				chips.innerHTML = '';
			}
			sel[cid] = true;
			var li = el('li', { class: 'exp-chip' });
			li.appendChild(el('span', { text: cid }));
			var rm = el('button', { type: 'button', class: 'exp-chip__remove', 'aria-label': t('Remove'), text: '×' });
			rm.addEventListener('click', function () { delete sel[cid]; li.remove(); });
			li.appendChild(rm);
			chips.appendChild(li);
		}
		(initial || []).forEach(addChip);
		var box = el('input', {
			class: 'exp-input', id: id, type: 'search', role: 'combobox',
			'aria-expanded': 'false', 'aria-autocomplete': 'list',
			'aria-controls': id + '-list', autocomplete: 'off',
			placeholder: t('Search…')
		});
		var sug = el('ul', { class: 'exp-picker', id: id + '-list', role: 'listbox', hidden: 'hidden' });
		var gen = 0, active = -1, results = [];
		function closeList() { sug.hidden = true; box.setAttribute('aria-expanded', 'false'); active = -1; }
		function paint() {
			sug.innerHTML = '';
			active = -1;
			if (!results.length) { closeList(); return; }
			results.forEach(function (r, i) {
				var opt = el('li', {
					class: 'exp-picker__item', role: 'option', id: id + '-opt-' + i,
					'aria-selected': 'false',
					text: r.name && r.name !== r.id ? r.name + ' (' + r.id + ')' : r.id
				});
				opt.addEventListener('mousedown', function (e) { e.preventDefault(); addChip(r.id); box.value = ''; closeList(); });
				sug.appendChild(opt);
			});
			sug.hidden = false;
			box.setAttribute('aria-expanded', 'true');
		}
		var deb = null;
		box.addEventListener('input', function () {
			clearTimeout(deb);
			var q = box.value.trim();
			var myGen = ++gen;
			deb = setTimeout(function () {
				api(endpoint + '?q=' + encodeURIComponent(q)).then(function (d) {
					if (myGen !== gen) return; // stale-response guard
					results = ((d && (d.users || d.groups)) || []).map(function (u) { return { id: u.uid || u.gid, name: u.name }; });
					paint();
				}, closeList);
			}, 200);
		});
		box.addEventListener('keydown', function (e) {
			var optEls = sug.querySelectorAll('.exp-picker__item');
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				if (!optEls.length) return;
				e.preventDefault();
				active = e.key === 'ArrowDown' ? (active + 1) % optEls.length : (active - 1 + optEls.length) % optEls.length;
				optEls.forEach(function (o, i) { o.setAttribute('aria-selected', i === active ? 'true' : 'false'); });
				box.setAttribute('aria-activedescendant', optEls[active].id);
			} else if (e.key === 'Enter' && active >= 0 && results[active]) {
				e.preventDefault();
				addChip(results[active].id); box.value = ''; closeList();
			} else if (e.key === 'Escape') { closeList(); }
		});
		box.addEventListener('blur', function () { setTimeout(closeList, 150); });
		wrap.appendChild(chips);
		wrap.appendChild(box);
		wrap.appendChild(sug);
		return { wrap: wrap, input: box, ids: function () { return Object.keys(sel); } };
	}

	function renderAccessSettings(body) {
		listFetch(body, null, function () { return api('/admin/access'); }, function (data) {
			var acc = (data && data.access) || {};
			var form = el('form', { class: 'exp-form' });
			form.appendChild(el('h3', { class: 'exp-section-h', text: t('Who can use ExpenseCheck') }));
			var cards = el('div', { class: 'exp-choice-cards', role: 'radiogroup', 'aria-label': t('Access mode') });
			var current = acc.restriction_enabled ? 'restricted' : 'open';
			function modeCard(value, title, hint) {
				var input = el('input', { type: 'radio', name: 'exp-access-mode', value: value });
				input.checked = (current === value);
				return el('label', { class: 'exp-choice-card' }, [
					input,
					el('span', { class: 'exp-choice-card__copy' }, [
						el('span', { class: 'exp-choice-card__title', text: title }),
						el('span', { class: 'exp-choice-card__hint', text: hint })
					])
				]);
			}
			cards.appendChild(modeCard('open',
				t('Open — everyone on this instance'),
				t('Any signed-in user can file and view their own claims.')));
				cards.appendChild(modeCard('restricted',
				t('Restricted — listed people only'),
				t('Only the users and groups below — plus app admins — can open the app.')));
			form.appendChild(cards);

			var users = directoryPicker('exp-acc-users', t('Allowed users'), '/admin/directory/users', acc.allowed_user_ids);
			var groups = directoryPicker('exp-acc-groups', t('Allowed groups'), '/admin/directory/groups', acc.allowed_group_ids);
			var admins = directoryPicker('exp-acc-admins', t('App admins'), '/admin/directory/users', acc.app_admin_user_ids);
			[users, groups, admins].forEach(function (p) { form.appendChild(p.wrap); });
			var save = el('button', { type: 'submit', class: 'exp-btn exp-btn--primary', text: t('Save') });
			form.appendChild(save);
			form.addEventListener('submit', function (ev) {
				ev.preventDefault();
				save.disabled = true;
				var mode = form.querySelector('input[name="exp-access-mode"]:checked');
				api('/admin/access', {
					method: 'POST', json: {
						restriction_enabled: mode && mode.value === 'restricted' ? '1' : '0',
						allowed_user_ids: users.ids(),
						allowed_group_ids: groups.ids(),
						app_admin_user_ids: admins.ids()
					}
				}).then(function () {
					E.toast('success', t('Access policy saved.'));
					save.disabled = false;
				}, function (e) { save.disabled = false; E.handleError(e); });
			});
			body.appendChild(form);
		})();
	}

	views.settings = function (root) {
		var body = document.getElementById('exp-settings-body');
		var section = (root && root.dataset ? root.dataset.expSection : '') || 'general';
		if (section === 'access') { renderAccessSettings(body); return; }
		listFetch(body, null, function () { return api('/settings'); }, function (data) {
			// Envelope is {ok, settings:{…}, roles:{…}} — the registry keys
			// live one level down; the whole body is the flat-ok shape.
			var s = (data && data.settings) || {};
			var form = el('form', { class: 'exp-form' });
			var KEYS = ['org_currency', 'enable_mileage_claims', 'allow_route_evidence',
				'allow_self_approve', 'attachment_max_mb', 'inbox_purge_days',
				'retention_years', 'digest_cadence'];
			var BOOL_KEYS = ['enable_mileage_claims', 'allow_route_evidence', 'allow_self_approve'];
			var LABELS = {
				org_currency: t('Default currency'),
				enable_mileage_claims: t('Allow mileage claims'),
				allow_route_evidence: t('Allow route evidence'),
				allow_self_approve: t('Allow self-approval'),
				attachment_max_mb: t('Max attachment size (MB)'),
				inbox_purge_days: t('Receipt inbox purge (days)'),
				retention_years: t('Retention (years)'),
				digest_cadence: t('Digest cadence')
			};
			KEYS.forEach(function (k) {
				if (!(k in s)) return;
				var wrap = el('div', { class: 'exp-field' });
				var id = 'exp-set-' + k;
				wrap.appendChild(el('label', { class: 'exp-label', 'for': id, text: LABELS[k] || k.replace(/_/g, ' ') }));
				if (BOOL_KEYS.indexOf(k) !== -1) {
					// Design-system: hidden '0' + checkbox '1' — FormData last-wins.
					var hid = el('input', { type: 'hidden', name: k, value: '0' });
					var cb = el('input', { type: 'checkbox', id: id, name: k, value: '1' });
					cb.checked = s[k] === '1' || s[k] === 1 || s[k] === true;
					wrap.appendChild(hid);
					wrap.appendChild(cb);
				} else {
					wrap.appendChild(el('input', { class: 'exp-input', id: id, name: k, value: String(s[k]) }));
				}
				form.appendChild(wrap);
			});
			var save = el('button', { type: 'submit', class: 'exp-btn exp-btn--primary', text: t('Save') });
			form.appendChild(save);
			form.addEventListener('submit', function (ev) {
				ev.preventDefault();
				save.disabled = true;
				var fd = new FormData(form);
				var patch = {};
				for (var p of fd.entries()) patch[p[0]] = p[1];
				api('/settings', { method: 'POST', json: patch }).then(function () {
					E.toast('success', t('Settings saved.'));
				}, E.handleError).finally(function () { save.disabled = false; });
			});
			body.appendChild(form);

			// Edge 38 / §12.4b: with the mobility app installed, an unset
			// coexistence mode is a double-payment surface — the admin must
			// pick a pipeline explicitly; never auto-configured, never blocked.
			function renderCoex() {
				api('/integrations/summary').then(function (sum) {
				var mc = (sum && sum.siblings && sum.siblings.mobilitycheck) || {};
				if (!mc.installed) return;
				var co = (sum && sum.coexistence) || {};
				var mode = co.mode || 'unset';

				var section = el('section', { class: 'exp-section', 'aria-labelledby': 'exp-coex-title' });
				section.appendChild(el('h2', { id: 'exp-coex-title', text: t('Mobility app coexistence') }));

				var unset = mode === 'unset';
				var callout = el('aside', {
					class: 'exp-license-callout ' + (unset ? 'exp-license-callout--warning' : 'exp-license-callout--info'),
					role: unset ? 'alert' : 'note'
				});
				var cbody = el('div', { class: 'exp-license-callout__body' });
				cbody.appendChild(el('h3', {
					class: 'exp-license-callout__title',
					text: unset
						? t('Two apps can submit vehicle expenses')
						: (mode === 'a'
							? t('Mode A — the mobility app settles vehicle money')
							: t('Mode B — ExpenseCheck is the single claims pipeline'))
				}));
				cbody.appendChild(el('p', {
					class: 'exp-license-callout__text',
					text: unset
						? t('ExpenseCheck and the mobility app are both installed and no coexistence mode is configured. Pick one pipeline so a trip can never be claimed twice — nothing is blocked until you choose.')
						: (mode === 'a'
							? t('Mileage claims are disabled here; drivers claim private-car kilometres in the mobility app. Applies to new claims only.')
							: t('Drivers claim kilometres here, linked to the mobility app trips. Disable the mobility app’s own expense submit in its settings.'))
				}));
				var help = el('a', {
					href: 'https://nextcloud.software-by-design.de/',
					target: '_blank', rel: 'noopener noreferrer',
					class: 'exp-license-callout__link'
				}, [
					document.createTextNode(t('Handbook: choosing a mode')),
					el('span', { class: 'exp-sr-only', text: t('(opens in a new tab)') })
				]);
				cbody.appendChild(help);
				callout.appendChild(cbody);
				section.appendChild(callout);

				var cards = el('div', { class: 'exp-choice-cards', role: 'radiogroup', 'aria-label': t('Coexistence mode') });
				function modeCard(value, title, hint) {
					var input = el('input', { type: 'radio', name: 'exp-coex-mode', value: value });
					input.checked = (mode === value);
					var label = el('label', { class: 'exp-choice-card' }, [
						input,
						el('span', { class: 'exp-choice-card__copy' }, [
							el('span', { class: 'exp-choice-card__title', text: title }),
							el('span', { class: 'exp-choice-card__hint', text: hint })
						])
					]);
					return label;
				}
				cards.appendChild(modeCard('a',
					t('Mode A — the mobility app settles'),
					t('Mileage claims are turned off here. Drivers submit private-car kilometres in the mobility app’s own module.')));
				cards.appendChild(modeCard('b',
					t('Mode B — ExpenseCheck settles'),
					t('One approval queue and one settlement for all employee money. Requires the mobility app’s own expense submit to be switched off there.')));
				section.appendChild(cards);

				var mcState = el('p', { class: 'exp-hint' });
				mcState.appendChild(document.createTextNode(
					mc.expense_submit_enabled
						? t('The mobility app’s own expense submit is currently ON — switch it off under the mobility app → Settings for Mode B.')
						: t('The mobility app’s own expense submit is off.')));
				var mcLink = el('a', {
					href: OC.generateUrl('/apps/mobilitycheck/settings'),
					text: t('Open the mobility app settings')
				});
				mcState.appendChild(document.createTextNode(' '));
				mcState.appendChild(mcLink);
				section.appendChild(mcState);

				var apply = el('button', { type: 'button', class: 'exp-btn exp-btn--primary', text: t('Apply mode') });
				apply.addEventListener('click', function () {
					var picked = section.querySelector('input[name="exp-coex-mode"]:checked');
					if (!picked) return;
					apply.disabled = true;
					api('/settings', { method: 'POST', json: {
						mc_coexistence_mode: picked.value,
						enable_mileage_claims: picked.value === 'a' ? '0' : '1'
					} }).then(function () {
						var mil = document.getElementById('exp-set-enable_mileage_claims');
						if (mil) mil.checked = picked.value !== 'a';
						E.toast('success', t('Coexistence mode saved.'));
						// Re-render the section with the new state.
						section.remove();
						renderCoex();
					}, function (err) { apply.disabled = false; E.handleError(err); });
				});
				section.appendChild(apply);
				body.appendChild(section);
				}, function () { /* summary endpoint absent → standalone, nothing to show */ });
			}
			renderCoex();
		})();
	};

	views.periods = function () {
		var list = document.getElementById('exp-periods-list');
		var form = document.getElementById('exp-period-form');
		var nameIn = document.getElementById('exp-period-name');
		var startIn = document.getElementById('exp-period-start');
		var endIn = document.getElementById('exp-period-end');
		var carry = document.getElementById('exp-period-carry');
		// Smart default: the month that just ended is what finance closes.
		var now = new Date();
		var prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
		var prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
		function ymd(d) {
			return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
		}
		if (!startIn.value) startIn.value = ymd(prevStart);
		if (!endIn.value) endIn.value = ymd(prevEnd);
		if (!nameIn.value) nameIn.value = ymd(prevStart).slice(0, 7);

		function load() {
			return listFetch(list, null, function () { return api('/periods'); }, function (data) {
				var items = (data && data.periods) || [];
				if (!items.length) return;
				var w = tableWrap([t('Period'), t('From'), t('To'), t('Status'), t('Closed')], true);
				items.forEach(function (p) {
					var actions = [];
					if (p.status === 'closed') {
						var re = el('button', { type: 'button', class: 'exp-btn exp-btn--secondary exp-btn--sm', text: t('Reopen') });
						re.addEventListener('click', function () {
							var fieldId = 'exp-period-reason-' + p.id;
							var wrap = el('div', { class: 'exp-field' });
							wrap.appendChild(el('label', { class: 'exp-label', 'for': fieldId, text: t('Reason') }));
							var reason = el('textarea', { class: 'exp-input', id: fieldId, required: 'required', rows: '3', maxlength: '2000' });
							wrap.appendChild(reason);
							wrap.appendChild(el('p', { class: 'exp-hint', text: t('Reopening is audited. Settled claims stay settled.') }));
							E.openDialog({
								title: t('Reopen {name}?', { name: p.name }), body: wrap, submitLabel: t('Reopen'),
								onSubmit: function () {
									return api('/periods/' + p.id + '/reopen', { method: 'POST', json: { reason: reason.value } })
										.then(function () { E.toast('success', t('Period reopened.')); load(); });
								}
							});
						});
						actions.push(re);
					}
					w.tbody.appendChild(el('tr', {}, [
						tc(t('Period'), el('strong', { text: p.name })),
						tc(t('From'), fmtDate(p.start_on)),
						tc(t('To'), fmtDate(p.end_on)),
						tc(t('Status'), E.badge(p.status === 'closed' ? 'warn' : 'success', p.status === 'closed' ? t('Closed') : t('Open'))),
						tc(t('Closed'), p.closed_at ? fmtDateTime(p.closed_at) + (p.closed_by ? ' · ' + p.closed_by : '') : '—'),
						actionsCell(actions)
					]));
				});
				list.appendChild(w.wrap);
			})();
		}
		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			var btn = form.querySelector('button[type="submit"]');
			if (btn) btn.disabled = true;
			api('/periods', {
				method: 'POST', json: {
					name: nameIn.value, start_on: startIn.value, end_on: endIn.value,
					carry_over: carry.checked ? '1' : '0'
				}
			}).then(function () {
				E.toast('success', t('Period closed.'));
				form.reset();
				load();
			}, E.handleError).finally(function () { if (btn) btn.disabled = false; });
		});
		load();
	};

	views.index = function () {
		var btn = document.getElementById('exp-ob-dismiss');
		var card = document.getElementById('exp-onboarding');
		if (!btn || !card) return;
		btn.addEventListener('click', function () {
			btn.disabled = true;
			api('/onboarding/dismiss', { method: 'POST' }).then(function () {
				card.remove();
			}, function (err) { btn.disabled = false; E.handleError(err); });
		});
	};

	document.addEventListener('DOMContentLoaded', function () {
		var root = document.querySelector('[data-exp-view]');
		if (!root) return;
		var name = root.getAttribute('data-exp-view');
		if (views[name]) views[name](root);
	});
})();
