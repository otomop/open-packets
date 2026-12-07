---
id: ospfv2
number: 21
title: OSPFv2
subtitle: Build a single-area IPv4 routing domain and explain every neighbor, election, and route.
part: routing
domain: routing
minutes: { lesson: 115, lab: 55 }
summary: Learn how OSPF forms adjacencies, chooses a designated router, and adds interface costs. Configure area 0, verify both directions of a path, and isolate faults without resetting healthy neighbors.
objectives:
  v1: ["3.4", "3.4.a", "3.4.b", "3.4.c", "3.4.d"]
  v2: ["3.3", "3.3.a", "3.3.b", "3.3.c", "3.3.d"]
prereqs: [routing-table, static-routing-ipv4]
sectionIds:
  How OSPF learns the topology: why-a-link-state-protocol
  From neighbor discovery to a full adjacency: becoming-neighbours-then-adjacent
  Broadcast and point-to-point networks: network-types-dr-and-bdr
sources:
  - { title: "Cisco: Originate a default route into OSPF", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/47868-ospfdb9.html" }
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco IOS: Configuring OSPF", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_ospf/configuration/15-mt/iro-15-mt-book/iro-cfg.html" }
  - { title: "Cisco: Understand OSPF Neighbor States", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html" }
  - { title: "Cisco: Review OSPF Frequently Asked Questions", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/9237-9.html" }
  - { title: "Cisco: OSPF command reference, cost and dead interval", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_ospf/command/iro-cr-book/m_ospf-a1.html" }
  - { title: "Cisco: Troubleshoot OSPF Neighbors Stuck in Exstart/Exchange", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13684-12.html" }
  - { title: "RFC 2328: OSPF Version 2", url: "https://www.rfc-editor.org/rfc/rfc2328.html" }
---

In Chapter 18 you typed every remote network into every router by hand. That works for three routers. With thirty, one new LAN means editing dozens of devices, and when a link fails nothing reroutes unless you planned a floating static route in advance. A routing protocol does that work: routers tell each other what they are connected to, each calculates its own best paths, and all recalculate when the topology changes.

This chapter teaches **OSPF version 2 (OSPFv2)**, the IPv4 routing protocol the CCNA expects you to configure. It builds on Chapter 17: OSPF offers routes to the routing table with administrative distance 110, and forwarding still uses longest prefix match. By the end you will be able to configure single-area OSPF, say why two routers do or do not become neighbors, predict which router becomes DR and BDR, calculate a route's cost, and pick the show command that locates a fault.

## How OSPF learns the topology

:::facts
- OSPFv2 carries IPv4 routes and uses IP protocol number **89**, not a TCP or UDP port.
- On Cisco IOS, the default OSPF administrative distance is **110**.
- This chapter uses one area, **area 0**, throughout.
- For the broadcast and point-to-point interfaces studied here, normal IOS defaults are Hello **10 seconds** and dead **40 seconds**.
- Hellos go to multicast **224.0.0.5** (all OSPF routers). **224.0.0.6** reaches only the DR and BDR.
- A lower total **cost** is better. A higher OSPF interface **priority** is better for DR/BDR election. These select different things.
:::

**Open Shortest Path First (OSPF)** is a **link-state routing protocol**. Instead of passing finished routes along, each router describes its own links: which networks it is attached to, which routers it has met on them, and what each link costs. These descriptions are **link-state advertisements (LSAs)**. Routers pass LSAs on unchanged until every router in the area holds the same set, the **link-state database (LSDB)**. The LSDB is a map of the area that all its routers share.

Each router then runs the **shortest path first (SPF)** algorithm over that map with itself as the starting point, and offers the lowest-cost path to each network to its routing table. Every router holds the same map but starts from a different place, so R1 and R3 can choose different next hops.

That gives you three places to look: the neighbor table (`show ip ospf neighbor`), the LSDB (`show ip ospf database`) and the installed routes (`show ip route ospf`). A fault can sit in any of the three. Neighbors can be healthy while a route is missing, because the far LAN was never enabled in OSPF or because a static route with a lower administrative distance already holds that prefix.

An **area** is a group of routers that share one LSDB. Large networks are split into several areas to keep each map small, and every other area must attach to **area 0**, the backbone. A router with interfaces in area 0 and in another area is an **area border router (ABR)**; it passes routes between the two. The CCNA asks you to configure a single area, so every OSPF interface in this chapter is in area 0.

The examples use three routers. R1, R2 and R3 share the Ethernet segment `10.0.123.0/24`. R1 and R3 also have a direct link, `10.0.13.0/30`, and each has a client LAN: `192.168.10.0/24` behind R1 and `192.168.30.0/24` behind R3. The PCs keep using their default gateways and never become OSPF neighbors.

**Try it.** (a) Does an OSPF router advertise finished routes or descriptions of its own links? What are the advertisements called? (b) Every router in the area holds the same LSDB. Why can R1 and R3 still choose different next hops for one network? (c) Name the three places to look when you troubleshoot OSPF, with the command for each. (d) All of R1's neighbors are healthy, but `show ip route ospf` on R1 lists no route to `192.168.30.0/24`. Give two possible causes. (e) Which IP protocol number does OSPF use, and which multicast address do Hellos go to? (f) Give the default Hello and dead intervals on the interfaces in this chapter, and OSPF's default administrative distance. (g) What is area 0, and what is an ABR? (h) Does a PC on R1's client LAN become an OSPF neighbor of R1?

:::solution
(a) Descriptions of its own links: the networks it is attached to, the routers it has met on them and the cost of each link. They are link-state advertisements, LSAs.

(b) Each router runs SPF over the shared map with itself as the starting point.

(c) The neighbor table with `show ip ospf neighbor`, the LSDB with `show ip ospf database`, and the installed routes with `show ip route ospf`.

(d) The LAN was never enabled in OSPF on R3, or a static route with a lower administrative distance already holds that prefix on R1.

(e) Protocol number 89. Hellos go to `224.0.0.5`.

(f) Hello 10 seconds, dead 40 seconds, and administrative distance 110.

(g) Area 0 is the backbone, which every other area must attach to. An ABR is a router with interfaces in area 0 and in another area; it passes routes between the two.

(h) No. A PC uses its default gateway and runs no OSPF.
:::

## Router ID and process ID

Every router needs a name in the shared map. That name is the **router ID (RID)**, a 32-bit number written in dotted decimal, such as `1.1.1.1`. It looks like an IPv4 address but it is only a label: a configured RID does not have to exist on any interface. It does have to be unique, and two routers with the same RID will not become neighbors.

IOS chooses the RID when the OSPF process starts, using the first of these that exists:

1. The value in the `router-id` command.
2. The highest IPv4 address on a loopback interface that is up.
3. The highest IPv4 address on any other interface that is up.

Suppose a router has Loopback0 at `10.1.1.1` and GigabitEthernet0/0 at `192.168.1.1`, with no `router-id` command. Its RID is `10.1.1.1`: any loopback beats any physical interface, even one with a numerically higher address. Add Loopback1 at `10.9.9.9` and the next process start selects `10.9.9.9`, the higher loopback. Configure `router-id 1.1.1.1` and that value wins over both.

A second case uses R3 from this chapter's topology, with no `router-id` and no loopback. Its interfaces are Gi0/0 `10.0.123.3`, Gi0/1 `10.0.13.2` and Gi0/2 `192.168.30.1`, all up. Rule 3 applies, and the highest address is `192.168.30.1`, so that is R3's RID. It does not matter that Gi0/2 is a passive client LAN: an interface does not need to run OSPF, or even be in a `network` statement, to supply the RID. Now suppose Gi0/2 was shut when OSPF started. The choice is between `10.0.123.3` and `10.0.13.2`. Compare them octet by octet as numbers: `10` ties, `0` ties, then `123` beats `13`, so the RID is `10.0.123.3`. The first octet that differs decides, and later octets are never compared.

**Try it.** R2 has no `router-id` command. Loopback0 is `172.16.0.2` and administratively down, Loopback1 is `10.0.0.2` and up, and Gi0/0 is `10.0.123.2` and up. Which RID does OSPF choose when it starts? Later someone enters `no shutdown` on Loopback0. What is the RID then, and what would make it change?

:::solution
OSPF chooses `10.0.0.2`. Loopback0 is down, so it is not a candidate. Loopback1 is the only loopback that is up, and any up loopback beats a physical interface, even though Gi0/0's `10.0.123.2` is numerically higher. Bringing Loopback0 up changes nothing, because the RID is kept once chosen. It becomes `172.16.0.2` only after `clear ip ospf process` or a reload, when the selection runs again and finds the higher loopback.
:::

The RID is chosen once and kept. A higher address that appears later does not change it, and neither does typing a new `router-id` after neighbors have formed. IOS then tells you to reload or run `clear ip ospf process`, which restarts OSPF and drops every adjacency of that process until they form again. Set the RID first, before you enable any interface, and you avoid the restart. `show ip ospf` and `show ip protocols` both display the RID in use; `show ip protocols` also lists the passive interfaces.

The `10` in `router ospf 10` is the **process ID**. It names one of this router's own OSPF processes, from 1 through 65535, and is never sent to neighbors, so R1's process 10 forms an adjacency with R2's process 20. The area is different: it is carried in every Hello and must match on both ends of a link. Area `0` and area `0.0.0.0` are the same area.

## From neighbor discovery to a full adjacency

Before two routers trade LSAs, each checks that the other is a compatible OSPF router on the same link. They do it with **Hello** packets, and most OSPF faults on the exam come down to a Hello that was never sent, never arrived, or was rejected.

A router sends a Hello every 10 seconds out of each OSPF-enabled interface that is not passive. The destination is the multicast address `224.0.0.5`, so every OSPF router on the link hears it and none forwards it. Each Hello carries the sender's RID, area and timers, and the RIDs of the neighbors it has already heard. If a router hears nothing from a neighbor for the **dead interval**, 40 seconds by default, it declares that neighbor down and recalculates.

Two routers become neighbors only when their Hellos agree:

- **Must match:** the area ID, the subnet and mask, the Hello and dead intervals, and authentication when it is configured.
- **Must be different:** the router IDs.
- **May differ:** the process ID, interface priority and interface cost.

Both interfaces must also be up, enabled for OSPF and not passive, and no ACL may block IP protocol 89; a successful ping does not prove that. Authentication configuration is excluded from v2.0 objective 3.3.a and is not used here. MTU and network type should match too; their failures are described below.

Once the Hellos are accepted, the pair works through a fixed series of states:

```diagram
{"type":"sequence","title":"Fig 21.1 — Two routers reach Full","caption":"Hellos establish two-way contact; the other four packet types then synchronize the databases.","actors":["R1 · RID 1.1.1.1","R2 · RID 2.2.2.2"],"steps":[{"from":0,"to":1,"label":"Hello","note":"I am 1.1.1.1, heard no one. R2: Init"},{"from":1,"to":0,"label":"Hello","note":"I am 2.2.2.2, heard 1.1.1.1. R1: 2-Way","accent":true},{"from":0,"to":1,"label":"Hello","note":"Heard 2.2.2.2. Both 2-Way"},{"from":1,"to":0,"label":"DBD","note":"ExStart: higher RID leads; MTU compared"},{"from":0,"to":1,"label":"DBD","note":"Exchange: each lists its LSAs"},{"from":0,"to":1,"label":"LSR","note":"Loading: R1 requests missing LSAs"},{"from":1,"to":0,"label":"LSU","note":"R2 sends them"},{"from":0,"to":1,"label":"LSAck","note":"Both are Full","accent":true}]}
```

| State | What it establishes | What to investigate if it persists |
|---|---|---|
| Down | No current usable Hello relationship | Link, addressing, process activation, passive setting |
| Init | A Hello arrived, but it does not list the local RID | One-way communication or filtering |
| 2-Way | Each router has seen itself in the other's Hello | Normal between two DROTHERs |
| ExStart / Exchange | Routers negotiate and exchange database descriptions | MTU mismatch |
| Loading | Requested link-state information is being obtained | Missing updates, retransmissions, connectivity |
| Full | Database synchronization for this adjacency completed | Move on to route and forwarding verification |

Init, ExStart, Exchange and Loading are transitions that normally pass in seconds. A neighbor that stays in one of them is a fault. Down rarely appears in the table: when the dead interval expires, the neighbor is simply removed. On a settled network `show ip ospf neighbor` shows only these stable states, written as the state, a slash, and the neighbor's role on that segment:

| Stable entry | Where you see it | Meaning |
|---|---|---|
| `FULL/DR`, `FULL/BDR` | On every other router on a broadcast segment | Full with the segment's DR or BDR, as required |
| `FULL/DROTHER` | Only on the DR and the BDR | They are Full with every router on the segment |
| `2WAY/DROTHER` | On a DROTHER, for another DROTHER | Normal: DROTHERs do not synchronize with each other |
| `FULL/  -` | On a point-to-point link | No DR exists, so there is no role to show |

OSPF has five packet types, and each has one job:

| Packet | Job |
|---|---|
| Hello | Discover neighbors and keep them alive |
| Database Description (DBD) | Summarize the LSAs the sender holds |
| Link-State Request (LSR) | Ask for specific LSAs |
| Link-State Update (LSU) | Carry the LSAs themselves |
| Link-State Acknowledgment (LSAck) | Confirm that an update arrived |

Updates and acknowledgments are sent again whenever a link changes.

The timers are set per interface with `ip ospf hello-interval 5` and `ip ospf dead-interval 20`. If you change only the Hello interval, IOS sets the dead interval to four times the new value, but a dead interval you typed yourself stays as typed. Both numbers must match the neighbor's, so set both on both ends and read the values in effect with `show ip ospf interface`.

**Try it.** R1 and R2 share an Ethernet link in area 0. For (a) to (d), say whether they become neighbors, and why. (a) R1 runs `router ospf 1` and R2 runs `router ospf 20`. (b) R1's interface is `10.0.12.1/30` and R2's is `10.0.12.2/24`. (c) R1 has `ip ospf hello-interval 5` on the link and R2 keeps the defaults. (d) Both routers have the router ID `1.1.1.1`. (e) R1 lists R2 in `EXSTART` for several minutes. What do you compare on the two ends? (f) On a LAN with four routers, R3 lists R4 as `2WAY/DROTHER`. Is that a fault?

:::solution
(a) Yes. The process ID is local to each router and may differ.

(b) No. The masks differ, so each router rejects the other's Hellos.

(c) No. R1 now sends a Hello every 5 seconds with a dead interval of 20, and R2 expects 10 and 40. Both timers must match.

(d) No. Router IDs must be different.

(e) The interface MTU. A mismatch stops the pair in ExStart or Exchange, because the size is compared when the database descriptions begin.

(f) No. R3 and R4 are both DROTHERs, and two DROTHERs stay at 2-Way with each other. Each should be Full with the DR and the BDR.
:::

## Broadcast and point-to-point networks

A link with two routers needs one adjacency. An Ethernet segment can hold many routers, and if each synchronized with every other, ten routers would need 45 adjacencies. OSPF avoids that by electing one router per segment as a hub for LSA exchange.

Ethernet interfaces use the OSPF **broadcast network type** by default. Each broadcast segment elects a **designated router (DR)** and a **backup designated router (BDR)**. Every other router is a **DROTHER**. A DROTHER becomes Full with the DR and the BDR only, and two DROTHERs stay at 2-Way with each other. A DROTHER sends its updates to `224.0.0.6`, where only the DR and BDR listen, and the DR floods them to everyone on `224.0.0.5`. The BDR holds the same information and takes over if the DR disappears.

The DR is a role for exchanging LSAs, not a gateway. User packets go straight to the best next hop, whichever router that is.

The election follows four rules:

1. The highest interface **priority** wins DR, and the next highest wins BDR. Priority is 0 through 255, default 1, set with `ip ospf priority`.
2. If priorities tie, the highest router ID wins.
3. Priority 0 means the interface can never be DR or BDR.
4. The election is **non-preemptive**. A working DR and BDR keep their roles when a better candidate arrives.

Priority is set per interface and the election runs per segment, not per area. In the figure below, suppose all three routers start together. R1 has priority 100 and becomes DR, R2 has 50 and becomes BDR, and R3 has 0 and is a DROTHER. Had all three kept the default priority of 1, the router IDs would decide: R3 (`3.3.3.3`) would be DR and R2 (`2.2.2.2`) BDR.

Now R1 fails. The BDR, R2, is promoted to DR. R3 cannot be BDR with priority 0, so the segment has none. When R1 returns it does not take the DR role back. It fills the vacant BDR role and R2 stays DR.

Rule 4 has a practical side. A router joining a broadcast segment listens for the **wait time**, equal to the dead interval, and accepts a DR that already exists. The first router up therefore usually becomes DR whatever its priority, so check whether a question describes a new election or existing roles.

A worked case shows the effect. All three routers keep priority 1. R1 and R2 are powered on together; R3 is powered on two minutes later. After the wait time, R1 and R2 hold an election between themselves: priorities tie, so the higher RID decides, and R2 (`2.2.2.2`) becomes DR and R1 BDR. When R3 arrives, its Hellos already name a DR and a BDR, so R3 accepts both and becomes a DROTHER, even though `3.3.3.3` is the highest RID on the segment. A router that boots later with a higher RID is not the DR. R3 becomes Full with R2 and R1, and R1 and R2 each list R3 as `FULL/DROTHER`.

Roles change only when a DR or BDR disappears. If R2 now reloads, R1 (the BDR) becomes DR without a new comparison, and the remaining eligible router, R3, is elected BDR. When R2 returns it finds both roles filled and stays a DROTHER. To force the designed result after such changes, set the priorities and then run `clear ip ospf process` on the routers holding the unwanted roles, which restarts their adjacencies.

**Try it.** On the shared segment, R1 and R2 have priority 1 and R3 has priority 10. R1 is powered on first and runs alone for a minute. R2 joins, then R3. Who is DR and BDR? Then R1 reloads and comes back. What are the roles now, and what does R3's `show ip ospf neighbor` show for R1 and R2?

:::solution
R1, alone after its wait time, elects itself DR. R2 joins, accepts R1 as DR and fills the vacant BDR role. R3 joins last and becomes a DROTHER: its priority 10 and RID `3.3.3.3` are the highest on the segment, but both roles are already filled. When R1 reloads, the BDR, R2, becomes DR, and the BDR election among the remaining routers picks R3. R1 returns to find both roles filled and becomes a DROTHER. R3 shows R2 as `FULL/DR` and R1 as `FULL/DROTHER`.
:::

:::trap Full is not required between every pair
A stable `2WAY/DROTHER` entry is normal when both local and remote routers are DROTHERs on a broadcast segment. The same state on an intended two-router point-to-point adjacency needs investigation.
:::

On an Ethernet link that joins exactly two routers, an election adds a wait and no benefit. Configure `ip ospf network point-to-point` on both interfaces. The frames are still Ethernet; only OSPF's treatment changes. There is no DR or BDR, the adjacency forms without the wait, and the neighbor state shows `FULL/ -`. Serial interfaces are point-to-point by default.

The reason is simple: a DR exists to cut the number of adjacencies on a segment with many routers. A link with exactly two routers needs exactly one adjacency either way, so a DR saves nothing and costs the 40-second wait. On a point-to-point interface, `show ip ospf interface` reports `Network Type POINT_TO_POINT` and `State POINT_TO_POINT`, and the Designated Router and Backup lines disappear. Hellos still go to `224.0.0.5` and the timers stay at 10 and 40.

Set the same type on both ends. If one side is broadcast and the other point-to-point, the default timers still match and the neighbors reach Full, but the two routers describe the link differently in their LSAs, so the routes across it are missing.

```diagram
{ "type": "topology", "title": "Fig 21.2 — Elections belong to individual segments", "caption": "The shared LAN elects a DR and BDR; the separate two-router link can run as point-to-point.", "nodes": [
{ "id": "R1", "kind": "router", "label": "R1", "sub": "RID 1.1.1.1", "x": 2, "y": 1 },
{ "id": "SW", "kind": "switch", "label": "Shared Ethernet", "x": 6, "y": 1 },
{ "id": "R2", "kind": "router", "label": "R2", "sub": "RID 2.2.2.2", "x": 10, "y": 1 },
{ "id": "R3", "kind": "router", "label": "R3", "sub": "RID 3.3.3.3", "x": 6, "y": 5 }
], "links": [
{ "from": "R1", "to": "SW", "label": "priority 100" },
{ "from": "R2", "to": "SW", "label": "priority 50" },
{ "from": "R3", "to": "SW", "label": "priority 0" },
{ "from": "R1", "to": "R3", "label": "point-to-point", "style": "dashed" }
] }
```

## Cost and the best path

SPF needs a number for each link so that it can compare paths. That number is the **cost** of the outgoing interface. A route's metric is the sum of the outgoing interface costs from the calculating router to the destination, including the last router's interface onto the destination network. The lowest total wins.

IOS calculates the cost as reference bandwidth divided by interface bandwidth, rounded down, with a minimum of 1. The default reference bandwidth is 100 Mbps:

| Interface | Default reference (100 Mbps) | Reference 10000 Mbps |
|---|---|---|
| Ethernet, 10 Mbps | 10 | 1000 |
| FastEthernet, 100 Mbps | 1 | 100 |
| GigabitEthernet, 1 Gbps | 1 | 10 |
| TenGigabitEthernet, 10 Gbps | 1 | 1 |

With the default, OSPF cannot tell FastEthernet from 10-Gigabit Ethernet, because every result below 1 becomes 1. There are two fixes. `auto-cost reference-bandwidth 10000`, entered under `router ospf`, raises the reference; the value is in Mbps and should be the same on every router. `ip ospf cost 25`, entered on an interface, sets that interface's cost directly and overrides the calculation.

Work an example from R1 to R3's LAN, `192.168.30.0/24`. R1's interface on the direct link has cost 25. Its interface on the shared segment has cost 10. R3's LAN interface has cost 1. Through the direct link the total is 25 + 1 = **26**. Through the shared segment it is 10 + 1 = **11**, so R1 installs the shared path. If the shared adjacency fails while the direct one stays Full, R1 installs the cost-26 route instead.

Only outgoing interfaces count; R3's cost on the interface where the packet arrives is not added. Direction therefore matters: changing R1's cost changes R1's routes toward R3, while R3's routes back are still built from R3's own outgoing costs.

In `[110/11]`, 110 is the administrative distance and 11 is the OSPF cost. When two paths to a prefix have the same total cost, OSPF installs both; IOS allows up to four by default.

The first example used costs set by hand. The second shows why the default reference bandwidth misleads. Suppose R1's direct link to R3 is FastEthernet (100 Mbps) while the shared segment and R3's LAN are GigabitEthernet, and no costs are configured. With the 100 Mbps reference the FastEthernet interface costs 100 ÷ 100 = 1, and each GigabitEthernet interface would cost 100 ÷ 1000 = 0.1, which IOS raises to the minimum of 1. Both paths total 1 + 1 = **2**, so R1 installs two equal-cost routes and sends half its traffic over the slower link.

Now enter `auto-cost reference-bandwidth 10000` on all three routers. IOS prints a reminder to use the same value on every router, because each router computes only its own interface costs. The FastEthernet interface costs 10000 ÷ 100 = 100 and each GigabitEthernet interface costs 10000 ÷ 1000 = 10. The direct path totals 100 + 10 = **110** and the shared path 10 + 10 = **20**, so R1 installs only the shared path, `[110/20]`. If only R1 had the new reference, R1 would advertise its gigabit links at 10 while R2 and R3 still advertised theirs at 1, and every router's SPF would add costs measured on two different scales.

The interface bandwidth in the formula is the `bandwidth` value shown by `show interfaces` (`BW 1000000 Kbit/sec` on a GigabitEthernet port). The `bandwidth` interface command changes that number, and with it the OSPF cost, without changing the link's real speed.

**Try it.** All three routers use `auto-cost reference-bandwidth 1000`, and every interface is GigabitEthernet. Someone has set `ip ospf cost 50` on R1 Gi0/1 (the direct link) and `ip ospf cost 5` on R3 Gi0/0 (the shared segment). Which route does R3 install to `192.168.10.0/24`, and which route does R1 install to `192.168.30.0/24`? Give the next hop and metric for each.

:::solution
With a 1000 Mbps reference every unchanged GigabitEthernet interface costs 1. R3 to `192.168.10.0/24`: through the shared segment, R3 Gi0/0 (5) + R1 Gi0/2 (1) = 6; through the direct link, R3 Gi0/1 (1) + R1 Gi0/2 (1) = 2. R3 installs `[110/2] via 10.0.13.1`. R1's cost of 50 on Gi0/1 is not added, because for this direction Gi0/1 is where the packet arrives.

R1 to `192.168.30.0/24`: through the shared segment, R1 Gi0/0 (1) + R3 Gi0/2 (1) = 2; through the direct link, R1 Gi0/1 (50) + R3 Gi0/2 (1) = 51. R1 installs `[110/2] via 10.0.123.3`. The two directions take different paths, which is normal in OSPF.
:::

## Configuring single-area OSPFv2

Start with working, addressed interfaces. Then make three decisions: the process and its RID, which interfaces take part, and which of those may form neighbors. This is the pattern for R1:

```ios R1
R1# configure terminal
R1(config)# router ospf 10
R1(config-router)# router-id 1.1.1.1
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface gigabitethernet0/0
R1(config-router)# network 10.0.123.1 0.0.0.0 area 0
R1(config-router)# network 192.168.10.1 0.0.0.0 area 0
R1(config-router)# end
```

The `network` command selects local interfaces. IOS compares each interface address with the address and **wildcard mask** in the command, and enables OSPF in the stated area on every interface that matches. In a wildcard mask, a 0 bit means "this bit must match" and a 1 bit means "ignore this bit". It is the inverse of a subnet mask, so subtract each octet of the mask from 255: `255.255.255.252` becomes `0.0.0.3`, and `255.255.255.0` becomes `0.0.0.255`.

R1's direct-link interface is `10.0.13.1/30`. Any of these statements selects it:

| Statement | Interface addresses it matches |
|---|---|
| `network 10.0.13.1 0.0.0.0 area 0` | Exactly 10.0.13.1 |
| `network 10.0.13.0 0.0.0.3 area 0` | 10.0.13.0 through 10.0.13.3 |
| `network 10.0.0.0 0.255.255.255 area 0` | Anything beginning with 10 |

All three advertise the same thing: the interface's own prefix, `10.0.13.0/30`. The wildcard only chooses local interfaces. It never sets the advertised prefix length, and it cannot advertise a network the router is not attached to. An interface at `172.16.5.33/27` selected with `network 172.16.5.33 0.0.0.0 area 0` is still advertised as `172.16.5.32/27`.

Wider wildcards match several interfaces at once, and that is where mistakes happen. Work two cases on R3, whose interfaces are `10.0.123.3`, `10.0.13.2` and `192.168.30.1`. First, `network 10.0.0.0 0.0.255.255 area 0`: the wildcard's zeros fix the first two octets at `10.0` and ignore the last two, so it matches any address from `10.0.0.0` to `10.0.255.255`. Both transit interfaces match; the LAN needs its own statement, such as `network 192.168.30.0 0.0.0.255 area 0`.

Second, `network 10.0.0.0 0.0.15.255 area 0`. In the third octet the wildcard is 15, so that octet may run from 0 to 15 and the statement covers `10.0.0.0` through `10.0.15.255`. Gi0/1 at `10.0.13.2` matches. Gi0/0 at `10.0.123.3` does not, because 123 lies outside 0–15. R3 then forms no adjacency on the shared segment, and nothing warns you: the interface is simply absent from `show ip ospf interface brief`.

**Try it.** R1's process contains `network 10.0.0.0 0.0.127.255 area 0` and `network 192.168.0.0 0.0.0.255 area 0`. R1's interfaces are `10.0.123.1`, `10.0.13.1` and `192.168.10.1`. Which run OSPF, and what does R3 notice?

:::solution
The first statement covers `10.0.0.0` through `10.0.127.255`, so both `10.0.123.1` (123 is at most 127) and `10.0.13.1` match, and both adjacencies form. The second covers only `192.168.0.0` through `192.168.0.255`, so `192.168.10.1` does not match. R1's LAN is not in OSPF and R3 has no route to `192.168.10.0/24`, even though every neighbor is Full. `network 192.168.10.0 0.0.0.255 area 0` fixes it.
:::

You can skip the `network` command and enable OSPF on the interface itself with `ip ospf 10 area 0` in interface mode. Both methods give the same result, and the interface method avoids wildcard arithmetic entirely. If both cover one interface, the interface command takes precedence. R1 uses it for the direct link, together with the per-interface settings the earlier sections described:

```ios R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip ospf priority 100
R1(config-if)# ip ospf cost 10
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip ospf 10 area 0
R1(config-if)# ip ospf network point-to-point
R1(config-if)# ip ospf cost 25
R1(config-if)# exit
R1(config)# router ospf 10
R1(config-router)# no passive-interface gigabitethernet0/1
R1(config-router)# end
```

`show ip protocols` shows both methods side by side, which makes it the quickest check of what a router is doing:

```output R1# show ip protocols (OSPF section, excerpt)
Routing Protocol is "ospf 10"
  Router ID 1.1.1.1                                   ← the RID in use
  Number of areas in this router is 1. 1 normal 0 stub 0 nssa
  Maximum path: 4                                     ← equal-cost routes allowed
  Routing for Networks:
    10.0.123.1 0.0.0.0 area 0                         ← network statements, as typed
    192.168.10.1 0.0.0.0 area 0
  Routing on Interfaces Configured Explicitly (Area 0):
    GigabitEthernet0/1                                ← enabled with ip ospf 10 area 0
  Passive Interface(s):
    GigabitEthernet0/2                                ← in OSPF, sends no Hellos
  Routing Information Sources:
    Gateway         Distance      Last Update
    3.3.3.3              110      00:04:12            ← RID of a router that supplied routes
  Distance: (default is 110)
```

A **passive interface** is in OSPF but sends no Hellos, so no neighbor can form on it. Its network is still advertised through the router's other OSPF interfaces. Make client LANs passive, because only hosts live there, and never a transit link, because that blocks the adjacency you need. `passive-interface gigabitethernet0/2` makes one interface passive. `passive-interface default` makes every interface passive, including any enabled later, and `no passive-interface gigabitethernet0/0` then opens a transit link. That exception permits neighbors; it does not enable OSPF on the interface.

A branch can also learn its default route from OSPF. In this separate example, EDGE already has an area-0 adjacency toward the branch and an upstream link `10.255.0.1/30` to router `10.255.0.2`:

```ios EDGE
EDGE# configure terminal
EDGE(config)# ip route 0.0.0.0 0.0.0.0 10.255.0.2
EDGE(config)# router ospf 10
EDGE(config-router)# default-information originate
EDGE(config-router)# end
EDGE# show ip route
```

The static route is EDGE's own default. `default-information originate` advertises a default into OSPF for as long as EDGE has one in its routing table. Adding the `always` keyword advertises it regardless.

On the branch router, `show ip route ospf` shows the learned default as `O*E2 0.0.0.0/0`. `E2` marks an external route, one that entered OSPF from another source, and `*` marks a candidate default. Chapter 44 reuses this pattern.

## Verify and troubleshoot

Check OSPF in the order it builds: interfaces, neighbors, then routes. These outputs are from R1 in the example topology, configured as above.

```output R1# show ip ospf interface gigabitethernet0/0 (abbreviated)
GigabitEthernet0/0 is up, line protocol is up
  Internet Address 10.0.123.1/24, Area 0                              ← must match the neighbor
  Process ID 10, Router ID 1.1.1.1, Network Type BROADCAST, Cost: 10
  Transmit Delay is 1 sec, State DR, Priority 100                     ← R1's role on this segment
  Designated Router (ID) 1.1.1.1, Interface address 10.0.123.1
  Backup Designated router (ID) 2.2.2.2, Interface address 10.0.123.2
  Timer intervals configured, Hello 10, Dead 40, Wait 40, Retransmit 5  ← must match the neighbor
```

```output R1# show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
2.2.2.2          50   FULL/BDR        00:00:33    10.0.123.2      GigabitEthernet0/0
3.3.3.3           0   FULL/DROTHER    00:00:38    10.0.123.3      GigabitEthernet0/0
3.3.3.3           0   FULL/  -        00:00:31    10.0.13.2       GigabitEthernet0/1
```

Neighbor ID is the neighbor's RID, not an interface address. State shows the adjacency state, then the neighbor's role; `-` means the link has no DR. Dead Time counts down from 40 and resets with each Hello. Address is the neighbor's interface address and Interface is the local interface. R3 appears twice because R1 reaches it on two links.

```output R1# show ip route ospf
O    192.168.30.0/24 [110/11] via 10.0.123.3, 00:00:22, GigabitEthernet0/0  ← AD 110, cost 11, first-hop address
```

Each adjacency requirement from earlier in the chapter fails in a recognizable way. Run the check on both routers and compare the two answers:

| Symptom | Check | Cause |
|---|---|---|
| No neighbor; the interface is missing from `show ip ospf interface brief` | `show ip protocols` (Routing for Networks, Interfaces Configured Explicitly) | Interface not enabled: no `network` statement matches it and no `ip ospf` command is on it |
| No neighbor; `show ip ospf interface` shows `No Hellos (Passive interface)` | `show ip protocols` (Passive Interface(s)) | Transit interface is passive |
| No neighbor; one end reports Area 0, the other Area 1 | `show ip ospf interface` (Area on the Internet Address line) | Area mismatch |
| No neighbor; addresses or masks disagree | `show ip ospf interface` (Internet Address line) | Interfaces not in the same subnet with the same mask |
| No neighbor; Hello or dead values differ | `show ip ospf interface` (Timer intervals line) | Hello or dead interval mismatch |
| No neighbor; everything above matches | `show running-config interface` on both ends | Authentication configured on one end only, or with different keys |
| No neighbor; log shows `%OSPF-4-DUP_RTRID_NBR` | `show ip ospf` or `show ip protocols` (Router ID) | Two routers share a RID, often a copied configuration |
| Stuck in `INIT` | ACLs on both interfaces; ping in both directions | Hellos pass one way only |
| Stuck in `EXSTART` or `EXCHANGE` | `show ip interface` (MTU) on both ends | MTU mismatch |
| `2WAY` where `FULL` is expected | `show ip ospf interface` (Priority, State) on every router | Every router has priority 0, so no DR exists |
| `FULL`, but routes across the link are missing | `show ip ospf interface` (Network Type) on both ends | One end broadcast, the other point-to-point |
| `FULL`, but one remote LAN is missing | `show ip ospf interface brief` on the far router; `show ip route` locally | Far LAN not in OSPF, or a static route with a lower AD holds the prefix |
| Route present, client still fails | Ping sourced from the client LAN | Host mask or gateway, missing return route, filtering |

With an MTU mismatch, the router with the smaller MTU shows its neighbor in ExStart and the other router shows Exchange. Neither reaches Full. Compare `show ip interface` on both ends and make the MTUs equal; `ip ospf mtu-ignore` only skips the check.

Test the finished path from the clients, or with a client-LAN source such as `ping 192.168.30.1 source 192.168.10.1`. A ping sourced from a transit address can succeed while the far router has no route back to the client LAN.

**Try it.** Use R1's outputs above. (a) In `show ip ospf neighbor`, is `2.2.2.2` an interface address? Which column gives R2's interface address? (b) R3 is listed twice, once as `FULL/DROTHER` and once as `FULL/  -`. Why twice, and what does the dash mean? (c) In the route `O 192.168.30.0/24 [110/11] via 10.0.123.3`, what are 110 and 11? (d) A neighbor stays in `INIT` on R1. What does that state mean, and what do you check? (e) R1 and R3 are `FULL` on their direct link, `10.0.13.0/30`, but no routes are learned across it. Which value in `show ip ospf interface` do you compare on the two ends? (f) `ping 192.168.30.1` from R1 succeeds, yet a PC on R1's LAN `192.168.10.0/24` cannot reach that address. Which ping should you run from R1, and what would its failure suggest?

:::solution
(a) No. It is R2's router ID. The Address column gives the interface address, `10.0.123.2`.

(b) R1 reaches R3 over two links, Gi0/0 and Gi0/1, and each link has its own adjacency. The dash means that link has no DR, as on a point-to-point link.

(c) 110 is OSPF's administrative distance, and 11 is the total cost of the path.

(d) R1 hears the neighbor's Hellos, but they do not list R1's router ID, so Hellos are passing one way only. Check the ACLs on both interfaces and ping in both directions.

(e) The Network Type. With broadcast on one end and point-to-point on the other, the routers reach Full but the routes are missing.

(f) `ping 192.168.30.1 source 192.168.10.1`, so that the ping uses a client-LAN source. The plain ping used a transit address. If the sourced ping fails, the far router probably has no route back to `192.168.10.0/24`.
:::

## Exam focus

- Know the numbers: protocol 89, distance 110, Hello 10 and dead 40, 224.0.0.5 and 224.0.0.6, default priority 1, reference bandwidth 100 Mbps.
- Separate neighbors, the LSDB, SPF and installed routes.
- Apply the RID order: `router-id`, highest loopback, highest other interface. The process ID is local.
- List what must match for neighbors (area, subnet, timers, authentication) and what must differ (RID).
- Predict DR and BDR from priority, then RID, then existing roles. 2-Way between DROTHERs is normal.
- Read neighbor states: `FULL/DR`, `FULL/BDR`, `FULL/DROTHER`, `2WAY/DROTHER` and `FULL/  -` are stable; Init, ExStart, Exchange or Loading that persists is a fault.
- Add outgoing interface costs in the direction of travel.
- Write a `network` statement with the correct wildcard, make client LANs passive, and verify the path in both directions.

OSPFv2 is required in both tracks; v2.0 adds OSPFv3 in Chapter 22.
