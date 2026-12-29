// Pre-check and post-check packs: which commands to run, how to read the output, and what counts as a pass.
// A reader turns the output of one command into facts:
//   k  what it is ("BGP neighbour 10.0.0.1")      v  its value, shown to the user
//   ok true = good, false = bad, null = neutral (admin down, unused port)
//   n  a number to compare, as {n, min}: a drop below min (share of the old value) needs a look
//   quiet  already bad before is normal (unused ports)      soft  gone or bad needs a look, not a fail
//   kind  version | boot | role | count: compared by its own rule      l  the source line
const CHECK_TYPES = { health: 'Full health check', upg: 'Software upgrade', intf: 'Interface or VLAN', route: 'Routing or BGP', vpn: 'VPN', fw: 'Firewall rules or NAT', ha: 'Failover or HA' };
const IP4 = '\\d+\\.\\d+\\.\\d+\\.\\d+', rows = (t, re, f) => t.split('\n').map(l => { const m = l.match(re); return m && f(m, l); }).flat().filter(Boolean);
const pick1 = (t, re, f) => { const m = t.match(re); return m ? [f(m)].flat() : []; };
const minutes = s => { let n = 0; for (const [, x, u] of s.matchAll(/(\d+)\s*(year|week|day|hour|minute|min|hr)/gi)) n += x * { y: 525600, w: 10080, d: 1440, h: 60, m: 1 }[u[0].toLowerCase()]; const c = s.match(/(\d+):(\d\d)(?::\d\d)?/); if (c) n += c[1] * 60 + +c[2]; return n; };
const boot = s => ({ k: 'Uptime', v: s.trim(), up: minutes(s), kind: 'boot', ok: true }), version = v => ({ k: 'Software version', v, kind: 'version', ok: true });
// Joins a line that holds only an address with the next one (long IPv6 neighbours wrap).
const unwrap = t => t.replace(/^([0-9a-f:.]{3,45})\n(?=\s+4?\s*\d)/gim, '$1 ');
const R = {
  // Cisco IOS, NX-OS and ASA
  iosVersion: t => [...pick1(t, /Version ([\w.()]+)/, m => version(m[1])), ...pick1(t, /(?:uptime is|^\S+ up) (.+)$/m, m => boot(m[1]))],
  nxVersion: t => [...pick1(t, /(?:NXOS|system):\s+version\s+(\S+)/, m => version(m[1])), ...pick1(t, /uptime is (.+)$/m, m => boot(m[1]))],
  ipBrief: t => rows(t, /^(\S+)\s+(\S+)\s+(?:YES|NO)\s+\S+\s+(administratively down|admin down|up|down|deleted|reset)\s+(up|down)\s*$/i, (m, l) => ({ k: m[1], v: `${/^admin/i.test(m[3]) ? 'admin down' : m[3] === m[4] ? m[3] : `${m[3]}/${m[4]}`}`, x: m[2], ok: /^admin/i.test(m[3]) ? null : m[3] === 'up' && m[4] === 'up', quiet: 1, l })),
  nxIpBrief: t => rows(t, /^(\S+)\s+(\S+)\s+protocol-(\w+)\/link-(\w+)\/admin-(\w+)/, (m, l) => ({ k: m[1], v: m[5] === 'down' ? 'admin down' : m[3] === m[4] ? m[3] : `protocol ${m[3]}, link ${m[4]}`, x: m[2], ok: m[5] === 'down' ? null : m[3] === 'up' && m[4] === 'up', quiet: 1, l })),
  ports: t => rows(t, /^((?:Gi|Te|Fa|Eth|Hu|Fo|Twe|Fi|Two|Ap|Po|mgmt|Ma)\S*)\s+(.*?)\s*\b(connected|notconnec\w*|disabled|err-?disabled?|inactive|suspended|suspnd|down|noOperMem\w*|sfpAbsent|xcvrAbsen\w*|sfpInvali\w*|monitoring|channelDo\w*|linkFlapE\w*|errDisabl\w*)\s+(\S+)\s+(\S+)\s+(\S+)/, (m, l) => ({ k: m[1], v: m[3], x: `VLAN ${m[4]}`, ok: m[3] === 'connected' ? true : /^(disabled|notconnec|sfpAbsent|xcvrAbsen|monitoring|down)/.test(m[3]) ? null : false, l })),
  vlans: t => rows(t, /^(\d{1,4})\s+(\S+)\s+(active|act\/\S+|sus\S*)/, (m, l) => /^100[2-5]$/.test(m[1]) ? null : { k: `VLAN ${m[1]}`, v: m[3], ok: m[3] === 'active', l }),
  channels: t => { let cur = ''; return t.split('\n').flatMap(l => { const m = l.match(/^\s*\d+\s+(Po\d+)\(([A-Za-z]+)\)(.*)$/); if (m) cur = m[1]; if (!cur || (!m && !/^\s{8,}\S/.test(l))) return []; return [...(m ? [{ k: m[1], v: /U/.test(m[2]) ? 'in use' : 'down', ok: /U/.test(m[2]), quiet: 1, l }] : []), ...[...(m ? m[3] : l).matchAll(/((?:Gi|Te|Fa|Eth|Hu|Fo|Twe|Fi|Two)\S*?)\(([A-Za-z]+)\)/g)].map(x => ({ k: `${cur} member ${x[1]}`, v: /P/.test(x[2]) ? 'bundled' : `not bundled (${x[2]})`, ok: /P/.test(x[2]), l }))]; }); },
  stpRoot: t => rows(t, /^(VLAN\d+|MST\d+)\s+(?:\d+\s+)?([0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4})/i, (m, l) => ({ k: `Root bridge of ${m[1]}`, v: m[2], ok: true, l })),
  cdp: t => { let id = ''; return t.split('\n').flatMap(l => { const d = l.match(/^Device ID:\s*(\S+)/), i = l.match(/^Interface:\s*([^,\s]+)/); if (d) id = d[1]; return i && id ? [{ k: `Neighbour on ${i[1]}`, v: id, ok: true, l }] : []; }); },
  iosRoutes: t => [...rows(t, /^(connected|static|bgp \d+|ospf \d+|eigrp \d+|isis\s?\S*|rip)\s+(\d+)\s+(\d+)/, (m, l) => ({ k: `${m[1].replace(/^\w/, c => c.toUpperCase()).replace(/^(Bgp|Ospf|Eigrp|Isis|Rip)/, c => c.toUpperCase())} routes`, n: +m[2] + +m[3], min: .9, kind: 'count', l })), ...rows(t, /^Total\s+(\d+)\s+(\d+)/, (m, l) => ({ k: 'All routes', n: +m[1] + +m[2], min: .9, kind: 'count', l }))],
  iosDefault: t => /not in table/i.test(t) ? [{ k: 'Default route', v: 'none', ok: null }] : /entry for 0\.0\.0\.0/.test(t) ? [{ k: 'Default route', v: [...new Set([...t.matchAll(new RegExp(`^\\s*\\*?\\s*(${IP4})(?:, |$)`, 'gm'))].map(m => m[1]))].join(', ') || (t.match(/directly connected, via (\S+)/) || [])[1] || 'present', ok: true }] : [],
  nxRoutes: t => { let v = 'default'; return t.split('\n').flatMap(l => { const a = l.match(/VRF "([^"]+)"/), b = l.match(/Total number of routes:\s*(\d+)/i); if (a) v = a[1]; return b ? [{ k: `Routes in VRF ${v}`, n: +b[1], min: .9, kind: 'count', l }] : []; }); },
  bgp: t => { let v = ''; return unwrap(t).split('\n').flatMap(l => { const a = l.match(/for VRF (\S+?),|^VRF:? (\S+)/i); if (a) v = a[1] || a[2]; const m = l.match(/^\s*\*?([0-9a-f:.]+)\s+4\s+([\d.]+)\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+\s+(\S+)\s+(\S+(?:\s*\(\w+\))?)\s*$/i); if (!m) return []; const up = /^\d+$/.test(m[4]); return [{ k: `BGP neighbour ${m[1]}${v && v !== 'default' ? ` (${v})` : ''}`, v: up ? 'Established' : m[4], ok: up, admin: /admin/i.test(m[4]), l }, ...(up ? [{ k: `Prefixes from ${m[1]}${v && v !== 'default' ? ` (${v})` : ''}`, n: +m[4], min: .9, kind: 'count', l }] : [])]; }); },
  ospf: t => rows(t, new RegExp(`^\\s*(${IP4})\\s+\\d+\\s+(\\w+)\\s*/\\s*(\\S*)\\s+\\S+\\s+(${IP4})\\s+(\\S+)`), (m, l) => ({ k: `OSPF neighbour ${m[1]} on ${m[5]}`, v: m[2], ok: /^(full|2-?way)$/i.test(m[2]), l })),
  eigrp: t => rows(t, new RegExp(`^\\d+\\s+(${IP4})\\s+(\\S+)\\s+\\d+\\s+\\S+`), (m, l) => ({ k: `EIGRP neighbour ${m[1]} on ${m[2]}`, v: 'up', ok: true, l })),
  hsrp: t => rows(t, /^\s*(\S+)\s+(\d+)\s+\d+\s+P?\s*(Active|Standby|Listen|Init|Speak|Learn)\b/i, (m, l) => ({ k: `HSRP group ${m[2]} on ${m[1]}`, v: m[3], kind: 'role', ok: /active|standby|listen/i.test(m[3]), l })),
  crypto: t => { let f = '', s = ''; return t.split('\n').flatMap(l => { const a = l.match(/^Interface:\s*(\S+)/), b = l.match(/^Session status:\s*(\S+)/), c = l.match(/^Peer:\s*(\S+)/); if (a) f = a[1]; if (b) s = b[1]; return c ? [{ k: `VPN to ${c[1]} on ${f}`, v: s, ok: s === 'UP-ACTIVE', l }] : []; }); },
  cpu: t => pick1(t, /five minutes:\s*(\d+)%/, m => ({ k: 'CPU, 5 minutes', v: m[1] + '%', kind: 'info', ok: +m[1] < 80, soft: 1 })),
  portErrors: t => { let col = []; const sum = {}; t.split('\n').forEach(l => { if (/^Port\s/.test(l)) { col = l.trim().split(/\s+/); return; } const w = l.trim().split(/\s+/); if (!col.length || !/^(Gi|Te|Fa|Eth|Hu|Fo|Twe|Po)/.test(w[0])) return; sum[w[0]] = (sum[w[0]] || 0) + w.slice(1).reduce((n, x) => n + (/^\d+$/.test(x) ? +x : 0), 0); }); return Object.entries(sum).map(([k, n]) => ({ k: `Errors on ${k}`, n, kind: 'errors' })); },
  vpc: t => [...[['Peer status', /peer adjacency formed ok/i], ['vPC keep-alive status', /peer is alive/i], ['Configuration consistency status', /success/i], ['Per-vlan consistency status', /success/i]].flatMap(([k, re]) => pick1(t, new RegExp(`^\\s*${k}\\s*:\\s*(.+)$`, 'im'), m => ({ k, v: m[1].trim(), ok: re.test(m[1]), l: m[0] }))), ...rows(t, /^\s*(\d+)\s+(Po\d+)\s+(up|down)\*?\s+(\S+)/, (m, l) => ({ k: `vPC ${m[1]} (${m[2]})`, v: m[3], ok: m[3] === 'up', quiet: 1, l }))],
  asaFailover: t => /Failover Off/i.test(t) ? [{ k: 'Failover', v: 'off', ok: null }] : [...pick1(t, /^Failover On/im, () => ({ k: 'Failover', v: 'on', ok: true })), ...rows(t, /^\s*(This|Other) host:\s*(\w+)\s*-\s*(.+?)\s*$/, (m, l) => ({ k: `${m[1]} unit (${m[2]})`, v: m[3], kind: 'role', ok: /^(Active|Standby Ready)$/i.test(m[3]), l })), ...rows(t, /^\s*Interface (\S+) \(([^)]*)\):\s*(.+?)\s*$/, (m, l) => ({ k: `Interface ${m[1]} (${m[2]})`, v: m[3], ok: /^Normal/.test(m[3]), l }))],
  l2l: t => rows(t, /^Connection\s*:\s*(\S+)/, (m, l) => ({ k: `VPN to ${m[1]}`, v: 'up', ok: true, l })),
  conns: t => pick1(t, /(\d+) in use/, m => ({ k: 'Connections', n: +m[1], min: .5, kind: 'count' })),
  // Route lists: Cisco ASA, FortiGate, Palo Alto and Aruba
  routeList: t => { const seen = new Set(), out = []; t.split('\n').forEach(l => { const m = l.match(new RegExp(`^\\s*(?:[A-Z][A-Za-z0-9*> ]{0,8}\\s+)?(${IP4})(?:/(\\d+)|\\s+(${IP4}))(?=[\\s,]|$)`)); if (!m) return; const p = m[1] + (m[2] ? '/' + m[2] : ' ' + m[3]), rest = l.slice(l.indexOf(m[1]) + 9), d = /^0\.0\.0\.0(\/0| 0\.0\.0\.0)$/.test(p); if (seen.has(p)) return; seen.add(p); const g = l.slice(m.index + m[0].length).match(new RegExp(`(?:via )?(${IP4})`)); out.push(d ? { k: 'Default route', v: g ? g[1] : 'present', ok: true, l } : { k: `Route ${p}`, v: 'present', ok: true, soft: 1, l }); }); return out.length ? [...out, { k: 'All routes', n: out.length, min: .9, kind: 'count' }] : []; },
  // Juniper
  juVersion: t => pick1(t, /Junos:\s*(\S+)/, m => version(m[1])),
  juBoot: t => pick1(t, /System booted:\s*(\d{4}-\d\d-\d\d \d\d:\d\d)[^(]*(?:\(([^)]*) ago\))?/, m => ({ k: 'Last boot', v: m[1], at: m[1], kind: 'boot', ok: true })),
  juAlarms: t => rows(t, /^\d{4}-\d\d-\d\d \S+ \S+\s+(Major|Minor|Critical)\s+(.+?)\s*$/, (m, l) => ({ k: `Alarm: ${m[2]}`, v: m[1], ok: false, soft: m[1] === 'Minor', gone: 1, l })).concat(/no alarms currently active/i.test(t) ? [{ k: 'Alarm list', v: 'no alarms', ok: true, soft: 1, gone: 1 }] : []),
  juTerse: t => rows(t, /^(\S+)\s+(up|down)\s+(up|down)(?:\s+(\S+))?(?:\s+(\S+))?/, (m, l) => ({ k: m[1], v: m[2] === 'down' ? 'admin down' : m[3], x: /^inet/.test(m[4] || '') ? m[5] || '' : '', ok: m[2] === 'down' ? null : m[3] === 'up', quiet: 1, l })),
  juLacp: t => { let ae = ''; return t.split('\n').flatMap(l => { const a = l.match(/^Aggregated interface:\s*(\S+)/), m = l.match(/^\s+(\S+)\s+(\S.*?)\s+(?:Fast|Slow|No)\s+periodic\s+(.+?)\s*$/); if (a) ae = a[1]; return m ? [{ k: `${ae} member ${m[1]}`, v: m[3], ok: /collecting distributing/i.test(m[3]), l }] : []; }); },
  juLldp: t => rows(t, /^((?:[gx]e|et|ae|me|em|fxp|mge)-?\S*)\s+.*?([0-9a-f]{2}(?::[0-9a-f]{2}){5})\s+(.*?)\s*$/i, (m, l) => ({ k: `Neighbour on ${m[1]}`, v: m[3].split(/\s+/).pop() || m[2], ok: true, l })),
  juRoutes: t => rows(t, /^(\S+?):\s+(\d+) destinations, \d+ routes \((\d+) active, \d+ holddown, (\d+) hidden\)/, (m, l) => ({ k: `Routes in ${m[1]}`, n: +m[3], min: .9, kind: 'count', l })),
  juDefault: t => { let tb = '', found = []; t.split('\n').forEach(l => { const a = l.match(/^(\S+?): \d+ destinations/), m = l.match(new RegExp(`to (${IP4}) via (\\S+)`)); if (a) tb = a[1]; if (m) { const f = found.find(x => x.k === `Default route in ${tb}`); if (f) f.v += `, ${m[1]}`; else found.push({ k: `Default route in ${tb}`, v: m[1], ok: true, l }); } }); return found; },
  juBgp: t => { const out = []; let last = null; unwrap(t).split('\n').forEach(l => { const m = l.match(/^([0-9a-f:.]+(?:\+\d+)?)\s+(\d+(?:\.\d+)?)\s+\d+\s+\d+\s+\d+\s+\d+\s+(.+?)\s+(Establ|Active|Connect|Idle(?:\s*\(\w+\))?|OpenSent|OpenConfirm|\d+\/\d+\/\d+.*)\s*$/i), s = l.match(/^\s+(\S+):\s*(\d+)\/(\d+)\/\d+/); if (m) { const up = /^(Establ|\d)/.test(m[4]), ip = m[1].split('+')[0]; out.push({ k: `BGP neighbour ${ip}`, v: up ? 'Established' : m[4], ok: up, l }); last = up ? { k: `Prefixes from ${ip}`, n: 0, min: .9, kind: 'count', l } : null; const c = m[4].match(/^\d+\/(\d+)/); if (last && (c || /Establ/i.test(m[4]))) { last.n = c ? +c[1] : 0; out.push(last); } } else if (s && last) last.n += +s[3]; }); return out; },
  juOspf: t => rows(t, new RegExp(`^\\s*(${IP4})\\s+(\\S+)\\s+(Full|2Way|Init|ExStart|Exchange|Loading|Down|Attempt)\\s+(${IP4})`), (m, l) => ({ k: `OSPF neighbour ${m[4]} on ${m[2]}`, v: m[3], ok: /Full|2Way/.test(m[3]), l })),
  juVrrp: t => rows(t, /^(\S+)\s+(up|down)\s+(\d+)\s+(master|backup|init\w*|transition|idle)/i, (m, l) => ({ k: `VRRP group ${m[3]} on ${m[1]}`, v: m[4], kind: 'role', ok: /master|backup/i.test(m[4]), l })),
  juIke: t => rows(t, /^(\d+)\s+(UP|DOWN)\s+\S+\s+\S+\s+(\S+)\s+(\S+)\s*$/, (m, l) => ({ k: `IKE to ${m[4]}`, v: m[2], ok: m[2] === 'UP', l })),
  juIpsec: t => rows(t, /^\s*<(\d+)\s+\S+\s+\S+\s+.*\s(\S+)\s*$/, (m, l) => ({ k: `IPsec tunnel ${m[1]} to ${m[2]}`, v: 'up', ok: true, l })),
  juCluster: t => { let g = ''; return t.split('\n').flatMap(l => { const a = l.match(/^Redundancy group:\s*(\d+)/), m = l.match(/^(node\d)\s+(\d+)\s+(\S+)\s+\S+\s+\S+\s+(.+?)\s*$/); if (a) g = a[1]; return m ? [{ k: `Group ${g} ${m[1]}`, v: m[3] + (/^None$/i.test(m[4]) ? '' : `, failures: ${m[4]}`), kind: 'role', ok: /^(primary|secondary)$/.test(m[3]) && /^None$/i.test(m[4]), l }] : []; }); },
  // Aruba CX
  arVersion: t => pick1(t, /^\s*Version\s*:\s*(\S+)/m, m => version(m[1])),
  arSystem: t => pick1(t, /Up ?Time\s*:\s*(.+)$/im, m => boot(m[1])),
  arPorts: t => rows(t, /^\s*(\d+\/\d+\/\d+(?::\d)?|lag\d+|vlan\d+|loopback\d+|tunnel\d+)\s+(\S+)\s+(.*?)\s+(yes|no)\s+(up|down)\b/, (m, l) => ({ k: m[1], v: m[4] === 'no' ? 'admin down' : m[5], x: /^\d+$/.test(m[2]) ? `VLAN ${m[2]}` : '', ok: m[4] === 'no' ? null : m[5] === 'up', quiet: 1, l })),
  arVlans: t => rows(t, /^\s*(\d{1,4})\s+(\S+)\s+(up|down)\s+(\S+)/, (m, l) => ({ k: `VLAN ${m[1]}`, v: m[3], ok: m[3] === 'up', quiet: 1, l })),
  arLacp: t => { const seen = new Set(); return rows(t.split(/Partner details/i)[0], /^\s*(\d+\/\d+\/\d+)\s+(lag\d+\S*)\s+.*\s(\S+)\s*$/, (m, l) => seen.has(m[1]) ? null : (seen.add(m[1]), { k: `${m[2]} member ${m[1]}`, v: m[3], ok: m[3] === 'up', l })); },
  arLldp: t => rows(t, /^\s*(\d+\/\d+\/\d+|mgmt)\s+([0-9a-f]{2}(?::[0-9a-f]{2}){5})\s+(.*?)\s*$/i, (m, l) => ({ k: `Neighbour on ${m[1]}`, v: m[3].split(/\s+/).pop() || m[2], ok: true, l })),
  arVsx: t => rows(t, /^\s*(ISL channel|ISL mgmt channel|Config Sync Status|NAE|HTTPS Server)\s*:\s*(\S.*?)\s*$/i, (m, l) => ({ k: `VSX ${m[1]}`, v: m[2], ok: /in-sync|operational|reachable/i.test(m[2]) && !/out-of|un-?reach|not/i.test(m[2]), l })),
  arBgp: t => rows(t, /^\s*([0-9a-f:.]{3,})\s+(\d+)\s+\d+\s+\d+\s+\S+\s+(Established|Idle|Active|Connect|Open\w+)\b/i, (m, l) => ({ k: `BGP neighbour ${m[1]}`, v: m[3], ok: /^est/i.test(m[3]), l })),
  arOspf: t => rows(t, new RegExp(`^\\s*(${IP4})\\s+\\S+\\s+(\\w+)(?:/\\s*\\S+)?\\s+(${IP4})\\s+(\\S+)`), (m, l) => ({ k: `OSPF neighbour ${m[1]} on ${m[4]}`, v: m[2], ok: /^(full|2-?way)/i.test(m[2]), l })),
  // FortiGate
  foStatus: t => pick1(t, /^Version:\s*\S+\s+(v[\d.]+),build(\d+)/m, m => version(`${m[1]} build ${m[2]}`)),
  foPerf: t => [...pick1(t, /^Uptime:\s*(.+)$/m, m => boot(m[1])), ...pick1(t, /^Memory:.*?used \((\d+)[.\d]*%\)/m, m => ({ k: 'Memory use', v: m[1] + '%', kind: 'info', ok: +m[1] < 82, soft: 1 })), ...pick1(t, /^CPU states:.*?(\d+)% idle/m, m => ({ k: 'CPU use', v: 100 - m[1] + '%', kind: 'info', ok: +m[1] > 20, soft: 1 })), ...pick1(t, /^Average sessions:\s*(\d+) sessions in 1 minute/m, m => ({ k: 'Sessions', n: +m[1], min: .5, kind: 'count' }))],
  foPorts: t => t.split(/^\s*==\s*\[\s*/m).slice(1).map(b => { const n = b.match(/^([^\]\s]+)/)[1], s = (b.match(/status:\s*(\w+)/) || [])[1]; return s && { k: n, v: s, x: ((b.match(/^\s*ip:\s*(\S+)/m) || [])[1] || '').replace('0.0.0.0', ''), ok: s === 'up', quiet: 1 }; }).filter(Boolean),
  foHa: t => /^Mode:\s*Standalone|HA is not enabled/im.test(t) ? [{ k: 'HA', v: 'standalone', ok: null }] : [...pick1(t, /^HA Health Status:\s*(.+)$/m, m => ({ k: 'HA health', v: m[1].trim(), ok: /^OK/i.test(m[1]) })), ...rows(t, /^\s*(\S+?)\(updated [^)]*\):\s*(in-sync|out-of-sync)/, (m, l) => ({ k: `Config of ${m[1]}`, v: m[2], ok: m[2] === 'in-sync', l })), ...rows(t, /^(Primary|Secondary|Master|Slave)\s*:\s*([^,\s]+)\s*,/, (m, l) => ({ k: `Unit ${m[2]}`, v: m[1], kind: 'role', ok: true, l }))],
  foVpn: t => rows(t, /^'([^']+)'\s+(\S+?)(?::\d+)?\s+selectors\(total,up\):\s*(\d+)\/(\d+)/, (m, l) => ({ k: `VPN ${m[1]}`, v: `${m[4]} of ${m[3]} selectors up`, ok: +m[4] > 0 && m[3] === m[4], l })),
  foSdwan: t => { let c = ''; return t.split('\n').flatMap(l => { const a = l.match(/^Health Check\((.+?)\):/), m = l.match(/^Seq\((\d+)\s+(\S+?)\):\s*state\((\w+)\)/); if (a) c = a[1]; return m ? [{ k: `SD-WAN ${c} on ${m[2]}`, v: m[3], ok: m[3] === 'alive', l }] : []; }); },
  // Palo Alto
  paInfo: t => [...pick1(t, /^sw-version:\s*(\S+)/m, m => version(m[1])), ...pick1(t, /^uptime:\s*(.+)$/m, m => boot(m[1]))],
  paHa: t => { if (/HA not enabled/i.test(t)) return [{ k: 'HA', v: 'not enabled', ok: null }]; let who = ''; return t.split('\n').flatMap(l => { if (/Local Information/i.test(l)) who = 'This firewall'; if (/Peer Information/i.test(l)) who = 'Peer'; const s = l.match(/^\s*State:\s*(\S+)/), y = l.match(/^\s*(Running Configuration|State Synchronization|Connection status):\s*(.+?)\s*$/i); if (s && who) return [{ k: `${who} state`, v: s[1], kind: 'role', ok: /^(active|passive|active-primary|active-secondary)$/.test(s[1]), l }]; return y ? [{ k: y[1], v: y[2], ok: /^(synchronized|complete|up)/i.test(y[2]), l }] : []; }); },
  paPorts: t => [...rows(t, /^(\S+)\s+\d+\s+([^\s\/]+)\/([^\s\/]+)\/(up|down)\S*\s/, (m, l) => ({ k: m[1], v: m[4], ok: m[4] === 'up', quiet: 1, l })), ...rows(t, /^(\S+)\s+\d+\s+(\d+)\s+(\S*)\s+((?:vr|lr|vwire|vlan|ha|tap|l2):?\S*|N\/A)\s+(\d+)\s+(\S+)/, (m, l) => ({ k: `${m[1]} settings`, v: [m[3] && `zone ${m[3]}`, m[4], m[6]].filter(Boolean).join(', '), ok: true, l }))],
  paBgp: t => { let p = ''; return t.split('\n').flatMap(l => { const a = l.match(/^\s*Peer:\s*(\S+)/), m = l.match(/^\s*Peer status:\s*(\w+)/), c = l.match(/Incoming Prefix:\s*Accepted\s*(\d+)/i); if (a) p = a[1]; return m && p ? [{ k: `BGP neighbour ${p}`, v: m[1], ok: m[1] === 'Established', l }] : c && p ? [{ k: `Prefixes from ${p}`, n: +c[1], min: .9, kind: 'count', l }] : []; }); },
  paOspf: t => { let p = ''; return t.split('\n').flatMap(l => { const a = l.match(/^\s*neighbor address:\s*(\S+)/i), m = l.match(/^\s*status:\s*(\S+)/i); if (a) p = a[1]; return m && p ? [{ k: `OSPF neighbour ${p}`, v: m[1], ok: /^(full|2-?way)/i.test(m[1]), l }] : []; }); },
  paFlow: t => rows(t, /^\s*\d+\s+(\S+)\s+(active|inactive|init)\s+(\S+)\s+/, (m, l) => ({ k: `VPN tunnel ${m[1]}`, v: m[2] + (m[3] === 'down' ? ', monitor down' : ''), ok: m[2] === 'active' && m[3] !== 'down', l })),
  paSessions: t => pick1(t, /active sessions:\s*(\d+)/i, m => ({ k: 'Sessions', n: +m[1], min: .5, kind: 'count' })),
  // Log lines that were not there before
  log: t => rows(t, /^(?=.*(?:\d\d:\d\d|%)).+$/, (m, l) => ({ k: l.trim(), v: 'log line', kind: 'log' })).filter(f => !/^show |match "|include /.test(f.k)),
  diff: () => []
};
const EVERY = 'health upg ha';
// Each check: [title, command, reader, change types besides health, upgrade and HA]
const PACKS = {
  forti: { n: 'FortiGate', v: 'forti', off: '', tip: 'With VDOMs, run it inside the right VDOM ("config vdom", "edit name").', c: [
    ['Version', 'get system status', 'foStatus', 'intf route vpn fw'], ['CPU, memory, uptime', 'get system performance status', 'foPerf', 'intf route vpn fw'], ['Interfaces', 'get system interface physical', 'foPorts', 'intf route vpn fw'], ['HA', 'get system ha status', 'foHa', 'fw'],
    ['Routes', 'get router info routing-table all', 'routeList', 'intf route vpn'], ['BGP', 'get router info bgp summary', 'bgp', 'route'], ['OSPF', 'get router info ospf neighbor', 'ospf', 'route'], ['VPN tunnels', 'get vpn ipsec tunnel summary', 'foVpn', 'vpn route'], ['SD-WAN links', 'diagnose sys sdwan health-check', 'foSdwan', 'route vpn intf']] },
  palo: { n: 'Palo Alto', v: 'palo', off: 'set cli pager off', tip: 'With the Advanced Routing Engine, use "show advanced-routing ..." instead of the "show routing ..." lines.', c: [
    ['Version and uptime', 'show system info', 'paInfo', 'intf route vpn fw'], ['HA', 'show high-availability state', 'paHa', 'fw'], ['Interfaces', 'show interface all', 'paPorts', 'intf route vpn fw'],
    ['Routes', 'show routing route', 'routeList', 'intf route vpn'], ['BGP', 'show routing protocol bgp peer', 'paBgp', 'route'], ['OSPF', 'show routing protocol ospf neighbor', 'paOspf', 'route'], ['VPN tunnels', 'show vpn flow', 'paFlow', 'vpn'], ['Sessions', 'show session info', 'paSessions', 'fw']] },
  junos: { n: 'Juniper', v: 'junos', off: 'set cli screen-length 0', tip: 'On a switch or router, the cluster and VPN commands fail. That is fine, they are left out.', c: [
    ['Version', 'show version', 'juVersion', ''], ['Last boot', 'show system uptime', 'juBoot', 'intf route vpn fw'], ['Chassis alarms', 'show chassis alarms', 'juAlarms', 'intf route'], ['System alarms', 'show system alarms', 'juAlarms', ''], ['Interfaces', 'show interfaces terse', 'juTerse', 'intf route vpn fw'], ['VLANs', 'show vlans', 'diff', 'intf'], ['LACP', 'show lacp interfaces', 'juLacp', 'intf'], ['LLDP neighbours', 'show lldp neighbors', 'juLldp', 'intf'],
    ['Route count', 'show route summary', 'juRoutes', 'intf route vpn'], ['Default route', 'show route 0.0.0.0/0 exact', 'juDefault', 'route'], ['BGP', 'show bgp summary', 'juBgp', 'route'], ['OSPF', 'show ospf neighbor', 'juOspf', 'route'], ['VRRP', 'show vrrp summary', 'juVrrp', 'intf route'], ['IKE', 'show security ike security-associations', 'juIke', 'vpn'], ['IPsec', 'show security ipsec security-associations', 'juIpsec', 'vpn'], ['Cluster', 'show chassis cluster status', 'juCluster', 'fw']] },
  cisco: { n: 'Cisco IOS', v: 'cisco', off: 'terminal length 0', tip: 'Commands that a router or a switch does not know are left out of the result.', c: [
    ['Version and uptime', 'show version', 'iosVersion', 'intf route vpn'], ['CPU', 'show processes cpu | include CPU', 'cpu', ''], ['Interfaces', 'show ip interface brief', 'ipBrief', 'intf route vpn'], ['Switch ports', 'show interfaces status', 'ports', 'intf'], ['VLANs', 'show vlan brief', 'vlans', 'intf'], ['Trunks', 'show interfaces trunk', 'diff', 'intf'], ['Port-channels', 'show etherchannel summary', 'channels', 'intf'], ['Spanning tree root', 'show spanning-tree root', 'stpRoot', 'intf'], ['Port errors', 'show interfaces counters errors', 'portErrors', 'intf'], ['CDP neighbours', 'show cdp neighbors detail | include Device ID|Interface', 'cdp', 'intf'],
    ['Route count', 'show ip route summary', 'iosRoutes', 'intf route vpn'], ['Default route', 'show ip route 0.0.0.0', 'iosDefault', 'route'], ['BGP', 'show ip bgp summary', 'bgp', 'route'], ['OSPF', 'show ip ospf neighbor', 'ospf', 'route'], ['EIGRP', 'show ip eigrp neighbors', 'eigrp', 'route'], ['HSRP', 'show standby brief', 'hsrp', 'intf route'], ['VPN', 'show crypto session', 'crypto', 'vpn'], ['Serious log messages', 'show logging | include -[0-3]-', 'log', 'intf route vpn']] },
  nxos: { n: 'Cisco Nexus', v: 'cisco', off: 'terminal length 0', tip: '', c: [
    ['Version and uptime', 'show version', 'nxVersion', 'intf route'], ['Ports', 'show interface status', 'ports', 'intf route'], ['IP interfaces', 'show ip interface brief vrf all', 'nxIpBrief', 'intf route'], ['VLANs', 'show vlan brief', 'vlans', 'intf'], ['Port-channels', 'show port-channel summary', 'channels', 'intf'], ['vPC', 'show vpc brief', 'vpc', 'intf route'], ['Port errors', 'show interface counters errors', 'portErrors', 'intf'],
    ['Route count', 'show ip route summary vrf all', 'nxRoutes', 'intf route'], ['BGP', 'show ip bgp summary vrf all', 'bgp', 'route'], ['OSPF', 'show ip ospf neighbors vrf all', 'ospf', 'route'], ['HSRP', 'show hsrp brief', 'hsrp', 'intf route'], ['Serious log messages', 'show logging logfile | include -[0-3]-', 'log', 'intf route']] },
  asa: { n: 'Cisco ASA', v: 'cisco', off: 'terminal pager 0', tip: '', c: [
    ['Version and uptime', 'show version', 'iosVersion', 'intf route vpn fw'], ['Interfaces', 'show interface ip brief', 'ipBrief', 'intf route vpn fw'], ['Failover', 'show failover', 'asaFailover', 'fw'], ['Routes', 'show route', 'routeList', 'intf route vpn'], ['BGP', 'show bgp summary', 'bgp', 'route'], ['Site-to-site VPN', 'show vpn-sessiondb l2l', 'l2l', 'vpn'], ['Connections', 'show conn count', 'conns', 'fw vpn']] },
  aruba: { n: 'Aruba CX', v: 'aruba', off: 'no page', tip: '', c: [
    ['Version', 'show version', 'arVersion', ''], ['Uptime', 'show system', 'arSystem', 'intf route'], ['Ports', 'show interface brief', 'arPorts', 'intf route'], ['VLANs', 'show vlan', 'arVlans', 'intf'], ['LACP', 'show lacp interfaces', 'arLacp', 'intf'], ['LLDP neighbours', 'show lldp neighbor-info', 'arLldp', 'intf'], ['VSX', 'show vsx status', 'arVsx', 'intf route'], ['Routes', 'show ip route', 'routeList', 'intf route'], ['BGP', 'show bgp ipv4 unicast summary', 'arBgp', 'route'], ['OSPF', 'show ip ospf neighbors', 'arOspf', 'route']] },
  sp: { n: 'Silver Peak', v: 'sp', gui: ['Alarms: note every open alarm of the appliance', 'Tunnels: all overlay and underlay tunnels are up', 'Interfaces: WAN and LAN ports are up, speed as expected', 'Routes: count of learned and advertised subnets', 'BGP or OSPF peers of the appliance are up', 'Loss and latency per WAN link', 'Software version and licence of the appliance', 'Flows: applications pass, none stuck in reset'] },
  velo: { n: 'VeloCloud', v: 'velo', gui: ['Monitor > Edges: the edge is Connected', 'Links: every WAN link is stable', 'QoE: score per link and application', 'Events: no new errors since the change', 'Remote Diagnostics > Route Table Dump: count of routes', 'Remote Diagnostics > BGP or OSPF neighbours are up', 'Configure > Edges: software version and profile', 'High availability: the standby is ready'] }
};
const packChecks = (dev, type) => PACKS[dev].c.filter(c => EVERY.split(' ').includes(type) || c[3].split(' ').includes(type)).map(([t, cmd, r]) => ({ t, cmd, r }));
const packText = (dev, type) => [PACKS[dev].off, ...packChecks(dev, type).map(c => c.cmd)].filter(Boolean).join('\n');

// Splits pasted output into one part per command, using the echoed commands.
const squash = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
const PROMPT = /^\s*(?:\{[^}]*\}\s*)?([\w.\-\/@:()~ ]{1,70}?\s?[#>$])\s*(.*)$/;
function splitOutput(text, cmds) {
  const t = text.replace(/\r/g, '').replace(/ *-+ ?\(?more\)?[^\n\x08]*?-+\s*?(\x08+[ \x08]*)?/gi, '').replace(/[^\n]\x08/g, '').replace(/[\x00-\x08\x0b-\x1f]/g, ''), want = new Map(cmds.map(c => [squash(c), c])), parts = {}; let cur = '', base = '';
  // Only a prompt seen in front of one of our commands counts as a prompt, so output lines that contain # or > are kept.
  t.split('\n').forEach(l => { const m = l.match(PROMPT); if (m && want.has(squash(m[2])) && !base) base = m[1].trim().replace(/[(#>$ ].*$/, ''); });
  t.split('\n').forEach(l => {
    const m = l.match(PROMPT), hit = want.get(squash(l)) || (m && want.get(squash(m[2])));
    if (hit) { cur = hit; parts[cur] = []; return; }
    if (m && base && m[1].trim().startsWith(base) && /^[(#>$ \w.\-\/:]*$/.test(m[1].trim().slice(base.length))) { cur = ''; return; }
    if (cur) parts[cur].push(l);
  });
  return Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, l.join('\n').replace(/^\n+|\s+$/g, '')]));
}
const REFUSED = /^\s*(% ?(invalid input|invalid command|incomplete command|unknown command|ambiguous)|syntax error|unknown command|command parse error|command fail|invalid (syntax|input|command)|error: (unknown|syntax)|.*unknown action 0|cmd exec error|% permission denied)|command authorization failed|syntax error, expecting/im;
const UNUSED = /(bgp|ospf|eigrp|vrrp|hsrp|lacp|vpc|vsx|router|routing)[^\n]{0,50}(not (active|running|enabled|configured|found)|no .*instance)|instance (is )?not (running|found)|not (configured|enabled|running)|no (such|active|bgp|ospf|ipsec|entries|port-channels?|aggregat)|there are no|chassis cluster is not enabled/i;

// Compares the facts of one command. Returns [{s: 'pass'|'fail'|'look'|'info', t}].
function judge(A, B, type) {
  const out = [], add = (s, t) => out.push({ s, t }), map = L => { const m = new Map(); L.forEach(f => { if (!m.has(f.k)) m.set(f.k, f); }); return m; }, a = map(A), b = map(B);
  const val = f => f.kind === 'count' || f.kind === 'errors' ? f.n : f.v + (f.x ? ` (${f.x})` : '');
  for (const [k, x] of a) {
    const y = b.get(k);
    if (x.kind === 'log') continue;
    if (!y) { if (x.gone) { if (x.ok === false) add('pass', `${k} is cleared`); } else if (x.kind === 'count') { if (!/^Prefixes from/.test(k) || !b.has(k.replace('Prefixes from', 'BGP neighbour'))) add(x.n ? 'fail' : 'info', `${k}: ${x.n} before, gone now`); } else if (x.kind === 'errors') continue; else if (x.ok) add(x.soft ? 'look' : 'fail', `${k} is gone, was ${val(x)}`); else add('info', `${k} is gone, was ${val(x)}`); continue; }
    if (x.kind === 'version') { if (type === 'upg') add(x.v === y.v ? 'fail' : 'pass', x.v === y.v ? `Version is still ${y.v}` : `Version ${x.v} → ${y.v}`); else add(x.v === y.v ? 'pass' : 'look', x.v === y.v ? `Version ${y.v}` : `Version changed: ${x.v} → ${y.v}`); continue; }
    if (x.kind === 'boot') { const re = x.at ? x.at !== y.at : y.up < x.up; add(re ? (['upg', 'ha'].includes(type) ? 'info' : 'fail') : 'pass', re ? `The device restarted. ${k} now: ${y.v}` : 'No restart since the first check'); continue; }
    if (x.kind === 'info') { add(y.ok ? 'pass' : 'look', `${k} ${y.v}, was ${x.v}`); continue; }
    if (x.kind === 'errors') { if (y.n > x.n) add('look', `${k}: ${y.n - x.n} new`); else add('pass', `${k}: none new`); continue; }
    if (x.kind === 'count') { if (x.n && !y.n) add('fail', `${k}: ${x.n} → 0`); else if (y.n < x.n * x.min) add('look', `${k}: ${x.n} → ${y.n}`); else add('pass', `${k}: ${x.n === y.n ? y.n : `${x.n} → ${y.n}`}`); continue; }
    if (y.ok === false) { if (x.ok) add('fail', `${k}: ${val(x)} → ${val(y)}`); else if (x.ok === null) add('look', `${k}: ${val(x)} → ${val(y)}`); else add(x.quiet && y.quiet ? 'info' : 'look', `${k}: ${val(y)}, same problem as before`); continue; }
    if (y.ok === null && x.ok) { add('fail', `${k}: ${val(x)} → ${val(y)}`); continue; }
    if (x.kind === 'role' && x.v !== y.v) { add(type === 'ha' ? 'pass' : 'look', `${k}: ${x.v} → ${y.v}`); continue; }
    if (x.ok === false || (x.ok === null && y.ok)) { add('pass', `${k}: ${val(x)} → ${val(y)}`); continue; }
    if (val(x) !== val(y)) { add('look', `${k}: ${val(x)} → ${val(y)}`); continue; }
    add(y.ok ? 'pass' : 'info', `${k}: ${val(y)}`);
  }
  for (const [k, y] of b) if (!a.has(k)) { if (y.kind === 'log') add('look', `New: ${k}`); else if (y.gone && y.ok) continue; else if (y.kind === 'count' || y.kind === 'errors') { if (y.kind === 'count') add('new', `${k}: ${y.n}`); } else add(y.ok === false && !y.quiet ? (y.soft || !y.gone ? 'look' : 'fail') : 'new', `${k}: ${val(y)}`); }
  if (type === 'ha') { const r = A.filter(f => f.kind === 'role'); if (r.length && r.every(f => b.get(f.k)?.v === f.v)) add('look', 'Roles are the same as before the failover'); }
  return out;
}
// One output on its own: what is wrong right now.
const judgeOne = F => F.filter(f => !['log', 'errors', 'version', 'boot'].includes(f.kind)).map(f => f.kind === 'count' ? { s: 'info', t: `${f.k}: ${f.n}` } : { s: f.ok === false ? (f.quiet ? 'info' : 'look') : f.ok ? 'pass' : 'info', t: `${f.k}: ${f.v}` });
const WORST = ['fail', 'look', 'none', 'pass', 'skip'];
function runChecks(dev, type, before, after, must = '') {
  const checks = packChecks(dev, type), cmds = checks.map(c => c.cmd), A = splitOutput(before, cmds), B = splitOutput(after, cmds), two = !!(before.trim() && after.trim()), one = after.trim() ? B : A;
  const results = checks.map(c => {
    const base = { t: c.t, cmd: c.cmd, items: [] }, miss = (why, when) => ({ ...base, s: 'none', sum: `${why}${when ? ', ' + when : ''}` });
    const read = p => c.r === 'log' ? R.log(p) : R[c.r](p), odd = p => p === undefined ? 'no output pasted' : REFUSED.test(p) ? 'refused' : '';
    if (!two) { const p = one[c.cmd], o = odd(p); if (o === 'refused') return { ...base, s: 'skip', sum: 'This device does not have it' }; if (o) return miss('No output pasted'); if (!p.trim() || (UNUSED.test(p) && !read(p).length)) return { ...base, s: 'skip', sum: 'Nothing here, probably not in use' };
      const items = judgeOne(read(p)), bad = items.filter(i => i.s === 'look').length, good = items.filter(i => i.s === 'pass').length; if (!items.length) return { ...base, s: 'skip', sum: 'Recorded for the comparison' }; return { ...base, items, s: bad ? 'look' : 'pass', sum: bad ? `${bad} to look at` : good ? `${good} fine` : 'Recorded for the comparison' }; }
    const p = A[c.cmd], q = B[c.cmd], oa = odd(p), ob = odd(q);
    if (oa === 'refused' && ob === 'refused') return { ...base, s: 'skip', sum: 'This device does not have it' };
    if (oa || ob) return miss((oa || ob) === 'refused' ? 'The device refused the command' : 'No output pasted', oa && ob ? 'before and after' : oa ? 'before' : 'after');
    const fa = read(p), fb = read(q); base.a = p; base.b = q;
    if (!fa.length && !fb.length) {
      if (c.r === 'log') return { ...base, s: 'pass', sum: 'No serious messages' };
      if ((!p.trim() && !q.trim()) || (UNUSED.test(p) && UNUSED.test(q))) return { ...base, s: 'skip', sum: 'Not in use' };
      const d = compareOutputs(p, q), n = d.attention.length + d.missing.length + d.changed.length + d.added.length; return { ...base, s: n ? 'look' : 'pass', sum: n ? `${n} ${n === 1 ? 'line differs' : 'lines differ'}` : 'Same as before', items: [...d.attention.map(x => ({ s: 'look', t: `${x[0].trim()} → ${x[1].trim()}` })), ...d.missing.map(x => ({ s: 'look', t: `Gone: ${x.trim()}` })), ...d.changed.map(x => ({ s: 'look', t: `${x[0].trim()} → ${x[1].trim()}` })), ...d.added.map(x => ({ s: 'new', t: x.trim() }))] };
    }
    const items = judge(fa, fb, type), seen = new Set([...fa, ...fb].map(f => f.l).filter(Boolean));
    // Anything that got worse on a line the reader did not understand still needs a look.
    if (c.r !== 'log' && !['iosVersion', 'nxVersion', 'juVersion', 'foStatus', 'foPerf', 'paInfo', 'paSessions', 'arSystem', 'arVersion', 'juBoot', 'cpu', 'portErrors'].includes(c.r)) compareOutputs(p, q).attention.filter(x => !seen.has(x[0]) && !seen.has(x[1])).forEach(x => { if (seen.size) items.push({ s: 'look', t: `${x[0].trim()} → ${x[1].trim()}` }); });
    const n = s => items.filter(i => i.s === s).length, s = n('fail') ? 'fail' : n('look') ? 'look' : 'pass';
    return { ...base, items, s, sum: [n('fail') && `${n('fail')} failed`, n('look') && `${n('look')} to look at`, n('pass') && `${n('pass')} fine`, n('new') && `${n('new')} new`].filter(Boolean).join(', ') || 'No change' };
  });
  const lines = Object.values(B).join('\n').split('\n'), wanted = two || after.trim() ? must.split(/[,\n]/).map(x => x.trim().slice(0, 200)).filter(Boolean).slice(0, 200) : [];
  if (wanted.length) { const bad = new Set(checks.flatMap(c => B[c.cmd] ? R[c.r](B[c.cmd]).filter(f => f.ok === false).map(f => f.l) : [])), wrong = l => bad.has(l) || /\b(down|idle|fail\w*|inactive|err-?disabled|unreachable|notconnect)\b/i.test(l), items = wanted.map(w => { const re = new RegExp(`(^|[^\\w.])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?![\\w]|\\.\\d)`, 'i'), hits = lines.filter(l => re.test(l)); return !hits.length ? { s: 'fail', t: `${w} is not in the output` } : hits.every(wrong) ? { s: 'look', t: `${w} is there, but: ${hits[0].trim()}` } : { s: 'pass', t: `${w}: ${hits.find(l => !wrong(l)).trim()}` }; }), f = items.filter(i => i.s === 'fail').length, k = items.filter(i => i.s === 'look').length; results.unshift({ t: 'Expected after the change', cmd: '', items, s: f ? 'fail' : k ? 'look' : 'pass', sum: f ? `${f} missing` : k ? `${k} to look at` : `${items.length} found` }); }
  results.sort((x, y) => WORST.indexOf(x.s) - WORST.indexOf(y.s));
  const count = s => results.filter(r => r.s === s).length, read = results.some(r => ['pass', 'fail', 'look'].includes(r.s) && r.cmd);
  return { two, results, count: Object.fromEntries(WORST.map(s => [s, count(s)])), read, more: /-+ ?\(?more\)? ?-+/i.test(before + after) };
}
const CHECK_WORD = { fail: 'Failed', look: 'Look', none: 'Not checked', pass: 'Passed', skip: 'Not used' };
function checkReport(r, dev, type, name = '') {
  const c = r.count, l = [`${r.two ? 'Before and after check' : 'Health check'}: ${name || PACKS[dev].n}, ${CHECK_TYPES[type].toLowerCase()}`, `Result: ${[c.fail && `${c.fail} failed`, c.look && `${c.look} to look at`, c.none && `${c.none} not checked`, `${c.pass} passed`].filter(Boolean).join(', ')}`, ''];
  r.results.filter(x => x.s !== 'skip').forEach(x => { l.push(`${CHECK_WORD[x.s]}: ${x.t} (${x.sum})`); x.items.filter(i => i.s === 'fail' || i.s === 'look').slice(0, 12).forEach(i => l.push(`  - ${i.t}`)); }); return l.join('\n');
}
if (typeof module !== 'undefined' && module) module.exports = { PACKS, CHECK_TYPES, R, packChecks, packText, splitOutput, runChecks, checkReport };
