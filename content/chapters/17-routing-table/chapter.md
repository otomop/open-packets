---
id: routing-table
number: 17
title: The routing table
subtitle: Read route entries, distinguish route selection from forwarding, and verify the chosen path.
part: routing
domain: routing
minutes: { lesson: 100, lab: 60 }
summary: Interpret destination prefixes, route codes, next hops, administrative distance and metrics. Work through overlapping routes, defaults and equal-cost paths, then use routing and forwarding evidence to diagnose a controlled failure.
objectives:
  v1: ["3.1", "3.1.a", "3.1.b", "3.1.c", "3.1.d", "3.1.e", "3.1.f", "3.1.g", "3.2", "3.2.a", "3.2.b", "3.2.c"]
  v2: ["3.1"]
prereqs: [subnetting-vlsm, inter-vlan-routing, ios-essentials]
sectionIds:
  Separate route selection from packet forwarding: why-the-table-is-the-whole-story
  Read the fields in a route entry: anatomy-of-one-route
  Identify the route source: the-legend-route-source-codes
  Compare sources with administrative distance: administrative-distance-choosing-between-sources
  Compare metrics and recognize equal-cost paths: metrics-and-equal-cost-paths
  Apply longest prefix match: longest-prefix-match-the-forwarding-decision
  Resolve next hops and use a default route: the-default-route-and-the-gateway-of-last-resort
  Verify the decision and its limits: reading-the-output
sources:
  - { title: "Cisco: Route selection in Cisco routers", url: "https://www.cisco.com/c/en/us/support/docs/ip/enhanced-interior-gateway-routing-protocol-eigrp/8651-21.html" }
  - { title: "Cisco: Administrative distance", url: "https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html" }
  - { title: "Cisco: IP routing protocol-independent command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_pi/command/iri-cr-book.html" }
  - { title: "Cisco: show ip route output field reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_bgp/command/irg-cr-book/bgp-s1.html" }
  - { title: "Cisco: CEF behavior and adjacency on IOS XE", url: "https://www.cisco.com/c/en/us/support/docs/ip/express-forwarding-cef/211377-Understand-and-Troubleshoot-CEF-on-IOS-X.html" }
  - { title: "Cisco: show adjacency and show ip cef command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipswitch/command/isw-cr-book/isw-s1.html" }
  - { title: "Cisco: Documented destination/default lookup example, Case Study 3", url: "https://www.cisco.com/c/en/us/support/docs/ip/ip-routed-protocols/47121-pbr-cmds-ce.html" }
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
---

A user reports that one server in a branch subnet has stopped answering while the server beside it still works. Both are in the same /24, both are powered on, and nothing changed on the switches. The cause is sitting in a router's routing table: those two addresses match different routes. Until you can read the table line by line and say which entry a given packet will use, you can only guess at faults like this one.

In Chapter 11 a router moved traffic between VLANs using only the `C` and `L` routes it builds from its own interfaces. This chapter adds everything else that `show ip route` displays: static and dynamic routes, the two numbers in square brackets, overlapping prefixes and the default route. You will reuse the subnet ranges from Chapter 5 to decide which routes contain a destination. By the end you can take a routing table and a destination address, name the route the router uses and explain why that route won. You configure static routes in Chapter 18 and OSPF in Chapter 21; the OSPF lines here are supplied for reading practice.

## Separate route selection from packet forwarding

A router makes two separate decisions, and most routing-table questions test whether you can keep them apart.

**Decision 1: which routes go into the table.** A router hears about destinations from three kinds of source: its own connected interfaces, static routes that you configure, and routing protocols such as OSPF. If one protocol knows several paths to the same prefix, the protocol first picks its best path by **metric**. If different sources then offer a route to exactly the same prefix (the same network and the same prefix length), the router installs the one from the source it trusts most, measured by **administrative distance**. The winners form the routing table, formally the **routing information base (RIB)**. Losing candidates are not shown in it.

**Decision 2: which installed route a packet uses.** For each packet the router reads the **destination IP address** and finds every installed route whose prefix contains it. If several match, it uses the one with the longest prefix length. This is **longest prefix match**. Administrative distance and metric play no part here; they were used up in decision 1.

Here is the difference in one example. R1 has a static route to `10.20.0.0/16` and an OSPF route to `10.20.30.0/24`. These are different prefixes, so they never competed and both are installed. A packet to `10.20.30.8` is inside both; the /24 is longer, so the packet follows the OSPF route even though static routes have the better administrative distance. A packet to `10.20.40.8` is inside only the /16 and follows the static route.

On a Cisco router the per-packet lookup is done by **Cisco Express Forwarding (CEF)**. CEF copies the routing table into a structure built for fast lookups, the **forwarding information base (FIB)**, and keeps an **adjacency table** holding the Layer 2 header needed to reach each next hop, such as the next router's MAC address. For the CCNA it is enough to know that the FIB is built from the RIB and that `show ip cef` displays it.

:::facts
- **Same prefix and length, different sources:** the lowest administrative distance is installed.
- **Same prefix, several paths in one protocol:** the protocol's best metric is installed.
- **Each packet, among installed routes:** the longest matching prefix is used.
- `[110/20]` means administrative distance **110**, metric **20**.
- An installed route does not prove that the next hop answers, that the destination is up, or that a return route exists.
:::

A correct lookup is necessary but not sufficient. The outgoing interface must be up, the next hop must answer ARP, and nothing such as an access list (Chapter 34) may block the packet.

**Try it.** (a) Name the two decisions a router makes. Which one uses administrative distance and metric, and which uses the prefix length? (b) OSPF and a static route both offer `10.50.0.0/16`. Which is installed, and what decides it? (c) OSPF knows two paths to `10.60.0.0/16`, one at cost 20 and one at cost 30. Which does OSPF offer to the routing table, and what decides it? (d) R1 holds a static route to `10.20.0.0/16` and an OSPF route to `10.20.30.0/24`. Did the two compete on administrative distance? Which route forwards a packet for `10.20.30.8`, and which forwards one for `10.20.40.8`? (e) What are the two numbers in `[110/20]`? (f) What are the RIB and the FIB, and which command displays the FIB? (g) A route to a destination is installed. Name three reasons traffic to it can still fail. (h) Does the routing table show the candidates that lost?

:::solution
(a) Decision 1 is which routes go into the table: metric chooses inside one protocol, and administrative distance chooses between sources. Decision 2 is which installed route a packet uses: the longest matching prefix.

(b) The static route. Both offer exactly the same prefix, so the lower administrative distance wins, and a static route has a better one than OSPF.

(c) The path at cost 20. Inside one protocol the best metric decides.

(d) No. They are different prefixes, so both are installed. `10.20.30.8` follows the OSPF /24, the longer match. `10.20.40.8` is inside only the /16 and follows the static route.

(e) The administrative distance, 110, and the metric, 20.

(f) The RIB is the routing table. The FIB is the copy that CEF builds from it for fast lookups. `show ip cef` displays the FIB.

(g) Any three of these: the next hop does not answer ARP, the destination is down, an access list blocks the packet, or no return route exists.

(h) No.
:::

## Read the fields in a route entry

Every route line answers four questions: who supplied this route, which destinations it covers, how it ranked against competitors, and where to send matching packets.

```output R1 route excerpt
O    10.20.30.0/24 [110/20] via 10.0.12.2, 00:04:18, GigabitEthernet0/0
```

Read the entry from left to right:

| Field | Interpretation |
|---|---|
| `O` | Route source: OSPF supplied this route |
| `10.20.30.0/24` | Destination prefix; the first 24 bits identify the network |
| `110` | Administrative distance of the source |
| `20` | Metric; for OSPF this is a cost, not a hop count |
| `10.0.12.2` | Next-hop IP address: the neighboring router to hand the packet to |
| `00:04:18` | Time since the route was last updated |
| `GigabitEthernet0/0` | Outgoing interface on R1 |

The timer field deserves a closer look. On a route learned from a routing protocol it counts up from the moment the route was installed or last changed, in hours:minutes:seconds, and switches to a format such as `2d03h` after a day. A timer that keeps resetting to a few seconds is a sign that the route is flapping: it is being withdrawn and relearned. Static, connected and local routes have no timer, because no neighbor refreshes them.

Now read three different entries in the same way, including the ones with missing fields:

```output R1 route excerpt
S    198.51.100.0/24 [1/0] via 10.0.12.2                 ← static; AD 1, metric 0; no timer, no interface shown
C    10.0.12.0/30 is directly connected, GigabitEthernet0/0  ← R1's own subnet; no brackets, no next hop
O    10.20.30.0/24 [110/20] via 10.0.12.2, 00:04:18, GigabitEthernet0/0  ← all seven fields present
```

The static line names a next hop but no outgoing interface, because the command that created it named only the next hop. R1 still knows the interface; it finds it with a second lookup, shown later in this chapter. The connected line has no next hop because there is no router between R1 and that subnet: R1 sends the frame straight to the destination host.

Two addresses on this line are easy to confuse. `10.20.30.0/24` is where the packet is finally going; `10.0.12.2` is only the next router on the way. R1 does not rewrite the packet's destination IP address to `10.0.12.2`: the IP header carries the remote host's address from end to end. What changes at each hop is the Ethernet frame, which is addressed to the next router's MAC address.

Not every line has every field. Connected and local entries show no brackets and no next hop, because the router is attached to that network itself. A static route that names only an exit interface is also displayed as `is directly connected`, yet its code is still `S` and its administrative distance is still 1. Trust the code letter, not the phrase.

A line such as `10.0.0.0/8 is variably subnetted, 4 subnets, 4 masks` is a heading, not a route. It says that the indented entries below it are subnets of `10.0.0.0/8` and that they use four different masks. No /8 route exists unless a coded line shows one.

Here is one more entry from R1's table, for you to read on your own:

```output R1 route excerpt
D    172.16.40.0/22 [90/3072] via 192.168.5.2, 00:12:07, GigabitEthernet0/1
```

**Try it.** For the entry above: (a) Which source supplied it? (b) What is its administrative distance? (c) What is 3072? (d) Which addresses does the prefix cover? (e) R1 forwards a packet for `172.16.42.9` with this route. Which destination IP address and which destination MAC address does the frame leaving R1 carry?

:::solution
(a) EIGRP, as an internal route: the code is `D`.

(b) 90, the first number in the brackets.

(c) The metric, here EIGRP's composite metric. It is not a hop count and cannot be compared with another protocol's metric.

(d) `172.16.40.0` through `172.16.43.255`. A /22 spans four values of the third octet.

(e) The destination IP address is still `172.16.42.9`. The destination MAC address belongs to the next hop, `192.168.5.2`, which R1 resolves with ARP on GigabitEthernet0/1.
:::

## Identify the route source

The code at the start of a line names the source that won decision 1 for that prefix. The legend at the top of `show ip route` lists many codes; these are the ones to know:

| Code | Meaning |
|---|---|
| `C` | Connected: the subnet of an interface that is up/up |
| `L` | Local: an address that belongs to this router, shown as a /32 |
| `S` | Static: a route from the configuration |
| `O` | OSPF route inside the router's own area (intra-area) |
| `O IA` | OSPF route learned from another area (inter-area) |
| `O E1`, `O E2` | OSPF external routes, brought into OSPF from another source |
| `D`, `D EX` | EIGRP internal and external routes |
| `R` | RIP route |
| `B` | BGP route |
| `*` | Candidate default, shown beside a source code as in `S*` |

The legend itself is printed above every full `show ip route`. You do not need to memorize all of it; you need to find a code in it quickly when an exhibit shows one you do not recognize:

```output R1# show ip route (top of output)
Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area
       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2
       E1 - OSPF external type 1, E2 - OSPF external type 2
       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2
       ia - IS-IS inter area, * - candidate default, U - per-user static route
       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP
       + - replicated route, % - next hop override
```

Connected and local routes need no configuration beyond the interface itself. IOS creates them when two conditions hold: the interface has an IPv4 address, and its status is up/up (Start here introduced the two status columns of `show ip interface brief`). The `C` route uses the address and mask to work out the subnet: `192.0.2.1` with mask `255.255.255.0` gives `192.0.2.0/24`. The `L` route keeps the full address with a /32 mask.

For an up/up interface configured as `192.0.2.1/24`, IOS installs two routes:

```output R1 route excerpt
C    192.0.2.0/24 is directly connected, GigabitEthernet0/1
L    192.0.2.1/32 is directly connected, GigabitEthernet0/1
```

The `C` line is the subnet: it is how R1 reaches other devices on that LAN. The `L` line is a /32 for R1's own address. Because /32 is the longest possible prefix, a packet addressed to `192.0.2.1` matches the `L` line and is handed to the router itself, while a packet to `192.0.2.10` matches only the `C` line and is sent out GigabitEthernet0/1. Both lines exist only while the interface is up/up. Shut the interface down or unplug it and both disappear, even though the address is still in the running configuration.

One variation appears in the lab: an interface with a /32 mask, such as a loopback, normally shows a single `C` line, because its subnet and its address are the same /32.

Recognize `D`, `R` and `B` when they appear in exhibits. The configuration work in this course is static routing and single-area OSPF only.

**Try it.** (a) Name the source behind each code: `C`, `L`, `S`, `O`, `O IA`, `D`, `R`, `B`. (b) What does the `*` in `S*` mean? (c) R1's GigabitEthernet0/3 is configured with `172.16.9.1 255.255.255.0` and is up/up. Write the two routes that IOS installs. (d) One packet arrives for `172.16.9.1` and another for `172.16.9.77`. Which line does each match, and what does R1 do with each? (e) The cable on GigabitEthernet0/3 is unplugged. What happens to the two routes? Is the address still in the running configuration? (f) An interface has an address but is administratively down. Does the table hold a `C` route for it? (g) A loopback is configured with `10.255.0.1 255.255.255.255`. How many lines does it normally show, and why? (h) An exhibit shows a route with the code `O E2`. What kind of route is it?

:::solution
(a) Connected, local, static, OSPF intra-area, OSPF inter-area, EIGRP, RIP and BGP.

(b) The route is a candidate default.

(c) `C 172.16.9.0/24 is directly connected, GigabitEthernet0/3` and `L 172.16.9.1/32 is directly connected, GigabitEthernet0/3`.

(d) `172.16.9.1` matches the `L` line, the longest prefix, and is handed to the router itself. `172.16.9.77` matches only the `C` line and is sent out GigabitEthernet0/3.

(e) Both routes disappear. The address stays in the running configuration.

(f) No. The route needs an address and an up/up interface.

(g) One `C` line, because its subnet and its address are the same /32.

(h) An OSPF external route, brought into OSPF from another source.
:::

## Compare sources with administrative distance

Suppose OSPF and RIP both offer a route to `10.50.0.0/16`. Their metrics cannot settle the choice, because OSPF counts cost and RIP counts hops. So IOS ranks the sources themselves. **Administrative distance**, or **AD**, is a number from 0 to 255 that says how much a router trusts a route source, and the lowest number wins. AD is local to the router: it is never advertised to neighbors, and an administrator can change it. In an exhibit, believe the number in the brackets over the default you memorized.

| Source | Default AD |
|---|---:|
| Connected | 0 |
| Static | 1 |
| External BGP | 20 |
| Internal EIGRP | 90 |
| OSPF | 110 |
| IS-IS | 115 |
| RIP | 120 |
| External EIGRP | 170 |
| Internal BGP | 200 |

Learn connected **0**, static **1**, EIGRP **90**, OSPF **110** and RIP **120** first; they answer most exam questions. An AD of **255** means the source is not trusted at all, and such a route is never installed.

Three sources offer exactly `10.50.0.0/16`: OSPF with cost 20, RIP with hop count 2, and a static route that was configured with AD 130. Compare only the distances: 110, 120 and 130. OSPF wins, and the table shows `O 10.50.0.0/16 [110/20]`. RIP's 2 is smaller than OSPF's 20, but hops and cost are different units and are never compared with each other. If OSPF loses the route, RIP takes over with `[120/2]`. If RIP loses it too, the static route is installed with `[130/0]`.

That static route is a **floating static route**: a static route deliberately given a higher AD than the primary source for the same prefix, so that it stays out of the table until the primary route disappears. While the primary is present, the floating route exists only in the running configuration, and `show ip route` does not list it. When it takes over it still needs a reachable next hop, like any static route.

The AD is the optional last number of the static-route command, as in `ip route 10.50.0.0 255.255.0.0 10.0.99.2 130`. Leave it out and the route gets the static default of 1, which beats every routing protocol. Chapter 18 builds and tests these routes.

:::trap
Administrative distance never chooses between a /16 and a /24. They are different prefixes, so both are installed, and the packet's destination chooses between them by longest prefix match. AD only compares routes to the identical prefix.
:::

**Try it.** Say what the routing table holds in each case. (a) RIP offers `10.60.0.0/16` at 3 hops and OSPF offers it at cost 400. (b) OSPF offers `10.70.0.0/16` at cost 20, and a static route to the same prefix is configured with no distance. (c) EIGRP offers `10.80.0.0/16` and RIP offers `10.80.5.0/24`. Which is installed, and which carries a packet to `10.80.5.9`? (d) OSPF holds `10.90.0.0/16`, and a static route to it is configured with distance 130. What does `show ip route static` show now, and what happens if the OSPF route is lost?

:::solution
(a) The OSPF route, `[110/400]`. Distance 110 beats 120, and 400 is never compared with 3 because cost and hops are different units.

(b) The static route, `[1/0]`. Distance 1 beats every routing protocol.

(c) Both are installed, because they are different prefixes. The packet uses the RIP /24: it is the longest match, and distance plays no part between different prefixes.

(d) Nothing for that prefix. The floating static route lost to OSPF and exists only in the running configuration. If the OSPF route disappears, the static route is installed as `[130/0]`.
:::

## Compare metrics and recognize equal-cost paths

Administrative distance chooses between sources. Inside one routing protocol, the **metric** chooses between paths. It is the protocol's own measure of how good a path is, and lower is better. OSPF adds up a **cost** for each outgoing interface along the path, based on bandwidth. RIP counts router **hops**. EIGRP calculates a composite value from bandwidth and delay. Because each protocol measures differently, a metric only means something next to another metric from the same protocol for the same prefix.

For example, R1's OSPF process learns `10.20.30.0/24` through one neighbor at a total cost of 20 and through another at a total cost of 30. Only the cost-20 path is installed. The other stays in OSPF's own database, ready if the first path fails.

Read the second bracketed number with its protocol in mind. In `[110/20]` the 20 is an OSPF cost, not a count of 20 routers; Chapter 21 shows the calculation. Static routes show a metric of 0.

Each protocol builds its number differently, and the exam expects you to know the inputs:

| Protocol | Metric | How it is built |
|---|---|---|
| OSPF | Cost | Sum of the outgoing interface costs; each cost is the reference bandwidth (100 Mbps by default) divided by the interface bandwidth, minimum 1 |
| EIGRP | Composite | Calculated from the slowest bandwidth and the total delay along the path by default |
| RIP | Hop count | Number of routers to cross; 15 is the maximum and 16 means unreachable |
| Static | 0 | Not calculated |

A quick OSPF example shows why a hop count would mislead. With the default reference bandwidth, a FastEthernet interface costs 1 and a 10 Mbps Ethernet interface costs 10. A path through three FastEthernet links costs 3; a path through one 10 Mbps link costs 10. OSPF installs the three-link path, which RIP would have rejected for having more hops.

When a protocol finds two or more paths with the same best metric, it installs them all, and the one prefix lists several next hops:

```output R1 route excerpt
O    10.20.30.0/24 [110/20] via 10.0.12.2, 00:01:10, GigabitEthernet0/0
                  [110/20] via 10.0.13.2, 00:01:10, GigabitEthernet0/2
```

This is **equal-cost multipath**, or **ECMP**. Both lines belong to the same prefix and show the same distance and metric. IOS routers install up to four equal-cost OSPF paths by default, and the limit is configurable.

CEF shares traffic across the paths per flow by default. It hashes the source and destination addresses, so every packet of one conversation takes the same next hop and arrives in order. So a single large transfer gets the bandwidth of one link, not both, and the two links rarely carry equal byte counts.

**Try it.** (a) OSPF finds two paths to one prefix, both at cost 30. What does the table show? (b) The costs are 30 and 40 instead. What does the table show, and where is the other path? (c) With two equal-cost paths installed, one user downloads one large file. Does the download use both links? (d) In `R 10.5.0.0/16 [120/4]`, what does the 4 mean? (e) What does a RIP metric of 16 mean?

:::solution
(a) One prefix with two next-hop lines, both `[110/30]`. That is equal-cost multipath.

(b) Only the cost-30 path. The other stays in OSPF's own database and is installed if the first fails.

(c) No. CEF shares traffic per flow, so every packet of that one conversation takes the same next hop.

(d) Four routers to cross. RIP's metric is a hop count.

(e) Unreachable. 15 hops is the most RIP can express.
:::

## Apply longest prefix match

Routes in a real table overlap. A /19 can cover a whole site, a /23 inside it one building, and a /25 inside that a single server segment. When a destination falls inside several of them, the router uses the match with the longest prefix length, because the longest prefix is the most specific statement about where that address lives. This is **longest prefix match**, and it has two steps:

1. **Match.** Decide which installed routes contain the destination address.
2. **Choose.** Among those, take the longest prefix length: /25 beats /24, and /24 beats /16.

A route contains a destination when the destination's first *n* bits equal the route's first *n* bits, where *n* is the prefix length. The bits after *n* can be anything. That is the whole test; the methods below are quick ways to apply it.

**Worked lookup 1: octet boundaries.** R1 has `10.0.0.0/8` via `10.0.0.2`, `10.20.0.0/16` via `10.0.0.3`, `10.20.30.0/24` via `10.0.0.4`, and a default route via `10.0.0.9`. When every prefix ends on an octet boundary, you compare whole octets.

- `10.20.30.7`: the first octet matches the /8, the first two match the /16, the first three match the /24. The /24 is the longest: next hop `10.0.0.4`.
- `10.20.31.7`: the third octet is 31, not 30, so the /24 does not match. The /16 is the longest match: `10.0.0.3`.
- `10.99.30.7`: only the /8 and the default match: `10.0.0.2`.
- `11.20.30.7`: only the default matches: `10.0.0.9`.

**Worked lookup 2: prefixes inside an octet.** Mistakes happen in step 1, because prefixes seldom end on an octet boundary. Use the block-size method from Chapter 5 to write each route's range first. A /19 has a block size of 32 in the third octet, a /21 has 8, a /23 has 2, and a /25 has 128 in the fourth octet.

| Installed prefix | Next hop | Address range covered |
|---|---|---|
| `172.16.32.0/19` | `10.0.0.2` | `172.16.32.0–172.16.63.255` |
| `172.16.40.0/21` | `10.0.0.3` | `172.16.40.0–172.16.47.255` |
| `172.16.44.0/23` | `10.0.0.4` | `172.16.44.0–172.16.45.255` |
| `172.16.44.128/25` | `10.0.0.5` | `172.16.44.128–172.16.44.255` |

Now look up four destinations:

- `172.16.44.9` is inside the /19, the /21 and the /23. It is not inside the /25, whose range starts at `.128`. The longest match is the /23, so the next hop is `10.0.0.4`.
- `172.16.44.200` is inside all four. The /25 wins: `10.0.0.5`.
- `172.16.45.200` looks similar, but the /25 covers only part of `172.16.44.x`. The /23 wins again: `10.0.0.4`.
- `172.16.60.7` is inside only the /19: `10.0.0.2`.

Notice what you did not use: the route codes, the administrative distances and the metrics. If the /25 were a static route with AD 200 and the /23 an OSPF route with AD 110, the /25 would still win for `172.16.44.200`.

**Worked lookup 3: bit by bit.** When ranges are close together, write the octet where the prefix ends in binary and compare only the first *n* bits. Here is a harder table:

| Installed prefix | Next hop | Bits compared in the octet where the prefix ends |
|---|---|---|
| `10.1.64.0/19` | `10.0.0.2` | third octet, first 3 bits: `010` |
| `10.1.96.0/19` | `10.0.0.3` | third octet, first 3 bits: `011` |
| `10.1.92.0/22` | `10.0.0.4` | third octet, first 6 bits: `010111` |
| `10.1.95.192/26` | `10.0.0.5` | fourth octet, first 2 bits: `11` |

- `10.1.95.200`. The third octet 95 is `01011111`: it starts `010`, so the first /19 matches, and it starts `010111`, so the /22 matches. The fourth octet 200 is `11001000` and starts `11`, so the /26 matches too. The /26 is longest: `10.0.0.5`.
- `10.1.95.100`. Same third octet, so the /19 and /22 match. The fourth octet 100 is `01100100` and starts `01`, not `11`, so the /26 does not. The /22 wins: `10.0.0.4`. Two hosts in `10.1.95.x` leave R1 by different next hops.
- `10.1.96.1`. The third octet 96 is `01100000`. It starts `011`, so only the second /19 matches; `011000` is not `010111`, so the /22 does not. Next hop `10.0.0.3`, although 96 is only one more than 95.

**Try it.** Using the same four routes, find the next hop for `10.1.91.255` and for `10.1.95.191`.

:::solution
For `10.1.91.255`, the third octet 91 is `01011011`. It starts `010`, so the first /19 matches, but its first six bits are `010110`, not `010111`, so the /22 (which covers 92–95) does not. The answer is `10.0.0.2`. For `10.1.95.191`, the /19 and /22 match as before; the fourth octet 191 is `10111111` and starts `10`, so the /26 (which covers .192–.255) does not. The answer is `10.0.0.4`.
:::

A route's action is not always "forward to a neighbor". An `L` route means deliver the packet to the router itself. A route to `Null0` means discard it: `Null0` is a virtual interface that drops everything sent to it, and engineers point static routes at it on purpose. The router never falls back to a shorter prefix once a longer one has matched. An installed /25 to `Null0` discards its traffic even when a working /24 and a default route also contain the destination. If the /25 is later removed, the next packet is matched against the routes that remain, and the /24 wins.

## Resolve next hops and use a default route

Choosing a route gives the router a next-hop IP address. Before it can send a frame, it needs two more things: the interface to send from and the next hop's MAC address.

Take `S 10.20.30.0/24 [1/0] via 10.0.12.2`. The line names no interface, so R1 looks up `10.0.12.2` in its own table, finds the connected route `10.0.12.0/30` on GigabitEthernet0/0, and now knows the exit interface. That second lookup is a **recursive lookup**. If no route covers the next hop, the static route cannot be installed.

On Ethernet, R1 then uses ARP to find a MAC address. Which address it asks for depends on the route. For a remote destination, R1 resolves the next-hop router: a packet to `10.20.30.50` causes an ARP request for `10.0.12.2`, and the frame goes to that router's MAC address while the packet still carries destination `10.20.30.50`. For a destination on a connected subnet, R1 resolves the destination host itself. A route can be installed while ARP for its next hop fails, so a correct route does not prove that the neighbor answers.

Put the pieces together and you have the full forwarding decision. Follow one packet from PC-A (`192.0.2.10`, gateway `192.0.2.1` on R1 Gi0/1) to PC-B (`198.51.100.200`), with R1 holding `S 198.51.100.0/24 [1/0] via 10.0.12.2` and R2 at `10.0.12.2` on the other end of R1 Gi0/0:

1. **Receive.** A frame arrives on R1 Gi0/1. Its destination MAC is R1 Gi0/1's own MAC, because PC-A sent it to its default gateway. R1 checks the frame check sequence, then removes the Ethernet header and trailer. The frame was only for this hop.
2. **Check the IP header.** R1 decrements the time-to-live (TTL) field by 1. If TTL reaches 0, R1 drops the packet and sends an ICMP time exceeded message to the source; this is how traceroute (Chapter 31) discovers each hop.
3. **Look up.** R1 applies longest prefix match to `198.51.100.200`. The best match is the static /24 with next hop `10.0.12.2`.
4. **Resolve the next hop.** The route names no interface, so R1 looks up `10.0.12.2` and finds `C 10.0.12.0/30` on Gi0/0. Exit interface: Gi0/0.
5. **Find the next hop's MAC.** R1 checks its ARP table for `10.0.12.2`. If an entry exists, it uses it. If not, it broadcasts an ARP request out Gi0/0 and drops the packet that triggered it; later packets go through once R2 answers. That drop is why the first ping from a router often shows `.!!!!` (one timeout, then four replies).
6. **Rewrite.** R1 builds a new Ethernet header: destination MAC is R2 Gi0/0's MAC, source MAC is R1 Gi0/0's MAC. Because the TTL changed, R1 recalculates the IP header checksum, and the new frame gets a new frame check sequence.
7. **Send.** The frame is queued on Gi0/0 and transmitted.

What stayed the same from end to end: the source IP `192.0.2.10` and destination IP `198.51.100.200`. What changed at R1: both MAC addresses, the TTL and the header checksum. R2 repeats steps 1 to 7, but its lookup matches a connected route, `C 198.51.100.0/24`, so in step 5 it resolves PC-B's own address, not another router's.

A **default route** is `0.0.0.0/0`. Its prefix length is zero, so there are no bits to compare and every IPv4 address is inside it. Because it is the shortest possible prefix, it loses to every other matching route and is used only when nothing else matches. A branch router with one uplink can carry a single default route instead of a route for every network beyond that uplink.

```output R1 default-route excerpt
Gateway of last resort is 10.0.12.2 to network 0.0.0.0
S*   0.0.0.0/0 [1/0] via 10.0.12.2
```

`S` says the route is static, and `*` marks it as a candidate default. The `Gateway of last resort` line names the next hop of the default route in use. Without a default route the line reads `Gateway of last resort is not set`, and a packet that matches no route is dropped. The router normally sends an ICMP destination unreachable message back to the source.

One display quirk can mislead you. `show ip route 203.0.113.9`, for a destination that only the default route matches, answers `% Network not in table` on IOS. That command reports a specific route and does not fall back to the default, although the packet itself is forwarded by the default. Read the full `show ip route`, or use `show ip cef 203.0.113.9`, before deciding that a destination has no route.

**Try it.** (a) R1 holds `S 10.20.30.0/24 [1/0] via 10.0.12.2`. Which two more facts does R1 need before it can send a frame, and how does it find each one? (b) R1 forwards a packet for `10.20.30.50` by that route. Which IP address does R1 send an ARP request for, and which destination IP address is in the packet that leaves? (c) The connected route `10.0.12.0/30` disappears, and no other route covers `10.0.12.2`. What happens to the static route? (d) In the walk from PC-A to PC-B, what does R1 change, and what does it leave alone? (e) A ping typed on R1 shows `.!!!!`. What is the usual cause of the one timeout? (f) R1 also holds routes to `10.0.0.0/8` and `10.20.0.0/16`, and a default route. Which route forwards a packet for `10.20.99.50`, and which forwards a packet for `203.0.113.9`? (g) `show ip route 203.0.113.9` answers `% Network not in table`, but a ping to that address succeeds. Explain.

:::solution
(a) The exit interface and the next hop's MAC address. A recursive lookup of `10.0.12.2` finds the connected route on Gi0/0, and ARP on Gi0/0 finds the MAC address.

(b) R1 sends the ARP request for `10.0.12.2`. The packet still carries the destination `10.20.30.50`.

(c) It leaves the routing table, because its next hop can no longer be resolved.

(d) R1 changes both MAC addresses, the TTL, the IP header checksum and the frame check sequence. It leaves the source and destination IP addresses alone.

(e) R1 had no ARP entry yet. It dropped the first packet while it sent the ARP request, and the later packets went through once the answer arrived.

(f) `10.20.0.0/16` for the first: it is the longest match, because `10.20.99.50` is outside `10.20.30.0/24`. The default route for the second, because nothing else matches.

(g) That command reports a specific route and does not fall back to the default route. The packet itself is forwarded by the default route. Read the full `show ip route`, or use `show ip cef 203.0.113.9`.
:::

## Verify the decision and its limits

When a destination is unreachable, work in a fixed order: read the whole table, find the route the destination matches, check that route's next hop, then test the traffic in both directions. Start with the full table, so that a more-specific route cannot hide from you:

```output R1# show ip route (excerpt)
Gateway of last resort is 10.0.12.2 to network 0.0.0.0     ← a default route is in use

     10.0.0.0/8 is variably subnetted, 4 subnets, 4 masks    ← heading, not a route
C       10.0.12.0/30 is directly connected, GigabitEthernet0/0   ← transit subnet to R2
L       10.0.12.1/32 is directly connected, GigabitEthernet0/0   ← R1's own address
O       10.20.30.0/24 [110/20] via 10.0.12.2, 00:04:18, GigabitEthernet0/0
S       10.20.30.128/25 is directly connected, Null0     ← static discard; wins for .128–.255
S*   0.0.0.0/0 [1/0] via 10.0.12.2                        ← candidate default, static
```

The four indented entries are a /30, a /32, a /24 and a /25, and the heading above them adds no /8 route. Look up two destinations. `10.20.30.150` is inside the /24 and the /25; the /25 is longer, so the packet is discarded at `Null0`. `10.20.30.50` is inside only the /24 and goes to `10.0.12.2`. This is the fault from the start of the chapter: two hosts in one subnet, two different routes. The default route serves only destinations that match none of the four entries, such as `198.51.100.10`.

Then narrow down with focused commands:

| Command | What it establishes |
|---|---|
| `show ip route` | All installed IPv4 routes and the gateway of last resort |
| `show ip route 10.20.30.150` | The specific installed route that matches this address |
| `show ip route static` | Installed static routes only; a floating static route that lost is not listed |
| `show ip route ospf` | Installed routes supplied by OSPF |
| `show running-config \| include ^ip route` | Configured static-route lines, whether installed or not |
| `show ip cef 10.20.30.150` | The CEF forwarding entry for this destination, default route included |
| `show ip arp` | IPv4-to-MAC resolution for neighbors |
| `show ip interface brief` | Interface addresses and up/down state |

The filter in `show running-config | include ^ip route` keeps only the lines that begin with `ip route`: `| include` keeps matching lines, and `^` anchors the match to the start of the line. Comparing that list with `show ip route static` shows which configured static routes are not installed, for instance a floating static route waiting behind OSPF.

In `show ip cef` output, **receive** means the router delivers the packet to itself, **attached** means the prefix is directly connected, and **drop** means discard.

Finally, test the traffic, and remember that routing is one-way. R1's table only moves the packet toward the destination. The reply is a new packet whose destination is the original sender, and every router on the way back looks it up independently. A correct route on R1 with no return route on the far router still produces a failed ping. Test from the user's PC where you can: a ping typed on R1 uses the address of R1's outgoing interface as its source, so it tests a different return route from the one the user's traffic needs.

These are the faults this method finds most often:

| Symptom | Check | Likely cause |
|---|---|---|
| Some hosts in one subnet work, others fail | `show ip route` for every prefix that contains the failing address | A more-specific route, often to `Null0` or a wrong next hop, covers part of the subnet |
| `show ip route` shows no route for a destination, yet traffic flows | `show ip cef <address>` and the gateway of last resort line | The default route carries it; the single-route command does not report defaults |
| A configured static route is missing from the table | `show running-config \| include ^ip route` and the route to its next hop | Next hop unreachable, exit interface down, or a better AD source holds the same prefix |
| Expected OSPF route shows as `S` instead | The AD in the brackets | A static route to the identical prefix has AD 1 and beats OSPF's 110 |
| Route is correct but pings fail | `show ip arp` on R1, then the routing table on the far router | Next hop not answering ARP, or no return route |
| Traffic uses the wrong of two paths | Prefix lengths of every matching route | A longer prefix wins regardless of AD or metric |

With these readings in hand you can answer every routing-table exhibit question by the same routine: list the matching prefixes, take the longest, then read that line's source, distance, metric and next hop.

**Try it.** Use the `show ip route` excerpt at the start of this section. Say which line each destination matches and what R1 does with the packet. (a) `10.20.30.200`. (b) `10.20.30.77`. (c) `10.0.12.1`. (d) `8.8.8.8`. (e) The default route is removed, and then someone adds `ip route 10.99.0.0 255.255.0.0 10.5.5.5`. No remaining route covers `10.5.5.5`. Does a route to `10.99.0.0/16` appear?

:::solution
(a) The /25 to `Null0`. The /24 and the default also match, but the /25 is the longest, so R1 discards the packet.

(b) The OSPF /24. `.77` is below `.128`, so the /25 does not match, and R1 forwards to `10.0.12.2`.

(c) The local /32. The connected /30 also matches, but /32 is longer, so R1 takes the packet for itself.

(d) Only the default route. R1 forwards it to `10.0.12.2`, the gateway of last resort.

(e) No. R1 cannot resolve the next hop, so the static route is not installed. It appears in `show running-config` and not in `show ip route`.
:::

## Exam focus

Given a `show ip route` exhibit, be able to:

- Name each field of an entry: route code, prefix and mask, administrative distance, metric, next hop and outgoing interface.
- Recall the default ADs: connected 0, static 1, eBGP 20, EIGRP 90, OSPF 110, RIP 120, external EIGRP 170, iBGP 200, and 255 for never installed.
- Explain which source is installed when several offer the same prefix, and why a floating static route is configured but missing from the table.
- Apply longest prefix match to prefixes that do not end on octet boundaries, including a local /32, a `Null0` route and the default route.
- Tell a connected subnet (`C`) from the router's own address (`L`), and recognize ECMP as one prefix with several next hops.
- Read `S*` and the gateway of last resort line, and say what happens to a packet when no route matches.
- State what an installed route does not prove: that the next hop resolves, or that a return route exists.

The v1.1 objectives list these fields and decisions one by one; v2.0 also requires interpreting routing-table output.
