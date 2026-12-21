/**
 * Nextcloud dashboard widget: "Claims awaiting my approval" + "My open claims".
 *
 * Runs on the NC dashboard, where none of ExpenseCheck's page scripts/styles
 * load — so it is deliberately self-contained: OC for URL/token/l10n, plain
 * markup, no EXP kernel and no app CSS dependency.
 */
(function () {
	'use strict';

	var marker = document.querySelector('[data-id="expensecheck"]');
	if (!marker) {
		// Fallback: find the panel by its visible title (layout DOM may vary).
		var panels = document.querySelectorAll('.panel');
		for (var i = 0; i < panels.length; i++) {
			var h = panels[i].querySelector('.panel--header h2');
			if (h && h.textContent.trim() === 'ExpenseCheck') {
				marker = panels[i].querySelector('.panel--content');
				break;
			}
		}
	}
	var root = marker;
	if (!root || !window.OC) {
		return;
	}
	var panelContent = root.closest ? root.closest('.panel--content') : null;
	if (panelContent) {
		panelContent.classList.remove('loading');
	}

	function t(text, vars) {
		var out = (OC.L10N && OC.L10N.translate) ? OC.L10N.translate('expensecheck', text) : text;
		if (vars) {
			Object.keys(vars).forEach(function (k) {
				out = out.split('{' + k + '}').join(String(vars[k]));
			});
		}
		return out;
	}

	function api(path) {
		return fetch(OC.generateUrl('/apps/expensecheck/api' + path), {
			credentials: 'same-origin',
			headers: {
				Accept: 'application/json',
				requesttoken: OC.requestToken,
				'OCS-APIREQUEST': 'true'
			}
		}).then(function (res) {
			if (!res.ok) {
				throw new Error('HTTP ' + res.status);
			}
			return res.json();
		});
	}

	function line(label, count, href) {
		var a = document.createElement('a');
		a.className = 'widget-expensecheck__line';
		a.href = href;
		a.style.cssText = 'display:flex;justify-content:space-between;gap:8px;padding:6px 0;text-decoration:none;color:inherit';
		var l = document.createElement('span');
		l.textContent = label;
		var c = document.createElement('strong');
		c.textContent = String(count);
		a.appendChild(l);
		a.appendChild(c);
		return a;
	}

	function render(pending, open) {
		root.textContent = '';
		if (!pending && !open) {
			var p = document.createElement('p');
			p.className = 'widget-expensecheck__empty';
			p.textContent = t('Nothing awaiting you right now.');
			root.appendChild(p);
			return;
		}
		if (pending) {
			root.appendChild(line(t('Claims awaiting your approval'), pending,
				OC.generateUrl('/apps/expensecheck/inbox')));
		}
		if (open) {
			root.appendChild(line(t('My open claims'), open,
				OC.generateUrl('/apps/expensecheck/claims')));
		}
	}

	function renderError() {
		root.textContent = '';
		var a = document.createElement('a');
		a.href = OC.generateUrl('/apps/expensecheck/');
		a.textContent = t('Open ExpenseCheck');
		var p = document.createElement('p');
		p.textContent = t('Could not load your claims right now.') + ' ';
		p.appendChild(a);
		root.appendChild(p);
	}

	Promise.all([
		api('/inbox'),
		api('/claims')
	]).then(function (results) {
		var pending = ((results[0] && results[0].claims) || []).length;
		var openStatuses = { draft: 1, submitted: 1, changes_requested: 1 };
		var open = ((results[1] && results[1].claims) || []).filter(function (c) {
			return openStatuses[c.status];
		}).length;
		render(pending, open);
	}).catch(function (e) {
		// Uniform-404 door denial renders nothing (no existence oracle);
		// a real network/server failure offers one recovery link.
		if (e && /HTTP (403|404)/.test(e.message)) {
			return;
		}
		renderError();
	});
})();
