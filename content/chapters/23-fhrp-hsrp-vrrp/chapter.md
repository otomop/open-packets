---
id: fhrp-hsrp-vrrp
number: 23
title: "HSRP and VRRP"
subtitle: Read gateway redundancy status and prove that traffic survives the loss of one router.
part: routing
domain: routing
minutes: { lesson: 100, lab: 60 }
summary: Understand a virtual default gateway, interpret HSRP and VRRP roles, and distinguish a successful election from working end-to-end forwarding. Use a guided HSRP lab to observe failover, preemption, and uplink tracking.
objectives:
  v1: ["3.5"]
  v2: ["3.4"]
prereqs: [inter-vlan-routing, stp-protection, static-routing-ipv4, ipv6-addressing, ospfv2]
sectionIds:
  Why hosts need a redundant gateway: the-problem-a-host-trusts-one-gateway
  HSRP groups and role selection: hsrp-groups-roles-and-the-election
  HSRP states and failure detection: states-timers-and-failover-mechanics
  Priority, preemption, and tracking: configuring-hsrp-priority-preemption-tracking-timers
  VRRP for IPv4 and IPv6: vrrp-and-glbp
sources:
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: HSRP features and functionality", url: "https://www.cisco.com/c/en/us/support/docs/ip/hot-standby-router-protocol-hsrp/9234-hsrpguidetoc.html" }
  - { title: "Cisco: HSRP Frequently Asked Questions", url: "https://www.cisco.com/c/en/us/support/docs/ip/hot-standby-router-protocol-hsrp/9281-3.html" }
  - { title: "Cisco: Use HSRP Preempt and Track Commands", url: "https://www.cisco.com/c/en/us/support/docs/ip/hot-standby-router-protocol-hsrp/13780-6.html" }
  - { title: "Cisco IOS: Configuring HSRP, including equal-priority preemption", url: "https://www.cisco.com/en/US/docs/ios-xml/ios/ipapp_fhrp/configuration/15-0s/fhp-hsrp.html" }
  - { title: "RFC 2281: HSRP state machine", url: "https://www.rfc-editor.org/rfc/rfc2281.html" }
  - { title: "Cisco IOS: Configuring VRRP", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipapp_fhrp/configuration/15-mt/fhp-15-mt-book/fhp-vrrp.html" }
  - { title: "Cisco IOS XE 17: VRRPv3 Protocol Support", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ntw-servs/b-network-services/m_fhrp-vrrpv3-xe.html" }
  - { title: "RFC 9568: Current VRRPv3 standard for IPv4 and IPv6", url: "https://www.rfc-editor.org/rfc/rfc9568" }
---
A PC has exactly one default gateway. If that address belongs to a single router and the router fails, every host on the LAN is cut off, even when a second router with working uplinks sits on the same switch. The routing chapters taught routers to find another path after a failure. That does not help a host: it runs no routing protocol and sends every off-subnet packet to the one gateway address it was given.

A **first hop redundancy protocol (FHRP)** closes that gap. Two routers share one virtual gateway address, and when the forwarding router fails, the other takes the address over within seconds. By the end of this chapter you will be able to explain how HSRP and VRRP choose the forwarding router, read `show standby` and `show vrrp` output, and predict what a failure, a recovery or a lost uplink does to the roles.

## Why hosts need a redundant gateway

:::facts
- A **first hop redundancy protocol (FHRP)** lets multiple routers provide one virtual default gateway.
- In ordinary IPv4 HSRP, hosts use the **virtual IP**, which resolves to the group's **virtual MAC**.
- HSRP roles are **Active** and **Standby**. Cisco VRRP output commonly says **Master** and **Backup**; the current VRRP standard calls the forwarding role **Active**.
- HSRP's normal IOS defaults are priority **100**, Hello **3 seconds**, hold **10 seconds**, and **preemption disabled**.
- VRRP's normal defaults are priority **100**, advertisements **1 second**, and **preemption enabled** for non-owner routers.
:::

Picture VLAN 10 with two routers: R1 at `192.168.10.2` and R2 at `192.168.10.3`. Suppose PC-A's gateway is `192.168.10.2` and R1 fails. PC-A keeps sending ARP requests for `.2` and nobody answers. R2 is healthy, but PC-A has no reason to use it.

An FHRP gives the hosts a gateway address that no single router owns. R1 and R2 join a group that shares a **virtual IP** (often shortened to VIP), here `192.168.10.1`, and a matching **virtual MAC**. PC-A uses `192.168.10.1` as its gateway. One router at a time answers ARP for that address and forwards the frames sent to the virtual MAC. If it fails, the other takes over the same IP and MAC, and PC-A notices only a few lost packets.

```diagram
{ "type": "topology", "title": "Fig 23.1 — One host gateway, two forwarding candidates", "caption": "The PC uses the virtual address .1; each router keeps its own .2 or .3 address and needs a working upstream path.", "nodes": [
{ "id": "PC", "kind": "pc", "label": "PC-A", "sub": "192.168.10.10/24, GW .1", "x": 1, "y": 3 },
{ "id": "SW", "kind": "switch", "label": "SW1", "sub": "VLAN 10", "x": 4, "y": 3 },
{ "id": "R1", "kind": "router", "label": "R1", "sub": ".2, Active", "x": 8, "y": 1 },
{ "id": "R2", "kind": "router", "label": "R2", "sub": ".3, Standby", "x": 8, "y": 5 },
{ "id": "R3", "kind": "router", "label": "R3", "sub": "Remote network", "x": 11.5, "y": 3 }
], "links": [
{ "from": "PC", "to": "SW", "label": "gateway .1" },
{ "from": "SW", "to": "R1", "label": "virtual MAC" },
{ "from": "SW", "to": "R2" },
{ "from": "R1", "to": "R3" },
{ "from": "R2", "to": "R3" }
], "trace": { "flows": [
{ "path": ["PC", "SW", "R1", "R3"], "label": "PC-A pings 203.0.113.10", "tags": { "PC": "IP dst 203.0.113.10 · MAC virtual", "SW": "dst virtual MAC → R1", "R1": "Active · ordinary routing decision" } }
] } }
```

The virtual IP is only a next hop. When PC-A pings `203.0.113.10`, the packet's destination IP stays `203.0.113.10`. Only the first Ethernet frame is addressed to the virtual MAC, and the router that receives it routes the packet like any other.

Follow the first packet step by step, using the ARP process from Chapter 7:

1. PC-A compares `203.0.113.10` with its own subnet, `192.168.10.0/24`, and finds it off-subnet, so the packet goes to the default gateway `192.168.10.1`.
2. PC-A has no MAC for `192.168.10.1`, so it broadcasts an ARP request. Both routers receive it.
3. Only the forwarding router replies. In an HSRP group 1 that is R1, and its reply says `192.168.10.1 is at 0000.0c07.ac01`, the group's virtual MAC, not R1's own burned-in MAC. R2 stays silent.
4. PC-A builds the frame: destination MAC `0000.0c07.ac01`, destination IP `203.0.113.10`. SW1 learned the virtual MAC on R1's port from R1's Hellos, so it forwards the frame to R1.
5. R1 accepts frames for the virtual MAC as if they were for its own, routes the packet and rewrites the Layer 2 header for the next link, as every router does.

Because the hosts cache a MAC that no single router owns, a failover needs no change on any host. The next router to forward simply starts using the same virtual MAC.

Why not solve the problem on the hosts? A host stores one default gateway, whether it was typed in or received from DHCP (Chapter 24), and it runs no routing protocol to learn a second one. Changing hundreds of hosts after every router failure is not an option. An FHRP fixes the problem once, on the two routers, and the hosts never know.

An FHRP protects only the host's first hop. It does not copy routes between routers: R1 and R2 each need their own route to the destination, and the far end needs a route back through whichever router is forwarding. SW1 is still a single point of failure in this small topology.

CCNA v1.1 asks you to describe the purpose, functions and concepts of FHRPs. CCNA v2.0 asks you to interpret the operational status of HSRP and VRRP. The configuration is here because building a group is the quickest way to understand its output; you do not need to memorize every optional command.

**Try it.** Use Fig 23.1. (a) Which address is PC-A's default gateway, and which router owns it? (b) PC-A sends an ARP request for `192.168.10.1`. Which routers receive it, which one replies, and with which MAC address? (c) PC-A pings `203.0.113.10`. What are the destination IP address and the destination MAC address of the frame that PC-A sends? (d) R1 fails and R2 takes over. What has to change on PC-A? (e) How does SW1 know which port leads to the virtual MAC address? (f) R2 takes over, but R2 has no route to `203.0.113.0/24`. Does the FHRP repair that? (g) Why is the problem not solved on the hosts? (h) Give HSRP's defaults for priority, Hello time, hold time and preemption. How does VRRP's preemption default differ?

:::solution
(a) `192.168.10.1`, the virtual IP. No single router owns it. R1 and R2 share it, and one of them at a time answers for it.

(b) Both routers receive it. Only the forwarding router, R1, replies, and it gives the virtual MAC `0000.0c07.ac01`, not its own.

(c) The destination IP address is `203.0.113.10`. The destination MAC address is the virtual MAC, `0000.0c07.ac01`. The virtual IP is only a next hop and is not in the packet.

(d) Nothing. R2 starts using the same virtual IP and virtual MAC, and PC-A loses a few packets.

(e) SW1 learned the virtual MAC on R1's port from the Hellos that R1 sends.

(f) No. An FHRP protects only the host's first hop and does not copy routes. Each router needs its own route to the destination, and the far end needs a route back.

(g) A host stores one default gateway and runs no routing protocol to learn another. Changing hundreds of hosts after every router failure is not practical.

(h) Priority 100, Hello 3 seconds, hold 10 seconds, preemption disabled. In VRRP, preemption is enabled by default.
:::

## HSRP groups and role selection

**Hot Standby Router Protocol (HSRP)** is Cisco's own FHRP. Routers that share a virtual gateway are configured with the same **group** number on their LAN interfaces. In each group one router is **Active**: it answers ARP for the virtual IP and forwards the hosts' traffic. One router is **Standby**: it listens for the Active router's Hello messages and takes over if they stop. Any further routers in the group wait and listen. The Standby is still a working router; it just does not answer for the virtual address.

HSRP chooses the Active router by **priority**, a number from 0 to 255 with a default of 100. The highest priority wins. If priorities tie, the highest interface IP address wins. With R1 at priority 110 and R2 at the default 100, R1 becomes Active. With both at 100, R2 wins because `192.168.10.3` is higher than `192.168.10.2`.

That election runs only when the group has no Active router. A router that is already Active stays Active until it fails, even if a router with a higher priority joins later. To let the higher-priority router take the role from a healthy Active router you must enable **preemption**, which is off by default. Preemption needs a strictly higher priority: an equal-priority router with a higher IP address does not preempt.

**Worked election 1: both routers start together.** R1 (`192.168.10.2`) has `standby 1 priority 110`, and R2 (`192.168.10.3`) keeps the default 100. Both interfaces come up at the same moment, so the group has no Active router and a true election runs. Compare priorities first: 110 beats 100, so R1 becomes Active and R2 Standby. The IP addresses are never consulted. Now remove R1's priority command so both are at 100. The priorities tie, so the higher interface address decides: `.3` beats `.2`, and R2 becomes Active. Notice that the router with the "first" address does not win; the higher one does.

**Worked election 2: the routers start at different times.** Same priorities, R1 110 and R2 100, both with `standby 1 preempt`. This time R1 is powered off for maintenance when R2 boots.

1. R2 comes up alone. It hears no Hellos, and after the hold time it becomes Active at priority 100. The group has one router, so there is no Standby.
2. R1 boots. It hears R2's Hellos and learns that the group already has an Active router. Without preemption, R1 would settle as Standby, because no election runs while an Active router exists.
3. R1 has preempt and 110 is strictly higher than 100, so R1 sends a Coup, R2 answers with a Resign, and R1 becomes Active. R2 moves to Standby.
4. Later R1's priority drops to 90, the tracking case later in this chapter. R2's 100 is now strictly higher, and R2 also has preempt, so R2 takes the role. Had R2 lacked preempt, R1 would stay Active at 90.

The rule behind every step: an election runs only when there is no Active router, and preemption is the only way a healthy Active router loses the role.

**Try it.** R1 and R2 both run the default priority 100, and both have preempt. R1 is Active because R2 was off. R2 boots. Which router is Active a minute later?

:::solution
R1 stays Active. R2's higher address only breaks a tie during an election, and no election runs while R1 is Active. Preemption needs a strictly higher priority, and 100 is not higher than 100. This is the case people get wrong most often: they apply the tie-breaker to a running group.
:::

HSRP has two versions. Version 1 is the default. The two do not interoperate, so every router in a group must run the same one.

| IPv4 HSRP property | Version 1 | Version 2 |
|---|---|---|
| Group range | 0–255 | 0–4095 |
| Hello multicast | `224.0.0.2` | `224.0.0.102` |
| Transport | UDP 1985 | UDP 1985 |
| Default virtual MAC form | `0000.0c07.acXX` | `0000.0c9f.fXXX` |
| Version selection on IOS interface | `standby version 1` | `standby version 2` |

The X digits are the group number in hexadecimal. Group 10 in HSRPv1 uses `0000.0c07.ac0a`, because decimal 10 is hex 0a; group 20 would end in `14`. Group 1 in HSRPv2 uses `0000.0c9f.f001`. A virtual MAC in `show standby` or in a switch's MAC address table therefore tells you the HSRP version and the group. It does not tell you which router is Active.

Practice both directions. HSRPv1 group 100: 100 is hex 64, so the MAC is `0000.0c07.ac64`. HSRPv2 group 300: 300 is hex 12c, three digits after the `f`, so the MAC is `0000.0c9f.f12c`. Reading backwards, `0000.0c07.ac1e` has the v1 prefix and ends in hex 1e, decimal 30: HSRPv1 group 30. Version 1 has only two hex digits for the group, which is why its range stops at 255. HSRP for IPv6 runs only as version 2 and uses its own MAC range, `0005.73a0.0XXX`, and multicast `ff02::66`; you need to recognize it, not configure it.

Routers in a group must agree on the version, the group number and the virtual IP. The virtual IP must be an unused address in the LAN subnet, different from every router's real address. The group number does not have to equal the VLAN number, although matching them makes output easier to read.

Because every VLAN has its own group, two routers can share the work. Give R1 priority 110 and R2 90 for VLAN 10, reverse the values for VLAN 20, and enable preemption. R1 is then Active for VLAN 10 and R2 for VLAN 20. Each group still has exactly one Active router.

## HSRP states and failure detection

`show standby` reports one of six states, listed here from start-up to forwarding:

| State | What the router is doing |
|---|---|
| **Initial** | HSRP is not running yet, for example because the interface has just come up or is down |
| **Learn** | It does not know the virtual IP and is waiting to hear it from the Active router |
| **Listen** | It knows the virtual IP but is neither Active nor Standby |
| **Speak** | It sends Hellos and takes part in the election |
| **Standby** | It is next in line and monitors the Active router |
| **Active** | It forwards traffic sent to the virtual MAC |

Watch R2 move through the states when its LAN interface comes up while R1 is already Active. R2 starts in **Initial**. Its virtual IP is configured, so it skips Learn and goes to **Listen**, where it hears R1's Hellos and learns that the Active role is taken and the Standby role is free. It moves to **Speak** and sends its own Hellos to compete for Standby. No other router contends, so R2 becomes **Standby** and stays there. A router configured with only `standby 1 ip`, with no address, would sit in Learn until a Hello from R1 told it the virtual IP. In a group of three or more, the routers that lose both elections settle in Listen.

A healthy two-router group settles with one router Active and the other Standby. A router stuck in Initial usually has an interface down, and two routers that are both Active cannot hear each other.

Routers in Speak, Standby and Active send **Hello** messages, every 3 seconds by default. Two other messages exist. **Coup** is sent by a router that is preempting. **Resign** is sent by an Active router that is giving up the role, either because it is being preempted or because its interface is being shut down.

The Standby router restarts a **hold timer**, 10 seconds by default, every time it hears a Hello from the Active router. If the Active router dies silently, the timer runs out and the Standby becomes Active. For example, R2 hears a Hello at second 0 and R1 loses power at second 2: R2 takes over at second 10, eight seconds after the failure. With default timers a silent failure therefore costs about 7 to 10 seconds. A Resign is faster, because the Standby does not wait for the timer.

When R2 takes over, it sends a **gratuitous ARP**: an unsolicited ARP reply, sourced from the virtual MAC, announcing that `192.168.10.1` is at that MAC. Hosts already hold exactly that mapping. The frame matters to the switch: SW1 sees the virtual MAC arrive on R2's port and updates its MAC address table, so frames for the gateway now go to R2.

:::trap The gateway can be stable while the switch table changes
After a failover the virtual IP and virtual MAC are the same as before. What changes is the switch port that leads to that MAC. Do not confuse the switch's MAC-to-port table with the host's IP-to-MAC ARP cache.
:::

**Try it.** The timers are at their defaults. (a) R2 hears a Hello from R1 at second 0, and R1 loses power at second 1. When does R2 become Active, and for how long were the hosts without a gateway? (b) After that failover, does PC-A's ARP entry for `192.168.10.1` have to change? What does change? (c) Which HSRP states send Hellos? (d) `show standby` reports `Initial` on one router. What is the usual cause? (e) Both routers report `Active`. What does that tell you?

:::solution
(a) At second 10. The hold timer restarted at the last Hello and runs for 10 seconds, so the hosts had no gateway for about 9 seconds.

(b) No. The virtual IP and the virtual MAC are the same as before. R2's gratuitous ARP makes SW1 move the virtual MAC to R2's port in its MAC address table.

(c) Speak, Standby and Active.

(d) Its interface is down, so HSRP is not running on it.

(e) The two routers do not hear each other's Hellos. Look at the VLAN, the HSRP version and the group number, not at the priorities.
:::

## Priority, preemption, and tracking

Each router keeps its own real address, and both name the same virtual IP:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 192.168.10.2 255.255.255.0
R1(config-if)# standby 1 ip 192.168.10.1
R1(config-if)# standby 1 priority 110
R1(config-if)# standby 1 preempt
R1(config-if)# no shutdown
R1(config-if)# end
```

R2 uses real address `192.168.10.3`, the same group and virtual IP, the default priority of 100, and `standby 1 preempt`. R1's 110 makes it the Active router.

Failure takeover and preemption are different events. If R1 fails, R2 becomes Active with or without preempt, because the group has no Active router. Preempt matters when R1 comes back: with `standby 1 preempt`, R1 sends a Coup and takes the role back. Without it, R2 stays Active and R1 waits in Standby despite its higher priority.

Now consider a failure that HSRP cannot see. R1's uplink Gi0/1 goes down, but its LAN interface is fine, so R1 keeps sending Hellos and stays Active. PC-A's packets still arrive at R1, and R1 has nowhere to send them. **Tracking** ties R1's priority to the state of the uplink: while the tracked interface is down, R1 subtracts a **decrement** from its priority. The default decrement is 10.

```ios R1
R1# configure terminal
R1(config)# track 1 interface gigabitethernet0/1 line-protocol
R1(config-track)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# standby 1 track 1 decrement 20
R1(config-if)# end
```

When Gi0/1 goes down, R1's priority becomes **110 − 20 = 90**. R2's 100 is now higher, and because R2 has preempt it takes over. Two things have to be true for this to work:

- The decrement must take R1 below R2. The default 10 would leave R1 at 100, and a tie does not trigger preemption.
- R2 must have preempt, because it is taking the role from a router that is still alive on the LAN.

When the uplink returns, R1 goes back to 110 and, with its own preempt, becomes Active again.

The older one-line form `standby 1 track gigabitethernet0/1 20` tracks the interface directly without a track object. Either way, tracking watches only that local interface. If a link further upstream fails while Gi0/1 stays up, R1's priority does not change.

Two optional commands appear in real configurations. `standby 1 preempt delay minimum 60` makes a recovering router wait 60 seconds before it preempts, so its routing table can fill first. `standby 1 timers 1 3` shortens Hello and hold to 1 and 3 seconds for faster failover.

**Try it.** R1 has priority 110, preempt, and `standby 1 track 1 decrement 20` on its uplink. R2 has priority 100. Say which router is Active after each event, taken separately. (a) R1's uplink fails, and R2 has preempt. (b) R1's uplink fails, and R2 has no preempt. (c) R1's uplink fails, R2 has preempt, and the decrement was left at the default 10. (d) R1 loses power, and R2 has no preempt. (e) After (d), R1 comes back, and this time R1 has no preempt either.

:::solution
(a) R2. R1 drops to 90, R2's 100 is higher, and R2 may take the role from a live router because it has preempt.

(b) R1, at priority 90. Without preempt R2 cannot take the role from a router that is still sending Hellos, so the hosts' traffic arrives at a router with no uplink.

(c) R1. It drops to 100, which only ties with R2, and a tie does not trigger preemption.

(d) R2. The group has no Active router at all, so the Standby takes over. Preempt is not needed for that.

(e) R2 stays Active and R1 waits in Standby, in spite of its 110. Without preempt a recovering router does not take the role back.
:::

## VRRP for IPv4 and IPv6

**Virtual Router Redundancy Protocol (VRRP)** does the same job as HSRP but is an open standard, so routers from different vendors can share a gateway. A group still shares a virtual IP and a virtual MAC, one router forwards, and the others wait. The names and the defaults differ.

| | HSRP | VRRP |
|---|---|---|
| Origin | Cisco proprietary | Open standard |
| Roles | Active, Standby | Master, Backup |
| Preemption | Off by default | On by default |
| Default timers | Hello 3 s, hold 10 s | Advertisement 1 s |
| IPv4 messages | UDP 1985 to `224.0.0.2` (v1) or `224.0.0.102` (v2) | IP protocol 112 to `224.0.0.18` |
| IPv4 virtual MAC | `0000.0c07.acXX` (v1), `0000.0c9f.fXXX` (v2) | `0000.5e00.01XX` |
| Virtual IP equal to a router's real address | Not allowed | Allowed |

VRRPv2 supports IPv4 only. VRRPv3 supports IPv4 and IPv6; RFC 9568 is the current v3 specification and replaces RFC 5798. It renames the Master role **Active**, but most Cisco output still says **Master**.

VRRP messages are called advertisements, and only the Master sends them. They travel directly in IP as protocol number **112**, not in UDP. For IPv6 the destination is `ff02::12` and the virtual MAC is `0000.5e00.02XX`. XX is the group number in hexadecimal, which VRRP calls the virtual router identifier (VRID, 1–255): IPv4 group 10 uses `0000.5e00.010a`. An IPv4 group and an IPv6 group are separate instances even when they share a number, so R1 can be Master for one and Backup for the other. In an IPv6 group the virtual address is link-local, and hosts find its MAC with Neighbor Discovery, not ARP.

Priority works as in HSRP: higher wins, the default is 100, and you can configure 1–254. Two values are special. Priority **255** belongs to the **address owner**, the router whose real interface address is the virtual IP. VRRP allows that design and HSRP does not. The owner always becomes Master while it is up. Priority **0** is sent by a Master that is giving up the role, so that a Backup takes over at once. Because preemption is on by default, a returning higher-priority router takes the Master role back with no extra configuration, the opposite of HSRP.

A Backup declares the Master dead after the **master down interval**: three advertisement intervals plus a skew time of (256 − priority) / 256 seconds. With 1-second advertisements and priority 100 that is 3 + 156/256, about **3.6 seconds**. The skew is shorter for a higher priority, so the best Backup times out first.

You only need to recognize VRRP configuration. Classic IOS creates an IPv4 group with the interface command `vrrp 1 ip 192.168.10.1`. IOS XE with VRRPv3 uses `vrrp 1 address-family ipv4` under the interface and sets the virtual address inside that group.

One more FHRP exists. **Gateway Load Balancing Protocol (GLBP)** is Cisco proprietary and lets several routers forward for one group at the same time. HSRP and VRRP leave the Standby or Backup router idle for that group; you can only share the work by building a second group, as in the VLAN 10 and VLAN 20 example above. GLBP shares the load inside one group. One router is elected **Active Virtual Gateway (AVG)**. It gives each router in the group, up to four, its own virtual MAC, which makes each one an **Active Virtual Forwarder (AVF)**. The hosts all use the same virtual IP, but the AVG answers their ARP requests with different virtual MACs in turn, round-robin by default. PC-A might get R1's virtual MAC and the next host R2's, so both routers forward at once. If an AVF fails, another takes over its virtual MAC, just as an HSRP Standby takes over the Active router's.

Side by side, at the depth the exam expects:

| | HSRP | VRRP | GLBP |
|---|---|---|---|
| Origin | Cisco | Open standard | Cisco |
| Routers forwarding per group | One (Active) | One (Master) | Up to four (AVFs) |
| Other roles | Standby, then Listen | Backup | AVG assigns the virtual MACs |
| Load sharing | Across groups only | Across groups only | Inside one group |
| IPv4 virtual MAC | `0000.0c07.acXX` (v1), `0000.0c9f.fXXX` (v2) | `0000.5e00.01XX` | `0007.b400.XXYY`, one per AVF |
| Default preemption | Off | On | Off for the AVG role |

For the exam, if a question asks which FHRP is an open standard, the answer is VRRP. If it asks which one load-balances within a single group, the answer is GLBP.

**Try it.** (a) Routers from two vendors must share one gateway address. Which protocol? (b) Give the IPv4 virtual MAC address of VRRP group 10, and of HSRP version 1 group 10. (c) A VRRP Backup has priority 100 and hears 1-second advertisements. How long does it wait before taking over? And at priority 200? (d) A VRRP router's own interface address is the virtual IP. What is its priority, and what is it called? (e) A higher-priority router recovers. By default, does it take the role back in HSRP? In VRRP?

:::solution
(a) VRRP, the open standard. HSRP and GLBP are Cisco protocols.

(b) Group 10 is `0a` in hexadecimal: `0000.5e00.010a` for VRRP and `0000.0c07.ac0a` for HSRP version 1.

(c) Three advertisement intervals plus the skew: `3 + (256 − 100) ÷ 256`, about 3.6 seconds. At priority 200 the skew is `56 ÷ 256`, so about 3.2 seconds. The higher priority times out first.

(d) 255. It is the address owner and is always Master while it is up.

(e) HSRP: no, preemption is off by default. VRRP: yes, preemption is on by default.
:::

## Reading the output

Three outputs carry almost everything you are asked to interpret. These excerpts were written for this lesson; spacing and wording vary by IOS release.

```output R2# show standby brief
                     P indicates configured to preempt.
Interface   Grp  Pri P State   Active          Standby         Virtual IP
Gi0/0       1    100 P Standby 192.168.10.2    local           192.168.10.1  ← R2 is standby; .1 is the host gateway
```

Read it left to right. `P` means preempt is configured, not that a preemption has happened. State is this router's own role. The Active and Standby columns give each role's real address, or `local` for the router you are on. So R2 is Standby, R1 at `192.168.10.2` is Active, and hosts should use `192.168.10.1`. `unknown` in either column means this router hears no peer in that role, which is a fault in a group of two.

The same command on R1 shows the mirror image. Both routers should agree on who holds each role.

```output R1# show standby brief
                     P indicates configured to preempt.
Interface   Grp  Pri P State   Active          Standby         Virtual IP
Gi0/0       1    110 P Active  local           192.168.10.3    192.168.10.1  ← R1 forwards; R2 at .3 is next in line
```

`show standby` without `brief` gives the full record for each group. Here it is on R1 in the healthy baseline, with tracking configured:

```output R1# show standby — healthy
GigabitEthernet0/0 - Group 1
  State is Active                                         ← this router's role
    2 state changes, last state change 00:12:41           ← a rising count means the roles are flapping
  Virtual IP address is 192.168.10.1                      ← the hosts' default gateway
  Active virtual MAC address is 0000.0c07.ac01            ← v1, group 1
    Local virtual MAC address is 0000.0c07.ac01 (v1 default)
  Hello time 3 sec, hold time 10 sec                      ← must match on both routers
    Next hello sent in 1.296 secs
  Preemption enabled                                      ← "disabled" means it will not take the role back
  Active router is local
  Standby router is 192.168.10.3, priority 100 (expires in 9.808 sec)  ← hold timer for R2's Hellos
  Priority 110 (configured 110)                           ← effective priority, then configured
    Track object 1 state Up decrement 20
  Group name is "hsrp-Gi0/0-1" (default)
```

Read it top to bottom as four blocks. **Identity**: the interface and group, then the state and how often it has changed. A small count after a boot is normal; a count that grows every few minutes means the routers keep swapping roles. **Gateway**: the virtual IP and virtual MAC that the hosts use. The MAC prefix tells you the version, and the last digits the group. **Timers and preemption**: Hello and hold times, when the next Hello leaves, and whether this router will take the role back. **Peers and priority**: who holds each role, by real address or `local`. The `expires in` countdown restarts at 10 seconds whenever a Hello arrives from R2, so it should never fall far. The priority line gives the value in use first and the configured value in brackets; they differ only while a tracked object is down. The group name is a default label and needs no attention.

```output R1# show standby — after tracked uplink failure
GigabitEthernet0/0 - Group 1
  State is Standby
  Virtual IP address is 192.168.10.1
  Hello time 3 sec, hold time 10 sec
  Preemption enabled
  Active router is 192.168.10.3
  Standby router is local
  Priority 90 (configured 110)  ← tracking changed effective priority
    Track object 1 state Down decrement 20
```

`Priority 90 (configured 110)` shows tracking at work: the configuration says 110 and the election is using 90. The line beneath names the cause. The repair is to restore the uplink, not to raise the priority.

```output R2# show vrrp — IPv4 excerpt
GigabitEthernet0/0 - Group 1
  State is Backup
  Virtual IP address is 192.168.10.1
  Virtual MAC address is 0000.5e00.0101
  Advertisement interval is 1.000 sec
  Preemption enabled
  Priority is 100
  Master Router is 192.168.10.2, priority is 110
  Master Down interval is 3.609 sec  ← backup's failure-detection interval
```

R2 is Backup at priority 100, and the Master is `192.168.10.2` at priority 110. The virtual MAC ends in `01`, so this is IPv4 group 1. `show vrrp brief` condenses the same facts into one line per group. IOS XE VRRPv3 groups its output by address family: a heading such as `Group 1 - Address-Family IPv6` goes with a link-local virtual address and a `0000.5e00.02XX` MAC.

**Try it.** Use the outputs above. (a) In R2's `show standby brief`, what does the `P` mean, and which router is forwarding for the hosts? (b) On R1 the Standby column shows `unknown`. What does that tell you in a group of two? (c) R1's `show standby` shows `Priority 90 (configured 110)`. Which number is the election using, why do the two differ, and what is the repair? (d) The virtual MAC is `0000.0c07.ac01`. Which HSRP version and group is that? (e) `47 state changes, last state change 00:00:52` appears on a router that started yesterday. What does it suggest? (f) In R2's `show vrrp`, which router is the Master, and how long does R2 wait before it takes over?

:::solution
(a) Preempt is configured on R2. It does not mean that a preemption has happened. R1, at `192.168.10.2`, is Active and forwards for the hosts.

(b) R1 hears no router in the Standby role, so nothing is ready to take over. In a group of two that is a fault.

(c) 90. A tracked object is down, which takes the decrement of 20 off the configured 110. Restore the uplink; do not raise the priority.

(d) HSRP version 1, group 1.

(e) The routers keep swapping roles. A small count after a start is normal; one that keeps growing is not.

(f) `192.168.10.2`, at priority 110. R2 waits for the Master Down interval, 3.609 seconds.
:::

## Interpreting status and troubleshooting

Always compare both routers. Each common symptom points to a short list of causes.

| Symptom | Likely cause | What to check |
|---|---|---|
| Both routers Active, each with Standby `unknown` | The routers do not hear each other's Hellos | Same VLAN, same HSRP version, same group number |
| Higher-priority router stays Standby after it recovers | Preempt is not configured on it | The `P` flag or the `Preemption` line |
| Uplink failed but the roles did not change | No tracking, a decrement that is too small, or no preempt on the peer | The priority and track lines, and the peer's `P` flag |
| Roles are correct but a host cannot reach a remote network | The host's gateway is not the virtual IP, or a route is missing | The host's gateway, the Active router's route, and the return route |
| Hosts lose the gateway only when R1 fails | Hosts use R1's real address `.2` as their gateway | `ipconfig` on a host; the DHCP pool's `default-router` |
| The two routers show different virtual IPs for one group | The two routers were given different virtual IPs | The `Virtual IP address` line on both |
| State change count keeps rising | Hellos are being lost intermittently, so the hold timer expires and the roles flap | The LAN link and switch ports between the routers |

Raising a priority cannot fix two Active routers, because they are not hearing each other at all. A version mismatch is easy to spot: one router shows a `0000.0c07.acXX` virtual MAC and the other `0000.0c9f.fXXX` for the same virtual IP. If the MACs match, look for whatever stops the Hellos, such as a port in the wrong VLAN.

Finish every check with a ping from the host to a real remote destination. A reply from the virtual IP proves only that some router answers for it on the LAN.

You can now explain why the virtual gateway exists, predict every election and failover in a two-router group, and read the status of HSRP and VRRP. The exam points below are the ones to have ready without notes.

**Try it.** Name the likely cause and the check. (a) Both routers say Active, and each shows Standby `unknown`. Would a higher priority on one of them fix it? (b) R1 has the higher priority. It fails, recovers, and stays Standby. (c) For one group, the two routers show different virtual IP addresses. (d) The roles are correct, and a host can ping the virtual IP but cannot reach a remote network. What has the ping proved, and what do you check? (e) Hosts lose their gateway only when R1 fails. (f) For one virtual IP, one router shows the virtual MAC `0000.0c07.ac0a` and the other shows `0000.0c9f.f00a`. (g) The state change count keeps rising.

:::solution
(a) The routers do not hear each other's Hellos. Check that both are in the same VLAN and use the same HSRP version and group number. A higher priority fixes nothing, because the routers are not hearing each other at all.

(b) Preempt is not configured on R1. Check for the `P` flag or the `Preemption` line.

(c) The two routers were configured with different virtual IPs. Compare the `Virtual IP address` line on both.

(d) Only that some router answers for the virtual IP on the LAN. Check that the host's gateway is the virtual IP, then the Active router's route to the destination and the return route.

(e) The hosts use R1's real address as their gateway. Check `ipconfig` on a host and the `default-router` of the DHCP pool.

(f) A version mismatch: the first is an HSRP version 1 address and the second a version 2 address. Compare the version on both routers, and set them to the same one.

(g) Hellos are being lost now and then, so the hold timer expires and the roles flap. Check the LAN link and the switch ports between the routers.
:::

## Exam focus

For v1.1, be ready to explain why a host needs a virtual gateway and how an FHRP provides one. For v2.0, be ready to read HSRP and VRRP status output and say which router forwards, why, and what will happen next. Know these points without looking them up:

- Hosts use the virtual IP as their gateway. Its virtual MAC moves between routers.
- HSRP: Cisco proprietary, Active and Standby, priority 100, highest priority then highest IP wins, preemption off, Hello 3 seconds and hold 10.
- HSRPv1 and HSRPv2 differ in group range, multicast address and virtual MAC, and do not interoperate.
- VRRP: open standard, Master and Backup, priority 100 (owner 255), preemption on, advertisements every second as IP protocol 112.
- A failed router is replaced without preemption. Taking the role from a healthy router requires it.
- Tracking lowers a priority, by 10 unless you set a decrement. Roles change only if the peer is then higher and can preempt.
- GLBP: Cisco proprietary, one AVG and up to four AVFs, load sharing inside one group.
- An Active or Master state describes the first hop only.
