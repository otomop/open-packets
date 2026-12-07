---
id: inter-vlan-routing
number: 11
title: Inter-VLAN routing
subtitle: "Build gateways with router subinterfaces and SVIs, then follow a packet between them."
part: switching
domain: switching
minutes: { lesson: 100, lab: 60 }
summary: "Route between VLANs using a router trunk or a multilayer switch. Distinguish management addressing from packet forwarding, verify gateway prerequisites, and interpret SVI and subinterface failures."
objectives:
  v1: ["2.1.c"]
  v2: ["2.1", "2.1.a", "2.1.d"]
prereqs: [trunks-dtp, ipv4-addressing]
sectionIds:
  "Follow a packet through two VLANs": the-packet-walk-macs-change-ips-do-not
  "Routed ports and gateway designs": routed-ports-and-the-four-designs-compared
sources:
  - { title: "Cisco: Configure Inter-VLAN Routing with an External Router", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/inter-vlan-routing/14976-50.html" }
  - { title: "Cisco: Configuring Routing Between VLANs", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/lan-wan/lan-wan/m_lsw-conf-rout-vlan.html" }
  - { title: "Cisco: Catalyst 3560 IOS 15.0(2)SE — Interface Characteristics and SVI Autostate", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3560/software/release/15-0_2_se/configuration/guide/scg3560/swint.html" }
  - { title: "Cisco: Catalyst 3650 IOS XE 3.7E — Configuring Interface Characteristics", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/37e/consolidated_guide/b_37e_consolidated_3650_cg/b_37e_consolidated_3650_cg_chapter_0100.pdf" }
  - { title: "Cisco: Catalyst 2960 — Assigning the Switch IP Address and Default Gateway", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swipaddr.html" }
  - { title: "Cisco: Local Host Routes Installed in the Routing Table", url: "https://www.cisco.com/c/en/us/support/docs/ip/ip-routing/116264-technote-ios-00.html" }
  - { title: "RFC 826: Address Resolution Protocol", url: "https://www.rfc-editor.org/rfc/rfc826.html" }
  - { title: "RFC 1812: Requirements for IPv4 Routers", url: "https://www.rfc-editor.org/rfc/rfc1812.html" }
---

Your trunk from chapter 10 carries VLAN 10 and VLAN 20 between switches, and PCs in the same VLAN can ping each other. A PC in VLAN 10 still cannot reach a PC in VLAN 20. Each VLAN is its own broadcast domain with its own IP subnet, and a Layer 2 switch never moves a frame from one VLAN to another. Something has to route.

This chapter gives each VLAN a default gateway in two ways: subinterfaces on a router that shares one trunk (router-on-a-stick), and switch virtual interfaces (SVIs) on a multilayer switch. The subnet mask from chapter 4 decides when a host uses its gateway, and the trunk from chapter 10 delivers the frames. By the end you can configure both designs, follow a packet from one VLAN to the other, and find the fault when a gateway does not answer. Routes to networks that are not directly connected come in chapters 17 and 18.

## Why a VLAN boundary needs a router

:::facts
- An ordinary switch trunk preserves VLANs; it does not route between them.
- A host sends an off-subnet packet to a reachable gateway in its own subnet.
- A router subinterface uses `encapsulation dot1Q vlan-id` to select its VLAN.
- An **SVI**, or switch virtual interface, gives a VLAN a logical Layer 3 interface.
- A multilayer switch needs `ip routing` to forward IPv4 packets between its connected interfaces.
- `ip default-gateway` supports a non-routing switch's own IP traffic; it does not enable inter-VLAN forwarding.
:::

PC-A is `192.168.10.11/24` and PC-B is `192.168.20.12/24`. PC-A calculates that PC-B is outside its local `192.168.10.0/24` subnet. It therefore sends the packet through gateway `192.168.10.1`. The gateway in this example also has `192.168.20.1/24` in VLAN 20, so it can forward directly to PC-B. PC-B needs its own correct gateway, `192.168.20.1`, to return the reply.

Two failures follow from this. With correct host addresses and VLANs but no routing device, nothing crosses between VLANs, and no trunk setting changes that. With a working gateway but no gateway set on PC-A, PC-A still reaches hosts in VLAN 10 but nothing in VLAN 20. Check the host's address, mask and gateway together; the mask decides when it uses the gateway.

**Router-on-a-stick** uses one physical router connection with several logical subinterfaces, normally one for each routed VLAN. A **multilayer switch** can perform the same routing through SVIs without sending every inter-VLAN packet over a separate router cable.

## Follow a packet through two VLANs

Use the packet walk from chapter 01 and add VLAN membership. Start with empty ARP caches. PC-A first broadcasts an ARP request in VLAN 10 for `192.168.10.1`. The gateway replies with its VLAN 10 MAC address. PC-A can then send the ICMP echo request inside a frame addressed to that gateway.

At the router, the incoming Ethernet frame terminates. The router examines the destination IP and finds its connected VLAN 20 network. If it does not know PC-B's MAC address, it broadcasts a new ARP request in VLAN 20 for `192.168.20.12`. This is a separate broadcast: the router did not forward PC-A's VLAN 10 ARP into VLAN 20.

```diagram
{"type":"sequence","title":"Fig 11.1 — Resolve the next hop on each VLAN","caption":"Two separate ARP exchanges support one routed packet; the router then builds a new outgoing Ethernet frame.","actors":["PC-A · VLAN 10","Gateway · VLANs 10/20","PC-B · VLAN 20"],"steps":[{"from":0,"to":1,"label":"ARP: who has 192.168.10.1?","note":"Broadcast within VLAN 10"},{"from":1,"to":0,"label":"ARP reply: gateway MAC"},{"from":0,"to":1,"label":"Echo request for 192.168.20.12","note":"Frame destination = gateway's VLAN 10 MAC","accent":true},{"from":1,"to":2,"label":"ARP: who has 192.168.20.12?","note":"New broadcast within VLAN 20"},{"from":2,"to":1,"label":"ARP reply: PC-B MAC"},{"from":1,"to":2,"label":"Forward echo request","note":"New frame destination = PC-B MAC","accent":true}]}
```

The outgoing frame uses the router's VLAN 20 interface MAC as its source and PC-B's MAC as its destination. The source IP remains `192.168.10.11` and destination IP remains `192.168.20.12`; routing does not rewrite them. The IPv4 TTL drops by one and the IPv4 header checksum is recalculated. The outgoing Ethernet FCS corresponds to the new frame.

| Point in the path | Ethernet destination | IP destination | VLAN |
|---|---|---|---|
| PC-A sends the echo request | Gateway's VLAN 10 MAC | `192.168.20.12` | 10 |
| Router sends the echo request onward | PC-B's MAC | `192.168.20.12` | 20 |
| PC-B sends the echo reply | Gateway's VLAN 20 MAC | `192.168.10.11` | 20 |
| Router sends the echo reply onward | PC-A's MAC | `192.168.10.11` | 10 |

This walk is the same whichever device is the gateway. What changes between designs is where the frames travel and where the tags are added and removed, which the next three sections trace hop by hop. A router's subinterfaces share the parent interface's MAC address, so PC-A and PC-B resolve the same gateway MAC even though their gateway IPs differ.

**Try it.** PC-A, `192.168.10.11` in VLAN 10, pings PC-B, `192.168.20.12` in VLAN 20. Every ARP cache is empty. (a) Which address does PC-A send its ARP request for, and in which VLAN? (b) Does PC-B receive that ARP request? (c) The router has no ARP entry for PC-B. What does it do, and in which VLAN? (d) Give the destination MAC address and the destination IP address of the echo request as PC-A sends it, and as the router sends it onward. (e) What does the router change in the packet and its frame, and what does it leave alone? (f) Give the destination MAC address and the destination IP address of the echo reply as PC-B sends it. (g) How many ARP requests are sent before the echo request reaches PC-B? (h) On a router with subinterfaces, PC-A and PC-B both resolve the same gateway MAC address. Is that a fault?

:::solution
(a) For its gateway, `192.168.10.1`, as a broadcast in VLAN 10.

(b) No. The broadcast stays in VLAN 10.

(c) It broadcasts a new ARP request for `192.168.20.12` in VLAN 20. This is a separate broadcast, not PC-A's request passed on.

(d) From PC-A: the gateway's VLAN 10 MAC address and `192.168.20.12`. From the router: PC-B's MAC address and `192.168.20.12`.

(e) It builds a new frame with new source and destination MAC addresses and a new FCS, lowers the TTL by one and recalculates the IPv4 header checksum. It leaves the source and destination IP addresses alone.

(f) The gateway's VLAN 20 MAC address and `192.168.10.11`.

(g) Two: PC-A's request for the gateway in VLAN 10, and the router's request for PC-B in VLAN 20.

(h) No. A router's subinterfaces share the MAC address of the parent interface.
:::

## Router-on-a-stick

SW1 has PC-A on Fa0/1 in VLAN 10 and PC-B on Fa0/2 in VLAN 20. Its router-facing Gi0/1 must be a static 802.1Q trunk allowing 10, 20 and 99, with native VLAN 99 to match the router. Routers do not speak DTP, so a switch port left in dynamic auto stays an access port and the design fails.

On a 2911 router, the following example uses Gi0/0 as the parent interface. Each subinterface receives the address that hosts in that VLAN will use as their default gateway.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no ip address
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/0.10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 192.168.10.1 255.255.255.0
R1(config-subif)# no shutdown
R1(config-subif)# exit
R1(config)# interface gigabitethernet0/0.20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 192.168.20.1 255.255.255.0
R1(config-subif)# no shutdown
R1(config-subif)# exit
R1(config)# interface gigabitethernet0/0.99
R1(config-subif)# encapsulation dot1Q 99 native
R1(config-subif)# no shutdown
R1(config-subif)# end
```

The suffix `.20` is a locally chosen subinterface number. It does not select VLAN 20 by itself; `encapsulation dot1Q 20` does that. Matching numbers make maintenance easier, but `Gi0/0.200` with `encapsulation dot1Q 20` would still identify VLAN 20. Configure encapsulation before the IP address: IOS rejects an IP address on a subinterface that has no VLAN encapsulation yet, and you must enter the address again afterward.

The parent interface has no IP address, but every subinterface depends on it: `shutdown` on Gi0/0 takes all three down, while `shutdown` on Gi0/0.20 affects only VLAN 20. A subinterface's state follows the parent, not the switch's trunk, so Gi0/0.20 shows up/up even if SW1 does not allow VLAN 20 or the subinterface has the wrong VLAN number.

The native subinterface tells R1 that untagged frames belong to VLAN 99, matching SW1's native VLAN. It has no IP address because no hosts use VLAN 99. If the native VLAN needed a gateway, you would give this subinterface an address like the others.

**Try it.** (a) Write the three lines that add a gateway for VLAN 30, `192.168.30.1/24`, on R1. (b) `Gi0/0.200` holds `encapsulation dot1Q 20`. Which VLAN does it serve? (c) What stops when `shutdown` is entered on Gi0/0? And on Gi0/0.20? (d) SW1 Gi0/1 is left in dynamic auto toward R1. What happens to the design? (e) SW1's trunk does not allow VLAN 20. What does `show ip interface brief` on R1 show for Gi0/0.20? (f) Why has Gi0/0.99 no IP address?

:::solution
(a) `interface gigabitethernet0/0.30`, then `encapsulation dot1Q 30`, then `ip address 192.168.30.1 255.255.255.0`. The encapsulation comes before the address.

(b) VLAN 20. The number after the dot is only a label.

(c) On Gi0/0, every subinterface goes down, so all inter-VLAN routing stops. On Gi0/0.20, only VLAN 20 loses its gateway.

(d) It fails. A router does not speak DTP, so the port stays an access port and carries one VLAN untagged.

(e) Still up/up. A subinterface follows its parent interface, not the switch's trunk, so this output cannot show the fault. `show interfaces trunk` on SW1 does.

(f) No hosts use VLAN 99. The subinterface only tells R1 which VLAN untagged frames belong to.
:::

### Walk the packet through router-on-a-stick

Follow PC-A's echo request to PC-B, hop by hop:

1. PC-A sends an untagged frame to R1's MAC. It arrives on SW1 Fa0/1, an access port in VLAN 10.
2. SW1 looks up R1's MAC in VLAN 10's MAC table, finds it on Gi0/1, and sends the frame out the trunk with an 802.1Q tag of 10.
3. R1 Gi0/0 receives the frame, reads tag 10, and hands it to Gi0/0.10, the subinterface with `encapsulation dot1Q 10`.
4. R1 removes the Ethernet header, finds `192.168.20.0/24` connected on Gi0/0.20, lowers the TTL, and builds a new frame to PC-B's MAC.
5. Gi0/0.20 sends that frame back out the same cable tagged 20.
6. SW1 receives it on Gi0/1, reads tag 20, removes the tag, and sends it untagged out Fa0/2 to PC-B.

Every inter-VLAN packet crosses the Gi0/1 cable twice, once in each direction, so that one link carries all routed traffic for both VLANs.

The same walk as a table shows what each link carries. The IP addresses never change, `192.168.10.11 → 192.168.20.12` on every row; the frame around them is rebuilt once, at R1:

| Hop | Link | 802.1Q tag | Source MAC | Destination MAC |
|---|---|---|---|---|
| 1 | PC-A → SW1 Fa0/1 | none (access port) | PC-A | R1 Gi0/0 |
| 2 | SW1 Gi0/1 → R1 Gi0/0 | 10 | PC-A | R1 Gi0/0 |
| 3 | R1 Gi0/0 → SW1 Gi0/1 | 20 | R1 Gi0/0 | PC-B |
| 4 | SW1 Fa0/2 → PC-B | none (access port) | R1 Gi0/0 | PC-B |

Between hops 1 and 2, SW1 adds a tag and changes nothing else; a switch never rewrites MAC addresses. Between hops 2 and 3, R1 routes: the tag changes from 10 to 20 and both MAC addresses change. Hops 2 and 3 use the same cable in opposite directions. R1's MAC appears as the source on the VLAN 20 side as well because all subinterfaces share Gi0/0's MAC.

**Try it.** PC-B answers with an echo reply to PC-A. List the tag, source MAC and destination MAC on each of the four links, and the source and destination IP addresses.

:::solution
The IP addresses are `192.168.20.12 → 192.168.10.11` throughout. Hop 1, PC-B → SW1 Fa0/2: no tag, PC-B → R1 Gi0/0. Hop 2, SW1 Gi0/1 → R1: tag 20, PC-B → R1 Gi0/0. Hop 3, R1 → SW1 Gi0/1: tag 10, R1 Gi0/0 → PC-A. Hop 4, SW1 Fa0/1 → PC-A: no tag, R1 Gi0/0 → PC-A. PC-B uses its own gateway, `192.168.20.1`, so the reply enters R1 on Gi0/0.20 and leaves on Gi0/0.10.
:::

### Verify router-on-a-stick

Start on R1 with `show ip interface brief`:

```output R1# show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     unassigned      YES unset  up                    up  ← parent: no address, must be up
GigabitEthernet0/0.10  192.168.10.1    YES manual up                    up  ← VLAN 10 gateway
GigabitEthernet0/0.20  192.168.20.1    YES manual up                    up  ← VLAN 20 gateway
GigabitEthernet0/0.99  unassigned      YES unset  up                    up  ← native VLAN, no gateway
```

This proves addresses and interface state but not the VLAN mapping, because the subinterface number is only a label. `show interfaces gigabitethernet0/0.20` shows the VLAN that matters:

```output R1# show interfaces gigabitethernet0/0.20
GigabitEthernet0/0.20 is up, line protocol is up
  Internet address is 192.168.20.1/24
  Encapsulation 802.1Q Virtual LAN, Vlan ID  20.  ← the tag this subinterface accepts and sends
```

Then check the switch end. On SW1, `show interfaces trunk` must list Gi0/1 as trunking with native VLAN 99, and VLANs 10 and 20 in all three VLAN lists:

```output SW1# show interfaces trunk
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      99        ← static trunk; native matches R1's .99

Port        Vlans allowed on trunk
Gi0/1       10,20,99                                               ← allowed list from the configuration

Port        Vlans allowed and active in management domain
Gi0/1       10,20,99                                               ← allowed and existing on SW1

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,99                                               ← actually carried
```

Mode `on` means `switchport mode trunk`; a port in `auto` toward a router would not appear here at all. A VLAN missing from the first list is not allowed, missing from the second list does not exist on SW1, and missing from the last is blocked by spanning tree or pruned. Any of the three leaves that VLAN's hosts unable to reach their subinterface, while R1 still shows the subinterface up/up.

## SVIs on a multilayer switch

An SVI represents a VLAN rather than a physical socket. PC-A can attach to one access port in VLAN 10 and another VLAN 10 host to a different access port; both can use the same SVI address as their gateway. On the multilayer switch, create the VLAN, assign the access ports, and configure its SVI.

This excerpt assumes VLANs 10 and 20 and their access ports already exist:

```ios DSW1
DSW1# configure terminal
DSW1(config)# ip routing
DSW1(config)# interface vlan 10
DSW1(config-if)# ip address 192.168.10.1 255.255.255.0
DSW1(config-if)# no shutdown
DSW1(config-if)# exit
DSW1(config)# interface vlan 20
DSW1(config-if)# ip address 192.168.20.1 255.255.255.0
DSW1(config-if)# no shutdown
DSW1(config-if)# end
DSW1# show ip interface brief
DSW1# show ip route
```

The SVI and the VLAN are different objects. `interface vlan 20` creates the SVI; it does not create VLAN 20 in the VLAN database. Create the VLAN with `vlan 20` and put ports in it, or the SVI never comes up.

An SVI is up/up only when three things are true: the VLAN exists and is active, the SVI is not shut down, and at least one port in that VLAN is up and spanning-tree forwarding. That port can be an access port or a trunk carrying the VLAN. Cisco calls this **autostate**. Unplug PC-B, the only device in VLAN 20, and Vlan20 drops to up/down; plug it back in and Vlan20 returns to up/up. If a trunk also carried VLAN 20, unplugging PC-B would leave Vlan20 up.

An SVI also gives a switch its **own management address**, without any routing. On a Layer 2 access switch, `192.168.99.10/24` on Vlan99 lets you SSH to the switch from VLAN 99, and `ip default-gateway 192.168.99.1` lets the switch reply to managers in other subnets. That gateway serves only the switch's own traffic; the switch still forwards user frames only within each VLAN.

### Walk the packet through a Layer 3 switch

PC-A is on DSW1 Gi1/0/1 in VLAN 10 and PC-B on Gi1/0/2 in VLAN 20:

1. PC-A sends an untagged frame to the Vlan10 SVI's MAC. It arrives on Gi1/0/1, an access port in VLAN 10.
2. DSW1 sees its own SVI MAC as the destination, so instead of switching the frame it passes the packet to Vlan10 for routing.
3. DSW1 finds `192.168.20.0/24` connected on Vlan20, lowers the TTL, and builds a new frame from Vlan20's MAC to PC-B's MAC (after an ARP in VLAN 20 if needed).
4. DSW1 switches that frame within VLAN 20 and sends it untagged out Gi1/0/2.

No external cable carries the packet between VLANs. The routing happens inside DSW1, in hardware, which is why SVIs replace router-on-a-stick in most campus networks.

| Hop | Link | 802.1Q tag | Source MAC | Destination MAC |
|---|---|---|---|---|
| 1 | PC-A → DSW1 Gi1/0/1 | none (access port) | PC-A | DSW1 Vlan10 |
| — | Routed inside DSW1, Vlan10 → Vlan20 | — | — | — |
| 2 | DSW1 Gi1/0/2 → PC-B | none (access port) | DSW1 Vlan20 | PC-B |

The IP addresses are again `192.168.10.11 → 192.168.20.12` on both links. No tag appears anywhere, because both hosts sit on access ports of the routing switch. If PC-B were on an access switch behind a trunk, the frame would leave DSW1 tagged 20 on that trunk, and the access switch would remove the tag, exactly as SW1 did in router-on-a-stick.

### Verify SVIs

`show ip interface brief` on DSW1 shows each SVI's state. Here PC-B is unplugged:

```output DSW1# show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
Vlan1                  unassigned      YES unset  administratively down down
Vlan10                 192.168.10.1    YES manual up                    up
Vlan20                 192.168.20.1    YES manual up                    down  ← no active port in VLAN 20
GigabitEthernet1/0/1   unassigned      YES unset  up                    up
GigabitEthernet1/0/2   unassigned      YES unset  down                  down  ← PC-B's port
```

Read the two state columns separately. `administratively down` in Status means `shutdown` is configured; fix it with `no shutdown`. `up` in Status with `down` in Protocol means the SVI is enabled but autostate holds it down: the VLAN is missing, or no port in it is forwarding. `no shutdown` does nothing for that; check `show vlan brief` for the VLAN and its ports, then the ports themselves. On some switches an SVI whose VLAN was never created shows `down` in both columns; the check is the same.

`show vlan brief` answers the two autostate questions, does the VLAN exist and which ports are in it:

```output DSW1# show vlan brief (excerpt)
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Gi1/0/3, Gi1/0/4, Gi1/0/5, Gi1/0/6
10   USERS10                          active    Gi1/0/1                     ← PC-A's access port
20   USERS20                          active    Gi1/0/2                     ← VLAN exists and has a member
1002 fddi-default                     act/unsup
1003 token-ring-default               act/unsup
1004 fddinet-default                  act/unsup
1005 trnet-default                    act/unsup
```

The list shows access ports only. Trunk ports and routed ports never appear in the Ports column, so a VLAN that is carried only on a trunk shows no ports here and still keeps its SVI up while the trunk forwards it. VLAN 20 is listed with Gi1/0/2, so the VLAN side is fine; Vlan20 is down only because Gi1/0/2 itself is down, which `show interfaces status` confirms as `notconnect`.

:::trap Reachable SVI does not prove forwarding
A host can ping its own SVI gateway address while the switch is not forwarding between VLANs. Check `ip routing` and the routing table. Once routing is enabled, the switch uses destination-matching routes instead of `ip default-gateway`. A default route is one possible route for otherwise unmatched destinations, not a requirement for communication between directly connected VLANs.
:::

**Try it.** (a) Which three things must be true for an SVI to be up/up? (b) `interface vlan 30` has an address and `no shutdown`, and `show vlan brief` lists no VLAN 30. What state is the SVI in, and what corrects it? (c) PC-B, the only device in VLAN 20, is unplugged. What happens to Vlan20 and to the route for `192.168.20.0/24`? (d) Vlan1 reads `administratively down`. What corrects that? (e) Each PC pings its own SVI address, and neither reaches the other VLAN. What is the likely gap on DSW1? (f) A Layer 2 access switch has `ip default-gateway 192.168.99.1`. Does it route between its VLANs?

:::solution
(a) The VLAN exists and is active, the SVI is not shut down, and at least one port in that VLAN is up and forwarding.

(b) Usually up in Status and down in Protocol; some switches show down in both. Either way autostate holds it down. Create the VLAN with `vlan 30` and put a port in it. Another `no shutdown` changes nothing.

(c) Autostate takes Vlan20 to up/down, and its connected and local routes leave the table. Traffic from PC-A for that subnet is dropped at DSW1.

(d) `no shutdown` on the SVI. That wording means `shutdown` is configured.

(e) `ip routing` is missing. Check it and the routing table.

(f) No. That command serves the switch's own traffic, such as replies to an SSH session from another subnet.
:::

## Routed ports and gateway designs

A **routed port** puts an IP address directly on a physical switch interface. On a multilayer switch, `no switchport` turns a Layer 2 port into a routed port, which behaves like a router interface. It belongs to no VLAN, and its state depends only on its own link, not on other ports as an SVI's does.

```ios DSW1
DSW1# configure terminal
DSW1(config)# interface gigabitethernet1/0/24
DSW1(config-if)# no switchport
DSW1(config-if)# ip address 10.0.12.2 255.255.255.252
DSW1(config-if)# no shutdown
DSW1(config-if)# end
DSW1# show interfaces gigabitethernet1/0/24 switchport
```

This example connects DSW1 to R2 Gi0/0 at `10.0.12.1/30` over an ordinary untagged Ethernet link. Frames on it still carry MAC addresses, and DSW1 still uses ARP to find R2's MAC; “routed” means the port is neither an access port nor a trunk. The displayed `Switchport: Disabled` confirms that role, and `show interfaces status` lists the port with `routed` in its Vlan column. A Layer 2-only switch such as the 2960 rejects `no switchport`.

| Design | Gateway location | Physical connection | Main consideration |
|---|---|---|---|
| One router interface per VLAN | Physical router interfaces | Separate access link per VLAN | Simple separation but uses more ports |
| Router-on-a-stick | Router subinterfaces | Shared 802.1Q trunk | VLANs share the link's capacity and failure point |
| Multilayer switch with SVIs | Logical interfaces for local VLANs | Hosts use normal access ports | Routes between those VLANs internally |
| Routed switch port | Physical Layer 3 interface | IP link to a neighbor | Useful for connecting routing devices |

These designs combine. DSW1 in the lab uses SVIs toward its access VLANs and a routed port toward R2. Follow PC-A pinging R2's `10.0.12.1`:

1. PC-A's mask shows `10.0.12.1` is off-subnet, so it sends the frame to its gateway, the Vlan10 SVI.
2. DSW1 routes the packet, finds `10.0.12.0/30` connected on Gi1/0/24, and ARPs for `10.0.12.1` out that port.
3. DSW1 sends an untagged frame from Gi1/0/24's MAC to R2's MAC. No VLAN is involved on this hop.
4. R2 answers only if it has a route back to `192.168.10.0/24`. It has none yet, so the ping fails even though both link addresses ping each other.

That last step is the routed port's limit in this chapter: DSW1 and R2 reach each other, but networks beyond need routes, which chapters 17 and 18 add.

The frames on the way to R2, with IP addresses `192.168.10.11 → 10.0.12.1` throughout:

| Hop | Link | 802.1Q tag | Source MAC | Destination MAC |
|---|---|---|---|---|
| 1 | PC-A → DSW1 Gi1/0/1 | none (access port) | PC-A | DSW1 Vlan10 |
| 2 | DSW1 Gi1/0/24 → R2 Gi0/0 | none (routed port) | DSW1 Gi1/0/24 | R2 Gi0/0 |

The three methods side by side:

| | Router-on-a-stick | SVI on a multilayer switch | Routed port |
|---|---|---|---|
| Layer 3 interface | Subinterface such as Gi0/0.20 | `interface vlan 20` | Physical port after `no switchport` |
| Selects its VLAN with | `encapsulation dot1Q 20` | The SVI number | None; the port is in no VLAN |
| Frames on the link to the gateway | Tagged on the router trunk | Tagged only on trunks to other switches | Untagged |
| Up/up depends on | The parent physical interface | VLAN exists, SVI not shut, one VLAN port forwarding | Its own link |
| Needs `ip routing` | No; routers route by default | Yes, to route between SVIs | Yes, to route through it |
| Typical use | Small site, router with few ports | Campus distribution, many VLANs | Switch-to-router or switch-to-switch Layer 3 link |

**Try it.** (a) Which command turns a switch port into a routed port, and how does the `switchport` display confirm it? (b) Which VLAN does a routed port belong to? (c) DSW1 pings R2's `10.0.12.1`, and PC-A cannot. Both links are up. Why? (d) Choose a design for each: a branch with one spare router port, a Layer 2 switch and three VLANs; a campus distribution switch with forty VLANs; the link from that switch to a router. (e) On which links are frames tagged in router-on-a-stick? And when both hosts sit on access ports of a routing switch?

:::solution
(a) `no switchport`. `show interfaces gigabitethernet1/0/24 switchport` then reads `Switchport: Disabled`.

(b) None. It carries untagged frames and has its own IP address, as a router interface does.

(c) R2 has no route back to `192.168.10.0/24`. DSW1's own ping comes from `10.0.12.2`, which R2 is connected to; PC-A's comes from a subnet R2 does not know.

(d) Router-on-a-stick for the branch. SVIs for the distribution switch. A routed port for the link to the router.

(e) In router-on-a-stick, on the trunk between the switch and the router. With both hosts on access ports of the routing switch, nowhere: the routing happens inside the switch.
:::

## Verify and troubleshoot

Verify in layers. First inspect the host's IP address, mask and gateway. Then prove its access VLAN and local gateway reachability. For router-on-a-stick, inspect the switch trunk, router parent state, subinterface VLAN identifiers and gateway addresses. For SVIs, inspect VLAN existence, member-port forwarding, interface state and `ip routing`. Finally, verify a route to the destination and a return path.

Two narrower displays help. `show interfaces vlan 10` reports the SVI's state and MAC address. `show ip route connected` shows only connected routes. On a switch with IP routing off, `show ip route` prints `Default gateway is not set` and an ICMP redirect cache instead of a routing table: the switch is acting as a host and will not route between its SVIs.

R1's routing table with VLANs 10 and 20 working (older IOS releases omit the `L` lines):

```output R1# show ip route
C    192.168.10.0/24 is directly connected, GigabitEthernet0/0.10  ← Connected subnet
L    192.168.10.1/32 is directly connected, GigabitEthernet0/0.10  ← Router's own address
C    192.168.20.0/24 is directly connected, GigabitEthernet0/0.20  ← Destination subnet for PC-B
L    192.168.20.1/32 is directly connected, GigabitEthernet0/0.20  ← Router's own address
```

The `C` route is the directly connected subnet; the `L` route is the router's own address. IOS installs both only while the interface is up/up, so they prove more than the running configuration does. They do not prove the trunk delivers the right tags or that hosts have the right gateway; a subinterface with the wrong VLAN number still has its `C` route.

DSW1's table, once `ip routing` is on and the routed port to R2 is up, looks the same except that the interfaces are SVIs and a physical port:

```output DSW1# show ip route (after the codes legend)
Gateway of last resort is not set                                ← no default route; none is needed between local VLANs

      10.0.0.0/8 is variably subnetted, 2 subnets, 2 masks
C        10.0.12.0/30 is directly connected, GigabitEthernet1/0/24  ← routed port
L        10.0.12.2/32 is directly connected, GigabitEthernet1/0/24
      192.168.10.0/24 is variably subnetted, 2 subnets, 2 masks
C        192.168.10.0/24 is directly connected, Vlan10            ← SVI, present only while Vlan10 is up/up
L        192.168.10.1/32 is directly connected, Vlan10
      192.168.20.0/24 is variably subnetted, 2 subnets, 2 masks
C        192.168.20.0/24 is directly connected, Vlan20
L        192.168.20.1/32 is directly connected, Vlan20
```

Unplug PC-B and the two Vlan20 lines disappear, because autostate takes the SVI down. No route to `192.168.20.0/24` then exists on DSW1, so traffic from PC-A to that subnet is dropped at DSW1 rather than switched anywhere.

### Classic faults

Each of these faults produces a distinctive picture. Learn the picture and the fix.

**Missing `encapsulation dot1Q`.** If you enter `ip address` on Gi0/0.20 before its encapsulation, IOS rejects it with `% Configuring IP routing on a LAN subinterface is only allowed if that subinterface is already configured as part of an IEEE 802.10, IEEE 802.1Q, or ISL vLAN.` The subinterface shows `unassigned` in `show ip interface brief`, there is no `192.168.20.0/24` route, and PC-B cannot ping `192.168.20.1`. Fix: enter `encapsulation dot1Q 20`, then the IP address again. A related fault is the wrong number, such as `encapsulation dot1Q 30` on Gi0/0.20: everything on R1 looks healthy, but `show interfaces gigabitethernet0/0.20` shows `Vlan ID 30`, and frames tagged 20 match no subinterface.

**Native VLAN mismatch.** SW1 sends native VLAN frames untagged, and R1 assigns untagged frames to whichever subinterface has `native`. Suppose SW1's Gi0/1 has `switchport trunk native vlan 10` while R1 still expects tag 10 on Gi0/0.10. PC-A's frames now cross the trunk untagged, R1 puts them in VLAN 99, and PC-A cannot reach `192.168.10.1`. VLAN 20 still works, because it is tagged on both sides. Fix: make the native VLAN the same at both ends, here `switchport trunk native vlan 99` on SW1.

**`ip routing` not enabled.** On DSW1 every SVI is up/up and each host pings its own gateway, but PC-A cannot reach PC-B. `show ip route` prints `Default gateway is not set` instead of a table. Fix: `ip routing` in global configuration; the `C` routes appear at once.

**SVI up/down with no active port.** Vlan20 shows `up` in Status but `down` in Protocol. `show vlan brief` shows either no VLAN 20, or VLAN 20 with no ports, or ports that are down. Fix: create the VLAN, assign the access port, or bring up the port. Until one VLAN 20 port forwards, Vlan20 stays down, `192.168.20.0/24` stays out of the routing table, and nothing routes to that subnet.

**Trunk not allowing the VLAN.** SW1's Gi0/1 has `switchport trunk allowed vlan 10,99`. R1 is healthy and Gi0/0.20 is up/up, but PC-B cannot ping `192.168.20.1`, because SW1 never puts a VLAN 20 frame on the trunk. `show interfaces trunk` on SW1 shows `10,99` in the allowed list. Fix: `switchport trunk allowed vlan add 20`. Without `add`, the command replaces the list.

**Wrong host gateway.** PC-A has gateway `192.168.10.254`, an address no device owns. PC-A reaches every host in VLAN 10, because those are on-subnet and need no gateway, but nothing beyond. Its ARP request for `.254` gets no answer. `ipconfig` on the PC shows the mistake; R1 and the switches are all correct. A gateway in the wrong subnet, such as `192.168.20.1` on PC-A, fails the same way, because a host only uses a gateway inside its own subnet.

The table condenses the faults into a symptom, the check that separates it, and the cause:

| Symptom | Check | Cause |
|---|---|---|
| Interface shows `administratively down` | `show running-config interface` | `shutdown` configured |
| Hosts in one VLAN cannot reach their subinterface; R1 shows it up/up | `show interfaces gigabitethernet0/0.20` (`Vlan ID`) | `encapsulation dot1Q` number does not match the VLAN |
| Hosts in one VLAN cannot reach their subinterface; R1 correct | `show interfaces trunk` on SW1, allowed list | Trunk does not allow the VLAN |
| Only the VLAN that is native on one end fails | `show interfaces trunk` (Native vlan) and the `native` subinterface on R1 | Native VLAN mismatch |
| SVI `up` / `down` | `show vlan brief`, `show interfaces status` | VLAN missing, or no port in it up and forwarding |
| Every host reaches its own SVI; cross-VLAN traffic fails | `show ip route` on the switch | `ip routing` missing |
| One host fails off-subnet; its neighbors in the same VLAN work | `ipconfig` on that host | Wrong or missing default gateway, or wrong mask |
| A ping works from one host and fails from the other | The firewall on the host that does not answer | That host drops incoming echo requests. Routing is not at fault: the ping that works already used both directions |

**Try it.** Router-on-a-stick is built as in this chapter. PC-A pings `192.168.10.1` and PC-B pings `192.168.20.1` successfully. PC-A cannot ping PC-B, and PC-B cannot ping PC-A. R1's `show ip route` lists both connected subnets. What do you check first, and what is the likely cause?

:::solution
Both hosts reach their gateways, so tags, the trunk and R1's subinterfaces all work, and R1 has routes to both subnets. What is left is the hosts' own settings: check `ipconfig` on both. The likely cause is a wrong default gateway or mask on one host, for example PC-B with gateway `192.168.20.254`. PC-A's request then reaches PC-B, but PC-B's reply has nowhere to go, so both pings fail. A host firewall on PC-B dropping ICMP would look the same, so check it once the addressing is right.
:::

Interface states tell you where to look; `show vlan brief`, `show interfaces status` and the running configuration show the cause.

## Exam focus

- Determine when a host uses its gateway and which MAC address it resolves.
- Follow the frame rewrite and separate ARP exchanges across a routed boundary.
- Configure router subinterfaces with correct tags, addresses and parent state.
- Create VLANs and SVIs separately and verify their operational prerequisites.
- Distinguish an SVI management address from enabled inter-VLAN forwarding.
- Use `no switchport` and interface addressing for a supported routed port.
- Interpret connected and local routes without treating them as endpoint proof.
- Diagnose from configuration, interface state and traffic tests together.

Before leaving this chapter, explain each host's gateway choice, the trunk or SVI path, and the return route. Chapter 12 adds neighbor discovery so you can verify which devices and ports actually connect. Discovery builds a map; the VLAN, routing and service tests you already know establish whether that mapped path works.
