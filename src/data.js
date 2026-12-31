// Content library. {{name}} marks a value the user fills in once.
const VENDORS = {
  forti: 'FortiGate', palo: 'Palo Alto', junos: 'Juniper', aruba: 'Aruba', sp: 'Silver Peak', cisco: 'Cisco', velo: 'VeloCloud',
  kvm: 'KVM', esxi: 'ESXi', any: 'Any vendor'
};
const VAR_LABELS = {
  interface: 'Interface', src_ip: 'Source IP', dst_ip: 'Destination IP', dst_port: 'Destination port', peer_ip: 'Peer IP',
  peer_name: 'BGP peer name', tunnel: 'Tunnel name', gateway: 'IKE gateway', gp_gateway: 'GlobalProtect gateway', group_policy: 'Group policy', dns_1: 'First DNS server', dns_2: 'Second DNS server', dns_suffix: 'DNS suffix', vr: 'Virtual router', src_zone: 'Source zone', dst_zone: 'Destination zone',
  vm: 'VM name', bridge: 'Bridge', nic: 'Physical NIC', vnic: 'Virtual NIC', mac: 'MAC address', vmid: 'ESXi VM ID',
  vlan_id: 'VLAN ID', vlan_name: 'VLAN name', gw_ip: 'Gateway IP', prefix_len: 'Prefix length', backup_name: 'Backup name', backup_dir: 'Backup folder',
  vcpus: 'vCPUs', memory: 'Memory (e.g. 8G)', device: 'Device', policy_name: 'Policy / rule name', src_net: 'Source network',
  dst_net: 'Destination network', next_hop: 'Next hop', public_ip: 'Public IP', inside_ip: 'Inside IP', service: 'Service / port',
  cur_ver: 'Current version', new_ver: 'Target version', peer_as: 'Peer AS', group: 'BGP group', ports: 'Switch ports',
  search: 'Text to search for', policy_id: 'Policy number', vrf: 'VRF / routing instance', vrf_id: 'VPN / VRF number', vdom: 'VDOM / vsys / context', user: 'Username', line: 'Line number', image: 'Image file', server_ip: 'File or AAA server IP', server_name: 'AAA server name', lag: 'LAG / port-channel', prefix: 'Prefix', app: 'Application', acl: 'Access list', hostname: 'Hostname', local_as: 'Our AS', net_ip: 'Network address', net_mask: 'Network mask', interface_2: 'Second interface',
  wan_if: 'WAN interface', remote_net: 'Remote network', local_net: 'Local network', new_image: 'New disk image path', disk_path: 'VM disk path'
};
const VAR_DEFAULTS = { vr: 'default', backup_dir: '/var/tmp', bridge: 'br0', memory: '8G' };

// r: risk. ro = read-only, chg = changes config, dis = can interrupt service, del = can lose data
const c = (cmd, r = 'ro') => ({ cmd, r });
const COMMANDS = [
 { id:'status', t:'System status, version and uptime', k:'health serial model firmware overview', v:{
  forti:{gui:'Dashboard > Status', cli:[c('get system status'),c('get system performance status')]},
  palo:{gui:'Dashboard > General Information', cli:[c('show system info')]},
  junos:{cli:[c('show version'),c('show system uptime'),c('show chassis alarms')]},
  aruba:{cli:[c('show version'),c('show system')]},
  sp:{gui:'Orchestrator: select the appliance in the tree, then check its status, alarms and software version'}}},
 { id:'cpu', t:'CPU and memory usage', k:'slow performance load resource high', v:{
  forti:{gui:'Dashboard > Status (CPU and Memory widgets)', cli:[c('get system performance status'),c('diagnose sys top 2 20')], note:'Press q to leave diagnose sys top.'},
  palo:{gui:'Dashboard > System Resources', cli:[c('show system resources'),c('show running resource-monitor')], note:'The first command is the management plane, the second is the dataplane.'},
  junos:{cli:[c('show chassis routing-engine'),c('show system processes extensive | match "PID|CPU" ')]},
  aruba:{cli:[c('show system resource-utilization')]},
  sp:{gui:'Orchestrator: Support > Reporting (CPU usage, memory trends, system performance)'}}},
 { id:'intf', t:'Interface status, errors and counters', k:'port link down up speed duplex crc drops', v:{
  forti:{gui:'Network > Interfaces', cli:[c('get system interface physical'),c('diagnose hardware deviceinfo nic {{interface}}')]},
  palo:{gui:'Network > Interfaces', cli:[c('show interface all'),c('show interface {{interface}}')]},
  junos:{cli:[c('show interfaces terse'),c('show interfaces {{interface}} extensive'),c('show interfaces descriptions')]},
  aruba:{cli:[c('show interface brief'),c('show interface {{interface}}')]},
  sp:{gui:'Orchestrator: Configuration > Networking > Interfaces. Newer versions: SD-WAN > Networking > Interfaces', cli:[c('show interfaces')]}}},
 { id:'optic', t:'Transceiver and optical light levels', k:'sfp fibre fiber dbm optics module', v:{
  forti:{cli:[c('get system interface transceiver')]},
  junos:{cli:[c('show interfaces diagnostics optics {{interface}}'),c('show chassis hardware')]},
  aruba:{cli:[c('show interface {{interface}} transceiver detail')]}}},
 { id:'route', t:'Routing table and route lookup', k:'next hop path static fib', v:{
  forti:{gui:'Dashboard > Network > Static & Dynamic Routing (Route Lookup button)', cli:[c('get router info routing-table all'),c('get router info routing-table details {{dst_ip}}')]},
  palo:{gui:'Network > Virtual Routers > More Runtime Stats', cli:[c('show routing route'),c('test routing fib-lookup virtual-router {{vr}} ip {{dst_ip}}')], note:'Firewalls using logical routers have different commands (show advanced-routing ...).'},
  junos:{cli:[c('show route {{dst_ip}}'),c('show route summary')]},
  aruba:{cli:[c('show ip route'),c('show ip route {{dst_ip}}')]},
  sp:{gui:'Orchestrator: Configuration > Networking > Routing > Routes. Newer versions: SD-WAN > Networking > Routing > Routes'}}},
 { id:'bgp', t:'BGP neighbours and routes', k:'peer session idle active established advertised received', v:{
  forti:{gui:'Dashboard > Network > Routing (BGP Neighbors view)', cli:[c('get router info bgp summary'),c('get router info bgp neighbors {{peer_ip}}'),c('get router info bgp neighbors {{peer_ip}} advertised-routes'),c('get router info bgp neighbors {{peer_ip}} routes')]},
  palo:{gui:'Network > Virtual Routers > More Runtime Stats > BGP', cli:[c('show routing protocol bgp summary'),c('show routing protocol bgp peer peer-name {{peer_name}}')]},
  junos:{cli:[c('show bgp summary'),c('show bgp neighbor {{peer_ip}}'),c('show route advertising-protocol bgp {{peer_ip}}'),c('show route receive-protocol bgp {{peer_ip}}')]},
  aruba:{cli:[c('show bgp ipv4 unicast summary'),c('show bgp ipv4 unicast neighbors {{peer_ip}}')]},
  sp:{gui:'Orchestrator: Configuration > Networking > Routing > BGP. Newer versions: SD-WAN > Networking > Routing > BGP'}}},
 { id:'ospf', t:'OSPF neighbours', k:'adjacency full exstart dr bdr', v:{
  forti:{gui:'Dashboard > Network > Routing (OSPF Neighbors view)', cli:[c('get router info ospf neighbor'),c('get router info ospf interface')]},
  palo:{gui:'Network > Virtual Routers > More Runtime Stats > OSPF', cli:[c('show routing protocol ospf neighbor')]},
  junos:{cli:[c('show ospf neighbor'),c('show ospf interface')]},
  aruba:{cli:[c('show ip ospf neighbors'),c('show ip ospf interface')]}}},
 { id:'arp', t:'ARP table', k:'ip mac address neighbour resolve', v:{
  forti:{gui:'Dashboard > Network, or add an ARP/Device widget', cli:[c('get system arp')]},
  palo:{cli:[c('show arp all'),c('show arp {{interface}}')]},
  junos:{cli:[c('show arp no-resolve')]},
  aruba:{cli:[c('show arp')]}}},
 { id:'mac', t:'MAC address table', k:'switch port learn l2 layer 2', v:{
  palo:{cli:[c('show mac all')], note:'Only for Layer 2 or VLAN interfaces.'},
  junos:{cli:[c('show ethernet-switching table'),c('show ethernet-switching table interface {{interface}}')]},
  aruba:{cli:[c('show mac-address-table'),c('show mac-address-table port {{interface}}')]}}},
 { id:'vlan', t:'VLANs and trunk ports', k:'tagged untagged access native', v:{
  forti:{gui:'Network > Interfaces (expand the parent interface)', cli:[c('show system interface')]},
  palo:{gui:'Network > Interfaces (subinterfaces show their tag)', cli:[c('show interface logical')]},
  junos:{cli:[c('show vlans'),c('show ethernet-switching interface {{interface}}')]},
  aruba:{cli:[c('show vlan'),c('show vlan port {{interface}}')]}}},
 { id:'lldp', t:'LLDP neighbours: what is plugged in', k:'connected device topology cdp', v:{
  palo:{gui:'Network > LLDP', cli:[c('show lldp neighbors all')]},
  junos:{cli:[c('show lldp neighbors'),c('show lldp neighbors interface {{interface}}')]},
  aruba:{cli:[c('show lldp neighbor-info'),c('show lldp neighbor-info {{interface}}')]}}},
 { id:'pcap', t:'Packet capture', k:'sniffer tcpdump trace pcap wireshark', v:{
  forti:{gui:'Network > Diagnostics > Packet Capture (menu name varies by version)', cli:[c("diagnose sniffer packet {{interface}} 'host {{src_ip}} and host {{dst_ip}}' 4 100 l")], note:'Level 4 shows interface names. 100 is the packet limit. Hardware-offloaded traffic may not appear.'},
  palo:{gui:'Monitor > Packet Capture: add a filter, turn filtering on, add stages (receive, transmit, firewall, drop), then capture', cli:[c('tcpdump filter "host {{dst_ip}}"'),c('view-pcap mgmt-pcap mgmt.pcap')], note:'The CLI tcpdump covers the management interface only. Turn the GUI capture and filter off afterwards.'},
  junos:{cli:[c('monitor traffic interface {{interface}} matching "host {{dst_ip}}" no-resolve count 50')], note:'Shows only traffic to and from the device itself, not transit traffic.'},
  aruba:{note:'For transit traffic use a mirror session to a port with a capture laptop.'},
  sp:{gui:'Orchestrator: Support > Technical Assistance > Packet Capture'}}},
 { id:'session', t:'Find a live session or flow', k:'connection traffic flow table nat translated', v:{
  forti:{gui:'Dashboard > FortiView Sessions', cli:[c('diagnose sys session filter clear'),c('diagnose sys session filter src {{src_ip}}'),c('diagnose sys session filter dst {{dst_ip}}'),c('diagnose sys session list')]},
  palo:{gui:'Monitor > Session Browser', cli:[c('show session all filter source {{src_ip}} destination {{dst_ip}}')], note:'Then: show session id <number> for full detail.'},
  junos:{cli:[c('show security flow session source-prefix {{src_ip}} destination-prefix {{dst_ip}}')], note:'SRX only.'},
  sp:{gui:'Orchestrator: Monitoring > Bandwidth > Flows, filter by IP'}}},
 { id:'policy', t:'Which policy matches this traffic?', k:'rule firewall allow deny blocked lookup security', v:{
  forti:{gui:'Policy & Objects > Firewall Policy > Policy Match / Policy Lookup', cli:[c('diagnose firewall iprope lookup {{src_ip}} 12345 {{dst_ip}} {{dst_port}} 6 {{interface}}')], note:'6 means TCP, use 17 for UDP. The interface is where the traffic enters.'},
  palo:{gui:'Device > Troubleshooting > Security Policy Match', cli:[c('test security-policy-match from {{src_zone}} to {{dst_zone}} source {{src_ip}} destination {{dst_ip}} destination-port {{dst_port}} protocol 6')]},
  junos:{cli:[c('show security match-policies from-zone {{src_zone}} to-zone {{dst_zone}} source-ip {{src_ip}} destination-ip {{dst_ip}} source-port 12345 destination-port {{dst_port}} protocol tcp')], note:'SRX only.'}}},
 { id:'nat', t:'Check NAT', k:'vip port forward translation source destination', v:{
  forti:{gui:'Policy & Objects > Virtual IPs and IP Pools', cli:[c('show firewall vip'),c('show firewall ippool')]},
  palo:{gui:'Policies > NAT, and Device > Troubleshooting > NAT Policy Match', cli:[c('show running nat-policy'),c('test nat-policy-match from {{src_zone}} to {{dst_zone}} source {{src_ip}} destination {{dst_ip}} destination-port {{dst_port}} protocol 6')], note:'For inbound NAT, the destination zone is the zone of the public IP.'},
  junos:{cli:[c('show security nat source rule all'),c('show security nat destination rule all'),c('show security nat static rule all')], note:'SRX only.'}}},
 { id:'drop', t:'Why is this traffic dropped?', k:'debug flow trace deny blocked troubleshoot', v:{
  forti:{gui:'Network > Diagnostics > Debug Flow (newer versions)', cli:[c('diagnose debug reset'),c('diagnose debug flow filter addr {{dst_ip}}'),c('diagnose debug flow show function-name enable'),c('diagnose debug flow trace start 20'),c('diagnose debug enable'),c('diagnose debug disable'),c('diagnose debug flow trace stop')], note:'Always run the last two when finished. Keep the filter narrow on busy firewalls.'},
  palo:{gui:'Monitor > Logs > Traffic, filter: ( addr.dst in {{dst_ip}} )', cli:[c('show counter global filter packet-filter yes delta yes')], note:'Set the filter in Monitor > Packet Capture first, then run the counter command twice. Implicit-deny traffic is not logged unless the default rule has logging on.'},
  junos:{cli:[c('show security flow session destination-prefix {{dst_ip}}'),c('show log messages | match RT_FLOW | last 50')], note:'SRX only. Needs session logging on the policy.'},
  sp:{gui:'Orchestrator: Monitoring > Bandwidth > Flows, check the flow detail for the drop reason'}}},
 { id:'vpn', t:'IPsec VPN status', k:'tunnel ike phase 1 phase 2 site to site ipsec sa', v:{
  forti:{gui:'Dashboard > Network > IPsec', cli:[c('get vpn ipsec tunnel summary'),c('diagnose vpn ike gateway list name {{tunnel}}'),c('diagnose vpn tunnel list name {{tunnel}}')]},
  palo:{gui:'Network > IPSec Tunnels (status columns)', cli:[c('show vpn ike-sa gateway {{gateway}}'),c('show vpn ipsec-sa tunnel {{tunnel}}'),c('show vpn flow')]},
  junos:{cli:[c('show security ike security-associations'),c('show security ipsec security-associations'),c('show security ipsec inactive-tunnels')], note:'SRX only.'},
  sp:{gui:'Orchestrator: Configuration > Networking > Tunnels, and Monitoring > Tunnel Health. Newer versions: SD-WAN > Networking > Tunnels'}}},
 { id:'vpnup', t:'Bring up or reset a VPN tunnel', k:'restart bounce flush clear initiate', v:{
  forti:{gui:'Dashboard > Network > IPsec > select tunnel > Bring Up / Bring Down', cli:[c('diagnose vpn ike gateway clear name {{tunnel}}','dis')], note:'Always include the name. Without it the command clears every tunnel.'},
  palo:{gui:'Network > IPSec Tunnels > Tunnel Info / IKE Info > Restart', cli:[c('test vpn ike-sa gateway {{gateway}}'),c('test vpn ipsec-sa tunnel {{tunnel}}'),c('clear vpn ike-sa gateway {{gateway}}','dis'),c('clear vpn ipsec-sa tunnel {{tunnel}}','dis')], note:'The test commands start the negotiation. The clear commands drop the tunnel.'},
  junos:{cli:[c('clear security ike security-associations {{peer_ip}}','dis')], note:'SRX only.'}}},
 { id:'vpndbg', t:'Debug a VPN that will not come up', k:'ike mismatch proposal psk phase', v:{
  forti:{gui:'Log & Report > System Events > VPN Events', cli:[c('diagnose debug reset'),c('diagnose vpn ike log filter rem-addr4 {{peer_ip}}'),c('diagnose debug application ike -1'),c('diagnose debug enable'),c('diagnose debug disable'),c('diagnose debug reset')], note:'Older versions use: diagnose vpn ike log-filter dst-addr4. Run the last two when finished.'},
  palo:{gui:'Monitor > Logs > System, filter: ( subtype eq vpn )', cli:[c('tail lines 100 mp-log ikemgr.log')]},
  junos:{cli:[c('show log kmd | last 50')], note:'SRX only. Newer platforms use the iked log.'}}},
 { id:'ping', t:'Ping and traceroute from a source IP', k:'reachability test connectivity', v:{
  forti:{gui:'CLI console icon, top right', cli:[c('execute ping-options source {{src_ip}}'),c('execute ping {{dst_ip}}'),c('execute traceroute-options source {{src_ip}}'),c('execute traceroute {{dst_ip}}')]},
  palo:{gui:'Device > Troubleshooting > Ping / Trace Route', cli:[c('ping source {{src_ip}} host {{dst_ip}}'),c('traceroute source {{src_ip}} host {{dst_ip}}')]},
  junos:{cli:[c('ping {{dst_ip}} source {{src_ip}} count 5'),c('traceroute {{dst_ip}} source {{src_ip}}')]},
  aruba:{cli:[c('ping {{dst_ip}} source {{src_ip}}'),c('traceroute {{dst_ip}}')]},
  sp:{gui:'Appliance Manager: Maintenance > Tools > Ping / Traceroute'}}},
 { id:'ha', t:'HA / cluster status', k:'failover active passive sync vsx virtual chassis', v:{
  forti:{gui:'System > HA', cli:[c('get system ha status'),c('diagnose sys ha checksum cluster')], note:'Matching checksums mean the members are in sync.'},
  palo:{gui:'Dashboard > High Availability widget', cli:[c('show high-availability state'),c('show high-availability all')]},
  junos:{cli:[c('show chassis cluster status'),c('show virtual-chassis')], note:'Chassis cluster is SRX, virtual chassis is EX.'},
  aruba:{cli:[c('show vsx status'),c('show vsf')], note:'VSX or VSF, depending on the model.'}}},
 { id:'failover', t:'Force an HA failover', k:'switch over suspend standby', v:{
  forti:{cli:[c('diagnose sys ha reset-uptime','dis')], note:'Run on the primary. Only works as expected when override is disabled.'},
  palo:{gui:'Device > High Availability > Operational Commands > Suspend local device', cli:[c('request high-availability state suspend','dis'),c('request high-availability state functional','chg')], note:'Run functional afterwards, otherwise the suspended unit stays out of HA.'},
  junos:{cli:[c('request chassis cluster failover redundancy-group 1 node 1','dis'),c('request chassis cluster failover reset redundancy-group 1','chg')], note:'SRX. Node is the one that should become primary.'}}},
 { id:'backup', t:'Back up the configuration', k:'save export snapshot before change', v:{
  forti:{gui:'Admin menu (top right) > Configuration > Backup', cli:[c('show full-configuration')]},
  palo:{gui:'Device > Setup > Operations > Save named configuration snapshot, then Export', cli:[c('save config to {{backup_name}}.xml','chg')], note:'The CLI command is run in configure mode and saves the candidate config.'},
  junos:{cli:[c('show configuration | display set | no-more'),c('request system configuration rescue save','chg')], note:'Saving a rescue config replaces the previous one.'},
  aruba:{cli:[c('copy running-config checkpoint {{backup_name}}','chg'),c('show running-config')]},
  sp:{gui:'Orchestrator: Administration > Software > Backup & Restore'}}},
 { id:'rollback', t:'Compare and roll back configuration', k:'revert undo diff revision commit confirmed checkpoint', v:{
  forti:{gui:'Admin menu > Configuration > Revisions (compare or revert)', note:'Reverting a full configuration reboots the FortiGate. For small changes, undo the change by hand.'},
  palo:{gui:'Device > Config Audit to compare. Device > Setup > Operations > Load configuration version, then Commit', cli:[c('show config diff')]},
  junos:{cli:[c('show | compare'),c('commit confirmed 10','chg'),c('commit','chg'),c('rollback 1','chg')], note:'Configure mode. commit confirmed undoes itself after 10 minutes unless you commit again. rollback also needs a commit.'},
  aruba:{cli:[c('checkpoint auto 10','chg'),c('checkpoint auto confirm','chg'),c('checkpoint rollback {{backup_name}}','dis')], note:'AOS-CX. checkpoint auto reverts by itself unless you confirm in time.'}}},
 { id:'logs', t:'View logs', k:'events syslog messages system traffic', v:{
  forti:{gui:'Log & Report > Forward Traffic / System Events', cli:[c('execute log filter category event'),c('execute log display')]},
  palo:{gui:'Monitor > Logs > Traffic / Threat / System', cli:[c('show log system direction equal backward'),c('show log traffic direction equal backward')]},
  junos:{cli:[c('show log messages | last 50'),c('show system commit')]},
  aruba:{cli:[c('show events -r')]},
  sp:{gui:'Orchestrator: Monitoring > Summary > Alarms. Audit log: Orchestrator > Orchestrator Server > Audit Logs'}}},
 { id:'lic', t:'Licences and support status', k:'license expiry subscription contract', v:{
  forti:{gui:'System > FortiGuard', cli:[c('diagnose autoupdate versions')]},
  palo:{gui:'Device > Licenses', cli:[c('request license info')]},
  junos:{cli:[c('show system license')]}}},
 { id:'wifi', t:'Wireless access points and clients', k:'ap ssid wlan controller radio', v:{
  forti:{gui:'WiFi & Switch Controller > Managed FortiAPs'},
  aruba:{gui:'Aruba Central: Access Points and Clients', cli:[c('show ap database'),c('show ap active'),c('show user-table')], note:'CLI is for AOS 8 mobility controllers.'}}},
 { id:'tac', t:'Collect a support bundle for TAC', k:'tech support ticket vendor case', v:{
  forti:{gui:'System > FortiGuard or Help menu > debug report (varies by version)', cli:[c('execute tac report')]},
  palo:{gui:'Device > Support > Generate Tech Support File', cli:[c('request tech-support dump')]},
  junos:{cli:[c('request support information | save /var/tmp/rsi.txt')]},
  aruba:{cli:[c('show tech')]},
  sp:{gui:'Orchestrator: Support > Technical Assistance'}, }}
];

const KVM_COLLECT = `echo "### HOST"; hostname; uptime; free -h; df -h
echo "### VMS"; virsh list --all
virsh list --all --name | while read -r v; do [ -z "$v" ] && continue; echo "### VM $v"; virsh dominfo "$v" </dev/null; virsh domiflist "$v" </dev/null; virsh domblklist "$v" </dev/null; done
echo "### BRIDGE"; bridge link show
echo "### LINK"; ip -br link
echo "### OVS"; ovs-vsctl show 2>/dev/null
echo "### END"`;

const GUIDES = [
 { id:'k-find', h:'kvm', t:'Find a VM and see what it has', k:'list info cpu memory disk', s:[
  ['List every VM, including ones that are off','virsh list --all'],['State, vCPUs, memory and autostart','virsh dominfo {{vm}}'],
  ['Its virtual NICs and the bridges they use','virsh domiflist {{vm}}'],['Its disks','virsh domblklist {{vm}} --details'],['Disk size and format','qemu-img info -U {{disk_path}}']]},
 { id:'k-console', h:'kvm', t:'Open the console of a VM', k:'serial login access vnc stuck', s:[
  ['Open the serial console. Press Enter once or twice if the screen is blank','virsh console {{vm}}'],['Leave the console: press Ctrl and ] together',''],
  ['"Active console session exists": someone else is connected. Check with them before you take it over','virsh console {{vm}} --force','dis'],
  ['No serial output? See whether it has a VNC display instead','virsh vncdisplay {{vm}}']]},
 { id:'k-nic', h:'kvm', t:'Trace a VM port to the physical NIC', k:'bridge vnet network path cabling traffic tcpdump', s:[
  ['Find the virtual NIC (vnetX), its bridge and MAC','virsh domiflist {{vm}}'],['See which ports are in each bridge. The one that is not vnetX is the physical side','bridge link show'],
  ['Boxes that use Open vSwitch show it here instead','ovs-vsctl show'],['Check that the physical NIC has link','ip -br link show {{nic}}'],['Speed, duplex and link detected','ethtool {{nic}}'],
  ['Is the VM link up on the host side?','virsh domif-getlink {{vm}} {{vnic}}'],['Has the bridge learned the MAC?','bridge fdb show | grep -i {{mac}}'],
  ['See whether traffic reaches the VM','tcpdump -nei {{vnic}} -c 50'],['Then check the physical side','tcpdump -nei {{nic}} -c 50'],
  ['Interface type "hostdev" means passthrough/SR-IOV: it skips the bridge, so tcpdump on the host will not see it','virsh dumpxml {{vm}} | grep -A12 "<hostdev"']]},
 { id:'k-health', h:'kvm', t:'Check the health of the host', k:'cpu memory disk full errors slow', s:[
  ['Load and uptime','uptime'],['Memory','free -h'],['Disk space. A full disk can pause every VM','df -h'],['Host CPU and memory total','virsh nodeinfo'],
  ['Busiest processes','top -bn1 | head -20'],['Recent kernel messages','dmesg -T | tail -50'],['Errors in the last hour','journalctl -p err --since "1 hour ago" --no-pager'],['Is libvirt running?','systemctl status libvirtd --no-pager']]},
 { id:'k-restart', h:'kvm', t:'Restart a VM safely', k:'reboot shutdown start stop hung', s:[
  ['Confirm the name and current state','virsh list --all'],['Best option: shut down from inside the firewall or router first. Otherwise ask the VM to shut down','virsh shutdown {{vm}}','dis'],
  ['Repeat until it says "shut off"','virsh domstate {{vm}}'],['Start it','virsh start {{vm}}','chg'],['Watch it boot','virsh console {{vm}}'],
  ['Last resort when it is hung. This is like pulling the power cable, and can damage the VM file system','virsh destroy {{vm}}','del']]},
 { id:'k-backup', h:'kvm', t:'Back up a VM before a change', k:'snapshot copy xml export', s:[
  ['Save the VM definition','virsh dumpxml {{vm}} > {{backup_dir}}/{{vm}}-$(date +%F).xml','chg'],['Find the disk files','virsh domblklist {{vm}} --details'],
  ['Check there is enough free space','df -h {{backup_dir}}'],['Shut the VM down for a clean copy','virsh shutdown {{vm}}','dis'],['Wait for "shut off"','virsh domstate {{vm}}'],
  ['Copy the disk','cp --sparse=always {{disk_path}} {{backup_dir}}/{{vm}}-backup.qcow2','chg'],['Start it again','virsh start {{vm}}','chg'],
  ['Also export the config from inside the firewall or router. It is the fastest way back','']]},
 { id:'k-snap', h:'kvm', t:'Take and use a snapshot', k:'revert restore qcow2', s:[
  ['Snapshots like this need qcow2 disks. Check the format','virsh domblklist {{vm}} --details'],['Take it. The VM can pause while it saves','virsh snapshot-create-as {{vm}} pre-change --atomic','dis'],['List snapshots','virsh snapshot-list {{vm}}'],
  ['Go back. Everything since the snapshot is lost','virsh snapshot-revert {{vm}} pre-change','del'],['Remove it once the change is accepted','virsh snapshot-delete {{vm}} pre-change','chg']]},
 { id:'k-size', h:'kvm', t:'Change vCPU or memory', k:'resize upgrade ram cores', s:[
  ['Check the VM licence allows the new size first',''],['Note the current values','virsh dominfo {{vm}}'],['Check the host has room','virsh nodeinfo'],
  ['Raise the vCPU maximum','virsh setvcpus {{vm}} {{vcpus}} --config --maximum','chg'],['Set the vCPUs','virsh setvcpus {{vm}} {{vcpus}} --config','chg'],
  ['Raise the memory maximum','virsh setmaxmem {{vm}} {{memory}} --config','chg'],['Set the memory','virsh setmem {{vm}} {{memory}} --config','chg'],
  ['Applies after a full shutdown and start. A reboot from inside the VM is not enough','virsh shutdown {{vm}}','dis'],['Wait for "shut off"','virsh domstate {{vm}}'],['Start it','virsh start {{vm}}','chg'],['Confirm','virsh dominfo {{vm}}']]},
 { id:'k-addnic', h:'kvm', t:'Add or remove a virtual NIC', k:'interface attach detach port bridge', s:[
  ['Note the existing NICs. Their order decides the port numbers inside the VM','virsh domiflist {{vm}}'],
  ['Add to the saved config, active after the next full stop and start','virsh attach-interface --domain {{vm}} --type bridge --source {{bridge}} --model virtio --config','chg'],
  ['Check the new NIC and MAC','virsh domiflist {{vm}} --inactive'],
  ['Undo: remove it by MAC','virsh detach-interface {{vm}} bridge --mac {{mac}} --config','dis']]},
 { id:'k-nostart', h:'kvm', t:'A VM will not start', k:'error failed boot paused', s:[
  ['Read the error','virsh start {{vm}}','chg'],['VM log','tail -50 /var/log/libvirt/qemu/{{vm}}.log'],['Do its disks exist?','virsh domblklist {{vm}}'],['Is the disk full? This also causes "paused"','df -h'],
  ['Are its networks active?','virsh net-list --all'],['Does the bridge exist?','ip -br link show type bridge'],['If it is paused, fix the cause first, then','virsh resume {{vm}}','chg']]},
 { id:'k-auto', h:'kvm', t:'Make a VM start with the host', k:'autostart boot reboot host', s:[
  ['See which VMs start by themselves','virsh list --all --autostart'],['Turn it on','virsh autostart {{vm}}','chg'],['Turn it off','virsh autostart {{vm}} --disable','chg']]},
 { id:'k-files', h:'kvm', t:'Copy an image or file to the host and verify it', k:'scp upload checksum md5 transfer', s:[
  ['Check the free space first','df -h {{backup_dir}}'],['From your laptop (PowerShell has scp too)','scp image.qcow2 admin@{{device}}:{{backup_dir}}/','chg'],['Compare with the checksum from the vendor','sha256sum {{backup_dir}}/image.qcow2'],['Check the image is healthy','qemu-img check {{backup_dir}}/image.qcow2']]},
 { id:'e-vm', h:'esxi', t:'Find a VM, its state and console', k:'list power id', gui:'Host client > Virtual Machines > select the VM > Console', s:[
  ['List VMs and their IDs','vim-cmd vmsvc/getallvms'],['Power state','vim-cmd vmsvc/power.getstate {{vmid}}']]},
 { id:'e-power', h:'esxi', t:'Restart a VM', k:'shutdown start power reboot', gui:'Virtual Machines > select > Guest OS > Shut down, then Power on', s:[
  ['Clean shutdown. Needs VMware Tools in the VM','vim-cmd vmsvc/power.shutdown {{vmid}}','dis'],['Start','vim-cmd vmsvc/power.on {{vmid}}','chg'],['Last resort: hard power off','vim-cmd vmsvc/power.off {{vmid}}','del']]},
 { id:'e-snap', h:'esxi', t:'Snapshot before a change', k:'backup revert', gui:'Virtual Machines > select > Snapshots > Take snapshot', s:[
  ['Take it (no memory, no quiesce)','vim-cmd vmsvc/snapshot.create {{vmid}} pre-change "Before change" 0 0','chg'],['Check it','vim-cmd vmsvc/snapshot.get {{vmid}}'],
  ['Delete it within a few days of the change being accepted. Old snapshots grow and can fill the datastore','']]},
 { id:'e-net', h:'esxi', t:'Trace a VM port to the physical NIC', k:'vswitch vmnic port group vlan', gui:'Networking > Virtual switches > select the switch: the diagram shows port groups, VMs and uplinks', s:[
  ['Physical NICs and link state','esxcli network nic list'],['Virtual switches and their uplinks','esxcli network vswitch standard list'],['Port groups and VLANs','esxcli network vswitch standard portgroup list'],['VMs and their world IDs','esxcli network vm list'],['Capture on a physical NIC','pktcap-uw --uplink {{nic}} -c 100 -o /tmp/capture.pcap','chg']]},
 { id:'e-host', h:'esxi', t:'Check the health of the host', k:'datastore disk version', gui:'Host > Monitor > Hardware / Events', s:[
  ['Version','esxcli system version get'],['Datastore space','esxcli storage filesystem list'],['Live CPU view. Press q to leave','esxtop'],['Recent log','tail -50 /var/log/vmkernel.log']]}
];

// Recipes: [text, command?]
const RECIPES = [
 { id:'blank', n:'Blank change', v:'any', vars:['device'], impact:'', pre:[['Confirm access to {{device}} and out-of-band access'],['Take a configuration backup']], steps:[['Describe the first step']], test:[['Confirm the service works with the customer']], back:[['Restore the configuration backup']] },
 { id:'f-vlan', n:'New VLAN interface', v:'forti', vars:['device','interface','vlan_id','vlan_name','gw_ip','prefix_len','wan_if'], impact:'No impact expected on existing networks.',
  pre:[['Back up the configuration: Admin menu > Configuration > Backup'],['Check {{gw_ip}}/{{prefix_len}} does not overlap an existing network','get router info routing-table all'],['Confirm VLAN {{vlan_id}} is tagged on the switch port facing {{interface}}']],
  steps:[['Network > Interfaces > Create New > Interface. Name {{vlan_name}}, type VLAN, parent {{interface}}, VLAN ID {{vlan_id}}'],['Addressing: Manual, {{gw_ip}}/{{prefix_len}}. Allow PING only if agreed'],['Turn on the DHCP server if it is in scope'],['Policy & Objects > Firewall Policy > Create New: {{vlan_name}} to {{wan_if}}, with NAT if it needs internet access']],
  test:[['Interface is up and in the routing table','get router info routing-table connected'],['A client in VLAN {{vlan_id}} can ping {{gw_ip}}'],['The client reaches the agreed destinations'],['Traffic matches the new policy: Log & Report > Forward Traffic']],
  back:[['Delete the new firewall policy'],['Delete interface {{vlan_name}} (remove references first)'],['Confirm the existing networks still work']] },
 { id:'f-policy', n:'New firewall policy', v:'forti', vars:['device','policy_name','src_net','dst_net','service','interface','wan_if'], impact:'No impact expected. New policy only.',
  pre:[['Back up the configuration: Admin menu > Configuration > Backup'],['Check that no existing policy already covers or blocks this: Firewall Policy > Policy Match']],
  steps:[['Policy & Objects > Addresses: create {{src_net}} and {{dst_net}} if missing'],['Firewall Policy > Create New: {{policy_name}}, {{interface}} to {{wan_if}}, source {{src_net}}, destination {{dst_net}}, service {{service}}, Accept'],['Set NAT and security profiles as requested. Log all sessions'],['Move it above any broader deny policy']],
  test:[['Customer tests the connection'],['Hit count goes up on {{policy_name}}'],['Log & Report > Forward Traffic shows the traffic as accepted']], back:[['Disable policy {{policy_name}}'],['Delete it and the new objects once confirmed']] },
 { id:'f-vip', n:'Port forward (Virtual IP)', v:'forti', vars:['device','policy_name','public_ip','inside_ip','service','wan_if','interface'], impact:'Existing traffic to {{public_ip}} on the same port would be redirected.',
  pre:[['Back up the configuration: Admin menu > Configuration > Backup'],['Check nothing else uses {{public_ip}} on this port','show firewall vip'],['Confirm the source addresses allowed in. Avoid "all" unless approved']],
  steps:[['Policy & Objects > Virtual IPs > Create New: {{policy_name}}, interface {{wan_if}}, external {{public_ip}}, mapped {{inside_ip}}, port forwarding {{service}}'],['Firewall Policy > Create New: {{wan_if}} to {{interface}}, destination = the Virtual IP, service {{service}}, NAT off'],['Log all sessions']],
  test:[['Test from an outside network'],['Forward Traffic log shows the translation to {{inside_ip}}']], back:[['Disable the new policy'],['Delete the policy, then the Virtual IP']] },
 { id:'f-fw', n:'FortiOS upgrade', v:'forti', vars:['device','cur_ver','new_ver'], impact:'Reboot required. HA pairs have a short failover, single units are down for the reboot.',
  pre:[['Check the supported upgrade path from {{cur_ver}} to {{new_ver}} on the Fortinet support site'],['Read the release notes: known issues and changed defaults'],['Back up the configuration and download the current firmware'],['HA members in sync','diagnose sys ha checksum cluster'],['Record the state before the change','get system status'],['Record VPNs and routes','get vpn ipsec tunnel summary'],['Confirm console or out-of-band access']],
  steps:[['System > Firmware & Registration (Fabric Management on some versions): choose {{new_ver}} or upload the file'],['Confirm the upgrade and wait for the reboot'],['Repeat for each step in the upgrade path']],
  test:[['Version is {{new_ver}} and HA is healthy','get system status'],['No config errors after the upgrade','diagnose debug config-error-log read'],['VPNs, routes and BGP match the "before" output'],['Customer confirms service']],
  back:[['Boot the previous firmware partition. This also returns to the old config','diagnose sys flash list'],['Choose the previous partition, then reboot','execute set-next-reboot secondary'],['Restore the backup if needed and check service']] },
 { id:'p-rule', n:'New security rule', v:'palo', vars:['device','policy_name','src_zone','dst_zone','src_net','dst_net','service'], impact:'No impact expected. New rule only.',
  pre:[['Device > Setup > Operations: save and export a named snapshot'],['Check for uncommitted changes from others: Config Audit','show config diff'],['Check which rule matches today: Device > Troubleshooting > Security Policy Match']],
  steps:[['Objects > Addresses: create {{src_net}} and {{dst_net}} if missing'],['Policies > Security > Add: {{policy_name}}, {{src_zone}} to {{dst_zone}}, source {{src_net}}, destination {{dst_net}}, service {{service}}, Allow'],['Set the security profiles and Log at Session End'],['Move it above any broader deny rule'],['Commit. Read the warnings, look for rule shadowing']],
  test:[['Customer tests the connection'],['Monitor > Logs > Traffic: ( rule eq \'{{policy_name}}\' )']], back:[['Disable rule {{policy_name}} and commit'],['Or load the saved snapshot and commit, if nobody else changed anything since']] },
 { id:'p-nat', n:'Inbound NAT (publish a server)', v:'palo', vars:['device','policy_name','public_ip','inside_ip','service','src_zone','dst_zone'], impact:'Existing traffic to {{public_ip}} on the same port would be redirected.',
  pre:[['Device > Setup > Operations: save and export a named snapshot'],['Check that no NAT rule already uses {{public_ip}}','show running nat-policy']],
  steps:[['Policies > NAT > Add {{policy_name}}: source zone {{src_zone}}, destination zone {{src_zone}} (the zone of the public IP), destination {{public_ip}}, service {{service}}'],['Translated packet: destination {{inside_ip}}'],['Policies > Security > Add: {{src_zone}} to {{dst_zone}}, destination {{public_ip}} (the address before NAT), service {{service}}, Allow'],['Commit and read the warnings']],
  test:[['Test from an outside network'],['Traffic log shows NAT destination {{inside_ip}}']], back:[['Disable both rules and commit']] },
 { id:'p-fw', n:'PAN-OS upgrade (HA pair)', v:'palo', vars:['device','cur_ver','new_ver'], impact:'Two short failovers. Single units are down for the reboot.',
  pre:[['Check the upgrade path from {{cur_ver}} to {{new_ver}} and the release notes'],['Export a named snapshot and the device state'],['Device > Dynamic Updates: content version meets the minimum for {{new_ver}}'],['HA is healthy and synced','show high-availability state'],['Device > Software: download the base and target images on both units'],['Record sessions, routes and VPNs before','show session info']],
  steps:[['Upgrade the passive unit: Device > Software > Install, then reboot'],['Wait until it is back in HA and healthy','show high-availability state'],['On the active unit: Device > High Availability > Operational Commands > Suspend'],['Check that traffic runs through the upgraded unit','show session info'],['Install on the second unit and reboot'],['Make sure both units are functional and configs are synced']],
  test:[['Both units run {{new_ver}}','show system info'],['Routes, BGP and VPNs match the "before" output'],['Customer confirms service']],
  back:[['Fail back to the unit that still runs {{cur_ver}}'],['Install {{cur_ver}} on the upgraded unit from Device > Software and reboot'],['Import the saved snapshot or device state if needed']] },
 { id:'route', n:'Static route add or change', v:'any', vars:['device','dst_net','next_hop','interface'], impact:'Traffic to {{dst_net}} changes path.',
  pre:[['Take a configuration backup'],['Record the current route to {{dst_net}}'],['Ping {{next_hop}} from {{device}}']],
  steps:[['FortiGate: Network > Static Routes. Palo Alto: Network > Virtual Routers > Static Routes. Silver Peak: Routes for the appliance'],['Add {{dst_net}} via {{next_hop}} on {{interface}}'],['Save or commit']],
  test:[['Route is active in the routing table'],['Traceroute to {{dst_net}} uses {{next_hop}}'],['Customer confirms access']], back:[['Remove the new route, or put the old next hop back'],['Confirm the original path']] },
 { id:'vpn', n:'New site-to-site VPN', v:'any', vars:['device','tunnel','peer_ip','local_net','remote_net'], impact:'No impact expected. New tunnel only.',
  pre:[['Agree the parameters with the other side. The VPN builder makes a sheet for this'],['Agree how to share the pre-shared key. Never by the same email as the parameters'],['Take a configuration backup'],['Check {{remote_net}} does not overlap a local network']],
  steps:[['Create phase 1 / IKE gateway to {{peer_ip}}'],['Create phase 2 / IPsec tunnel {{tunnel}}: {{local_net}} to {{remote_net}}'],['Add the route to {{remote_net}} through the tunnel'],['Add policies in both directions'],['Save or commit']],
  test:[['Phase 1 and phase 2 are up'],['Traffic passes both ways between {{local_net}} and {{remote_net}}'],['The tunnel comes back after a reset']], back:[['Disable the policies and the tunnel'],['Remove the route to {{remote_net}}']] },
 { id:'j-vlan', n:'VLAN and switch ports', v:'junos', vars:['device','vlan_id','vlan_name','interface'], impact:'{{interface}} drops briefly if its VLAN changes.',
  pre:[['Record the config','show configuration | display set | no-more'],['Current port state','show ethernet-switching interface {{interface}}'],['Confirm what is connected','show lldp neighbors']],
  steps:[['Enter exclusive configure mode','configure exclusive'],['Create the VLAN','set vlans {{vlan_name}} vlan-id {{vlan_id}}'],['Set the access port. Remove the old VLAN member first if there is one','set interfaces {{interface}} unit 0 family ethernet-switching interface-mode access vlan members {{vlan_name}}'],['Review','show | compare'],['Commit with automatic undo','commit confirmed 10'],['After testing, make it permanent','commit']],
  test:[['VLAN shows the port','show vlans {{vlan_name}}'],['MAC addresses are learned','show ethernet-switching table interface {{interface}}']], back:[['Before the final commit: wait 10 minutes, or do it now','rollback 1'],['Commit the rollback','commit']] },
 { id:'j-bgp', n:'New BGP neighbour', v:'junos', vars:['device','group','peer_ip','peer_as'], impact:'No impact expected if import and export policies are correct.',
  pre:[['Record the peers','show bgp summary'],['Peer is reachable','ping {{peer_ip}} count 5'],['Confirm the import and export policies. Without an export policy you may advertise more than you want']],
  steps:[['Enter exclusive configure mode','configure exclusive'],['Set the group type','set protocols bgp group {{group}} type external'],['Add the peer','set protocols bgp group {{group}} neighbor {{peer_ip}} peer-as {{peer_as}}'],['Apply the agreed import and export policies'],['Review','show | compare'],['Commit with automatic undo','commit confirmed 10'],['After testing, make it permanent','commit']],
  test:[['Established','show bgp neighbor {{peer_ip}}'],['Received routes are as expected','show route receive-protocol bgp {{peer_ip}}'],['Advertised routes are as expected','show route advertising-protocol bgp {{peer_ip}}']], back:[['Take the peer down','deactivate protocols bgp group {{group}} neighbor {{peer_ip}}'],['Commit','commit']] },
 { id:'a-vlan', n:'VLAN and switch ports (AOS-CX)', v:'aruba', vars:['device','vlan_id','vlan_name','interface','backup_name'], impact:'{{interface}} drops briefly if its VLAN changes.',
  pre:[['Save a checkpoint','copy running-config checkpoint {{backup_name}}'],['Current port state','show vlan port {{interface}}'],['Confirm what is connected','show lldp neighbor-info {{interface}}']],
  steps:[['Start automatic undo','checkpoint auto 10'],['Create the VLAN','configure terminal\nvlan {{vlan_id}}\n name {{vlan_name}}\n exit'],['Set the access port','interface {{interface}}\n vlan access {{vlan_id}}\n end'],['After testing, keep the change','checkpoint auto confirm'],['Save','write memory']],
  test:[['VLAN shows the port','show vlan {{vlan_id}}'],['MAC addresses are learned','show mac-address-table port {{interface}}']], back:[['Before confirming: wait for the automatic undo, or do it now','checkpoint rollback {{backup_name}}']] },
 { id:'s-upg', n:'EdgeConnect software upgrade', v:'sp', vars:['device','cur_ver','new_ver'], impact:'The appliance reboots. Sites with one appliance lose service for the reboot.',
  pre:[['Check that Orchestrator supports {{new_ver}}. Orchestrator is normally upgraded first'],['Take an appliance configuration backup from Orchestrator'],['Record tunnels, alarms and BGP state before the change'],['Confirm out-of-band access']],
  steps:[['Orchestrator: upgrade the appliance software to {{new_ver}} on the inactive partition'],['Choose install and reboot in the agreed window'],['Wait until the appliance is reachable in Orchestrator']],
  test:[['Version is {{new_ver}}'],['Tunnels are up and there are no new alarms'],['Flows pass and the customer confirms service']], back:[['Switch to the previous partition ({{cur_ver}}) and reboot'],['Restore the configuration backup if needed']] },
 { id:'c-vlan', n:'VLAN and switch ports', v:'cisco', vars:['device','vlan_id','vlan_name','interface','backup_name'], impact:'{{interface}} drops briefly if its VLAN changes.',
  pre:[['Save a copy of the config','copy running-config flash:{{backup_name}}'],['Current port state','show running-config interface {{interface}}'],['Confirm what is connected','show cdp neighbors {{interface}} detail'],['Check which trunks carry the VLAN','show interfaces trunk']],
  steps:[['Create the VLAN','configure terminal\nvlan {{vlan_id}}\n name {{vlan_name}}\n exit'],['Set the access port','interface {{interface}}\n switchport mode access\n switchport access vlan {{vlan_id}}\n end'],['Add the VLAN to each trunk on the path. Always use the word "add", or the whole list is replaced'],['After testing, save','write memory']],
  test:[['VLAN shows the port','show vlan id {{vlan_id}}'],['MAC addresses are learned','show mac address-table interface {{interface}}'],['No spanning tree problem','show spanning-tree vlan {{vlan_id}}']], back:[['Put back the port settings recorded in the pre-check'],['Or restore the saved config','configure replace flash:{{backup_name}}']] },
 { id:'c-bgp', n:'New BGP neighbour', v:'cisco', vars:['device','local_as','peer_ip','peer_as','backup_name'], impact:'No impact expected if the filters are correct.',
  pre:[['Save a copy of the config','copy running-config flash:{{backup_name}}'],['Peer answers','ping {{peer_ip}}'],['Current neighbours','show ip bgp summary'],['Check that the inbound and outbound filters exist','show ip prefix-list']],
  steps:[['Create the neighbour, shut down at first','configure terminal\nrouter bgp {{local_as}}\n neighbor {{peer_ip}} remote-as {{peer_as}}\n neighbor {{peer_ip}} shutdown'],['Activate it in the right address family and apply the filters in both directions'],['Bring the session up','configure terminal\nrouter bgp {{local_as}}\n no neighbor {{peer_ip}} shutdown\n end'],['After testing, save','write memory']],
  test:[['Session shows a number, not a state name','show ip bgp summary'],['What we send','show ip bgp neighbors {{peer_ip}} advertised-routes'],['What we accept','show ip bgp neighbors {{peer_ip}} routes']], back:[['Shut the neighbour down','configure terminal\nrouter bgp {{local_as}}\n neighbor {{peer_ip}} shutdown\n end'],['Or restore the saved config','configure replace flash:{{backup_name}}']] },
 { id:'c-upg', n:'IOS-XE upgrade (install mode)', v:'cisco', vars:['device','cur_ver','new_ver','image','backup_name'], impact:'The device reloads and all traffic through it stops for the reload.',
  pre:[['Read the release notes for {{new_ver}}, including the ROMMON and upgrade path'],['Confirm install mode, not bundle mode','show version | include INSTALL|BUNDLE|image'],['Free space','dir flash:'],['Check the image against the hash on the Cisco site','verify /md5 flash:{{image}}'],['Save and copy the config','write memory\ncopy running-config flash:{{backup_name}}'],['Confirm console or out-of-band access']],
  steps:[['Copy the packages into place. No impact yet','install add file flash:{{image}}'],['Activate in the window. The device reloads, and an automatic undo starts: 120 minutes, unless you set another time','install activate'],['Wait for the device to come back, then run the tests below'],['When the tests pass, keep the new version. Without this the device goes back by itself','install commit']],
  test:[['Version is {{new_ver}}','show version'],['Install state: activated before the commit, committed after it','show install summary'],['Interfaces and neighbours match the pre-check','show ip interface brief'],['No new errors','show logging']], back:[['Before the commit: go back now. This reloads the device','install abort'],['After the commit: look up the rollback point of {{cur_ver}}, then use "install rollback to id" with its number. This reloads too','show install rollback'],['Load the saved config if it changed','configure replace flash:{{backup_name}}']] },
 { id:'v-upg', n:'VeloCloud edge software update', v:'velo', vars:['device','cur_ver','new_ver'], impact:'The edge restarts. A site with one edge is offline until it is back.',
  pre:[['Check that Orchestrator and the gateways support {{new_ver}}'],['Orchestrator: record links, paths and BGP state of the edge'],['Check for an edge override of the software image, which wins over the profile'],['For an HA pair, confirm that the standby is ready']],
  steps:[['Assign the {{new_ver}} software image to the edge, not to the whole profile'],['Save. The edge downloads it and restarts'],['Watch Monitor > Events until the update is done']],
  test:[['Edge shows {{new_ver}} and is connected'],['All links and paths are up, and BGP or OSPF is back'],['The customer confirms service']], back:[['Assign the {{cur_ver}} image to the edge again. It restarts once more']] },
 { id:'k-size', n:'Resize a VM (vCPU / memory)', v:'kvm', vars:['device','vm','vcpus','memory'], impact:'{{vm}} is down while it restarts.',
  pre:[['Licence of {{vm}} allows {{vcpus}} vCPUs'],['Note the current values','virsh dominfo {{vm}}'],['Host has room','virsh nodeinfo; free -h'],['Export the config from inside {{vm}}'],['Save the VM definition','virsh dumpxml {{vm}} > /var/tmp/{{vm}}-before.xml']],
  steps:[['vCPU maximum','virsh setvcpus {{vm}} {{vcpus}} --config --maximum'],['vCPUs','virsh setvcpus {{vm}} {{vcpus}} --config'],['Memory maximum','virsh setmaxmem {{vm}} {{memory}} --config'],['Memory','virsh setmem {{vm}} {{memory}} --config'],['Shut down','virsh shutdown {{vm}}'],['Wait for "shut off"','virsh domstate {{vm}}'],['Start','virsh start {{vm}}']],
  test:[['New size is active','virsh dominfo {{vm}}'],['{{vm}} booted and all its interfaces are up'],['Customer confirms service']], back:[['Shut down {{vm}}','virsh shutdown {{vm}}'],['Load the old definition','virsh define /var/tmp/{{vm}}-before.xml'],['Start','virsh start {{vm}}']] },
 { id:'k-nic', n:'Add a NIC to a VM', v:'kvm', vars:['device','vm','bridge'], impact:'{{vm}} is down while it restarts.',
  pre:[['Note the NICs and their order','virsh domiflist {{vm}}'],['{{bridge}} exists and has the right physical port','bridge link show'],['Export the config from inside {{vm}}'],['Save the VM definition','virsh dumpxml {{vm}} > /var/tmp/{{vm}}-before.xml']],
  steps:[['Add the NIC','virsh attach-interface --domain {{vm}} --type bridge --source {{bridge}} --model virtio --config'],['Shut down','virsh shutdown {{vm}}'],['Wait for "shut off"','virsh domstate {{vm}}'],['Start','virsh start {{vm}}'],['Configure the new interface inside {{vm}}']],
  test:[['New NIC is on {{bridge}}','virsh domiflist {{vm}}'],['Existing interfaces kept their numbers and are up'],['Traffic passes on the new interface']], back:[['Shut down {{vm}}','virsh shutdown {{vm}}'],['Load the old definition','virsh define /var/tmp/{{vm}}-before.xml'],['Start','virsh start {{vm}}']] },
 { id:'e-size', n:'Resize a VM (vCPU / memory)', v:'esxi', vars:['device','vm','vcpus','memory'], impact:'{{vm}} is down while it restarts.',
  pre:[['Licence of {{vm}} allows {{vcpus}} vCPUs'],['Host has free CPU and memory: Host > Monitor'],['Export the config from inside {{vm}}'],['Note the current VM settings']],
  steps:[['Guest OS > Shut down {{vm}}'],['Edit settings: {{vcpus}} vCPUs, {{memory}} memory'],['Power on and watch the console']],
  test:[['New size is visible inside {{vm}}'],['All interfaces are up'],['Customer confirms service']], back:[['Shut down {{vm}}, put the old values back, power on']] }
];

const BULK = [
 { n:'FortiGate: address objects', six:{ before:'config firewall address6', body:'    edit "{{name}}"\n        set ip6 {{subnet}}\n        set comment "{{comment}}"\n    next', undoBefore:'config firewall address6' }, head:'name,subnet,comment', rows:'SRV-WEB-01,10.20.30.11/32,Web server\nNET-BRANCH-12,10.12.0.0/24,Branch 12', before:'config firewall address', body:'    edit "{{name}}"\n        set subnet {{subnet|network}} {{subnet|mask}}\n        set comment "{{comment}}"\n    next', after:'end', undoBefore:'config firewall address', undo:'    delete "{{name}}"', undoAfter:'end' },
 { n:'FortiGate: static routes', six:{ before:'config router static6', body:'    edit {{id}}\n        set dst {{dest}}\n        set gateway {{gateway}}\n        set device "{{device}}"\n    next', undoBefore:'config router static6' }, head:'id,dest,gateway,device', rows:'101,10.50.0.0/16,192.0.2.1,port1\n102,10.60.0.0/16,192.0.2.1,port1', before:'config router static', body:'    edit {{id}}\n        set dst {{dest|network}} {{dest|mask}}\n        set gateway {{gateway}}\n        set device "{{device}}"\n    next', after:'end', undoBefore:'config router static', undo:'    delete {{id}}', undoAfter:'end' },
 { n:'FortiGate: VLAN interfaces', six:{ body:'    edit "{{name}}"\n        set vdom "root"\n        set interface "{{parent}}"\n        set vlanid {{vlan}}\n        config ipv6\n            set ip6-address {{ip}}\n            set ip6-allowaccess ping\n        end\n    next' }, head:'name,parent,vlan,ip', rows:'Staff,port2,110,10.1.110.1/24\nVoice,port2,120,10.1.120.1/24', before:'config system interface', body:'    edit "{{name}}"\n        set vdom "root"\n        set interface "{{parent}}"\n        set vlanid {{vlan}}\n        set ip {{ip|addr}} {{ip|mask}}\n        set allowaccess ping\n    next', after:'end', undoBefore:'config system interface', undo:'    delete "{{name}}"', undoAfter:'end' },
 { n:'Palo Alto: address objects', head:'name,ip,description', rows:'SRV-WEB-01,10.20.30.11/32,Web server\nNET-BRANCH-12,10.12.0.0/24,Branch 12', before:'', body:'set address "{{name}}" ip-netmask {{ip}}\nset address "{{name}}" description "{{description}}"', after:'', undoBefore:'', undo:'delete address "{{name}}"', undoAfter:'' },
 { n:'Palo Alto: static routes', six:{ body:'set network virtual-router default routing-table ipv6 static-route "{{name}}" destination {{dest}} interface {{interface}} nexthop ipv6-address {{nexthop}}', undo:'delete network virtual-router default routing-table ipv6 static-route "{{name}}"' }, head:'name,dest,nexthop,interface', rows:'branch-50,10.50.0.0/16,192.0.2.1,ethernet1/1', before:'', body:'set network virtual-router default routing-table ip static-route "{{name}}" destination {{dest}} interface {{interface}} nexthop ip-address {{nexthop}}', after:'', undoBefore:'', undo:'delete network virtual-router default routing-table ip static-route "{{name}}"', undoAfter:'' },
 { n:'Juniper: VLANs', head:'name,vlan,description', rows:'STAFF,110,Staff network\nVOICE,120,Phones', before:'', body:'set vlans {{name}} vlan-id {{vlan}}\nset vlans {{name}} description "{{description}}"', after:'', undoBefore:'', undo:'delete vlans {{name}}', undoAfter:'' },
 { n:'Juniper: port descriptions', head:'port,description', rows:'ge-0/0/1,AP-Floor1\nge-0/0/2,AP-Floor2', before:'', body:'set interfaces {{port}} description "{{description}}"', after:'', undoBefore:'', undo:'delete interfaces {{port}} description', undoAfter:'' },
 { n:'Cisco: VLANs', head:'vlan,name', rows:'110,STAFF\n120,VOICE', before:'configure terminal', body:'vlan {{vlan}}\n name {{name}}\n exit', after:'end', undoBefore:'configure terminal', undo:'no vlan {{vlan}}', undoAfter:'end' },
 { n:'Cisco: access ports', head:'port,vlan,description', rows:'GigabitEthernet1/0/1,110,Desk 1\nGigabitEthernet1/0/2,110,Desk 2', before:'configure terminal', body:'interface {{port}}\n description {{description}}\n switchport mode access\n switchport access vlan {{vlan}}\n spanning-tree portfast\n no shutdown\n exit', after:'end', undoBefore:'', undo:'', undoAfter:'' },
 { n:'Cisco: static routes', six:{ body:'ipv6 route {{dest}} {{nexthop}}', undo:'no ipv6 route {{dest}} {{nexthop}}' }, head:'dest,nexthop,name', rows:'10.50.0.0/16,192.0.2.1,BRANCH-50\n10.60.0.0/16,192.0.2.1,BRANCH-60', before:'configure terminal', body:'ip route {{dest|network}} {{dest|mask}} {{nexthop}} name {{name}}', after:'end', undoBefore:'configure terminal', undo:'no ip route {{dest|network}} {{dest|mask}} {{nexthop}}', undoAfter:'end' },
 { n:'Aruba AOS-CX: VLANs', head:'vlan,name', rows:'110,STAFF\n120,VOICE', before:'configure terminal', body:'vlan {{vlan}}\n    name {{name}}\n    exit', after:'end', undoBefore:'configure terminal', undo:'no vlan {{vlan}}', undoAfter:'end' },
 { n:'Aruba AOS-CX: access ports', head:'port,vlan,description', rows:'1/1/1,110,Desk 1\n1/1/2,110,Desk 2', before:'configure terminal', body:'interface {{port}}\n    description {{description}}\n    no shutdown\n    vlan access {{vlan}}\n    exit', after:'end', undoBefore:'', undo:'', undoAfter:'' }
];

Object.assign(VAR_LABELS, { old_ip: 'Current IP', new_ip: 'New IP', old_gw: 'Current gateway', new_gw: 'New gateway', old_device: 'Device being removed', scope: 'DHCP scope', dns: 'DNS servers', cert_name: 'Certificate name', nameif: 'Interface name (nameif)', proto: 'Protocol', name: 'Object name', word: 'Word to search for', local_ip: 'Our IP', url: 'Website or domain', ssid: 'SSID', limit: 'Bandwidth limit' });
RECIPES.push(
 { id:'ip-change', n:'Change an IP address or provider', v:'any', vars:['device','interface','old_ip','new_ip','old_gw','new_gw'], impact:'Service through {{interface}} stops during the switch. VPNs and published services that use {{old_ip}} need updating.',
  pre:[['Take a configuration backup'],['Search the config for every use of {{old_ip}}: NAT, VPN peers, policies, DNS, monitoring'],['Confirm out-of-band access. You can lose management when {{interface}} changes'],['Confirm the new range, mask and gateway {{new_gw}} with the provider'],['Tell VPN partners and DNS owners about the new address']],
  steps:[['Change {{interface}} from {{old_ip}} to {{new_ip}}'],['Change the default route from {{old_gw}} to {{new_gw}}'],['Update NAT, VPN and policies that used {{old_ip}}'],['Save or commit'],['Ask the DNS owner to update the records']],
  test:[['Ping {{new_gw}} from {{device}}'],['Internet access works from inside'],['VPNs are up'],['Published services answer on the new address'],['Monitoring uses the new address']], back:[['Put {{old_ip}} and gateway {{old_gw}} back on {{interface}}'],['Undo the NAT, VPN and policy updates'],['Confirm service']] },
 { id:'replace', n:'Replace or migrate a device', v:'any', vars:['old_device','device'], impact:'Outage while cables or VMs move from {{old_device}} to {{device}}.',
  pre:[['Export the config of {{old_device}} and label every cable or virtual NIC'],['Load the same or a supported software version on {{device}}'],['Move licences and support contracts to {{device}}'],['Convert and load the config. Check interface names one by one'],['Record routes, neighbours, VPNs, ARP and sessions on {{old_device}}'],['Confirm console access to {{device}}']],
  steps:[['Disconnect or shut down {{old_device}}. Do not wipe it'],['Connect {{device}} using the port map'],['Clear ARP on neighbours, or wait for it to expire'],['Check links, routing and VPNs in that order']],
  test:[['All links are up with the right speed'],['Routes, neighbours and VPNs match the "before" output'],['Customer tests the main applications'],['Backup, logging and monitoring work for {{device}}']], back:[['Disconnect {{device}}'],['Reconnect and start {{old_device}}'],['Clear ARP on neighbours and confirm service']] },
 { id:'decom', n:'Remove a service or device', v:'any', vars:['device'], impact:'Anything still using {{device}} stops working.',
  pre:[['Confirm in writing exactly what is being removed, and who approved it'],['Look for live traffic. Zero sessions for a normal business day is a good sign'],['Take a final configuration backup and store it with the ticket'],['List what depends on it: routes, VPNs, policies, DNS, monitoring']],
  steps:[['Disable first, do not delete'],['Wait for the agreed period'],['Remove the config and objects that are no longer used'],['Remove it from monitoring, backups, IPAM and the CMDB']], test:[['No alarms or complaints after disabling'],['Remaining services work']], back:[['Enable it again. Possible until it is deleted'],['After that, restore from the final backup']] },
 { id:'dhcp', n:'DHCP or DNS change', v:'any', vars:['device','interface','scope','dns'], impact:'Clients pick up the change when their lease renews.',
  pre:[['Take a configuration backup'],['Check free addresses in the scope, and any static devices inside {{scope}}'],['Test that {{dns}} answers from this network']], steps:[['Change the DHCP settings on {{interface}}: scope {{scope}}, DNS {{dns}}'],['Save or commit'],['Renew a test client']], test:[['The test client gets an address in {{scope}} and DNS {{dns}}'],['Internal and external names resolve']], back:[['Put the old scope and DNS back'],['Renew the test client']] },
 { id:'cert', n:'Renew a certificate', v:'any', vars:['device','cert_name'], impact:'Short interruption for services that use {{cert_name}}.',
  pre:[['List where the current certificate is used: admin access, VPN, SSL inspection'],['Check the new one: names, expiry date, full chain and matching private key'],['Take a configuration backup']], steps:[['Import {{cert_name}} with its chain'],['Select it in every service on the list'],['Save or commit']], test:[['Browser or VPN client shows the new expiry date and no warning'],['Other services on the list work']], back:[['Select the old certificate again. Keep it until the change is accepted']] },
 { id:'url', n:'Allow or block a website', v:'any', vars:['device','policy_name','url'], impact:'Applies to all users of {{policy_name}}.',
  pre:[['Take a configuration backup'],['Find the log entry that shows why {{url}} is handled the way it is now'],['Find the profile used by {{policy_name}}, and what else uses it']], steps:[['FortiGate: Security Profiles > Web Filter > URL Filter. Palo Alto: Objects > Custom Objects > URL Category'],['Add {{url}}, and any extra domains the site loads from'],['Save or commit']], test:[['A test user gets the expected result'],['The log shows the new action']], back:[['Remove {{url}} from the list']] },
 { id:'wifi', n:'Add or change a Wi-Fi network', v:'any', vars:['device','ssid','vlan_id'], impact:'Clients on the affected access points may reconnect.',
  pre:[['Record the current SSIDs and connected clients'],['VLAN {{vlan_id}} is tagged on the ports of the access points'],['VLAN {{vlan_id}} has DHCP and a gateway']], steps:[['Create or edit {{ssid}} with the agreed security'],['Map it to VLAN {{vlan_id}}'],['Apply it to one access point group first']], test:[['A test client joins {{ssid}} and gets an address in VLAN {{vlan_id}}'],['Other SSIDs still work']], back:[['Disable {{ssid}}, or put the old settings back']] },
 { id:'qos', n:'Bandwidth or traffic priority', v:'any', vars:['device','interface','limit'], impact:'Traffic may be slowed or dropped if the limit is wrong.',
  pre:[['Record the usage of {{interface}} in the busy hour'],['Confirm the contracted speed with the provider'],['Take a configuration backup']], steps:[['Set the bandwidth on {{interface}} to {{limit}}'],['Update shaping or QoS rules that use percentages'],['Save or commit']], test:[['Speed test in both directions, outside busy hours'],['Voice and video quality is fine'],['No drops in the priority class']], back:[['Put the old limit back']] }
);

// What a ticket may ask for. need = values the plan cannot do without.
const INTENTS = [
 { id:'vpn', n:'Site-to-site VPN', re:/\b(ipsec|site[- ]to[- ]site|s2s|ike|vpn tunnel|new vpn|vpn (to|with|between))\b/i, r:{ any:'vpn' }, need:['peer_ip','local_net','remote_net'], ask:['What is the public IP of the other side, and which device is it?','Which networks must reach each other, and in which direction?','Which phase 1 and phase 2 settings does the other side support?','Who shares the pre-shared key, and how?'], tips:['Most new tunnels fail on a phase 2 network mismatch. Compare both sides exactly.','If both sides use the same private range, you need NAT inside the tunnel. Agree that before the window.','Use the VPN builder to make the config and the sheet for the other side.'] },
 { id:'nat', n:'Publish a server or port forward', re:/\b(port[- ]forward\w*|publish\w*|vips?|virtual ips?|dnat|inbound nat|nat rule|from (the )?(internet|outside))\b/i, r:{ forti:'f-vip', palo:'p-nat' }, need:['public_ip','inside_ip','service'], ask:['Which public IP and port should be used?','Which source addresses may connect? Is "anyone" approved?'], tips:['Test from outside the customer network. A test from inside goes through a different path.','Opening a port to the whole internet usually needs a security approval.'] },
 { id:'policy', n:'Firewall rule', re:/\b(firewall (rule|polic\w+)|security (rule|polic\w+)|open (the )?ports?|allow (access|traffic|connection|tcp|udp)|access from|whitelist (the )?ips?|permit)\b/i, r:{ forti:'f-policy', palo:'p-rule' }, need:['src_net','dst_net','service'], ask:['What is the exact source, destination, protocol and port?','Is this permanent, or does it have an end date?'], tips:['Look up the traffic in the policy match tool first. The rule may exist already.','A new rule below a wider deny rule never matches.'] },
 { id:'vlan', n:'VLAN or network', re:/\bvlans?\b|\btrunk\b/i, r:{ forti:'f-vlan', junos:'j-vlan', aruba:'a-vlan', cisco:'c-vlan' }, need:['vlan_id'], ask:['Does the VLAN need internet access, or access to other VLANs?','Who gives out addresses: this device or a DHCP server?','Which switch ports or access points need it?'], tips:['Check the whole path. The VLAN has to be tagged on every trunk, and on the KVM or ESXi bridge if the device is a VM.'] },
 { id:'ip', n:'IP address or provider change', re:/\b(re-?ip|(change|replace|update|new|migrate)\b[^.\n]{0,40}\b(ip address|wan ip|public ip|ip range|isp|provider|circuit)|change (the )?ip|new (isp|circuit|provider))\b/i, r:{ any:'ip-change' }, need:['old_ip','new_ip','new_gw'], ask:['What are the new address, mask and gateway?','Can old and new run at the same time for a while?','Who updates DNS and the VPN partners?'], tips:['Search the config for the old address before the window. It is often in NAT, VPN peers and access lists.','Do not change the interface you are connected through without another way in.'] },
 { id:'route', n:'Routing', re:/\b(static routes?|add (a )?routes?|default route|next[- ]hop|re-?route|routing (change|issue|table))\b/i, r:{ any:'route' }, need:['dst_net','next_hop'], ask:['Which networks must go which way?','Is the return path in place on the other side?'], tips:['Check the return route. Traffic that leaves one way and comes back another is dropped by firewalls.'] },
 { id:'bgp', n:'BGP', re:/\bbgp\b|\bpeering\b|\bAS ?\d{4,6}\b/i, r:{ junos:'j-bgp', cisco:'c-bgp' }, need:['peer_ip','peer_as'], ask:['What are the peer IP, AS number and password arrangement?','Which prefixes should be sent and received?'], tips:['Agree filters in both directions before you bring the session up.','Set a maximum prefix limit if the peer is outside your control.'] },
 { id:'upgrade', n:'Software upgrade', re:/\b(upgrade|firmware|software (update|version)|fortios|pan-?os|patch)\b[^.\n]{0,60}(\d+\.\d+|upgrade|version|latest|vulnerab|cve)|\bupgrade (the )?(firmware|software|firewall|fortigate|palo|appliance|switch)/i, r:{ forti:'f-fw', palo:'p-fw', sp:'s-upg', cisco:'c-upg', velo:'v-upg' }, need:['cur_ver','new_ver'], ask:['Which target version is approved?','Is it an HA pair, and is a short failover fine?'], tips:['Read the release notes for changed defaults, not just fixed bugs.','Plan the time for the way back too, not only for the upgrade.'] },
 { id:'size', n:'Resize a VM', re:/\b(resize|(more|increase|add|extra)\b[^.\n]{0,30}\b(v?cpus?|ram|memory|cores?))\b/i, r:{ kvm:'k-size', esxi:'e-size', any:'k-size' }, need:['vm','vcpus','memory'], ask:['Does the VM licence cover the new size?'], tips:['The new size needs a full stop and start. A reboot from inside the VM is not enough.'] },
 { id:'nic', n:'Add a NIC to a VM', re:/\b(add|new|extra|additional)\b[^.\n]{0,30}\b(v?nics?|network adapter|virtual (interface|nic))\b/i, r:{ kvm:'k-nic' }, need:['vm','bridge'], ask:['Which physical port or bridge should it use?'], tips:['Adding a NIC can renumber the ports inside the VM. Write down the MAC of every NIC first.'] },
 { id:'replace', n:'Replace or migrate a device', re:/\b(rma|(replace|swap|migrat\w+)\b[^.\n]{0,40}\b(firewall|router|switch|device|appliance|hardware|fortigate|palo|juniper|server|site)|refresh)\b/i, r:{ any:'replace' }, need:['old_device'], ask:['Is this like for like, or also a change of design?','Who is on site to move the cables?'], tips:['Keep the old device untouched until the customer accepts the change. It is your fastest backout.','Interface names often differ between models. Make a port map.'] },
 { id:'decom', n:'Removal or decommission', re:/\b(decom\w*|disconnect|terminate|remove (the )?(site|device|circuit|service|firewall|vpn|tunnel|vlan)|no longer (needed|used|required))\b/i, r:{ any:'decom' }, need:[], ask:['Is anything still using it?','How long should it stay disabled before it is deleted?'], tips:['Disable first and delete later. It turns a hard backout into an easy one.'] },
 { id:'dhcp', n:'DHCP or DNS', re:/\b(dhcp|dns (server|record|change|forward\w*)|ip helper|lease)\b/i, r:{ any:'dhcp' }, need:[], ask:['Do any devices in the range have static addresses?'], tips:['Clients keep the old settings until their lease renews. Plan for that.'] },
 { id:'cert', n:'Certificate', re:/\b(certificates?|ssl cert|tls cert|csr)\b/i, r:{ any:'cert' }, need:[], ask:['Who provides the new certificate and its private key?'], tips:['Import the full chain. A missing intermediate works in some browsers and fails in others.'] },
 { id:'url', n:'Website access', re:/\b(web ?filter\w*|url filter\w*|block(ed)? (the )?(web)?(site|page|url|domain)s?|(allow|unblock|whitelist)\b[^.\n]{0,30}\b(web)?(site|url|domain)s?)\b/i, r:{ any:'url' }, need:['url'], ask:['For all users, or one group?'], tips:['Modern sites load from many domains. Watch the log while a user opens the page.'] },
 { id:'wifi', n:'Wi-Fi', re:/\b(ssid|wi-?fi|wireless|access points?|wlan)\b/i, r:{ any:'wifi' }, need:['ssid'], ask:['Which security and which access points?'], tips:['Try it on one access point group before you roll it out everywhere.'] },
 { id:'qos', n:'Bandwidth or priority', re:/\b(qos|bandwidth|traffic shap\w+|shaping|prioriti[sz]\w+|rate[- ]limit\w*)\b/i, r:{ any:'qos' }, need:['limit'], ask:['What is the contracted speed in each direction?'], tips:['Shape a little below the line speed, so that your device decides what waits and not the provider.'] },
 { id:'ha', n:'High availability', re:/\b(ha pair|high availability|failover|redundan\w+|active[- \/]passive|cluster)\b/i, r:{}, need:[], ask:['Is a failover test part of the change?'], tips:['Check that both members are in sync before you touch anything.','Only call it redundant after a tested failover.'] }
];
const HARD = [
 [/\b(slow\w*|faster|intermittent|sometimes|random\w*|drops?|dropping|unstable|not working|does ?n[o']t work|can ?not|can't|unable|fails?|failing|issue|problem)\b/i, 'This describes a problem, not a change. Find the cause before you plan a fix.'],
 [/\b(best|recommend\w*|advi[sc]e|design|optimi[sz]e|improve|suggest\w*|proposal|review)\b/i, 'It asks for advice or a design. Agree the solution with the customer before you book a window.'],
 [/\b(asap|urgent\w*|immediately|emergency)\b/i, 'It is marked urgent. Check whether it needs the emergency change process.'],
 [/\b(all sites|every site|multiple sites|each site|all branches|all locations|all devices)\b/i, 'It covers several sites. Do one site first, then the rest.']
];
// Only our own words, so a client text with "constructor" or "toString" finds nothing.
[VAR_LABELS, VENDORS].forEach(o => Object.setPrototypeOf(o, null));
