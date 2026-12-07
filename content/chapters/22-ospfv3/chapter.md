---
id: ospfv3
number: 22
title: OSPFv3
subtitle: Configure IPv6 routing with link-local neighbors, explicit router IDs, and verifiable paths.
part: routing
domain: routing
minutes: { lesson: 110, lab: 55 }
summary: Apply single-area OSPF to IPv6. Separate router IDs from IPv6 next hops, configure both supported IOS syntax families, interpret broadcast and point-to-point neighbors, and prove remote prefixes work.
objectives:
  v1: []
  v2: ["3.3", "3.3.a", "3.3.b", "3.3.c", "3.3.d"]
prereqs: [ospfv2, ipv6-addressing, static-routing-ipv6]
sectionIds:
  OSPF for IPv6: why-ospf-needed-a-new-version
  What changes from OSPFv2: what-changed-and-what-stayed
  Broadcast and point-to-point operation: network-types-point-to-point-and-broadcast
  Router ID and neighbor requirements: router-id-and-neighbour-requirements
sources:
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "RFC 5340: OSPF for IPv6", url: "https://www.rfc-editor.org/rfc/rfc5340.html" }
  - { title: "RFC 5838: OSPFv3 address families", url: "https://www.rfc-editor.org/info/rfc5838" }
  - { title: "Cisco IOS: IPv6 Routing with OSPFv3", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_ospf/configuration/15-mt/iro-15-mt-book/ip6-route-ospfv3.html" }
  - { title: "Cisco IOS XE 17: IPv6 Routing with OSPFv3", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_ip6-route-ospfv3-xe.html" }
  - { title: "Cisco: Implementing OSPFv3 and interface configuration", url: "https://www.cisco.com/en/US/docs/ios-xml/ios/ipv6/configuration/15-0sy/ip6-ospf.html" }
  - { title: "Cisco: IPv6 command reference, show ipv6 ospf", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipv6/command/ipv6-cr-book/ipv6-s4.html" }
  - { title: "Cisco: OSPF MTU and LSA packing", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/116119-technote-ospf-mtu-00.html" }
---
In Chapter 20 you typed a static IPv6 route on R1 for the remote LAN and another on the far router for the reply. Add a third router, a second path or a link that fails overnight, and somebody has to retype routes by hand. Chapter 21 fixed this for IPv4 with OSPFv2: routers find their neighbors, share a map of the area and calculate the routes themselves. Your IPv6 network needs the same service.

**OSPFv3** is OSPF for IPv6. Most of Chapter 21 carries over unchanged, so this chapter concentrates on what is different: how you switch it on, why neighbors and next hops are link-local addresses, and why a router with no IPv4 address still needs an IPv4-style router ID. By the end you will be able to configure single-area OSPFv3 on three routers, predict the DR and BDR, calculate a route's cost and trace a missing prefix to its cause.

## OSPF for IPv6

:::facts
- OSPFv3 for IPv6 uses IPv6 **Next Header 89**, without TCP or UDP.
- On ordinary links, OSPFv3 packets use a **link-local source address**. Hellos use **ff02::5**; **ff02::6** identifies the DR/BDR group.
- Router IDs remain **32-bit dotted-decimal identifiers**, even on IPv6-only routers.
- IOS defaults for the broadcast and point-to-point network types studied here are Hello **10 seconds**, dead **40 seconds**, interface priority **1**, and OSPF administrative distance **110**.
- OSPFv3 is enabled on each interface with `ipv6 ospf PROCESS area AREA`. It has no `network` statement, and the router needs `ipv6 unicast-routing`.
- Chapter 22 directly supports v2.0. OSPFv3 is additional practice for the v1.1 track.
:::

OSPFv3 does the same four jobs as OSPFv2: it discovers neighbors with Hellos, synchronizes a link-state database, runs the shortest-path calculation and installs the best routes. The neighbor states, the DR and BDR, the cost metric, areas and administrative distance 110 are unchanged. You are learning new addresses and new commands, not a new algorithm.

The chapter uses one IPv6-only branch. PC-A is on R1's LAN `2001:db8:10::/64` and PC-B is on R3's LAN `2001:db8:30::/64`. R1, R2 and R3 share an Ethernet segment, and R1 and R3 also have a direct link. Each router needs a route to the other LAN, and both should move to the other link if one fails.

OSPFv2 and OSPFv3 are separate protocols with separate neighbor tables and databases. A dual-stack router runs both, OSPFv2 for IPv4 and OSPFv3 for IPv6, and a Full OSPFv2 neighbor tells you nothing about IPv6.

OSPFv3 advertises only what IPv6 already has, so check the Chapter 19 basics first: interfaces up and addressed, hosts with a /64 address and a gateway, and `ipv6 unicast-routing` configured. Without that global command the router does not forward IPv6, and IOS refuses the OSPFv3 commands.

## What changes from OSPFv2

The biggest change is where OSPF runs. OSPFv2 runs on an IPv4 subnet: two routers become neighbors only when their addresses share a subnet and mask. OSPFv3 runs on a **link**. Routers on the same link talk from their link-local addresses, so the adjacency does not depend on global prefixes.

| Feature | OSPFv2 for IPv4 | OSPFv3 for IPv6 |
|---|---|---|
| Enabled by | `network` statement, or `ip ospf` on the interface | `ipv6 ospf` on the interface only |
| Neighbor packet source on an ordinary link | IPv4 interface address | IPv6 link-local address |
| AllSPFRouters multicast | `224.0.0.5` | `ff02::5` |
| AllDRouters multicast | `224.0.0.6` | `ff02::6` |
| Router ID | 32-bit dotted decimal | 32-bit dotted decimal |
| Typical IOS route next hop | IPv4 address | Link-local IPv6 address plus interface |

**The two multicast groups do the same jobs as before.** IPv6 has no broadcast, so OSPFv3 reaches its neighbors with link-scope multicast, the `ff02::` addresses from Chapter 19 that never leave the link. Every OSPFv3 router listens on **ff02::5** (AllSPFRouters), and Hellos are sent there. On a broadcast segment only the DR and BDR also listen on **ff02::6** (AllDRouters). Follow one change on the shared segment: R3, a DROTHER, sends its link-state update to ff02::6, so only the DR and BDR receive it. The DR then refloods the update to ff02::5, so every router on the segment gets it. On a point-to-point link there is no DR, and everything goes to ff02::5. If you capture traffic, `ff02::5` and `ff02::6` in the destination field identify OSPFv3 at a glance, just as `224.0.0.5` and `224.0.0.6` did for OSPFv2.

**Next hops are link-local.** R1 hears R3's Hellos from a link-local source, so that is the address it installs as the next hop. Fig 22.1 shows the direct R1–R3 link, where R1's route reads `via FE80::13:3, GigabitEthernet0/1`. The interface is part of the next hop because `fe80::13:3` has meaning only on that link (Chapter 20). The packet is not readdressed: it keeps the destination `2001:db8:30::10` from end to end, and R1 uses the link-local address only to find R3's MAC address for the next frame.

```diagram
{ "type": "topology", "title": "Fig 22.1 — A global destination and a link-local next hop", "caption": "R1 forwards toward R3's link-local address on the transit link while the IPv6 destination stays PC-B.", "nodes": [
{ "id": "A", "kind": "pc", "label": "PC-A", "sub": "2001:db8:10::10", "x": 0.5, "y": 3 },
{ "id": "R1", "kind": "router", "label": "R1", "sub": "RID 1.1.1.1", "x": 4, "y": 3 },
{ "id": "R3", "kind": "router", "label": "R3", "sub": "RID 3.3.3.3", "x": 8, "y": 3 },
{ "id": "B", "kind": "pc", "label": "PC-B", "sub": "2001:db8:30::10", "x": 11.5, "y": 3 }
], "links": [
{ "from": "A", "to": "R1", "label": "LAN 10" },
{ "from": "R1", "to": "R3", "label": "FE80::13:1 / FE80::13:3" },
{ "from": "R3", "to": "B", "label": "LAN 30" }
],"trace":{"flows":[{"path":["A","R1","R3","B"],"label":"IPv6 to 2001:db8:30::10","tags":{"A":"Dst 2001:db8:30::10 (global)","R1":"Next hop FE80::13:3 (link-local)"}}]} }
```

A router-to-router link can therefore run OSPFv3 with link-local addresses alone. Only the client LANs need global prefixes.

What the next hop looks like depends on how the neighbor got its link-local address. This chapter sets short manual ones with `ipv6 address fe80::13:3 link-local`, so routes read `via FE80::13:3`. Without that command, IOS builds the link-local address with EUI-64 from the interface MAC address (Chapter 19), and the same route reads something like `via FE80::2CB:4AFF:FE6E:1201`. Both work. The manual form is easier to read and to match to a router. OSPFv3 never advertises link-local prefixes, only the global prefixes on each enabled interface, because a link-local address is useless beyond its own link.

**The Hello carries no subnet.** OSPFv2 neighbors must be in the same IPv4 subnet with the same mask. The Hello carries the sender's mask, and a mismatch blocks the adjacency. The OSPFv3 Hello has no mask or prefix. Two routers on one link with `2001:db8:1::1/64` and `2001:db8:2::2/64` still reach Full, so a Full neighbor no longer tells you that the global addressing on the link is right.

**Prefixes travel separately from topology.** OSPFv3's Router and Network LSAs describe only which routers connect to what. Two new LSAs carry the addresses: the Link LSA (type 8) and the Intra-Area-Prefix LSA (type 9). You do not need those numbers for single-area configuration, but the split explains a symptom you will meet in the lab: neighbors are Full and a LAN prefix is still missing, because its interface was never enabled for OSPFv3.

**Authentication moved out of OSPF.** OSPFv3 has no authentication fields in its header. It relies on IPsec, or on an authentication trailer added later. The exam's adjacency objective excludes authentication.

**Try it.** (a) To which address are OSPFv3 Hellos sent, and which routers listen on `ff02::6`? (b) Two routers on one link have `2001:db8:1::1/64` and `2001:db8:2::2/64`. Do they reach Full in OSPFv3? Would the same mismatch be accepted in OSPFv2? (c) What does the next hop of an OSPFv3 route look like, and why does it include an interface? (d) Can a router-to-router link run OSPFv3 with no global addresses on it? (e) How is an interface put into OSPFv3? Is there a `network` statement? (f) Which transport carries OSPFv3?

:::solution
(a) Hellos go to `ff02::5`, AllSPFRouters, where every OSPFv3 router listens. Only the DR and BDR listen on `ff02::6`.

(b) Yes. The OSPFv3 Hello carries no mask or prefix, and the routers talk from their link-local addresses. OSPFv2 would refuse the same mistake: its neighbors must share one IPv4 subnet and mask, and a Hello from an address outside the receiving interface's subnet is discarded.

(c) A link-local address with an interface, such as `via FE80::13:3, GigabitEthernet0/1`. The same link-local address can exist on several links, so the interface says which link.

(d) Yes. Link-local addresses are enough for the adjacency. Only the client LANs need global prefixes.

(e) With `ipv6 ospf PROCESS area AREA` on the interface itself. OSPFv3 has no `network` statement.

(f) None. OSPFv3 rides directly in IPv6 as Next Header 89, without TCP or UDP.
:::

## Router ID and neighbor requirements

The router ID is the one place IPv4 notation survives. OSPFv3 still names each router with a 32-bit number in dotted decimal, such as `1.1.1.1`. It is a name, not an address: nothing is sent to it and no interface has to hold it.

IOS picks the RID in the same order as OSPFv2:

1. the `router-id` command;
2. otherwise the highest IPv4 address on an up loopback;
3. otherwise the highest IPv4 address on another up interface.

On an IPv6-only router, steps 2 and 3 find nothing. The process cannot start and IOS logs `%OSPFv3-4-NORTRID: OSPFv3 process 10 could not pick a router-id, please configure manually`. So set the RID on every router. `router-id 2.2.2.2` is valid on a router with no IPv4 address, and an IPv6 address is never accepted in its place.

Keep three identifiers apart:

- The **process ID** in `ipv6 router ospf 10` is local to the router. R1 can use 10 while R2 uses 20.
- The **router ID** must be unique. Two neighbors with the same RID never form an adjacency.
- The **instance ID** travels in every OSPFv3 packet so that separate instances can share one link. It defaults to 0, and neighbors must use the same value.

Two routers on a link become OSPFv3 neighbors when all of these hold:

- both interfaces are up, have IPv6 enabled and are enabled for OSPFv3, and neither is passive;
- the area ID matches;
- the Hello and dead intervals match;
- the instance ID matches;
- the router IDs differ.

Process IDs, global prefixes and interface priorities do not have to match. OSPFv2's "same subnet and mask" requirement is gone, and the instance ID is new.

Two mismatches pass the Hello check and cause trouble later. Different IPv6 MTUs stall the neighbors in ExStart or Exchange. Different network types, one end broadcast and the other point-to-point, can reach Full while the routes across the link go missing.

**Try it.** R1 uses process 10, RID 1.1.1.1, area 0 and timers 10/40. R2 uses process 20, RID 2.2.2.2, area 0 and timers 10/40, and its global address is in a different /64. Do they become neighbors? Then R2's Hello interval is changed to 5: what happens?

:::solution
They become neighbors. The area and timers match and the router IDs differ; the process ID and the global prefix are not compared, because the Hellos travel between link-local addresses. After the change the Hello intervals are 10 and 5, each router ignores the other's Hellos, and the adjacency drops when the dead timers expire.
:::

:::trap A dotted-decimal RID is not an IPv4 next hop
In `show ipv6 ospf neighbor`, `2.2.2.2` identifies the neighboring OSPF router. It does not mean IPv4 routing is required or that an IPv6 packet is forwarded to that dotted-decimal address.
:::

## Broadcast and point-to-point operation

OSPFv3 treats Ethernet exactly as OSPFv2 does. An Ethernet interface is network type **broadcast** by default, so the routers on the segment elect a DR and a BDR. Every other router is a DROTHER: it becomes Full with the DR and BDR and stays 2-Way with other DROTHERs. A stable `2WAY/DROTHER` entry between two DROTHERs is healthy.

The election rules are the same too:

- The highest interface priority wins. The default is 1, the range is 0–255, and priority 0 means "never DR or BDR".
- A tie goes to the highest router ID. IPv6 addresses play no part.
- There is no preemption. A router that joins later with a better priority stays a DROTHER until a role is free.
- When the DR fails, the BDR becomes DR and a new BDR is elected.

Work through the lab's shared segment. R1 has priority 100, R2 has 50 and R3 has 0, each set with `ipv6 ospf priority`. In a fresh election R1 becomes DR and R2 becomes BDR. R3 is a DROTHER whatever its RID. If R1 fails, R2 is promoted to DR and the segment has no BDR, because R3 is not eligible. When R1 returns it becomes BDR, not DR: R2 keeps the role it holds. Had all three kept priority 1, the RIDs would decide, making 3.3.3.3 the DR and 2.2.2.2 the BDR.

A link with exactly two routers has no use for a DR. Configure `ipv6 ospf network point-to-point` on both ends of the direct R1–R3 link. The routers skip the election, and the neighbor shows as `FULL/ -`, where the dash means that no DR or BDR role applies. Keep broadcast on the shared segment with three routers.

**Try it.** On the shared segment R1 has priority 100, R2 has 50 and R3 has 0. (a) Who is DR and who is BDR after a fresh election? (b) R1 fails. Which roles exist now? (c) R1 comes back, still at priority 100. Does it become DR again? (d) Suppose instead that all three had priority 1, with RIDs `1.1.1.1`, `2.2.2.2` and `3.3.3.3`. Who would be DR and BDR, and do the IPv6 addresses matter? (e) On a segment with four routers, two DROTHERs stay at `2WAY` with each other. Is that a fault? (f) What does `FULL/ -` tell you about a link?

:::solution
(a) R1 is DR and R2 is BDR. R3, at priority 0, can be neither.

(b) R2 is promoted to DR. There is no BDR, because R3 is the only other router and it is not eligible.

(c) No. There is no preemption, so R2 stays DR. The BDR role is free, and R1 takes that.

(d) `3.3.3.3` would be DR and `2.2.2.2` BDR. A priority tie goes to the highest router ID. IPv6 addresses play no part.

(e) No. A DROTHER becomes Full only with the DR and the BDR. A stable 2-Way between two DROTHERs is normal.

(f) The neighbor is Full on a point-to-point link, where no DR or BDR is elected.
:::

## Cost and advertised prefixes

OSPFv3 chooses the path with the lowest total cost, using the same arithmetic as OSPFv2. An interface's cost is the reference bandwidth divided by the interface bandwidth, with a minimum of 1. The default reference is 100 Mbps, so a 10-Mbps interface costs 10, and FastEthernet, GigabitEthernet and anything faster all cost 1. To tell fast links apart, either raise the reference on every router (`auto-cost reference-bandwidth 10000` under the process makes 1 Gbps cost 10) or set each cost yourself with `ipv6 ospf cost`. The lab sets them explicitly.

A route's metric is the sum of the **outgoing** interface costs from the calculating router to the destination, including the interface that owns the destination prefix.

Suppose R1 has two ways to reach R3's LAN `2001:db8:30::/64`. R1's shared interface Gi0/0 costs 10, its direct interface Gi0/1 costs 25, and R3's LAN interface costs 1. Through the shared segment the total is 10 + 1 = 11, so R1 installs `[110/11] via FE80::3, GigabitEthernet0/0`. Through the direct link the total is 25 + 1 = 26. R1 uses that route only if the shared adjacency fails, and the next hop becomes `FE80::13:3` on Gi0/1. The next hop changes with the link; the destination prefix does not.

Count each link once, on the way out. Do not add the cost of the interface a packet arrives on, or R1's own PC-facing interface. R3 calculates the return route from its own outgoing costs, so the two directions can use different links.

Now a harder case, with a failure in the middle. R3's shared interface Gi0/0 goes down, so R3 is reachable only over the direct link. Work out R2's route to `2001:db8:30::/64`. R2 has a single OSPF interface, Gi0/0 on the shared segment, so every path starts there at cost 10. From the segment the only way to R3 is now through R1, which leaves on its direct interface Gi0/1 at cost 25. R3 then reaches its own LAN out Gi0/2 at cost 1. The total is 10 + 25 + 1 = 36. R2's next hop is the first router on that path, R1, so the route reads `[110/36] via FE80::1, GigabitEthernet0/0`. R2 never names R3 in its route: a routing table holds only the next hop, never the full path. For R1 the same failure leaves one path, 25 + 1 = 26 via `FE80::13:3` on Gi0/1.

**Try it.** Return to the normal topology, with every link up and the costs above. Set `ipv6 ospf cost 5` on R3's direct interface Gi0/1 only, and leave R1's Gi0/1 at 25. Which path does R3 use to reach `2001:db8:10::/64`, and which does R1 use to reach `2001:db8:30::/64`?

:::solution
R3 now compares the shared path, 10 + 1 = 11, with the direct path, 5 + 1 = 6, and installs `[110/6] via FE80::13:1, GigabitEthernet0/1`. R1's own outgoing costs have not changed, so it still uses the shared path at 11 via `FE80::3`. The traffic from PC-A to PC-B crosses the shared segment and the replies come back over the direct link. Asymmetric routing like this is normal. The two ends of a link do not have to agree on its cost, and the cost is never a neighbor requirement.
:::

A prefix is advertised when its interface is up and enabled for OSPFv3. Passive only stops the Hellos. Try this check. R3 has `2001:db8:30::1/64` on Gi0/2, which is up, but OSPFv3 is enabled only on R3's transit interfaces. R1 is Full with R3 and has no route to `2001:db8:30::/64`. Making Gi0/2 passive changes nothing, because the interface is not in OSPF at all. Enable OSPFv3 on Gi0/2, then confirm the /64 on R1 and ping from PC-A to PC-B. That ping also needs R3 to hold a route back to R1's LAN.

Loopbacks are a special case. OSPFv3 advertises a loopback's address as a /128 host route even when it was configured with /64, unless the loopback's network type is set to point-to-point.

## Configuring OSPFv3

Configuration has three parts: turn on IPv6 routing, create the process and give it a router ID, then enable each interface. OSPFv3 has no `network` statement, so an interface without its own OSPFv3 command is not in OSPF.

Packet Tracer routers use the classic IPv6-specific syntax. This R1 example assumes the interfaces are already addressed:

```ios R1
R1# configure terminal
R1(config)# ipv6 unicast-routing
R1(config)# ipv6 router ospf 10
R1(config-rtr)# router-id 1.1.1.1
R1(config-rtr)# passive-interface default
R1(config-rtr)# no passive-interface gigabitethernet0/0
R1(config-rtr)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ipv6 ospf 10 area 0
R1(config-if)# exit
R1(config)# interface gigabitethernet0/2
R1(config-if)# ipv6 ospf 10 area 0
R1(config-if)# end
```

`ipv6 router ospf 10` creates process 10 and `router-id` names the router. `passive-interface default` silences Hellos on every interface, and `no passive-interface gigabitethernet0/0` makes the transit link the exception. The two `ipv6 ospf 10 area 0` lines put the transit link and the client LAN into area 0. The LAN stays passive and is still advertised.

The interface commands from Chapter 21 keep their meaning when you replace `ip` with `ipv6`: `ipv6 ospf cost 25`, `ipv6 ospf priority 100`, `ipv6 ospf network point-to-point`, `ipv6 ospf hello-interval 5` and `ipv6 ospf dead-interval 20`. The show commands change the same way, as in `show ipv6 ospf neighbor`.

Why per interface? An OSPFv2 `network` statement selects interfaces by matching their IPv4 addresses against a wildcard. An IPv6 interface can hold several global prefixes and always holds a link-local address, so address matching would be ambiguous. OSPFv3 asks you to name the interface instead, and the interface command does two things at once: it starts Hellos on that link (unless passive) and advertises every global prefix configured on it. The price is that nothing is enabled by accident. Forget one interface and its prefix is missing, with no error message.

**The whole chapter topology.** The R1 example above covers only the shared link and the LAN. Here is the complete configuration for the three routers, with the direct link, the costs from the cost section and the priorities from the election example. The addresses follow one pattern: shared segment `2001:db8:123::/64` with link-locals `fe80::1`, `fe80::2` and `fe80::3`; direct link `2001:db8:13::/64` with `fe80::13:1` and `fe80::13:3`; LANs `2001:db8:10::/64` and `2001:db8:30::/64` with router addresses `::1`. The lab builds exactly this.

```ios R1
R1(config)# ipv6 router ospf 10
R1(config-rtr)# no passive-interface gigabitethernet0/1
R1(config-rtr)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ipv6 ospf cost 10
R1(config-if)# ipv6 ospf priority 100
R1(config-if)# interface gigabitethernet0/1
R1(config-if)# ipv6 ospf 10 area 0
R1(config-if)# ipv6 ospf network point-to-point
R1(config-if)# ipv6 ospf cost 25
R1(config-if)# interface gigabitethernet0/2
R1(config-if)# ipv6 ospf cost 1
R1(config-if)# end
```

These lines complete R1: Gi0/1 joins area 0 as a non-passive point-to-point link, and the three costs and the shared priority are set.

```ios R2
R2(config)# ipv6 unicast-routing
R2(config)# ipv6 router ospf 20
R2(config-rtr)# router-id 2.2.2.2
R2(config-rtr)# passive-interface default
R2(config-rtr)# no passive-interface gigabitethernet0/0
R2(config-rtr)# exit
R2(config)# interface gigabitethernet0/0
R2(config-if)# ipv6 ospf 20 area 0
R2(config-if)# ipv6 ospf cost 10
R2(config-if)# ipv6 ospf priority 50
R2(config-if)# end
```

R2 has one OSPF interface, the shared segment. It uses process 20 to show that the process ID is local; it still becomes a neighbor of R1's process 10.

```ios R3
R3(config)# ipv6 unicast-routing
R3(config)# ipv6 router ospf 30
R3(config-rtr)# router-id 3.3.3.3
R3(config-rtr)# passive-interface default
R3(config-rtr)# no passive-interface gigabitethernet0/0
R3(config-rtr)# no passive-interface gigabitethernet0/1
R3(config-rtr)# exit
R3(config)# interface gigabitethernet0/0
R3(config-if)# ipv6 ospf 30 area 0
R3(config-if)# ipv6 ospf cost 10
R3(config-if)# ipv6 ospf priority 0
R3(config-if)# interface gigabitethernet0/1
R3(config-if)# ipv6 ospf 30 area 0
R3(config-if)# ipv6 ospf network point-to-point
R3(config-if)# ipv6 ospf cost 25
R3(config-if)# interface gigabitethernet0/2
R3(config-if)# ipv6 ospf 30 area 0
R3(config-if)# ipv6 ospf cost 1
R3(config-if)# end
```

Check your work by counting. R1 and R3 each have three interfaces in area 0, two of them non-passive. R2 has one. The point-to-point command appears on both ends of the direct link, because a broadcast end facing a point-to-point end is one of the mismatches that reach Full and then lose routes. If you build the routers in the order R1, R2, R3 and wait for each to settle, R1 is DR and R2 is BDR on the shared segment.

Current IOS XE also offers an **address-family syntax**, in which one `router ospfv3` process can hold an IPv6 family and an IPv4 family. The protocol on the wire is the same, so a router configured this way becomes a neighbor of one that uses the classic commands. Learn to recognize it:

```ios R1
R1# configure terminal
R1(config)# ipv6 unicast-routing
R1(config)# router ospfv3 10
R1(config-router)# router-id 1.1.1.1
R1(config-router)# address-family ipv6 unicast
R1(config-router-af)# passive-interface default
R1(config-router-af)# no passive-interface gigabitethernet0/0
R1(config-router-af)# exit-address-family
R1(config-router)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ospfv3 10 ipv6 area 0
R1(config-if)# exit
R1(config)# interface gigabitethernet0/2
R1(config-if)# ospfv3 10 ipv6 area 0
R1(config-if)# end
```

Here the interface command is `ospfv3 10 ipv6 area 0`, and you verify with `show ospfv3 neighbor` and `show ospfv3 interface`. The lab uses classic syntax and ends with a paper translation into this form.

**Try it.** (a) A new IPv6-only router, R4, joins the shared segment on Gi0/0 with process 40 and RID `4.4.4.4`. Write the classic commands it needs. (b) R1's LAN interface Gi0/2 is in area 0 and passive. Is its prefix advertised? Are Hellos sent on it? (c) A router has `passive-interface default` and no `no passive-interface` line. What do you see in its neighbor table? (d) R1 uses process 10 and R2 uses process 20. Does that stop the adjacency? (e) An interface has an IPv6 address and no `ipv6 ospf` command. Is its prefix in OSPF? (f) Translate `ipv6 ospf 10 area 0` and `show ipv6 ospf neighbor` into the address-family syntax.

:::solution
(a) `ipv6 unicast-routing`, then `ipv6 router ospf 40` with `router-id 4.4.4.4`, then `ipv6 ospf 40 area 0` under `interface gigabitethernet0/0`. The router ID has to be typed, because the router has no IPv4 address to take it from.

(b) The prefix is advertised. No Hellos are sent, so no neighbor can form on the LAN.

(c) Nothing. Every interface is silent, so no adjacency forms anywhere.

(d) No. The process ID is local to each router.

(e) No. With no `network` statement, an interface without its own OSPFv3 command is outside OSPF.

(f) `ospfv3 10 ipv6 area 0` on the interface, and `show ospfv3 neighbor`.
:::

## Verify and troubleshoot

Verify in the order OSPF builds things:

1. `show ipv6 interface brief` for interface state and addresses.
2. `show ipv6 ospf interface` for area, router ID, network type, cost, timers, DR and BDR.
3. `show ipv6 ospf neighbor` for each neighbor and its state.
4. `show ipv6 route ospf` for the installed prefixes and next hops.
5. A ping from PC-A to PC-B, which needs routes in both directions.

These outputs are from R1 in the finished chapter topology.

```output R1# show ipv6 ospf interface gigabitethernet0/0 — abbreviated
GigabitEthernet0/0 is up, line protocol is up
  Link Local Address FE80::1, Interface ID 3                           ← source of R1's Hellos on this link
  Area 0, Process ID 10, Instance ID 0, Router ID 1.1.1.1              ← area and instance must match the neighbor
  Network Type BROADCAST, Cost: 10                                     ← broadcast, so a DR is elected
  Transmit Delay is 1 sec, State DR, Priority 100                      ← R1's own role on this segment
  Designated Router (ID) 1.1.1.1, local address FE80::1
  Backup Designated router (ID) 2.2.2.2, local address FE80::2
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5 ← must match the neighbor
  Neighbor Count is 2, Adjacent neighbor count is 2                    ← R2 and R3 both Full
```

Read it from the top. The first line is the interface's Layer 1 and Layer 2 state; OSPFv3 needs up/up. The second line has no global address at all: OSPFv3 lists the link-local address it speaks from, and the Interface ID it announces for this interface, the number R2 and R3 show in their neighbor tables. The third line confirms the interface is in OSPF at all; an interface without an `ipv6 ospf` line is not listed by this command. Area and Instance ID must match on every router on the link. The network type and cost come next, then R1's state and priority. The DR and BDR lines name each router by RID and by its link-local address. The timer line holds the Hello and Dead values that must match. The neighbor counts close the check: on a broadcast segment the DR and BDR are adjacent with everyone, so R1 should count two of two. On a segment with more routers, a DROTHER counts every router as a neighbor but is adjacent only with the DR and BDR, so its two numbers differ and that is healthy.

```output R1# show ipv6 ospf neighbor

            OSPFv3 Router with ID (1.1.1.1) (Process ID 10)

Neighbor ID     Pri   State           Dead Time   Interface ID    Interface
2.2.2.2          50   FULL/BDR        00:00:33    3               GigabitEthernet0/0
3.3.3.3           0   FULL/DROTHER    00:00:36    3               GigabitEthernet0/0  ← 3 is the neighbor's interface ID
3.3.3.3           0   FULL/  -        00:00:35    4               GigabitEthernet0/1  ← point-to-point: no DR role
```

Read each row from left to right. `Neighbor ID` is the neighbor's router ID, never an address. `Pri` is the neighbor's priority on that link: R2's 50 makes it the BDR, and R3's 0 makes it a DROTHER whatever its RID. `State` has two parts, the adjacency state and the neighbor's role on the segment: FULL means the databases are synchronized, and `-` means the link has no DR. `Dead Time` counts down from 40 and jumps back each time a Hello arrives; a value that falls below 30 and keeps falling means Hellos have stopped. `Interface ID` is a number the neighbor gave its own interface, not an address. `Interface` is R1's local interface. Where OSPFv2 had an Address column, OSPFv3 has the Interface ID, so to see a neighbor's link-local address use `show ipv6 ospf neighbor detail`. R3 appears twice because R1 reaches it over two links.

```output R1# show ipv6 route ospf — codes abbreviated
IPv6 Routing Table - default - 8 entries
Codes: C - Connected, L - Local, S - Static, U - Per-user Static route
       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2
O   2001:DB8:30::/64 [110/11]  ← administrative distance and total cost
     via FE80::3, GigabitEthernet0/0  ← next hop must be interpreted with its link
```

The header gives the table's size. The codes line tells you `O` is an intra-area OSPF route, a prefix from your own area; `OI` would be from another area. The route itself takes two lines. The first gives the prefix and `[110/11]`: 110 is the administrative distance, which decides between protocols, and 11 is the OSPF cost from the cost section, which decides between OSPF paths. The second line gives the next hop as a link-local address plus R1's exit interface, the pair R1 needs to build the frame. R1 shows no OSPF entries for the shared segment or the direct link, because those prefixes are connected to R1 and a connected route (distance 0) always wins. R1 learns only R3's LAN; R2 has no LAN of its own.

Each fault leaves its mark in one of these outputs. Use the check column to find it.

| Symptom | Check | Cause |
|---|---|---|
| OSPFv3 commands refused | `show running-config`, global section | `ipv6 unicast-routing` is missing |
| `NORTRID` message, no neighbors | `show ipv6 ospf` for the router ID | No router ID on an IPv6-only router |
| Neighbor table empty | `show ipv6 ospf interface` on both ends | Interface down, passive or not enabled for OSPFv3; area, timers or instance ID differ |
| A Full neighbor drops after a timer change and stays gone | Timer line on both ends | Hello or dead intervals differ |
| No adjacency, a duplicate router ID message in the log | `show ipv6 ospf` on both routers | Two routers share one router ID |
| Stuck in ExStart or Exchange | `show ipv6 interface` MTU on both ends | MTU mismatch. Correct the MTU instead of disabling the check |
| Full on one link, routes across it missing | `Network Type` on both ends | One end broadcast, the other point-to-point |
| Neighbors Full, a LAN prefix missing | `show ipv6 ospf interface brief` on the far router | That LAN interface is down or not enabled for OSPFv3 |
| Routes present, client ping fails | Host address, gateway; `show ipv6 route` on the far router | A host's prefix or gateway, or the route back |

A router ID changed on a running process takes effect after `clear ipv6 ospf 10 process`. The command drops that router's adjacencies. It does not win back the DR role, because the routers that stayed up keep their roles.

With the build verified and the faults mapped to their checks, you have every skill the exam asks of OSPFv3. The list below is the version to rehearse.

**Try it.** (a) The log shows `%OSPFv3-4-NORTRID` and the router has no neighbors. What is missing? (b) Two neighbors stay in ExStart. What do you compare? (c) A neighbor is Full on the direct link, and the routes across that link are missing. What do you check? (d) All neighbors are Full, and R3's LAN prefix is absent from R1's table. Where do you look? (e) In the row `3.3.3.3  0  FULL/DROTHER  ...  GigabitEthernet0/0`, what are `3.3.3.3` and `0`? (f) In `O 2001:DB8:30::/64 [110/11]`, what are 110 and 11?

:::solution
(a) A router ID. An IPv6-only router has no IPv4 address to derive one from. Enter `router-id` under the process.

(b) The IPv6 MTU on both ends, with `show ipv6 interface`. Correct the MTU.

(c) The `Network Type` on both ends in `show ipv6 ospf interface`. One end is broadcast and the other point-to-point.

(d) On R3. Its LAN interface is down or has no `ipv6 ospf` command. `show ipv6 ospf interface brief` on R3 shows which interfaces are in OSPF.

(e) `3.3.3.3` is the neighbor's router ID, not an address. `0` is its priority on that link, which keeps it from being DR or BDR.

(f) 110 is the administrative distance of OSPF. 11 is the total cost of the path.
:::

## Exam focus

Be able to do each of these without notes:

- Configure single-area OSPFv3: `ipv6 unicast-routing`, `ipv6 router ospf`, a manual `router-id`, and `ipv6 ospf PROCESS area 0` on every transit and LAN interface, with client LANs passive.
- Explain the link-local next hop and the IPv4-style router ID.
- List what must match between neighbors (area, timers, instance ID) and what need not (process ID, global prefix, priority).
- Predict the DR and BDR from priority and router ID, allowing for existing roles, and recognize `FULL/ -` as point-to-point.
- Add outgoing interface costs to get a route's metric, and read `[110/11]`.
- Trace a missing prefix: Full neighbors do not prove that a LAN interface is in OSPF.

Multi-area LSA analysis and authentication setup are outside this chapter's objective.
