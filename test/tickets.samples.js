// Whole made-up tickets: the tasks and values that must be read from them.
module.exports = [
 {
  "ids": [
   "policy",
   "vlan"
  ],
  "vars": {
   "vlan_id": "150",
   "src_net": "10.15.0.0/24",
   "dst_net": "10.4.0.20",
   "service": "TCP/1433"
  },
  "text": "Number: CHG0031234\nShort description: New lab network\nCompany: Example Industries\nPlanned start date: 2027-01-12 20:00:00\n\nDear colleagues,\n\nwe are extending our laboratory. For this we need a new VLAN 150 (name LAB-2) on the access switches on floor 3.\nThe devices in the lab (10.15.0.0/24) have to reach our SQL server 10.4.0.20 on TCP/1433.\n\nPlease note that the work can only be done after 20:00.\nOur contact on site is Jane Doe, +44 20 7946 0000, jane@example.com.\n\nBest regards\nJane"
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "From: a@example.com\nTo: noc@example.net\nSubject: RE: FW: Firewall change\n\nHi,\n\nsee below.\n\n> Hi team,\n> please open 443 and 8443 from 10.1.1.0/24 to 10.2.2.10.\n> Thanks"
 },
 {
  "ids": [
   "uservpn"
  ],
  "vars": {},
  "text": "Hello Support,\nI hope you are well. Our colleague John will join next week. He'll be working remotely, so he'll need the VPN client and an account.\nLet me know if you need anything else.\nKind regards"
 },
 {
  "ids": [
   "upgrade",
   "ha"
  ],
  "vars": {
   "new_ver": "7.4.7"
  },
  "text": "We would like to upgrade the FortiGate cluster at our HQ to 7.4.7. During this window please also test the failover between both units. Last time the upgrade took 40 minutes. Users should not notice anything."
 },
 {
  "ids": [
   "trouble"
  ],
  "vars": {},
  "text": "Hi, since the change yesterday evening (CHG0031200) several users report that Teams calls drop after a few minutes. Internet is ok otherwise. We already restarted the PCs. Can you have a look? Regards"
 },
 {
  "ids": [
   "decom",
   "deploy"
  ],
  "vars": {},
  "text": "Our office in Leeds will move. The old site will be closed on 28 February. We need a firewall and a switch at the new site from 15 February on."
 },
 {
  "ids": [
   "vpn"
  ],
  "vars": {
   "peer_ip": "198.51.100.14",
   "local_net": "10.10.0.0/16",
   "remote_net": "192.168.50.0/24"
  },
  "text": "Please set up a site-to-site VPN with our partner.\n\nPeer IP: 198.51.100.14\nLocal network: 10.10.0.0/16\nRemote network: 192.168.50.0/24\nPhase 1: IKEv2, AES256, SHA256, DH14, lifetime 28800\nPhase 2: AES256, SHA256, PFS 14, lifetime 3600\nPSK will be sent by SMS."
 },
 {
  "ids": [
   "nat",
   "policy"
  ],
  "vars": {},
  "text": "1. Publish the new ticket portal: public 203.0.113.90, internal 10.20.0.90, TCP 443.\n2. The portal must reach the database 10.4.0.21 on 5432 from 10.20.0.90.\n3. Nothing else should be accessible from the internet."
 },
 {
  "ids": [
   "port",
   "vlan"
  ],
  "vars": {},
  "text": "Please configure the following ports:\nGi1/0/1 - Gi1/0/4: VLAN 10, access\nGi1/0/5: trunk, all VLANs\nand create VLAN 10 if it does not exist."
 },
 {
  "ids": [
   "info"
  ],
  "vars": {},
  "text": "Hi all, for our audit we need the current firmware versions and the list of firewall administrators. No changes are needed. Thanks!"
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "src_net": "10.5.5.5",
   "dst_net": "10.6.6.6"
  },
  "text": "Guten Tag,\nwir bitten um folgende Freischaltung:\nQuelle: 10.5.5.5\nZiel: 10.6.6.6\nPort: 8080 TCP\nGrund: neue Anwendung\nMit freundlichen Grüßen"
 },
 {
  "ids": [
   "bgp",
   "ip"
  ],
  "vars": {},
  "text": "Our carrier is migrating us to a new circuit. The new WAN IP is 203.0.113.10/30, gateway 203.0.113.9. BGP: their AS is 64512, ours is 65010."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "service": "TCP/443, TCP/8443"
  },
  "text": "Kindly allow access as per below.\nSource IP: 10.1.1.5\nDestination IP: 172.16.4.4\nPorts: TCP 443, 8443\nDuration: permanent\nJustification: the VPN of the vendor is slow and the monitoring server was replaced last year."
 },
 {
  "ids": [
   "cert"
  ],
  "vars": {},
  "text": "Good morning,\nthe certificate of the GlobalProtect portal expires on 20 January. We attached the new one (pfx). The password will follow by phone. Please install it before the 18th."
 },
 {
  "ids": [
   "wifi",
   "dhcp"
  ],
  "vars": {},
  "text": "For our event on 3 March we need a temporary SSID \"Summit27\" for 300 guests. The DHCP scope for guests has only 100 addresses, please enlarge it."
 },
 {
  "ids": [
   "replace"
  ],
  "vars": {},
  "text": "The RMA firewall has arrived at the site. An engineer from the courier company will be on site on Tuesday at 10:00 to swap the unit. Please prepare the config and guide them."
 },
 {
  "ids": [],
  "vars": {},
  "text": "Hi, thank you, everything works now. You can close the case. Have a nice weekend!"
 },
 {
  "ids": [
   "rulemod"
  ],
  "vars": {},
  "text": "Please remove the rules 14, 15 and 27. They were made for the old ERP system that has been switched off."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "src_net": "10.44.0.0/24",
   "dst_net": "10.1.7.7"
  },
  "text": "Dear NOC,\n\nas discussed on the phone, the new CNC machines (network 10.44.0.0/24) must be able to contact the licence server 10.1.7.7 on port 27000 TCP. At the moment the firewall drops it.\n\nCould you do this today? The production is waiting.\n\nMany thanks\nThomas\n--\nExample GmbH | Industriestr. 5 | 70000 Stuttgart | www.example.com"
 },
 {
  "ids": [
   "vlan",
   "port"
  ],
  "vars": {
   "vlan_id": "320"
  },
  "text": "Customer: Example Ltd\nPriority: 3\n\nTask 1: create VLAN 320 \"Signage\" on SW-HQ-01 and SW-HQ-02\nTask 2: set ports Gi1/0/20-24 on SW-HQ-01 to this VLAN\nTask 3: send us a confirmation when finished"
 },
 {
  "ids": [
   "trouble"
  ],
  "vars": {},
  "text": "URGENT!!! The whole site in Hamburg is offline since 07:45. Power is ok. Router lights are red. Please call me back immediately on +49 40 000000."
 },
 {
  "ids": [
   "route",
   "policy"
  ],
  "vars": {},
  "text": "We have connected a new subnet 10.80.0.0/16 behind the router 10.1.1.80. Please add a route on the firewall, and allow this subnet to access 10.1.2.3 with HTTPS."
 },
 {
  "ids": [
   "uservpn",
   "admin"
  ],
  "vars": {},
  "text": "Two new engineers start on Monday. Both need a VPN account and read-only access to the firewalls."
 },
 {
  "ids": [
   "size"
  ],
  "vars": {
   "memory": "32G"
  },
  "text": "The monitoring shows that the VM fw-core-01 uses 95% of its memory. Please upgrade it from 16 GB to 32 GB. A reboot is acceptable after 22:00."
 },
 {
  "ids": [
   "dhcp"
  ],
  "vars": {},
  "text": "Please add a DHCP reservation for our new printer: MAC 00:11:22:33:44:55, IP 10.1.5.200. The name should be PRN-2F."
 },
 {
  "ids": [
   "nat"
  ],
  "vars": {
   "public_ip": "203.0.113.15",
   "inside_ip": "10.1.1.15"
  },
  "text": "Hello, we would like to publish our new web shop. Internal server 10.1.1.15, public address 203.0.113.15, ports 80 and 443. The DNS record is already created by us."
 },
 {
  "ids": [
   "url"
  ],
  "vars": {},
  "text": "Our HR team can't open https://jobs.example.org because it is categorised as \"newly registered domain\". Can you please add an exception?"
 },
 {
  "ids": [
   "ip",
   "vpn"
  ],
  "vars": {},
  "text": "The provider of our branch in Lille changes on 3 February. The new public IP there will be 198.51.100.44. Please adapt the site-to-site tunnel accordingly."
 },
 {
  "ids": [
   "monitor"
  ],
  "vars": {
   "log_server": "10.9.9.20"
  },
  "text": "From next week all firewall logs should be sent to the new log collector (10.9.9.20, UDP 514). The old one, 10.9.9.10, will be switched off at the end of the month."
 },
 {
  "ids": [
   "upgrade"
  ],
  "vars": {
   "cur_ver": "10.2.7",
   "new_ver": "10.2.12"
  },
  "text": "Subject: Critical vulnerability\n\nPalo Alto published an advisory that affects our version 10.2.7. The fixed version is 10.2.12. Please plan the update as soon as possible and tell us the maintenance window."
 },
 {
  "ids": [
   "sdwan"
  ],
  "vars": {},
  "text": "Voice traffic is currently using the broadband line. Please change the SD-WAN policy so that voice uses MPLS first and broadband as backup."
 },
 {
  "ids": [
   "info"
  ],
  "vars": {},
  "text": "Good afternoon, could you please send us a list of all site-to-site VPN tunnels with peer IP and status? It is for our yearly review."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "Можете ли да отворите порт 8443 от 10.1.1.0/24 към 10.5.5.5? Благодаря предварително.\nПоздрави, Иван"
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "src_net": "10.3.3.0/24",
   "dst_net": "10.4.4.4"
  },
  "text": "Bonjour,\nPouvez-vous autoriser le réseau 10.3.3.0/24 à accéder au serveur 10.4.4.4 sur le port 3389 ?\nCordialement"
 },
 {
  "ids": [
   "decom"
  ],
  "vars": {},
  "text": "The leased line at our Dublin office was cancelled. Please remove the router and the monitoring for it. The equipment will be collected by the provider."
 },
 {
  "ids": [
   "reboot"
  ],
  "vars": {},
  "text": "Our access switch SW-2F-03 shows strange behaviour. Before we open a bigger case, please reload it tonight after 19:00."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "src_net": "10.70.1.0/24",
   "dst_net": "10.2.2.40"
  },
  "text": "Hello team,\n\nOur finance department got a new reporting tool. They are in the network 10.70.1.0/24 and the tool is on 10.2.2.40.\nPlease allow access from 10.70.1.0/24 to 10.2.2.40 on TCP 8443.\nThe vendor told us that no VPN is needed.\n\nRegards, Anna"
 },
 {
  "ids": [
   "policy",
   "nat"
  ],
  "vars": {},
  "text": "Hi, 2 things please:\n- publish 10.1.8.8 on 203.0.113.18 port 443\n- block access from 10.1.9.0/24 to 10.1.8.0/24\nThanks a lot"
 },
 {
  "ids": [
   "port"
  ],
  "vars": {
   "ports": "Gi3/0/11"
  },
  "text": "Hello, the employee in office 3.21 got a new docking station but there is no connection. The wall socket is patched to Gi3/0/11. Could you check whether the port is active and enable it if necessary?"
 },
 {
  "ids": [
   "upgrade"
  ],
  "vars": {},
  "text": "As agreed in our monthly service review, please upgrade all Aruba switches in Vienna to the recommended release. We prefer a Sunday morning. A list of switches is attached."
 },
 {
  "ids": [
   "vpn"
  ],
  "vars": {},
  "text": "Hi, our partner reports that their public IP changed. Old: 198.51.100.5, new: 198.51.100.6. Please update the IPsec tunnel to them."
 },
 {
  "ids": [
   "trouble"
  ],
  "vars": {},
  "text": "Dear support, we see high latency between our offices in Paris and Rome (approx. 300 ms, normally 30 ms). It started on Tuesday. File transfers take forever. Traceroute is attached."
 },
 {
  "ids": [
   "vlan",
   "dhcp"
  ],
  "vars": {
   "vlan_id": "44"
  },
  "text": "Please create a new network for our visitors: VLAN 44, 10.44.0.0/24, gateway 10.44.0.1. DHCP should hand out .50 to .250. No access to the internal networks."
 },
 {
  "ids": [
   "admin"
  ],
  "vars": {},
  "text": "One of our administrators, Mark Lee, left the company last Friday. Please delete his accounts on the firewalls and switches and change the shared passwords."
 },
 {
  "ids": [
   "license"
  ],
  "vars": {},
  "text": "We received the renewal for our Palo Alto subscriptions. The auth code is in the attached PDF. Please activate it on both firewalls."
 },
 {
  "ids": [
   "qos"
  ],
  "vars": {},
  "text": "During the backups at night everything is fine, but during the day the file sync of the design team eats the whole bandwidth. Please limit it to 50 Mbps between 8:00 and 18:00."
 },
 {
  "ids": [
   "decom"
  ],
  "vars": {},
  "text": "We no longer use the server network 10.33.0.0/24. Please remove the VLAN, the interface and all rules that belong to it."
 },
 {
  "ids": [
   "info"
  ],
  "vars": {},
  "text": "Our insurance asks if we use multi-factor authentication for remote access. Can you confirm that and tell us since when?"
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "Request for Change\nRequested by: Paul\nEnvironment: Production\nChange: Open firewall\nSource | Destination | Port\n10.1.1.1 | 10.2.2.2 | 443\n10.1.1.2 | 10.2.2.2 | 22"
 },
 {
  "ids": [
   "wifi"
  ],
  "vars": {},
  "text": "Good morning, in our new meeting rooms on the 4th floor the wireless signal is very weak. Can we get two more access points there? Ceiling cabling is ready."
 },
 {
  "ids": [
   "ha"
  ],
  "vars": {},
  "text": "Tomorrow at 18:00 the power in rack A will be switched off for two hours. The active firewall is in that rack. Please fail over to the other node beforehand and back afterwards."
 },
 {
  "ids": [
   "confbackup"
  ],
  "vars": {},
  "text": "Before our own team starts with the wiring next week, please make a full backup of the firewall and switch configurations and send us the files."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {
   "src_net": "10.8.1.0/24",
   "dst_net": "10.9.1.5",
   "service": "TCP/22"
  },
  "text": "Hi NOC, following the ticket from last week about the slow VPN (solved, thanks), I have a new request. Our admins in 10.8.1.0/24 need SSH to 10.9.1.5. Approved by our CISO."
 },
 {
  "ids": [
   "route"
  ],
  "vars": {},
  "text": "Please delete the static route to 10.61.0.0/16. The network does not exist any more."
 },
 {
  "ids": [
   "dhcp"
  ],
  "vars": {},
  "text": "Clients in VLAN 20 get the wrong DNS server from DHCP. It should be 10.1.1.53 instead of 10.1.1.52. Please correct this."
 },
 {
  "ids": [
   "ip"
  ],
  "vars": {},
  "text": "Our ISP informed us that the public IP range of our office in Oslo will change on 1 March. New range: 203.0.113.64/29, gateway 203.0.113.65. Please reconfigure the firewall during the night."
 },
 {
  "ids": [
   "cert"
  ],
  "vars": {},
  "text": "Users get a browser warning when they open the SSL VPN portal. The certificate seems to have expired yesterday. Please replace it."
 },
 {
  "ids": [
   "monitor"
  ],
  "vars": {},
  "text": "We are introducing a new monitoring tool (10.2.2.90). Please enable SNMPv3 on all routers and switches for it. User name and keys will be shared through the portal."
 },
 {
  "ids": [
   "deploy"
  ],
  "vars": {},
  "text": "We open a new shop in Graz on 1 April. We need the standard package: firewall, one switch, two access points. The internet line is ordered. Address: Hauptplatz 1."
 },
 {
  "ids": [
   "lag"
  ],
  "vars": {},
  "text": "The two uplinks between the core switch and the new storage should be bundled with LACP. Ports Te1/1/1 and Te1/1/2. No downtime is expected."
 },
 {
  "ids": [
   "reboot"
  ],
  "vars": {},
  "text": "Could you please restart the access point in the reception tomorrow before 7 am? It hangs from time to time."
 },
 {
  "ids": [
   "trouble"
  ],
  "vars": {},
  "text": "Maria cannot connect to the VPN from home since she got a new laptop. Error: \"permission denied (-455)\". Can you reset her account?"
 },
 {
  "ids": [
   "nat"
  ],
  "vars": {},
  "text": "The web server moves to a new machine. Today 203.0.113.30 is forwarded to 10.1.1.30, from Saturday it should be 10.1.1.31. The firewall rule must allow the same ports."
 },
 {
  "ids": [
   "time"
  ],
  "vars": {},
  "text": "During the audit it was found that the clocks of several switches are wrong. Please use our time servers 10.1.1.123 and 10.1.1.124 everywhere."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "Buongiorno, chiediamo l'apertura della porta 443 dalla rete 10.1.1.0/24 verso 10.2.2.2. Grazie"
 },
 {
  "ids": [
   "url"
  ],
  "vars": {},
  "text": "Please block social media and gambling sites for the guest network. Marketing should still be able to use LinkedIn."
 },
 {
  "ids": [
   "sdwan"
  ],
  "vars": {},
  "text": "We have a second internet line in Porto now. Please add it to the SD-WAN and use it for all cloud traffic."
 },
 {
  "ids": [
   "info"
  ],
  "vars": {},
  "text": "Is it possible to have IPv6 on our internet line? What would it cost? We are only collecting information at the moment."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "Morning all, the scanner in the warehouse (10.33.4.17) can't send files to the share on 10.12.0.9. We were told that SMB is blocked by the firewall. Please open it."
 },
 {
  "ids": [
   "vlan"
  ],
  "vars": {},
  "text": "Kindly extend VLAN 88 to the new building. It must be available on the uplink of switch SW-B2-01."
 },
 {
  "ids": [
   "vpn"
  ],
  "vars": {},
  "text": "Our cloud provider recommends stronger encryption. Please change our IPsec tunnel to AES-256-GCM and DH group 20 on both phases. The partner will do the same on 5 May at 21:00."
 },
 {
  "ids": [
   "admin"
  ],
  "vars": {},
  "text": "We have a new network engineer, Eva Novak. She needs administrator rights on the Palo Alto firewalls. Approved by the head of IT."
 },
 {
  "ids": [
   "trouble"
  ],
  "vars": {},
  "text": "Since this morning the WiFi in our Prague office is very slow. Cable users have no problem."
 },
 {
  "ids": [
   "bgp"
  ],
  "vars": {},
  "text": "Please announce our new prefix 203.0.113.128/25 to both carriers. The route objects have been created."
 },
 {
  "ids": [
   "decom"
  ],
  "vars": {},
  "text": "We have sold the plant in Lyon. All services there end on 30 June. Please shut down and return the devices."
 },
 {
  "ids": [
   "replace"
  ],
  "vars": {},
  "text": "The switch in rack 4 has a broken power supply. The vendor sends a new unit tomorrow. Please swap it as soon as it arrives."
 },
 {
  "ids": [
   "info"
  ],
  "vars": {},
  "text": "Please check whether the nightly config backup of our firewalls works. If not, please set it up."
 },
 {
  "ids": [
   "policy"
  ],
  "vars": {},
  "text": "Hallo zusammen, unsere Drucker im Netz 10.1.20.0/24 sollen Mails über 10.1.5.25 versenden können (SMTP, Port 25). Bitte Regel anlegen. Danke!"
 },
 {
  "ids": [
   "upgrade"
  ],
  "vars": {},
  "text": "A security bulletin was published for FortiOS. Are we affected? If yes, please install the fixed version this week."
 },
 {
  "ids": [
   "wifi"
  ],
  "vars": {},
  "text": "Please change the password of the guest WiFi every month, starting now. Send it to reception@example.com."
 },
 {
  "ids": ["nat", "policy"],
  "vars": { "public_ip": "198.51.100.175", "inside_ip": "10.58.203.58", "src_net": "10.186.185.0/24", "dst_net": "10.212.177.0/24" },
  "text": "1. Customers should reach 10.58.203.58 though the public address 198.51.100.175 (TCP 443).\n2. Necesitamos abrir port 5432 (TCP) desde 10.186.185.0/24 hacia 10.212.177.0/24."
 }
];
