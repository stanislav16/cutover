// Every word the app itself uses, in its commands, menus, errors and wording. Together with src/english.txt these are the words
// the Sanitizer takes for ordinary. A word that is only ever written with a capital may be an example customer, so those need two sources.
module.exports = read => {
  const E = new Set(read('english.txt').split('\n').filter(l => !l.startsWith('//')).join(' ').split(/\s+/)), P = new Set(read('people.txt').toLowerCase().match(/[a-z]{3,}/g)), low = new Set(), cap = {};
  const add = (t, i, trust) => { for (const w of t.match(/[A-Za-z]{2,}/g) || []) { const l = w.toLowerCase(); if (l.length > 24 || E.has(l) || P.has(l) || /^(acme|contoso|example corp|initech|globex)$/.test(l)) continue; if (trust || w === l || w === w.toUpperCase()) low.add(l); else (cap[l] ||= new Set()).add(i); } };
  ['gui.txt', 'library.txt', 'errors.txt', 'data.js', 'review.js', 'translate.js', 'translate-write.js', 'vpn.js', 'checks.js', 'library.js', 'decode.js'].forEach((f, i) => add(read(f), i, true));
  ['questions.txt', 'topics.txt', 'wording.txt', 'words.txt', 'requests.txt', 'kb.js', 'lists.js', 'forms.js', 'request.js', 'tickets.js', 'values.js', 'logic.js'].forEach((f, i) => add(read(f), i, false));
  Object.entries(cap).forEach(([w, s]) => s.size > 1 && low.add(w));
  return [...low].sort().join(' ');
};
