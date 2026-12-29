/* ---------- "Copy ticket", runs inside ServiceNow ---------- */
// Becomes a javascript: bookmark, so it must not use anything from outside the function. Reads the open form and copies it. Sends nothing.
// Classic forms have g_form. The workspaces do not: there the fields are read from the page, through the shadow roots.
function snCopy() {
  const put = x => { const t = document.createElement('textarea'); t.value = x; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); alert(ok ? 'Ticket copied. Go to Cutover and paste it.' : 'The browser blocked copying.'); };
  const each = (root, fn) => root.querySelectorAll('*').forEach(e => { fn(e); if (e.shadowRoot) each(e.shadowRoot, fn); });
  const form = (w, d) => { try { if (w.g_form && w.g_form.getValue) return w; } catch (e) { return null; } if (d > 6) return null; const fr = []; try { each(w.document, e => { if (e.tagName === 'IFRAME') fr.push(e); }); } catch (e) { return null; } for (const f of fr) { const x = form(f.contentWindow, d + 1); if (x) return x; } return null; };
  const o = [], w = form(window, 0);
  if (w) {
    const g = w.g_form, F = 'number:Number,short_description:Short description,company:Company,account:Account,location:Location,cmdb_ci:Configuration item,start_date:Planned start date,end_date:Planned end date,due_date:Due date,description:Description,justification:Justification,implementation_plan:Implementation plan,backout_plan:Backout plan,test_plan:Test plan';
    F.split(',').forEach(f => { const [n, l] = f.split(':'); try { const b = g.getDisplayBox && g.getDisplayBox(n), v = (b && b.value) || g.getValue(n); if (v) o.push(l + ': ' + v); } catch (e) {} });
    try { (g.nameMap || []).forEach(m => { const n = m.prettyName || ''; if (!/^variables\./.test(n)) return; const v = (g.getDisplayValue && g.getDisplayValue(n)) || g.getValue(n); if (v) o.push((m.label || n.slice(10)) + ': ' + v); }); } catch (e) {}
    try { o.push('Link: ' + location.origin + '/' + g.getTableName() + '.do?sys_id=' + g.getUniqueValue()); } catch (e) {}
    return put(o.join('\n'));
  }
  // Workspace. People, states and the reply boxes are left out.
  const SKIP = /^(work notes|(additional )?comments.*|to|cc|bcc|from|subject|search.*|filter.*|is spotlight|spotlight.*|channel|escalation.*|customer selected form|e-?mail.*|.*contact.*|.*assign.*|(sub-? ?)?state|priority|opened.*|closed.*|resol.*|actual.*|billing.*|case type|font.*|.*watch ?list.*)$/i;
  const found = new Map(), clean = s => String(s == null ? '' : s).replace(/\s*\*\s*$/, '').replace(/^\s*\*\s*/, '').trim(), seen = e => e.getClientRects().length > 0;
  const add = (l, v, rank) => { l = clean(l).replace(/\s+/g, ' ').replace(/:$/, ''); v = clean(v); if (!l || l.length > 60 || SKIP.test(l) || !v || /^[-\u2013\u2014]+$/.test(v) || /^[0-9a-f]{32}$/.test(v)) return; const k = l.toLowerCase(), x = found.get(k); if (!x || x.rank < rank) found.set(k, { l, v, rank }); };
  const name = e => {
    const r = e.getRootNode(), by = e.getAttribute('aria-labelledby');
    if (e.labels && e.labels[0]) return e.labels[0].textContent;
    if (by && r.getElementById) { const t = by.split(/\s+/).map(i => { const x = r.getElementById(i); return x && x !== e ? x.textContent : ''; }).join(' ').trim(); if (t) return t; }
    if (e.getAttribute('aria-label')) return e.getAttribute('aria-label');
    for (let p = e, i = 0; p && i < 8; i++) { if (typeof p.label === 'string' && p.label) return p.label; const l = p !== e && p.querySelectorAll ? p.querySelectorAll('label') : []; if (l.length === 1) return l[0].textContent; if (l.length > 1) return ''; p = p.parentNode || p.host; }
    return '';
  };
  each(document, e => { try {
    const t = e.tagName;
    if (t.includes('-') && typeof e.label === 'string' && e.label && seen(e)) { const it = e.selectedItem !== undefined && Array.isArray(e.items) && e.items.find(i => i.id === e.selectedItem); add(e.label, (it && it.label) || e.displayValue || (typeof e.value === 'string' ? e.value : ''), 1); }
    if (!seen(e)) return;
    if (t === 'SELECT') add(name(e), e.selectedOptions[0] && e.selectedOptions[0].textContent, 3);
    else if (t === 'TEXTAREA' || (t === 'INPUT' && !/^(checkbox|radio|hidden|password|file|button|submit)$/.test(e.type))) add(name(e), e.value, 3);
    else if (e.getAttribute('role') === 'combobox') add(name(e), e.innerText, 2);
    else if (t === 'LABEL') { const b = e.parentNode && e.parentNode.children && [...e.parentNode.children].filter(x => x !== e); if (b && b.length === 1 && !b[0].tagName.includes('-') && !b[0].querySelector('input,textarea,select')) add(e.textContent, b[0].innerText, 1); }
  } catch (x) {} });
  const got = found.has('number') || found.has('short description'), sel = String(getSelection());
  if (!got) { if (sel.trim()) return put(sel + '\nLink: ' + location.href); return alert('No ticket found on this page. Open the ticket, or select its text first, then click this again.'); }
  const first = ['number', 'short description'], rest = [...found.keys()].filter(k => !first.includes(k) && k !== 'description');
  [...first, ...rest, 'description'].forEach(k => { const x = found.get(k); if (x) o.push(x.l + ': ' + x.v); });
  put(o.join('\n') + '\nLink: ' + location.href);
}
const BOOKMARK = 'javascript:' + encodeURIComponent(`(${snCopy})()`);
