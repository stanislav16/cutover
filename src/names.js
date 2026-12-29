/* ---------- Possible names in a cleaned text ---------- */
// The Sanitizer cannot know who a customer is. It can tell which words are not ordinary: neither English, nor used anywhere in this app.
const NM = { word: new Set(), person: new Set(), place: new Set() };
function addKnown(english, people, own) {
  const w = t => t.split('\n').filter(l => !l.startsWith('//')).join(' ').split(/\s+/).filter(Boolean), [a, b] = people.split('places:');
  w(english).concat(w(own)).forEach(x => NM.word.add(x)); w(a.replace('people:', '')).forEach(x => NM.person.add(x)); w(b).forEach(x => NM.place.add(x));
}
const NM_USER = /^(?:admin|administrator|root|user|users|guest|test|local|name|password|group|role|class|privilege|radius|tacacs|ldap|any|all|cannot|can|is|was|and|or|to|the|has|with|from|for|on|at|in|access|account|accounts|login|authentication|profile|id|info|list|interface|mode)$/i;
// Vendor words that stand in front of a number and are not a circuit or a site code
const NM_CODE = /^(?:RFC|CVE|AS|ASN|VLAN|VNI|VXLAN|PA|EX|MX|SRX|QFX|ACX|FG|FGT|FAP|FSW|KB|SHA|AES|MD|TCP|UDP|PORT|ISO|IEEE|WS|CR|ISR|ASR|ASA|CAT|DH|USG|SP|EC|XE|XR|OS|IOS|PAN|HTTP|RSA|DES|SSH|TLS|SSL|IP|IKE|NAT|ACL|SNMP|JSA|TSB|FN|CSC|HOST|NAME|TICKET|DOMAIN|EMAIL|SERIAL|MAC|SERVICE|UTC|GMT|SFP|QSFP|CAPWAP|ID)$/;
const nmKnown = w => { const l = w.toLowerCase(), W = NM.word; if (W.has(l)) return true; if (NM.person.has(l) || NM.place.has(l)) return false; // Peter is not pet + er
  for (const [s, r] of [['s', ''], ['es', ''], ['ies', 'y'], ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ly', ''], ['er', ''], ['er', 'e'], ['able', ''], ['ment', ''], ["'s", '']]) if (l.endsWith(s) && l.length - s.length > 2 && W.has(l.slice(0, -s.length) + r)) return true;
  const dbl = l.match(/^(.{2,}(.))\2(?:ed|ing|er)$/); if (dbl && W.has(dbl[1])) return true;
  const pre = l.match(/^(?:re|un|non|pre|sub|multi|inter|auto)(.{4,})$/); return !!pre && W.has(pre[1]); };
// Returns [{ v: text, n: how often, sure: bool, line }], the likely ones first
function possibleNames(text, o = {}) {
  const fine = new Set((o.fine || []).map(x => x.toLowerCase())), out = new Map();
  const put = (v, sure, line) => { v = v.trim(); const k = v.toLowerCase(); if (v.length < 2 || fine.has(k)) return; const x = out.get(k); if (x) { x.n++; x.sure ||= sure; } else out.set(k, { v, n: 1, sure, line }); };
  let users = false;
  text.split('\n').forEach((raw, i) => {
    if (/^\s*config\s/.test(raw)) users = /config (?:user local|system admin)\b/.test(raw); else if (/^end\b/.test(raw)) users = false;
    const login = users && raw.match(/^\s*edit\s+"?([^"\n]+?)"?\s*$/); if (login && !NM_USER.test(login[1]) && /[a-z]/i.test(login[1]) && !/^(?:NAME|HOST|EMAIL|DOMAIN)_\d+$/.test(login[1])) { put(login[1], true, i + 1); return; }
    const line = i + 1, gap = m => ' '.repeat(m.length - 1) + '|';
    let s = raw.slice(0, 2000).replace(/<SECRET_REMOVED>|(?<![A-Za-z0-9])(?:NAME|HOST|EMAIL|TICKET|SERVICE|SERIAL|MAC|PUBLIC_IPV6|PUBLIC_IP|PRIVATE_IP|DOMAIN)_\d+(?![A-Za-z0-9])/g, gap).replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, gap).replace(/[A-Za-z0-9+\/]{40,}={0,2}/g, gap);
    const grab = (re, g = 0) => { s = s.replace(re, (...m) => { const v = m[g].trim(); if ((v.match(/\d/g) || []).length < 7 || /^\d{1,4}[.\/-]\d{1,2}[.\/-]\d{1,4}(?!\d)/.test(v)) return m[0]; put(v, true, line); return m[0].replace(m[g], gap(m[g])); }); };
    grab(/(?<![\w.:\/-])(?:\+|00)\d[\d ().\/-]{6,18}\d(?![\w:])/g); grab(/(?<![\w.:\/-])0\d{1,4}[ .\/-]\d{2,4}(?:[ .\/-]?\d{2,4}){1,3}(?![\w:]|[.\/]\d)/g); grab(/(?<![\w.:\/-])\(?\d{3}\)?[ -]\d{3}-\d{4}(?![\w-])/g); grab(/\b(?:phone|tel|telephone|mobile|gsm|cell|call(?: (?:me|him|her|us|them))?(?: (?:on|at))?)[ .:]+(\d[\d ()\/-]{5,}\d)/gi, 1);
    s = s.replace(/(?<![\w-])([A-Z]{2,6})[-\/ ]?(\d{4,})(?![\w-])/g, (m, a) => { if (NM_CODE.test(a)) return m; if (/ /.test(m) && !/circuit|cct|ckt|line id|service id|order|contract/i.test(raw)) return m; put(m, true, line); return gap(m); });
    s = s.replace(/^(\s*(?:set\s+system\s+login\s+)?user(?:name)?\s+"?)([A-Za-z][\w.-]{2,30})(?=["\s]|$)/i, (m, a, u) => { if (NM_USER.test(u) || (/^\s*user\s/i.test(a) && nmKnown(u) && !NM.person.has(u.toLowerCase()))) return m; put(u, true, line); return a + gap(u); });
    // Words side by side form one name: Norwind Logistics, Peter Lang. A place stays apart.
    const T = [...s.matchAll(/[\p{L}\p{M}\d]+(?:['’][\p{L}]+)?/gu)].map(m => { const w = m[0].replace(/['’]s$/, ''), a = m.index, b = a + w.length, l = w.toLowerCase(), core = w.replace(/^\d+|\d+$/g, ''), c = core.toLowerCase();
      const cap = /^\p{Lu}/u.test(w), upper = w === w.toUpperCase(), before = s.slice(0, a), start = !/[\p{L}\d]/u.test(before) || /[.!?:|>]\s*$/.test(before), joined = /[-_.\/]$/.test(before) || /^[-_.\/][\p{L}\d]/u.test(s.slice(b));
      let kind = ''; if (core.length > 2 && !/\d/.test(core) && w.length < 25) { const parts = core.match(/\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+/gu) || [core], known = nmKnown(core) || (parts.length > 1 && parts.every(p => p.length < 3 || nmKnown(p)));
        const who = NM.place.has(c) ? 'place' : NM.person.has(c) ? 'person' : ''; kind = who && !known ? who : who && cap && !upper && !start && !joined && !/[>|]/.test(s) ? who : known ? '' : 'odd'; }
      return { w, a, b, kind, cap, upper, start, joined }; });
    for (let j = 0; j < T.length; j++) { const t = T[j]; if (!t.kind) continue; let k = j;
      if (t.cap && t.kind !== 'place') for (;;) { if (T[k + 1] && T[k + 2]?.cap && /^(?:de|der|den|van|von|di|da|del|el|al|bin|la|le)$/.test(T[k + 1].w) && s.slice(T[k].b, T[k + 1].a) === ' ' && s.slice(T[k + 1].b, T[k + 2].a) === ' ') { k += 2; continue; } if (!(T[k + 1] && k - j < 4 && T[k + 1].cap && T[k + 1].w.length > 1 && T[k + 1].kind !== 'place' && T[k].b + 1 === T[k + 1].a && s[T[k].b] === ' ' && (!T[k + 1].upper || t.upper || T[k + 1].w.length > 4))) break; k++; }
      put(s.slice(t.a, T[k].b), t.kind !== 'odd' || (t.cap && !(t.upper && t.w.length < 5)) || k > j, line); j = k; }
    // Everyday words can be a name too: for Blue Peak Hotels, this is Mark
    for (const m of s.matchAll(/\b(?:customer|client|company|from|for|at|by|behalf of)\s*:?\s+((?:\p{Lu}\p{Ll}+ ){1,2}\p{Lu}\p{Ll}+)/gu)) { const ws = m[1].split(' '); if (ws.every(w => nmKnown(w)) && !/^(?:Palo Alto|Silver Peak|Velo Cloud|Forti|Juniper|Cisco|Aruba|Active Directory|Microsoft|Google|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/.test(m[1])) put(m[1], true, line); }
    const me = s.match(/(?:\b(?:[Tt]his is|[Mm]y name is|I am|I'm|[Cc]ontact|[Cc]all|[Aa]sk for|[Ss]peak to|[Tt]hanks,?|[Rr]egards,?|[Aa]ttn:?|Mrs?\.?|Ms\.?|Dr\.?|Hi|Hello|Dear)\s+)(\p{Lu}\p{Ll}{2,})(?=[\s,.!]|$)/u); if (me && nmKnown(me[1]) && NM.person.has(me[1].toLowerCase())) put(me[1], true, line);
  });
  return [...out.values()].sort((x, y) => y.sure - x.sure || x.line - y.line);
}
if (typeof module !== 'undefined') module.exports = { possibleNames, addKnown, NM };
