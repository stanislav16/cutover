// One small network per vendor, written by hand from the vendors' documentation. Not from a real device.
module.exports = {
forti: `config system interface
    edit "port1"
        set vdom "root"
        set ip 203.0.113.2 255.255.255.248
        set allowaccess ping https ssh
        set type physical
        set alias "WAN"
    next
    edit "port2"
        set ip 10.1.0.1 255.255.255.0
        set description "LAN"
    next
    edit "Voice"
        set vdom "root"
        set ip 10.1.20.1 255.255.255.0
        set interface "port2"
        set vlanid 20
        set secondary-IP enable
        config secondaryip
            edit 1
                set ip 10.1.21.1 255.255.255.0
            next
        end
    next
    edit "port9"
        set type physical
    next
end
config system zone
    edit "Inside"
        set interface "port2" "Voice"
    next
end
config firewall address
    edit "all"
    next
    edit "Web Server (old)"
        set subnet 10.1.0.10 255.255.255.255
        set comment "Main web"
    next
    edit "Pool"
        set type iprange
        set start-ip 10.1.0.50
        set end-ip 10.1.0.60
    next
    edit "Update"
        set type fqdn
        set fqdn "update.example.com"
    next
    edit "Net20"
        set subnet 10.1.20.0 255.255.255.0
    next
    edit "Geo"
        set type geography
        set country "US"
    next
end
config firewall addrgrp
    edit "Clients"
        set member "Pool" "Net20"
    next
end
config firewall service custom
    edit "App"
        set tcp-portrange 8443 9000-9010
        set udp-portrange 9000:1024-65535
    next
end
config firewall service group
    edit "Web"
        set member "HTTP" "HTTPS" "App"
    next
end
config firewall policy
    edit 5
        set name "Out"
        set srcintf "Inside"
        set dstintf "port1"
        set srcaddr "Clients"
        set dstaddr "all"
        set action accept
        set schedule "always"
        set service "Web" "DNS" "PING"
        set utm-status enable
        set av-profile "default"
        set logtraffic all
        set nat enable
    next
    edit 3
        set name "Block geo"
        set srcintf "port1"
        set dstintf "Inside"
        set srcaddr "Geo"
        set dstaddr "all"
        set schedule "always"
        set service "ALL"
    next
    edit 7
        set srcintf "port1"
        set dstintf "Inside"
        set srcaddr "all"
        set dstaddr "Web Server (old)"
        set action accept
        set status disable
        set schedule "always"
        set service "HTTPS"
        set logtraffic disable
        set comments "Old rule"
    next
    edit 8
        set name "Updates"
        set srcintf "Inside"
        set dstintf "any"
        set srcaddr "all"
        set dstaddr "Update"
        set schedule "always"
        set service "ALL"
    next
end
config router static
    edit 1
        set gateway 203.0.113.1
        set device "port1"
    next
    edit 2
        set dst 10.50.0.0 255.255.0.0
        set gateway 10.1.0.254
        set device "port2"
    next
    edit 3
        set dst 10.50.0.0 255.255.0.0
        set gateway 203.0.113.3
        set distance 20
        set device "port1"
    next
    edit 4
        set dst 10.99.0.0 255.255.0.0
        set blackhole enable
        set distance 254
    next
end
config firewall vip
    edit "VIP1"
        set extip 203.0.113.4
    next
end
config router bgp
    set as 65001
end`,
palo: `set deviceconfig system hostname fw1
set network interface ethernet ethernet1/1 layer3 ip 203.0.113.2/29
set network interface ethernet ethernet1/1 comment "WAN link"
set network interface ethernet ethernet1/2 layer3 ip 10.1.0.1/24
set network interface ethernet ethernet1/2 layer3 units ethernet1/2.20 tag 20
set network interface ethernet ethernet1/2 layer3 units ethernet1/2.20 ip 10.1.20.1/24
set network interface ethernet ethernet1/2 layer3 interface-management-profile mgmt
set network virtual-router default interface [ ethernet1/1 ethernet1/2 ethernet1/2.20 ]
set network virtual-router default routing-table ip static-route default destination 0.0.0.0/0
set network virtual-router default routing-table ip static-route default interface ethernet1/1
set network virtual-router default routing-table ip static-route default nexthop ip-address 203.0.113.1
set network virtual-router default routing-table ip static-route default metric 10
set network virtual-router default routing-table ip static-route branch destination 10.50.0.0/16
set network virtual-router default routing-table ip static-route branch nexthop ip-address 10.1.0.254
set network virtual-router default routing-table ip static-route branch admin-dist 15
set zone untrust network layer3 ethernet1/1
set zone trust network layer3 [ ethernet1/2 ethernet1/2.20 ]
set address "Web 1" ip-netmask 10.1.0.10/32
set address "Web 1" description "Main web"
set address Pool ip-range 10.1.0.50-10.1.0.60
set address Upd fqdn update.example.com
set address-group Servers static [ "Web 1" Pool ]
set address-group Dyn dynamic filter "'bad'"
set service tcp-8443 protocol tcp port 8443,9000-9010
set service udp-src protocol udp port 9000
set service udp-src protocol udp source-port 1024-65535
set service-group App members [ tcp-8443 udp-src ]
set rulebase security rules "Block bad" from any
set rulebase security rules "Block bad" to any
set rulebase security rules "Block bad" source Dyn
set rulebase security rules "Block bad" destination any
set rulebase security rules "Block bad" application any
set rulebase security rules "Block bad" service any
set rulebase security rules "Block bad" action deny
set rulebase security rules Out from trust
set rulebase security rules Out to untrust
set rulebase security rules Out source [ 10.1.0.0/24 10.1.20.0/24 ]
set rulebase security rules Out destination any
set rulebase security rules Out application [ web-browsing ssl dns ping ]
set rulebase security rules Out service application-default
set rulebase security rules Out action allow
set rulebase security rules Out profile-setting group default
set rulebase security rules In from untrust
set rulebase security rules In to trust
set rulebase security rules In source any
set rulebase security rules In destination Servers
set rulebase security rules In application any
set rulebase security rules In service [ App service-https ]
set rulebase security rules In action allow
set rulebase security rules In description "Public web"
set rulebase security rules In disabled yes
set rulebase security rules Upd from trust
set rulebase security rules Upd to any
set rulebase security rules Upd source any
set rulebase security rules Upd destination Upd
set rulebase security rules Upd application any
set rulebase security rules Upd service any
set rulebase security rules Upd action allow
set rulebase security rules Users from trust
set rulebase security rules Users to untrust
set rulebase security rules Users source any
set rulebase security rules Users source-user "acme\\admins"
set rulebase security rules Users destination any
set rulebase security rules Users application any
set rulebase security rules Users service any
set rulebase security rules Users action allow
set rulebase nat rules Hide source any`,
junos: `system {
    host-name srx1;
    services {
        ssh;
    }
}
interfaces {
    ge-0/0/0 {
        description "WAN";
        unit 0 {
            family inet {
                address 203.0.113.2/29;
            }
        }
    }
    ge-0/0/1 {
        vlan-tagging;
        unit 20 {
            description Voice;
            vlan-id 20;
            family inet {
                address 10.1.20.1/24;
            }
        }
    }
    ge-0/0/2 {
        unit 0 {
            family ethernet-switching {
                interface-mode trunk;
                vlan {
                    members [ STAFF VOICE ];
                }
            }
        }
    }
    irb {
        unit 10 {
            family inet {
                address 10.1.10.1/24;
            }
        }
    }
}
vlans {
    STAFF {
        vlan-id 110;
        l3-interface irb.10;
    }
    VOICE {
        vlan-id 120;
    }
}
routing-options {
    static {
        route 0.0.0.0/0 next-hop 203.0.113.1;
        route 10.50.0.0/16 {
            next-hop 10.1.20.254;
            qualified-next-hop 203.0.113.3 {
                preference 50;
            }
        }
        route 10.99.0.0/16 discard;
    }
}
security {
    address-book {
        global {
            address web 10.1.20.10/32;
            address pool {
                range-address 10.1.20.50 {
                    to 10.1.20.60;
                }
            }
            address upd {
                dns-name update.example.com;
            }
            address-set servers {
                address web;
                address pool;
            }
        }
    }
    policies {
        from-zone trust to-zone untrust {
            policy out {
                match {
                    source-address any;
                    destination-address any;
                    application [ junos-https junos-dns-udp app1 junos-icmp-ping ];
                }
                then {
                    permit;
                    log {
                        session-close;
                    }
                }
            }
            inactive: policy old {
                match {
                    source-address any;
                    destination-address upd;
                    application any;
                }
                then {
                    deny;
                }
            }
        }
        from-zone untrust to-zone trust {
            policy in {
                match {
                    source-address any;
                    destination-address servers;
                    application junos-https;
                }
                then {
                    reject;
                }
            }
        }
    }
    zones {
        security-zone trust {
            host-inbound-traffic {
                system-services {
                    all;
                }
            }
            interfaces {
                irb.10;
                ge-0/0/1.20;
            }
        }
        security-zone untrust {
            interfaces {
                ge-0/0/0.0;
            }
        }
    }
}
applications {
    application app1 {
        term a protocol tcp destination-port 8443;
        term b protocol udp source-port 1024-65535 destination-port 9000-9010;
    }
}
protocols {
    ospf {
        area 0.0.0.0 {
            interface irb.10;
        }
    }
}`,
cisco: `hostname sw1
!
vrf definition GUEST
 rd 65001:10
 !
 address-family ipv4
 exit-address-family
!
vlan 110
 name STAFF
!
vlan 120
 name VOICE
!
interface GigabitEthernet1/0/1
 description Desk 1
 switchport access vlan 110
 switchport mode access
 spanning-tree portfast
!
interface GigabitEthernet1/0/24
 description Uplink
 switchport trunk native vlan 99
 switchport trunk allowed vlan 110,120
 switchport trunk allowed vlan add 130-132
 switchport mode trunk
!
interface GigabitEthernet1/0/48
 no switchport
 ip address 203.0.113.2 255.255.255.248
 ip access-group OUTSIDE in
!
interface Loopback0
 ip address 10.255.0.1 255.255.255.255
!
interface Vlan110
 description Staff gateway
 ip address 10.1.10.1 255.255.255.0
 ip address 10.1.11.1 255.255.255.0 secondary
 ip helper-address 10.9.9.9
 ip access-group 101 in
!
interface Vlan120
 vrf forwarding GUEST
 ip address 10.1.20.1 255.255.255.0
 shutdown
!
ip access-list extended OUTSIDE
 remark Answers
 permit tcp any any established
 permit icmp any any echo-reply
 10 permit tcp any host 10.1.10.10 eq 443 www
 permit udp any range 1024 65535 10.1.10.0 0.0.0.255 gt 9000
 permit esp any any
 deny ip any any log
access-list 101 permit ip 10.1.10.0 0.0.1.255 any
access-list 50 permit 10.9.0.0 0.0.255.255
ip route 0.0.0.0 0.0.0.0 203.0.113.1
ip route 10.50.0.0 255.255.0.0 10.1.10.254 name BRANCH
ip route 10.50.0.0 255.255.0.0 203.0.113.3 250
ip route 10.99.0.0 255.255.0.0 Null0
ip route vrf GUEST 0.0.0.0 0.0.0.0 10.1.20.254
router bgp 65001
 neighbor 203.0.113.1 remote-as 65000
line vty 0 4
 access-class 50 in`,
asa: `hostname asa1
interface GigabitEthernet0/0
 nameif outside
 security-level 0
 ip address 203.0.113.2 255.255.255.248
!
interface GigabitEthernet0/1
 no nameif
 no security-level
 no ip address
!
interface GigabitEthernet0/1.20
 description Voice
 vlan 20
 nameif voice
 security-level 50
 ip address 10.1.20.1 255.255.255.0
!
interface GigabitEthernet0/2
 nameif inside
 security-level 100
 ip address 10.1.0.1 255.255.255.0
!
object network web
 host 10.1.0.10
object network lan
 subnet 10.1.0.0 255.255.255.0
object network pool
 range 10.1.0.50 10.1.0.60
object network upd
 fqdn v4 update.example.com
object network lan
 nat (inside,outside) dynamic interface
object service app
 service tcp source range 1024 65535 destination eq 8443
object-group network servers
 network-object object web
 network-object host 10.1.0.11
 group-object more
object-group network more
 network-object 10.1.20.0 255.255.255.0
object-group service webports tcp
 port-object eq https
 port-object range 8000 8010
object-group service mixed
 service-object tcp destination eq domain
 service-object udp destination eq domain
 service-object icmp echo
access-list outside_in remark Public web
access-list outside_in extended permit tcp any object-group servers object-group webports log
access-list outside_in extended permit object app any object web
access-list outside_in extended permit tcp any host 10.1.0.12 eq 25 time-range work
access-list outside_in extended deny ip any any
access-list voice_in extended permit object-group mixed 10.1.20.0 255.255.255.0 any
access-list voice_in extended permit ip any object upd inactive
access-list vpn1 extended permit ip object lan 10.77.0.0 255.255.0.0
access-group outside_in in interface outside
access-group voice_in in interface voice
route outside 0.0.0.0 0.0.0.0 203.0.113.1 1
route inside 10.50.0.0 255.255.0.0 10.1.0.254 1
route outside 10.50.0.0 255.255.0.0 203.0.113.3 250
tunnel-group 198.51.100.1 type ipsec-l2l`,
aruba: `hostname cx1
vrf GUEST
vlan 1
vlan 110
    name STAFF
vlan 120
    name VOICE
access-list ip OUTSIDE
    10 permit tcp any 10.1.10.10 eq 443
    20 permit udp any range 1024 65535 10.1.10.0/255.255.255.0 gt 9000
    30 permit icmp any any icmp-type echo
    40 deny any any any log
interface lag 1
    no shutdown
    description Uplink
    no routing
    vlan trunk native 1
    vlan trunk allowed 110,120
    lacp mode active
interface 1/1/1
    no shutdown
    no routing
    vlan access 110
interface 1/1/2
    no shutdown
    lag 1
interface 1/1/3
    no shutdown
    ip address 203.0.113.2/29
    apply access-list ip OUTSIDE in
interface loopback 0
    ip address 10.255.0.1/32
interface vlan 110
    description Staff gateway
    ip address 10.1.10.1/24
    active-gateway ip 10.1.10.254 mac 00:00:00:00:01:01
interface vlan 120
    vrf attach GUEST
    ip address 10.1.20.1/24
ip route 0.0.0.0/0 203.0.113.1
ip route 10.50.0.0/16 10.1.10.253
ip route 10.50.0.0/16 203.0.113.3 distance 250
ip route 10.99.0.0/16 blackhole
ip route 0.0.0.0/0 10.1.20.254 vrf GUEST
router ospf 1
    area 0.0.0.0`
};
