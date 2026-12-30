// The words engineers use have to lead to the right pages of the chosen vendor: node --test test/
const test = require('node:test'), assert = require('node:assert'), { readFileSync } = require('fs'), path = require('path');
const R = f => readFileSync(path.join(__dirname, '../src', f), 'utf8'), S = JSON.stringify;
const X = new Function('module', ['data', 'intents', 'values', 'library', 'gui', 'places', 'topics'].map(f => R(f + '.js')).join('\n') + ['library', 'questions'].map(f => ';addLibrary(' + S(R(f + '.txt')) + ',COMMANDS)').join('') + ';addGui(' + S(R('gui.txt')) + ');addGuides(GUIDES,COMMANDS);addPlaces(' + S(R('places.txt')) + ');addTopics(' + S(R('topics.txt')) + ');return {COMMANDS,PLACES,TOPICS,TOPIC_PLACE,GUI,pageName,findPlaces,answer}')(undefined);
const first = (q, v) => { const r = X.answer(q, X.COMMANDS, v ? [v] : []); return { r, at: (r.place?.at || []).map(x => x.p.path) }; };

test('every task and description that places.txt and the search name exists', () => {
  X.PLACES.forEach(e => e.tasks.forEach(id => assert.ok(X.COMMANDS.some(c => c.id === id), `${e.id}: ${id}`)));
  Object.entries(X.TOPIC_PLACE).forEach(([t, p]) => { assert.ok(X.TOPICS.some(x => x.id === t), t); assert.ok(X.PLACES.some(x => x.id === p), p); });
  assert.ok(X.PLACES.every(e => e.at.length || e.tasks.length));
});
test('local breakout is not split tunneling, on any vendor', () => {
  const sp = first('local breakout', 'sp').at; assert.match(sp[0], /Business Intent Overlays$/); assert.match(sp[1], /Route Policies$/);
  assert.match(first('local breakout', 'velo').at[0], /Business Policy$/); assert.match(first('local breakout', 'forti').at[0], /SD-WAN Rules$/); assert.match(first('local breakout', 'palo').at[0], /Policy Based Forwarding/);
  ['sp', 'velo', 'forti', 'palo'].forEach(v => assert.ok(!first('local breakout', v).r.und.topic));
});
test('split tunneling for home users is still found', () => { assert.equal(first('split tunnel', 'forti').r.place.e.id, 'split'); assert.equal(first('local internet breakout for home users', 'palo').r.place.e.id, 'split'); });
test('the word of one vendor finds the page of another', () => {
  [['route policy', 'forti', /Policy Routes$/], ['policy route', 'sp', /Route Policies$/], ['vdom', 'palo', /Virtual Systems$/], ['vsys', 'forti', /VDOM$/], ['vip', 'palo', /^Policies > NAT/], ['proxy id', 'forti', /Phase 2 Selectors$/], ['phase 2 selector', 'palo', /Proxy IDs$/], ['edl', 'forti', /External Connectors$/], ['threat feed', 'palo', /External Dynamic Lists$/], ['fsso', 'palo', /User Identification/], ['app-id', 'forti', /Application Control/], ['service route', 'sp', /Management Services$/], ['lacp', 'palo', /Aggregate Ethernet/], ['business policy', 'sp', /Business Intent Overlays$|Route Policies$/]].forEach(([q, v, re]) => assert.match(first(q, v).at[0] || '', re, `${q} on ${v}`));
});
test('vendors that are managed with commands get the right task first', () => {
  [['vpc', 'cisco', 'mclag'], ['vsx', 'cisco', 'mclag'], ['port-channel', 'aruba', 'lag'], ['route-map', 'junos', 'bgpfilter'], ['irb', 'cisco', 'svi|vlan'], ['ip helper', 'junos', 'dhcp'], ['ip sla', 'junos', 'track'], ['route policy', 'cisco', 'pbr']].forEach(([q, v, id]) => assert.match(first(q, v).r.hits[0].id, new RegExp(`^(${id})$`), `${q} on ${v}`));
});
test('words that only look alike do not lead to a subject', () => { ['find out where it breaks', 'hello', 'restart a vm', 'add a disk to the vm'].forEach(q => assert.ok(!['breakout', 'rebootj', 'devhealth'].includes(first(q).r.place?.e.id), q)); });
test('the name of a page brings up that page, for every page of every vendor', () => {
  const V = [...new Set(X.GUI.map(p => p.v))], miss = [];
  V.forEach(v => { const names = new Set(X.GUI.filter(p => p.v === v).map(X.pageName).filter(n => /[a-z]/i.test(n))); names.forEach(n => { const top = first(n, v).r.pages.slice(0, 5).map(x => X.pageName(x.p)); if (!top.includes(n)) miss.push(`${v}: ${n}`); }); });
  assert.deepEqual(miss, []);
});
test('everyday wording leads to the right page', () => {
  [['break out zoom locally', 'sp', /Business Intent Overlays$/], ['exclude subnet from breakout', 'sp', /Business Intent Overlays$/], ['stop advertising a prefix', 'forti', /Network > BGP$/], ['wan2 as backup', 'forti', /SD-WAN/], ['remove old policy', 'forti', /Firewall Policy$/], ['increase bandwidth of site', 'sp', /Deployment$/], ['send traffic to hub', 'velo', /Business Policy$/],
    ['u turn nat', 'palo', /^Policies > NAT/], ['tcp rst from server', 'palo', /Logs > Traffic$/], ['pre-logon', 'palo', /App$/], ['custom app', 'palo', /^Objects > Applications$/], ['admin timeout', 'forti', /System > Settings$/], ['access list', 'sp', /Access Lists$/], ['regional hub', 'sp', /Hubs$/], ['vrrp', 'sp', /VRRP$/], ['ztna', 'forti', /ZTNA$/], ['symmetric return', 'palo', /Static Routes$|Forwarding$/]
  ].forEach(([q, v, re]) => assert.match(first(q, v).r.pages[0]?.p.path || '', re, `${v}: ${q}`));
});
test('words for the command line lead to the right commands', () => {
  [['portfast', 'cisco', 'edgeport'], ['bpdu guard', 'junos', 'edgeport'], ['dmvpn', 'cisco', 'dmvpn'], ['route reflector', 'junos', 'bgprr'], ['route leaking', 'cisco', 'vrfleak'], ['vtp', 'cisco', 'vtp'], ['arp inspection', 'aruba', 'arpsec'], ['undebug all', 'cisco', 'debugoff'], ['mac address table', 'cisco', 'mac'], ['span session', 'cisco', 'svcmirror'], ['hsrp priority', 'cisco', 'vrrp'], ['write erase', 'cisco', 'erase'], ['commit failed', 'junos', 'commiterr'], ['fastpath', 'palo', 'offload']
  ].forEach(([q, v, id]) => assert.ok(first(q, v).r.hits.slice(0, 2).some(h => h.id === id), `${v}: ${q} gave ${first(q, v).r.hits.slice(0, 2).map(h => h.id)}`));
});
