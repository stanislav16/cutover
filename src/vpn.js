/* ---------- VPN builder: one IKEv2 tunnel, for one end or both ---------- */
// Default names per vendor: WAN, LAN, tunnel interface.
const VPN_V = { forti: ['wan1', 'internal', '', 'FortiGate'], palo: ['ethernet1/1', 'trust', 'tunnel.10', 'Palo Alto'], junos: ['ge-0/0/0.0', 'trust', 'st0.10', 'Juniper SRX'], cisco: ['GigabitEthernet0/0/0', '', '', 'Cisco router'], asa: ['outside', 'inside', '', 'Cisco ASA'] };
const vpnNets = s => String(s || '').split(/[\s,;]+/).filter(Boolean);
const cidrTxt = c => `${c.network}/${c.len}`;
// The other end of the same tunnel, with its own device settings.
const vpnFar = p => ({ ...p, ...p.far, name: p.far.name || p.name, me: p.peer, peer: p.me, local: p.remote, remote: p.local });
function vpnCheck(p) {
  const err = [], side = (s, t) => { const raw = vpnNets(s), l = raw.map(parseCidr); raw.forEach((x, i) => { if (!l[i]) err.push(`${t} network "${x}" must look like 10.1.0.0/24.`); }); if (!raw.length) err.push(`${t} network must look like 10.1.0.0/24.`); return l.filter(Boolean); };
  const hit = (a, b) => a.net <= b.last && b.net <= a.last, L = side(p.local, 'Our'), R = side(p.remote, 'Their');
  if (ipToInt(p.me) === null) err.push('Our public IP must be an IP address.'); if (ipToInt(p.peer) === null) err.push('Their public IP must be an IP address.'); else if (p.me === p.peer) err.push('Both sides have the same public IP.');
  L.forEach(a => R.forEach(b => { if (hit(a, b)) err.push(`${cidrTxt(a)} and ${cidrTxt(b)} are on both sides and overlap. This needs NAT, which the builder does not cover.`); }));
  [L, R].forEach(l => l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (hit(a, b)) err.push(cidrTxt(a) === cidrTxt(b) ? `${cidrTxt(a)} is listed twice.` : `${cidrTxt(a)} and ${cidrTxt(b)} on the same side overlap. Keep the larger one.`); })));
  if (L.length * R.length > 50) err.push(`This makes ${L.length * R.length} network pairs. Combine networks to get to 50 or fewer.`);
  for (const [k, t] of [['life1', 'Phase 1'], ['life2', 'Phase 2']]) if (!/^\d+$/.test(p[k]) || +p[k] < 180 || +p[k] > 86400) err.push(`${t} lifetime must be from 180 to 86400 seconds.`);
  return { err, L, R };
}
function vpnDevCheck(p) {
  const err = [], v = p.vendor, nm = VPN_V[v][3], ok = x => /^[\w./:-]+$/.test(x || ''), num = (x, a, b) => /^\d+$/.test(x || '') && +x >= a && +x <= b;
  if (!/^[\w-]{1,15}$/.test(p.name)) err.push('Tunnel name: up to 15 letters, numbers, - or _.');
  if (!ok(p.wan)) err.push(`${nm}: fill in the WAN interface.`); if (v !== 'cisco' && !ok(p.lan)) err.push(`${nm}: fill in the LAN ${v === 'palo' || v === 'junos' ? 'zone' : 'interface'}.`);
  if ((v === 'palo' || v === 'junos') && !ok(p.zone)) err.push(`${nm}: fill in the VPN zone.`);
  if (v === 'palo' && !/^tunnel\.\d+$/.test(p.tun)) err.push('Palo Alto: the tunnel interface looks like tunnel.10.'); if (v === 'palo' && !ok(p.vr)) err.push('Palo Alto: fill in the virtual router.');
  if (v === 'junos' && !/^st0\.\d+$/.test(p.tun)) err.push('Juniper SRX: the tunnel interface looks like st0.10.'); if (v === 'junos' && !/\.\d+$/.test(p.wan)) err.push('Juniper SRX: the WAN interface needs its unit, like ge-0/0/0.0.');
  if (v === 'cisco' && !num(p.tunNo, 0, 2147483647)) err.push('Tunnel number must be a number, like 10.');
  if (v === 'asa' && !num(p.seq, 1, 65535)) err.push('Crypto map number must be from 1 to 65535.'); if (v === 'asa' && !/^[\w-]+$/.test(p.cmap)) err.push('Crypto map name: letters, numbers, - or _.');
  // With AES-GCM these two choose the phase 1 PRF themselves, so the other settings must follow.
  if (p.enc === 'aes256gcm') { const need = v === 'junos' ? 'sha384' : v === 'palo' ? (+p.dh >= 20 ? 'sha384' : 'sha256') : p.hash;
    if (need !== p.hash) err.push(v === 'junos' ? 'With AES-256-GCM, Juniper SRX always uses SHA-384 in phase 1. Set the hash to SHA-384.' : `With AES-256-GCM, Palo Alto picks the phase 1 hash from the DH group. Group ${p.dh} means ${need === 'sha384' ? 'SHA-384' : 'SHA-256'}, so set the hash to that${p.hash === 'sha384' ? ', or use DH group 20' : ''}.`); }
  return err;
}
const VPN_MAKE = {
  forti(p, x) {
    const { n, L, R, gcm, pairs } = x, e = p.enc === 'aes128' ? 'aes128' : 'aes256', f1 = gcm ? `aes256gcm-prf${p.hash}` : `${e}-${p.hash}`, f2 = gcm ? 'aes256gcm' : `${e}-${p.hash}`, q = l => l.map(a => `"${a.id}"`).join(' ');
    const rule = (d, si, di, s, t) => `    edit 0\n        set name "${n}-${d}"\n        set srcintf "${si}"\n        set dstintf "${di}"\n        set srcaddr ${q(s)}\n        set dstaddr ${q(t)}\n        set action accept\n        set schedule "always"\n        set service "ALL"\n        set logtraffic all\n    next`;
    return { config: `config vpn ipsec phase1-interface
    edit "${n}"
        set interface "${p.wan}"
        set ike-version 2
        set peertype any
        set net-device disable
        set proposal ${f1}
        set dhgrp ${p.dh}
        set keylife ${p.life1}
        set remote-gw ${p.peer}
        set psksecret <PSK>
    next
end
config vpn ipsec phase2-interface
${pairs.map(t => `    edit "${n}-p2${t.no}"
        set phase1name "${n}"
        set proposal ${f2}
        set pfs enable
        set dhgrp ${p.dh}
        set keylifeseconds ${p.life2}
        set auto-negotiate enable
        set src-subnet ${t.l.network} ${t.l.mask}
        set dst-subnet ${t.r.network} ${t.r.mask}
    next`).join('\n')}
end
config firewall address
${[...L, ...R].map(a => `    edit "${a.id}"\n        set subnet ${a.network} ${a.mask}\n    next`).join('\n')}
end
config router static
${R.map(r => `    edit 0\n        set dst ${r.network} ${r.mask}\n        set device "${n}"\n        set comment "VPN ${n}"\n    next\n    edit 0\n        set dst ${r.network} ${r.mask}\n        set blackhole enable\n        set distance 254\n        set comment "VPN ${n}"\n    next`).join('\n')}
end
config firewall policy
${rule('out', p.lan, n, L, R)}
${rule('in', n, p.lan, R, L)}
end`,
      undo: `config firewall policy
    delete <POLICY-ID-OUT>
    delete <POLICY-ID-IN>
end
config router static
${R.map((_, i) => `    delete <ROUTE-ID-${2 * i + 1}>\n    delete <ROUTE-ID-${2 * i + 2}>`).join('\n')}
end
config vpn ipsec phase2-interface
${pairs.map(t => `    delete "${n}-p2${t.no}"`).join('\n')}
end
config vpn ipsec phase1-interface
    delete "${n}"
end
config firewall address
${[...L, ...R].map(a => `    delete "${a.id}"`).join('\n')}
end`,
      before: ['show vpn ipsec phase1-interface', ...R.map(r => `get router info routing-table details ${r.network}`)],
      verify: ['get vpn ipsec tunnel summary', `diagnose vpn ike gateway list name ${n}`, `diagnose vpn tunnel list name ${n}`],
      notes: ['The two policies land at the bottom of the list. If a deny policy above them matches this traffic, move them above it.', `If ${p.me} is a secondary address on ${p.wan}, also set local-gw in phase 1.`],
      undoNote: `FortiGate numbers policies and routes itself. Find the numbers with: show firewall policy | grep -f "${n}" and show router static | grep -f "VPN ${n}".` };
  },
  palo(p, x) {
    const { n, L, R, gcm, pairs } = x, enc = { aes256: 'aes-256-cbc', aes128: 'aes-128-cbc', aes256gcm: 'aes-256-gcm' }[p.enc], tu = p.tun, list = l => l.length > 1 ? `[ ${l.map(a => a.id).join(' ')} ]` : l[0].id, life = s => +s > 65535 && s % 3600 === 0 ? `hours ${s / 3600}` : +s > 65535 ? `minutes ${Math.round(s / 60)}` : `seconds ${s}`;
    const ike = `network ike crypto-profiles ike-crypto-profiles ${n}-ike`, ips = `network ike crypto-profiles ipsec-crypto-profiles ${n}-ipsec`, gw = `network ike gateway ${n}-gw`, tn = `network tunnel ipsec ${n}`, vr = `network virtual-router ${p.vr}`;
    return { config: `set ${ike} encryption ${enc}
set ${ike} hash ${gcm ? 'non-auth' : p.hash}
set ${ike} dh-group group${p.dh}
set ${ike} lifetime ${life(p.life1)}
set ${ips} esp encryption ${enc}
set ${ips} esp authentication ${gcm ? 'none' : p.hash}
set ${ips} dh-group group${p.dh}
set ${ips} lifetime ${life(p.life2)}
set network interface tunnel units ${tu}
set ${vr} interface ${tu}
set zone ${p.zone} network layer3 ${tu}
set ${gw} protocol version ikev2
set ${gw} protocol ikev2 ike-crypto-profile ${n}-ike
set ${gw} local-address interface ${p.wan}
set ${gw} peer-address ip ${p.peer}
set ${gw} authentication pre-shared-key key <PSK>
set ${tn} auto-key ike-gateway ${n}-gw
set ${tn} auto-key ipsec-crypto-profile ${n}-ipsec
${pairs.map(t => `set ${tn} auto-key proxy-id ${n}-p2${t.no} local ${cidrTxt(t.l)} remote ${cidrTxt(t.r)} protocol any`).join('\n')}
set ${tn} tunnel-interface ${tu}
${R.map(r => `set ${vr} routing-table ip static-route ${n}${r.no} destination ${cidrTxt(r)} interface ${tu}`).join('\n')}
${[...L, ...R].map(a => `set address ${a.id} ip-netmask ${cidrTxt(a)}`).join('\n')}
set rulebase security rules ${n}-out from ${p.lan} to ${p.zone} source ${list(L)} destination ${list(R)} application any service any action allow
set rulebase security rules ${n}-in from ${p.zone} to ${p.lan} source ${list(R)} destination ${list(L)} application any service any action allow`,
      undo: `delete rulebase security rules ${n}-out
delete rulebase security rules ${n}-in
${[...L, ...R].map(a => `delete address ${a.id}`).join('\n')}
${R.map(r => `delete ${vr} routing-table ip static-route ${n}${r.no}`).join('\n')}
delete ${tn}
delete ${gw}
delete ${ike}
delete ${ips}
delete zone ${p.zone} network layer3 ${tu}
delete ${vr} interface ${tu}
delete network interface tunnel units ${tu}`,
      before: [`show interface ${tu}`, ...R.map(r => `show routing route destination ${cidrTxt(r)}`)],
      verify: [`show vpn ike-sa gateway ${n}-gw`, ...pairs.slice(0, 3).map(t => `test vpn ipsec-sa tunnel ${n}:${n}-p2${t.no}`), 'show vpn ipsec-sa'],
      notes: [`${tu} must be free. If the first check shows it exists, pick another number.`, 'The two rules land at the bottom. If a deny rule above them matches this traffic, move them above it.', `If ${p.wan} has several addresses, choose ${p.me} in the IKE gateway as well.`, 'If your rules end with a deny for everything, allow the apps ike and ipsec-esp from the peer to your WAN address.'],
      undoNote: `The zone ${p.zone} stays, because other tunnels may use it.` };
  },
  junos(p, x) {
    const { n, L, R, gcm, pairs } = x, enc = { aes256: 'aes-256-cbc', aes128: 'aes-128-cbc', aes256gcm: 'aes-256-gcm' }[p.enc], sha = p.hash.slice(3), unit = p.tun.split('.')[1], list = l => l.length > 1 ? `[ ${l.map(a => a.id).join(' ')} ]` : l[0].id;
    const ik = 'security ike', ip = 'security ipsec', out = `security policies from-zone ${p.lan} to-zone ${p.zone} policy ${n}-out`, inn = `security policies from-zone ${p.zone} to-zone ${p.lan} policy ${n}-in`;
    const rule = (r, s, d) => `set ${r} match source-address ${list(s)}\nset ${r} match destination-address ${list(d)}\nset ${r} match application any\nset ${r} then permit\nset ${r} then log session-close`;
    return { config: `set ${ik} proposal ${n}-ike authentication-method pre-shared-keys
set ${ik} proposal ${n}-ike dh-group group${p.dh}
${gcm ? '' : `set ${ik} proposal ${n}-ike authentication-algorithm sha-${sha}\n`}set ${ik} proposal ${n}-ike encryption-algorithm ${enc}
set ${ik} proposal ${n}-ike lifetime-seconds ${p.life1}
set ${ik} policy ${n}-ike proposals ${n}-ike
set ${ik} policy ${n}-ike pre-shared-key ascii-text "<PSK>"
set ${ik} gateway ${n}-gw ike-policy ${n}-ike
set ${ik} gateway ${n}-gw address ${p.peer}
set ${ik} gateway ${n}-gw external-interface ${p.wan}
set ${ik} gateway ${n}-gw local-address ${p.me}
set ${ik} gateway ${n}-gw version v2-only
set ${ip} proposal ${n}-ipsec protocol esp
${gcm ? '' : `set ${ip} proposal ${n}-ipsec authentication-algorithm hmac-sha-${sha === '256' ? '256-128' : sha}\n`}set ${ip} proposal ${n}-ipsec encryption-algorithm ${enc}
set ${ip} proposal ${n}-ipsec lifetime-seconds ${p.life2}
set ${ip} policy ${n}-ipsec perfect-forward-secrecy keys group${p.dh}
set ${ip} policy ${n}-ipsec proposals ${n}-ipsec
set interfaces st0 unit ${unit} family inet
set security zones security-zone ${p.zone} interfaces ${p.tun}
set ${ip} vpn ${n} bind-interface ${p.tun}
set ${ip} vpn ${n} ike gateway ${n}-gw
set ${ip} vpn ${n} ike ipsec-policy ${n}-ipsec
${pairs.map(t => `set ${ip} vpn ${n} traffic-selector ${n}-ts${t.no} local-ip ${cidrTxt(t.l)} remote-ip ${cidrTxt(t.r)}`).join('\n')}
set ${ip} vpn ${n} establish-tunnels immediately
${[...L, ...R].map(a => `set security address-book global address ${a.id} ${cidrTxt(a)}`).join('\n')}
${rule(out, L, R)}
${rule(inn, R, L)}`,
      undo: `delete ${out}
delete ${inn}
${[...L, ...R].map(a => `delete security address-book global address ${a.id}`).join('\n')}
delete ${ip} vpn ${n}
delete ${ip} policy ${n}-ipsec
delete ${ip} proposal ${n}-ipsec
delete ${ik} gateway ${n}-gw
delete ${ik} policy ${n}-ike
delete ${ik} proposal ${n}-ike
delete security zones security-zone ${p.zone} interfaces ${p.tun}
delete interfaces st0 unit ${unit}`,
      before: ['show interfaces terse st0', 'show configuration security zones | display set | match host-inbound-traffic', 'show configuration security | display set | match address-book'],
      verify: [`show security ike security-associations ${p.peer}`, 'show security ipsec security-associations', ...R.slice(0, 3).map(r => `show route ${r.network}`)],
      notes: [`${p.tun} must be free. If the first check shows it exists, pick another number.`, `IKE must be allowed on ${p.wan}, or the tunnel never starts. In the second check, look for "ike" under its zone. If that interface has its own host-inbound-traffic lines, add ike there, because they replace the ones of the zone.`, 'If the third check shows address books inside the zones, put the addresses there instead of in the global book.', 'There is no static route on purpose. SRX adds the routes itself when the tunnel comes up.', 'The two policies land at the bottom of their zone pair. If a deny above them matches, move them with insert.', ...(p.hash === 'sha512' || p.hash === 'sha384' || p.dh === '21' ? ['SHA-384, SHA-512 and DH group 21 are not on every SRX model and release. Run commit check first.'] : [])],
      undoNote: `The zone ${p.zone} stays, because other tunnels may use it. Run commit check before you commit the undo.` };
  },
  cisco(p, x) {
    const { n, L, R, gcm, pairs } = x, wild = m => m.split('.').map(o => 255 - o).join('.'), bits = p.enc === 'aes128' ? '128' : '256', sha = p.hash.slice(3), routes = R.map(r => `ip route ${r.network} ${r.mask} Tunnel${p.tunNo}`);
    return { config: `crypto ikev2 proposal ${n}-prop
 encryption ${gcm ? 'aes-gcm-256' : 'aes-cbc-' + bits}
 ${gcm ? 'prf' : 'integrity'} ${p.hash}
 group ${p.dh}
crypto ikev2 policy ${n}-pol
 match address local ${p.me}
 proposal ${n}-prop
crypto ikev2 keyring ${n}-key
 peer ${n}
  address ${p.peer}
  pre-shared-key <PSK>
crypto ikev2 profile ${n}-prof
 match address local ${p.me}
 match identity remote address ${p.peer} 255.255.255.255
 identity local address ${p.me}
 authentication remote pre-share
 authentication local pre-share
 keyring local ${n}-key
 lifetime ${p.life1}
crypto ipsec transform-set ${n}-ts ${gcm ? 'esp-gcm 256' : `esp-aes ${bits} esp-sha${sha}-hmac`}
 mode tunnel
ip access-list extended ${n}-acl
${pairs.map(t => ` permit ip ${t.l.network} ${wild(t.l.mask)} ${t.r.network} ${wild(t.r.mask)}`).join('\n')}
crypto ipsec profile ${n}-ipsec
 set transform-set ${n}-ts
 set pfs group${p.dh}
 set security-association lifetime seconds ${p.life2}
 set ikev2-profile ${n}-prof
interface Tunnel${p.tunNo}
 description VPN ${n}
 ip unnumbered ${p.wan}
 tunnel source ${p.wan}
 tunnel mode ipsec ipv4
 tunnel destination ${p.peer}
 tunnel protection ipsec policy ipv4 ${n}-acl
 tunnel protection ipsec profile ${n}-ipsec
${routes.join('\n')}`,
      undo: `${routes.map(r => 'no ' + r).join('\n')}
no interface Tunnel${p.tunNo}
no crypto ipsec profile ${n}-ipsec
no ip access-list extended ${n}-acl
no crypto ipsec transform-set ${n}-ts
no crypto ikev2 profile ${n}-prof
no crypto ikev2 keyring ${n}-key
no crypto ikev2 policy ${n}-pol
no crypto ikev2 proposal ${n}-prop`,
      before: [`show interfaces Tunnel${p.tunNo}`, ...R.map(r => `show ip route ${r.network}`), 'show running-config | section crypto'],
      verify: ['show crypto ikev2 sa', `show crypto ipsec sa peer ${p.peer}`, `show interfaces Tunnel${p.tunNo}`],
      notes: ['Needs IOS-XE 16.12 or later, because the tunnel carries only the networks above. On older releases use a crypto map.', `Tunnel${p.tunNo} must be free. If the first check shows it exists, pick another number.`, 'If the router does NAT, exclude this traffic from the NAT access list. If the WAN has an access list, allow UDP 500, UDP 4500 and ESP from the peer.', `The IKEv2 policy applies to every tunnel on ${p.me}. If another IKEv2 policy already matches this address, add the proposal to that one instead.`] };
  },
  asa(p, x) {
    const { n, L, R, gcm } = x, enc = gcm ? 'aes-gcm-256' : p.enc === 'aes128' ? 'aes' : 'aes-256', cm = `crypto map ${p.cmap} ${p.seq}`;
    const obj = (l, id) => l.length > 1 ? { def: `object-group network ${id}\n${l.map(a => ` network-object ${a.network} ${a.mask}`).join('\n')}`, no: `no object-group network ${id}`, ref: `object-group ${id}` } : { def: `object network ${id}\n subnet ${l[0].network} ${l[0].mask}`, no: `no object network ${id}`, ref: `object ${id}` };
    const o = obj(L, `${n}-local`), r = obj(R, `${n}-remote`), acl = `access-list ${n}-acl extended permit ip ${o.ref} ${r.ref}`, nat = `nat (${p.lan},${p.wan}) source static ${n}-local ${n}-local destination static ${n}-remote ${n}-remote no-proxy-arp route-lookup`;
    return { config: `${o.def}
${r.def}
${acl}
${nat}
crypto ikev2 policy ${p.seq}
 encryption ${enc}
 integrity ${gcm ? 'null' : p.hash}
 group ${p.dh}
 prf ${p.hash}
 lifetime seconds ${p.life1}
crypto ipsec ikev2 ipsec-proposal ${n}-prop
 protocol esp encryption ${enc}
 protocol esp integrity ${gcm ? 'null' : 'sha-' + p.hash.slice(3)}
group-policy ${n}-gp internal
group-policy ${n}-gp attributes
 vpn-tunnel-protocol ikev2
tunnel-group ${p.peer} type ipsec-l2l
tunnel-group ${p.peer} general-attributes
 default-group-policy ${n}-gp
tunnel-group ${p.peer} ipsec-attributes
 ikev2 remote-authentication pre-shared-key <PSK>
 ikev2 local-authentication pre-shared-key <PSK>
${cm} match address ${n}-acl
${cm} set pfs group${p.dh}
${cm} set peer ${p.peer}
${cm} set ikev2 ipsec-proposal ${n}-prop
${cm} set security-association lifetime seconds ${p.life2}
crypto map ${p.cmap} interface ${p.wan}
crypto ikev2 enable ${p.wan}`,
      undo: `no ${cm} set peer ${p.peer}
no ${cm} match address ${n}-acl
no ${cm} set ikev2 ipsec-proposal ${n}-prop
no ${cm} set pfs
no ${cm} set security-association lifetime seconds ${p.life2}
no tunnel-group ${p.peer}
no group-policy ${n}-gp
no crypto ipsec ikev2 ipsec-proposal ${n}-prop
no crypto ikev2 policy ${p.seq}
no ${nat}
no ${acl}
${o.no}
${r.no}`,
      before: ['show running-config crypto map', 'show running-config crypto ikev2', `show running-config tunnel-group ${p.peer}`],
      verify: ['show crypto ikev2 sa', `show crypto ipsec sa peer ${p.peer}`, 'show vpn-sessiondb l2l'],
      notes: [`An interface holds one crypto map. If the first check shows a map on "${p.wan}", use its name above and a free number. Otherwise the last lines would replace it and drop the other tunnels.`, `IKEv2 policy ${p.seq} must be free as well, or the config changes the existing one.`, 'The undo leaves the crypto map on the interface and IKEv2 enabled, because other tunnels may use them.', `Traffic from the tunnel skips the "${p.wan}" access list unless "no sysopt connection permit-vpn" is set.`] };
  }
};
function vpnMake(p, L, R) {
  const id = (l, s) => l.map((a, i) => ({ ...a, no: l.length > 1 ? `-${i + 1}` : '', id: `${p.name}-${s}${l.length > 1 ? '-' + (i + 1) : ''}` })), l = id(L, 'local'), r = id(R, 'remote'), all = l.flatMap(a => r.map(b => [a, b]));
  return VPN_MAKE[p.vendor](p, { n: p.name, L: l, R: r, gcm: p.enc === 'aes256gcm', pairs: all.map(([a, b], i) => ({ l: a, r: b, no: all.length > 1 ? `-${i + 1}` : '' })) });
}
// Returns our end, the sheet, and the other end as well when p.far.vendor is set.
function vpnBuild(p) {
  const { err, L, R } = vpnCheck(p), far = p.far?.vendor ? vpnFar(p) : null;
  err.push(...vpnDevCheck(p)); if (far) for (const e of vpnDevCheck(far)) if (!err.includes(e)) err.push(far.vendor === p.vendor ? `Their side. ${e}` : e);
  if (err.length) return { err };
  const gcm = p.enc === 'aes256gcm', encName = { aes256: 'AES-256-CBC', aes128: 'AES-128-CBC', aes256gcm: 'AES-256-GCM' }[p.enc], h = p.hash.toUpperCase().replace('SHA', 'SHA-'), nets = l => l.map(cidrTxt).join(', ');
  const sheet = [['IKE version', 'IKEv2', 'IKEv2'], ['Peer address', p.me, p.peer], [L.length + R.length > 2 ? 'Protected networks' : 'Protected network', nets(L), nets(R)], ['Authentication', 'Pre-shared key', 'Shared separately'],
    ['Phase 1 encryption', encName, 'Same'], [gcm ? 'Phase 1 PRF' : 'Phase 1 hash', h, 'Same'], ['Phase 1 DH group', p.dh, 'Same'], ['Phase 1 lifetime', p.life1 + ' s', 'Same'],
    ['Phase 2 encryption', encName, 'Same'], ['Phase 2 hash', gcm ? 'None (part of GCM)' : h, 'Same'], ['Phase 2 PFS group', p.dh, 'Same'], ['Phase 2 lifetime', p.life2 + ' s', 'Same']];
  return { err: [], sheet, ...vpnMake(p, L, R), far: far ? vpnMake(far, R, L) : null };
}
if (typeof module !== 'undefined') module.exports = { vpnBuild, vpnFar, vpnNets, VPN_V };
