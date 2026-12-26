const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const X = new Function(['logic', 'review', 'translate', 'translate-write'].map(f => fs.readFileSync(path.join(__dirname, '../src', f + '.js'), 'utf8')).join('\n') + ';return { trTranslate, trVerify, reviewConfig }')();
const A = require('./translate.samples.js'), V = Object.keys(A), tr = (from, to, map, text = A[from]) => X.trTranslate({ text, from: '', to, map }), left = r => r.left.map(l => l.c + ' ' + l.why).join('\n');

test('every vendor pair reads back the same', () => { for (const f of V) for (const t of V) { if (f === t) continue; const r = tr(f, t); assert.equal(r.from, f); assert.deepEqual(r.diff, [], `${f} > ${t}`); assert.ok(r.config.length > 100); } });
test('same vendor and unknown text are refused', () => { assert.ok(tr('forti', 'forti').same); assert.equal(X.trTranslate({ text: 'hello there', to: 'palo' }).config, ''); });
test('a changed or removed rule, address, route or VLAN tag is noticed', () => {
  const cases = [['forti', 'palo', /action drop/, 'action allow'], ['forti', 'palo', /10\.1\.0\.10\/32/, '10.1.0.11/32'], ['forti', 'junos', /then deny/, 'then permit'], ['palo', 'forti', /set vlanid 20/, 'set vlanid 21'], ['asa', 'forti', /set gateway 10\.1\.0\.254/, 'set gateway 10.1.0.253'], ['cisco', 'aruba', /range 9001 65535/, 'range 9000 65535'], ['cisco', 'junos', /then discard/, 'then accept'], ['junos', 'asa', /access-group .*\n/, '']];
  for (const [f, t, a, b] of cases) { const r = tr(f, t); assert.match(r.config, a); assert.ok(X.trVerify(r.ctx, r.config.replace(a, b)).length, `${f} > ${t} ${a}`); }
});
test('a rule that cannot be translated is a stop finding, never a wider rule', () => {
  const r = tr('forti', 'palo'); assert.ok(r.finds.some(f => f.s === 'stop' && /Block geo/.test(f.t))); assert.doesNotMatch(r.config, /Block geo/); assert.match(left(r), /Block geo/);
  const p = tr('palo', 'forti'); assert.doesNotMatch(p.config, /"Users"/); assert.match(left(p), /source-user/);
});
test('NAT, VPN and routing protocols are listed', () => { assert.match(left(tr('forti', 'palo')), /firewall vip[\s\S]*router bgp/); assert.match(left(tr('asa', 'forti')), /nat \(inside,outside\)[\s\S]*tunnel-group/); });
test('firewall rules are not written to a router', () => { for (const t of ['cisco', 'aruba']) { const r = tr('forti', t); assert.ok(r.finds.some(f => f.s === 'stop' && /router or switch/.test(f.t))); assert.doesNotMatch(r.config, /permit/); } });
test('backup routes stay backup routes', () => { const c = tr('forti', 'junos').config; assert.match(c, /10\.50\.0\.0\/16 qualified-next-hop 10\.1\.0\.254 preference 10\n.*203\.0\.113\.3 preference 20/); assert.match(tr('cisco', 'aruba').config, /10\.1\.10\.254 distance 1\n.*distance 250/); });
test('new names are used everywhere', () => {
  const r = tr('forti', 'palo', { 'if:port1': 'ethernet1/1', 'if:port2': 'ethernet1/2', 'zone:Inside': 'trust', 'zone:port1': 'untrust' });
  assert.deepEqual(r.open, []); assert.deepEqual(r.diff, []); assert.match(r.config, /set zone trust network layer3 ethernet1\/2\.20/); assert.match(r.config, /rules Out to untrust/); assert.doesNotMatch(r.config, /[<>]/);
});
test('unfilled port names are reported', () => assert.deepEqual(tr('forti', 'palo').open.slice(0, 2), ['<port1>', '<port2>']));
test('disabled rules stay disabled', () => { assert.match(tr('forti', 'palo').config, /policy-7 disabled yes/); assert.match(tr('forti', 'junos').config, /deactivate security policies global policy policy-7/); assert.match(tr('palo', 'asa').config, /inactive/); });
test('two old names never become one', () => {
  const t = 'config firewall address\nedit "a(1)"\nset subnet 10.0.0.1 255.255.255.255\nnext\nedit "a[1]"\nset subnet 10.0.0.2 255.255.255.255\nnext\nend'; const r = X.trTranslate({ text: t, from: 'forti', to: 'palo' });
  assert.equal(new Set(r.config.match(/set address \S+/g)).size, 2); assert.deepEqual(r.diff, []);
});
test('the translated config passes through the config review without crashing', () => { for (const f of V) for (const t of V) if (f !== t) assert.ok(X.reviewConfig({ text: tr(f, t).config, vendor: t })); });
test('Palo Alto route distances stay between 10 and 240, in the same order', () => { for (const f of V) if (f !== 'palo') { const r = tr(f, 'palo'), d = [...r.config.matchAll(/admin-dist (\d+)/g)].map(x => +x[1]); assert.ok(d.length && d.every(x => x >= 10 && x <= 240), `${f} ${d}`); assert.deepEqual(r.diff, []); } });
test('odd input does not crash', () => { for (const to of V) { X.trTranslate({ text: 'config system interface\n edit "a"\n  set interface "a"\n  set vlanid 5\n next\nend', from: 'forti', to, map: {} }); X.trTranslate({ text: A.asa, from: 'cisco', to, map: {} }); X.trTranslate({ text: A.cisco, from: 'asa', to, map: {} }); } });
