const t = require('node:test'), a = require('node:assert/strict'), fs = require('fs'), L = require('../src/logic.js');
const D = new Function(fs.readFileSync(__dirname + '/../src/data.js', 'utf8') + ';return {COMMANDS,GUIDES,RECIPES,BULK,VAR_LABELS,VENDORS}')();
t('cidr', () => { const p = L.parseCidr('10.1.2.77/27'); a.equal(p.network, '10.1.2.64'); a.equal(p.broadcast, '10.1.2.95'); a.equal(p.mask, '255.255.255.224'); a.equal(p.hosts, 30); a.equal(L.parseCidr('10.0.0.0 255.255.0.0').len, 16); a.equal(L.parseCidr('0.0.0.0/0').mask, '0.0.0.0'); a.equal(L.parseCidr('10.0.0.1/31').hosts, 2); a.equal(L.parseCidr('300.1.1.1'), null); });
t('range and overlap', () => { a.deepEqual(L.rangeToCidrs('10.0.0.1', '10.0.0.6'), ['10.0.0.1/32', '10.0.0.2/31', '10.0.0.4/31', '10.0.0.6/32']); a.deepEqual(L.rangeToCidrs('0.0.0.0','255.255.255.255'), ['0.0.0.0/0']); a.equal(L.findOverlaps('10.0.0.0/8\n10.1.0.0/16\n192.168.0.0/24').hits.length, 1); });
t('ticket', () => { const r = L.parseTicket('Number\nCHG0041234\nShort description: Add VLAN 120 on FortiGate\nCompany\tAcme Ltd\nPlanned start date\n2027-01-14 22:00:00\nPlanned end date: 15/01/2027 02:00\nConfiguration item: acme-fw-01'); a.equal(r.num, 'CHG0041234'); a.equal(r.title, 'Add VLAN 120 on FortiGate'); a.equal(r.customer, 'Acme Ltd'); a.equal(r.start, '2027-01-14T22:00'); a.equal(r.end, '2027-01-15T02:00'); a.equal(r.device, 'acme-fw-01'); a.equal(r.vendor, 'forti'); });
const cfg = `config system global
    set hostname "ACME-FW-01"
end
config system admin
    edit "admin"
        set password ENC SH2abcdefg+/xyz=
    next
end
config vpn ipsec phase1-interface
    edit "to-hq"
        set remote-gw 203.0.113.10
        set psksecret ENC AAAABBBBcccc==
        set comments "Acme HQ tunnel"
    next
end
        set ip 203.0.113.9 255.255.255.248
        set gateway 10.1.1.1
set deviceconfig system hostname PA-ACME
set mgt-config users admin phash $1$abcd$efghijkl
set network ike gateway G authentication pre-shared-key key -AQ==abcDEF123=
set security ike policy P pre-shared-key ascii-text "$9$secretjunos"
snmp-server community Sup3rRO ro
set snmp community PubL1c authorization read-only
password: hunter22
contact john@acme.com CHG0041234 00:11:22:33:44:55 vpn.acme.com 2001:db8:1::5
ACME-FW-01 # get system status`;
t('sanitizer hides and restores', () => { const r = L.sanitize(cfg, { names: ['Acme'] });
  for (const x of ['203.0.113', 'SH2abc', 'AAAABBBB', 'abcd$efg', 'abcDEF', 'secretjunos', 'Sup3rRO', 'PubL1c', 'hunter22', 'john@', 'CHG0041234', '00:11:22', '2001:db8']) a.ok(!r.text.includes(x), 'leaked ' + x + '\n' + r.text);
  a.ok(!/acme/i.test(r.text), r.text); a.ok(r.text.includes('255.255.255.248') && r.text.includes('10.1.1.1')); a.ok(r.legend.length === 1); a.ok(r.review.length);
  a.ok(L.restore(r.text, r.map).includes('set remote-gw 203.0.113.10')); a.ok(!L.sanitize(cfg, { privateIps: true }).text.includes('10.1.1.1')); });
t('sanitizer many labels restore', () => { const ips = Array.from({ length: 15 }, (_, i) => `198.51.100.${i + 1}`).join('\n'), r = L.sanitize(ips); a.equal(L.restore(r.text, r.map), ips); });
t('compare', () => { const r = L.compareOutputs('192.0.2.1 65001 100 200 3d04h Established 120\n192.0.2.9 65002 5 5 1d01h Established 10\nport1 up 1000\n10.5.0.0/16 via 192.0.2.1\nsame', '192.0.2.1 65001 9 9 00:01:10 Active\n192.0.2.9 65002 7 8 1d02h Established 10\nport1 up 1000\n10.6.0.0/16 via 192.0.2.1\nsame');
  a.equal(r.attention.length, 1); a.equal(r.numbers.length, 1); a.deepEqual(r.missing, ['10.5.0.0/16 via 192.0.2.1']); a.deepEqual(r.added, ['10.6.0.0/16 via 192.0.2.1']); a.equal(r.same, 2); });
const kvm = fs.readFileSync(__dirname + '/kvm-sample.txt', 'utf8');
t('kvm map', () => { const r = L.parseKvm(kvm); a.equal(r.vms.length, 3); const f = r.vms[0]; a.equal(f.name, 'fgt-edge'); a.equal(f.info['CPU(s)'], '4'); a.equal(f.nics.length, 2); a.equal(f.nics[0].up[0].n, 'eth0'); a.equal(f.nics[1].up[0].parent, 'eth1'); a.equal(f.disks[0].p, '/data/vm/fgt.qcow2');
  const w = r.warn.join('\n'); for (const x of ['old-router is shut off', 'physical port eth1 on br-lan is down', 'passthrough', '91% full', 'autostart is off']) a.ok(w.includes(x), x + '\n' + w); });
t('bulk presets render', () => { for (const b of D.BULK) { const r = L.bulkRender(b, L.parseTable(b.head + '\n' + b.rows)); a.deepEqual(r.warn, [], b.n); a.ok(!r.config.includes('{{'), b.n); } a.ok(L.bulkRender(D.BULK[0], L.parseTable('name\tsubnet\tcomment\nA\t10.1.1.9/24\tx')).config.includes('set subnet 10.1.1.0 255.255.255.0')); });
t('recipe round trip and texts', () => { const c = { title: 'x', vars: { device: 'fw-01', vlan_id: '120' }, impact: '', plan: { pre: [{ t: 'Check fw-01' }], steps: [{ t: 'Add VLAN 120', c: 'vlan 120' }], test: [], back: [] }, log: [] }; const r = L.toRecipe(c, 'mine'); a.deepEqual(r.steps, [['Add VLAN {{vlan_id}}', 'vlan {{vlan_id}}']]); a.deepEqual(r.vars.sort(), ['device', 'vlan_id']); a.equal(L.changeTexts(c).length, 10); });
t('library is consistent', () => { const used = new Set(); D.COMMANDS.forEach(x => Object.entries(x.v).forEach(([k, v]) => { a.ok(D.VENDORS[k]); (v.cli || []).forEach(y => L.varsIn(y.cmd).forEach(z => used.add(z))); }));
  D.GUIDES.forEach(g => g.s.forEach(s => L.varsIn(s[1]).forEach(z => used.add(z)))); D.RECIPES.forEach(r => { const u = L.varsIn(JSON.stringify([r.pre, r.steps, r.test, r.back, r.impact])); u.forEach(z => { used.add(z); a.ok(r.vars.includes(z), `${r.id} misses ${z}`); }); r.vars.forEach(z => a.ok(u.includes(z) || z === 'device', `${r.id} unused ${z}`)); });
  used.forEach(z => a.ok(D.VAR_LABELS[z], 'no label ' + z)); const ids = [...D.COMMANDS, ...D.GUIDES, ...D.RECIPES].map(x => x.id); });
