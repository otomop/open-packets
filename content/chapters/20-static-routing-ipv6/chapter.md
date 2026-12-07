---
id: static-routing-ipv6
number: 20
title: Static routing (IPv6)
subtitle: Select a remote IPv6 path and scope link-local next hops to the correct interface.
part: routing
domain: routing
minutes: { lesson: 90, lab: 55 }
summary: Configure network, default, host and floating IPv6 routes. Verify forwarding, neighbor resolution, link-local scope and the return path with a controlled two-link lab.
objectives:
  v1: ["3.3", "3.3.a", "3.3.b", "3.3.c", "3.3.d"]
  v2: ["3.2", "3.2.a", "3.2.b", "3.2.c", "3.2.d"]
prereqs: [ipv6-addressing, static-routing-ipv4]
sectionIds:
  Apply the IPv4 routing method to IPv6: same-decision-different-addresses
  Enable addressing and forwarding: turning-on-ipv6-routing
  Choose an IPv6 route form: the-forms-of-ipv6-route
  Scope a link-local next hop: link-local-next-hops-need-a-link
  Network, default, host and floating routes: network-default-host-and-floating-routes
  Follow the request and reply: hosts-gateways-and-the-return-path
  Verify and troubleshoot: verify-and-troubleshoot
  Exam focus: exam-focus
sources:
  - { title: "Cisco: IPv6 Static Routing, IOS XE 17", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_ip6-route-static-xe.html" }
  - { title: "Cisco: IPv6 Route Command Reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipv6/command/ipv6-cr-book/ipv6-i4.html" }
  - { title: "Cisco: Understand the IPv6 Link-Local Address", url: "https://www.cisco.com/c/en/us/support/docs/ip/ip-version-6-ipv6/113328-ipv6-lla.html" }
  - { title: "Cisco: IPv6 Addressing and Basic Connectivity", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipv6_basic/configuration/15-mt/ip6b-15-mt-book/ip6-add-basic-conn.html" }
  - { title: "RFC 4291: IPv6 Addressing Architecture", url: "https://www.rfc-editor.org/rfc/rfc4291.html" }
  - { title: "RFC 4861: Neighbor Discovery", url: "https://www.rfc-editor.org/info/rfc4861/" }
  - { title: "RFC 5942: IPv6 Subnet Model", url: "https://www.rfc-editor.org/info/rfc5942/" }
  - { title: "Cisco: Route Selection in Cisco Routers", url: "https://www.cisco.com/c/en/us/support/docs/ip/enhanced-interior-gateway-routing-protocol-eigrp/8651-21.html" }
---

R1 has an IPv6 address on every interface, yet PC-A cannot reach PC-B on the LAN behind R2. Nothing is broken. R1 has no route to `2001:db8:20::/64`, so it drops the packet. You solved this problem for IPv4 in Chapter 18 with `ip route`. Here you solve it for IPv6 with `ipv6 route`.

Most of what you know carries over: longest prefix match, administrative distance, and the rule that a reply needs its own route. Three things are new. The router must be told to forward IPv6 at all, it finds the next hop's MAC address with Neighbor Discovery instead of ARP, and a link-local next hop such as `fe80::2` must be paired with an exit interface. By the end you will be able to configure network, default, host and floating IPv6 static routes, read them in the routing table, and find the fault when a route is installed but traffic still fails.

## Apply the IPv4 routing method to IPv6

:::facts
- IPv6 static routes use `ipv6 route prefix/length ...` in global configuration mode.
- An ordinary static route has administrative distance **1**. A floating route must have a higher distance than its preferred competitor for the same prefix.
- The default prefix is **::/0**. A single-address host route uses **/128**.
- A link-local next hop requires an **exit interface** in the IOS static-route command.
- Enable `ipv6 unicast-routing` for inter-interface IPv6 forwarding on the basic IOS router used here.
- Ethernet next-hop MAC resolution uses **Neighbor Discovery**, not ARP.
:::

A router chooses a route for an IPv6 packet the same way it does for IPv4: it uses the installed route with the longest prefix that contains the destination. A packet for `2001:db8:20::12` can match `2001:db8:20::12/128`, `2001:db8:20::/64` and `::/0`. If all three are installed, /128 wins. If that host route is removed, /64 wins. If neither specific prefix exists but a default does, `::/0` forwards the packet.

Administrative distance answers a different question. When two sources offer a route to the same prefix, the one with the lower distance is installed in the routing table. Distance never lets a shorter prefix beat a longer one: a /128 with distance 200 still beats a /64 with distance 1.

IPv4 and IPv6 have separate routing tables on the same router. A successful IPv4 ping shows that the cable and interface work, but it says nothing about the IPv6 addresses, routes or gateways. Start a fault report by asking which address family the destination is in, then read that family's table: `show ipv6 route`, not `show ip route`.

The examples use the documentation prefix `2001:db8::/32` and give every link a /64.

Longest prefix match is harder to see in IPv6 because the prefixes are written in hexadecimal. Each hex digit is 4 bits, so a prefix length that is a multiple of 4 ends on a digit boundary: a /48 fixes the first three hextets, a /56 the first two digits of the fourth hextet, a /60 its first three digits, and a /64 the whole fourth hextet. Write out the hextet in full, with its leading zeros, before you compare.

Work a second example with three nested routes: `2001:db8::/32`, `2001:db8:20::/48` and `2001:db8:20:40::/60`. The /60 fixes the fourth hextet's first three digits at `004`, so it covers `2001:db8:20:40::` through `2001:db8:20:4f:ffff:ffff:ffff:ffff`.

- `2001:db8:20:4a::5`: the fourth hextet is `004a`, which starts `004`. All three routes match; the /60 is longest and wins.
- `2001:db8:20:50::5`: the fourth hextet is `0050`, which starts `005`, so the /60 does not match. The /48 does, and wins over the /32.
- `2001:db8:21::1`: the third hextet is `0021`, not `0020`, so neither the /48 nor the /60 matches. Only the /32 does.

**Try it.** A router holds `::/0`, `2001:db8:a::/48`, `2001:db8:a:100::/56` and `2001:db8:a:1c0::/60`. Which route carries each packet? (a) To `2001:db8:a:1c7::9`. (b) To `2001:db8:a:1d0::1`. (c) To `2001:db8:a:200::1`. (d) To `2001:db8:b::1`. (e) A /128 with distance 200 and a /64 with distance 1 both contain a destination. Which is used? (f) An IPv4 ping through the router succeeds. What does that tell you about IPv6?

:::solution
(a) The /60. The fourth hextet is `01c7`, which starts `01c`, so all four routes match and the longest wins.

(b) The /56. `01d0` starts `01d`, so the /60 does not match. The /56 fixes only `01`.

(c) The /48. `0200` does not start `01`, so neither the /56 nor the /60 matches.

(d) The default. The third hextet is `000b`, not `000a`, so nothing more specific matches.

(e) The /128. Distance only chooses between sources for the same prefix. It never lets a shorter prefix beat a longer one.

(f) That the cable and the interfaces work. IPv6 has its own addresses, routes and gateways, so read that family's table.
:::

## Enable addressing and forwarding

A Cisco router forwards IPv4 by default but does not forward IPv6 until you enter `ipv6 unicast-routing`. Addressing the interfaces is not enough.

```ios R1
R1# configure terminal
R1(config)# ipv6 unicast-routing
R1(config)# interface gigabitethernet0/0
R1(config-if)# ipv6 address 2001:db8:12::1/64
R1(config-if)# ipv6 address fe80::1 link-local
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ipv6 interface brief
```

Each line has a different job. The global command lets R1 move IPv6 packets between interfaces. The first address line assigns `2001:db8:12::1` with a /64 prefix. The second replaces the automatically generated link-local address with `fe80::1`, which is easier to read and type as a next hop. `no shutdown` enables the interface; the link comes up when the peer and cable are also working.

:::trap Pinging the router proves little
Without `ipv6 unicast-routing`, a router still answers pings to its own IPv6 addresses. It behaves like a host: it replies, but it does not forward a PC's packet out of another interface. Test through the router, not just to it.
:::

Each addressed interface that is up adds two routes. A connected route (code `C`) describes the attached /64. A local route (code `L`) is a /128 for the router's own address. Do not confuse a local /128 with a **static host route**, which is a /128 you configure for a single address on some other device.

`ipv6 unicast-routing` also makes the router send Router Advertisements on its interfaces. That is how the SLAAC hosts from Chapter 19 learn their prefix and default gateway.

The missing command has a recognizable pattern. Every PC can ping its own gateway, the router can ping its neighbors, and yet nothing crosses the router. SLAAC hosts also lose their default gateway, because no Router Advertisements arrive. When you see that pattern, run `show running-config | include unicast-routing` before you look at a single route.

## Choose an IPv6 route form

`ipv6 route` takes a destination prefix and then says how to reach it: a next-hop address, an exit interface, or both.

| Form | Example | Interpretation |
|---|---|---|
| Recursive, next hop only | `ipv6 route 2001:db8:20::/64 2001:db8:12::2` | Resolve the next-hop address through another route |
| Exit interface only | `ipv6 route 2001:db8:20::/64 serial0/0/0` | Direct traffic onto the specified point-to-point interface |
| Fully specified | `ipv6 route 2001:db8:20::/64 gigabitethernet0/0 fe80::2` | Use this neighbor on this exact link |

A **recursive** route names only a next-hop address. The router must look that address up in the routing table to find the exit interface, which is the recursion. R1 can use `2001:db8:12::2` because it has the connected route `2001:db8:12::/64` on Gi0/0. If that connected route disappears, the static route is removed from the table as well. IOS does not use a default route to resolve a recursive IPv6 next hop.

Follow the two lookups for a packet to PC-B with only the recursive route configured:

1. R1 looks up the destination `2001:db8:20::12`. The longest match is `2001:db8:20::/64`, whose next hop is `2001:db8:12::2`. The route names no interface, so R1 is not finished.
2. R1 looks up `2001:db8:12::2`. It matches the connected `2001:db8:12::/64` on Gi0/0. Now R1 has an exit interface.
3. R1 resolves `2001:db8:12::2` to R2's MAC address with Neighbor Discovery on Gi0/0 and sends the frame.

The routing table shows the next hop exactly as you typed it, with no interface:

```output R1# show ipv6 route static
S   2001:DB8:20::/64 [1/0]
     via 2001:DB8:12::2                ← recursive: the interface comes from a second lookup
```

The same destination through a fully specified route lists both parts, `via FE80::2, GigabitEthernet0/0`. When you read a static entry, the presence or absence of the interface tells you which form was configured.

An **interface-only** route suits a point-to-point serial link, where only one device is at the other end. On Ethernet it causes trouble. With no next hop, R1 treats every address in the remote prefix as directly attached and sends a Neighbor Discovery request for PC-B itself onto the transit link. PC-B is behind R2 and never hears the request, so nothing answers. On Ethernet, always name the neighboring router as the next hop.

A **fully specified** route gives both the exit interface and the next hop. It is the only form that works with a link-local next hop, and the next section explains why. The router still has to resolve the next hop's MAC address with Neighbor Discovery, so the route can be installed and still fail if no device on that link owns the address.

Work all three forms for the route R2 needs back to PC-A's LAN, `2001:db8:10::/64`. R2's Gi0/0 is `2001:db8:12::2` and R1's end of that link is `2001:db8:12::1`, with link-local `fe80::1`.

| Form | R2 command | How R2's table shows it |
|---|---|---|
| Global next hop (recursive) | `ipv6 route 2001:db8:10::/64 2001:db8:12::1` | `via 2001:DB8:12::1` |
| Link-local next hop (fully specified) | `ipv6 route 2001:db8:10::/64 gigabitethernet0/0 fe80::1` | `via FE80::1, GigabitEthernet0/0` |
| Directly attached (exit interface only) | `ipv6 route 2001:db8:10::/64 gigabitethernet0/0` | `via GigabitEthernet0/0, directly connected` |

The first works because R2's connected `2001:db8:12::/64` resolves `2001:db8:12::1` to Gi0/0. The second works with no second lookup, and keeps working if the global transit addresses are renumbered. The third is installed, but on this Ethernet link R2 would send Neighbor Discovery requests for PC-A's own address, which R1 does not answer; it belongs on a point-to-point link. The global form also accepts an interface, `ipv6 route 2001:db8:10::/64 gigabitethernet0/0 2001:db8:12::1`, which is fully specified with a global next hop and skips the second lookup.

## Scope a link-local next hop

A link-local address is meaningful only on one link. Every link uses the same `fe80::/10` range, so `fe80::2` can exist on several of a router's links at once. Given `fe80::2` alone, IOS cannot tell which interface to send the packet out of. You must tell it.

The recursive method from the previous section cannot help either. A global next hop such as `2001:db8:12::2` is found by a second lookup in the routing table. No routing table entry covers `fe80::/10` link by link (R1 has no connected route that says `fe80::/64` is on Gi0/0 rather than Gi0/1), so a second lookup has nothing to match. The exit interface in the command takes the place of that lookup.

```diagram
{"type":"topology","title":"A link-local next hop includes its link","caption":"The two R2 interfaces deliberately use different link-local values in this lab so a wrong-interface error is visible.","nodes":[{"id":"r1","kind":"router","label":"R1","sub":"fe80::1 on each link","x":3,"y":3},{"id":"r2","kind":"router","label":"R2","sub":"Primary fe80::2; backup fe80::3","x":9,"y":3}],"links":[{"from":"r1","to":"r2","label":"2001:db8:12::/64; peer fe80::2","fromLabel":"Gi0/0","toLabel":"Gi0/0","accent":true},{"from":"r1","to":"r2","label":"2001:db8:13::/64; peer fe80::3","fromLabel":"Gi0/1","toLabel":"Gi0/1","style":"dashed"}],"trace":{"flows":[{"path":["r1","r2"],"via":[0],"label":"Packet for 2001:db8:20::/64","tags":{"r1":"2001:db8:20::/64 via fe80::2 Gi0/0","r2":"Destination not rewritten to fe80::2"}},{"path":["r1","r2"],"via":[1],"label":"A route pairing fe80::2 with Gi0/1","stop":"r1","stopText":"No fe80::2 on Gi0/1 · cannot deliver"}]}}
```

For R1's primary route, the next hop is **fe80::2 on GigabitEthernet0/0**. The correct command is:

```ios R1
R1# configure terminal
R1(config)# ipv6 route 2001:db8:20::/64 gigabitethernet0/0 fe80::2
R1(config)# end
```

IOS rejects a link-local next hop with no interface. It accepts any interface you supply, though, including the wrong one. If you pair `fe80::2` with Gi0/1, the route is installed while Gi0/1 is up, but R2's address on that link is `fe80::3`. No device answers for `fe80::2` there and the traffic is dropped.

To find the right pair, run `show ipv6 interface brief` on the peer and read the link-local address of the interface that faces you. `show ipv6 neighbors` on your own router lists the neighbors it has already resolved, each with its interface.

A link-local ping needs the same information. After `ping fe80::2`, IOS asks `Output Interface:`. Enter your own exit interface, such as `gigabitethernet0/0`, not the peer's. Packet Tracer 9.0.1 shows this prompt too, and the lab also tests the global transit addresses.

:::trap
The next hop can be link-local while the packet's destination is a remote global unicast address. The router resolves the local neighbor and forwards the original packet toward it. It does not replace the packet's destination with `fe80::2`.
:::

**Try it.** (a) A router has IPv6 addresses on its interfaces and no `ipv6 unicast-routing`. What still works, and what does not? (b) Write R2's route to `2001:db8:10::/64` through R1's link-local address `fe80::1` on Gi0/0. (c) You enter `ipv6 route 2001:db8:20::/64 fe80::2`. What does IOS do, and why? (d) The table shows `via 2001:DB8:12::2` with no interface. Which form was configured, and what must R1 hold for the route to work? (e) Why does the exit-interface-only form cause trouble on an Ethernet link? (f) After `ping fe80::2`, IOS asks `Output Interface:`. Which interface do you enter?

:::solution
(a) The router answers pings to its own addresses, as a host would. It forwards nothing between interfaces and sends no Router Advertisements, so SLAAC hosts have no default gateway.

(b) `ipv6 route 2001:db8:10::/64 gigabitethernet0/0 fe80::1`.

(c) It rejects the command. The same link-local address can exist on several links, so IOS needs the exit interface to know which link is meant.

(d) The recursive form, next hop only. R1 needs a route that covers `2001:db8:12::2`, here the connected `2001:db8:12::/64` on Gi0/0, to find the exit interface.

(e) With no next hop, the router treats every address in the remote prefix as directly attached. It sends a Neighbor Discovery request for the remote host itself onto the transit link.

(f) Your own exit interface, such as `gigabitethernet0/0`. Not the peer's.
:::

## Network, default, host and floating routes

The four route types the exam names are the same command with a different prefix length or distance.

A **network route** covers a remote subnet. In the diagram, R1's route to `2001:db8:20::/64` points to R2 on the primary link. R2 needs the matching route back to R1's LAN, `2001:db8:10::/64`.

A **default route** uses `::/0`, which matches every destination. Because it is the shortest possible prefix, it is used only when nothing more specific matches:

```ios R1
R1# configure terminal
R1(config)# ipv6 route ::/0 gigabitethernet0/0 fe80::2
R1(config)# end
```

In the table the default appears as `S   ::/0 [1/0]` with `via FE80::2, GigabitEthernet0/0` underneath. IPv6 has no "Gateway of last resort" line; the `::/0` entry is the default.

A default route only hands the packet to the next router. That router still needs a route to the destination and a route back to the source. In the lab the default reaches a loopback on R2, `2001:db8:99::8/128`, and R2 already has a return route to PC-A's LAN, so the ping succeeds.

A **host route** uses /128 and matches one address. With `2001:db8:20::12/128` pointing out of the backup link, only PC-B's address takes that path. Every other address in `2001:db8:20::/64` keeps using the /64 route. This holds even if the host route has distance 200, because the /128 and the /64 are different prefixes and distance compares only routes to the same prefix.

A **floating static route** is a backup for a prefix that already has a route. Give it the same prefix and a higher distance:

```ios R1
R1# configure terminal
R1(config)# ipv6 route 2001:db8:20::/64 gigabitethernet0/1 fe80::3 5
R1(config)# end
R1# show running-config
R1# show ipv6 route static
```

While the primary works, the distance-1 route is in the table and the distance-5 route sits in the running configuration only. When Gi0/0 goes down, IOS removes the primary and installs the backup. The backup still needs a working link, the correct neighbor on that link, and a return route on R2.

Two routes to the same prefix with equal distances are both installed and share the traffic. That is load balancing, not a backup.

The backup's distance has to be higher than whatever source supplies the primary. Here the primary is another static route at distance 1, so 5 works. When the primary is learned by a routing protocol, compare against that protocol's distance: OSPFv3 routes have distance 110, so a floating static backup for an OSPF-learned prefix needs a distance of at least 111. Give it 5 and the static route wins outright, and traffic leaves on the backup link while OSPF is healthy. This is the most common floating-route question on the exam.

A floating route takes over only when the primary leaves the routing table, which normally means its exit interface went down. It does not test the path. If R2 fails behind a switch, R1's interface stays up, the primary stays installed and the traffic is lost.

Put the four types together in one worked case. R1 holds the /64 network route via `fe80::2` on Gi0/0, the default `::/0` via `fe80::2` on Gi0/0, the host route `2001:db8:20::12/128` via `fe80::3` on Gi0/1, and the floating `2001:db8:20::/64` via `fe80::3` on Gi0/1 at distance 5. A packet for `2001:db8:20::12` matches the /128, the /64 and `::/0`; the /128 is longest, so it leaves on Gi0/1. A packet for `2001:db8:20::13` matches the /64 and `::/0`, and leaves on Gi0/0 through the distance-1 /64. A packet for `2001:db8:99::8` matches only `::/0`. Now Gi0/0 goes down. The distance-1 /64 and the default both leave the table, because both use Gi0/0, and the floating /64 is installed. `2001:db8:20::13` now leaves on Gi0/1, `2001:db8:20::12` still uses its /128, and `2001:db8:99::8` matches nothing and is dropped.

Practice on a table with more nesting than the lab's:

```output R1# show ipv6 route static
S   ::/0 [1/0]
     via FE80::2, GigabitEthernet0/0
S   2001:DB8:20::/48 [1/0]
     via FE80::3, GigabitEthernet0/1
S   2001:DB8:20:10::/60 [1/0]
     via FE80::2, GigabitEthernet0/0
S   2001:DB8:20:1F::/64 [5/0]
     via FE80::3, GigabitEthernet0/1
```

**Try it.** Using R1's static routes above, give the route used and the exit interface for each destination: (a) `2001:db8:20:1a::9`, (b) `2001:db8:20:1f::9`, (c) `2001:db8:20:20::9`, (d) `2001:db8:2::9`.

:::solution
The /60 fixes the fourth hextet's first three digits at `001`, so it covers fourth hextets `0010` to `001f`.

(a) `001a` starts `001`: the /60, the /48 and `::/0` match. The /60 is longest: Gi0/0 to `fe80::2`.

(b) `001f` matches the /64, the /60, the /48 and `::/0`. The /64 is longest: Gi0/1 to `fe80::3`. Its distance of 5 does not matter, because no other route to that same /64 competes with it.

(c) `0020` starts `002`, so the /60 and /64 do not match. The /48 does: Gi0/1 to `fe80::3`.

(d) The third hextet is `0002`, not `0020`, so even the /48 fails. Only `::/0` matches: Gi0/0 to `fe80::2`.
:::

## Follow the request and reply

Trace one ping to see every decision. PC-A is `2001:db8:10::11/64` with gateway `fe80::1`. PC-B is `2001:db8:20::12/64` with gateway `fe80::2`.

PC-A sees that PC-B is in a different prefix and sends the packet to its default gateway. It uses Neighbor Discovery to find R1's MAC address if it does not already have it. R1 receives the frame, reads the destination `2001:db8:20::12` and matches its /64 static route. It resolves `fe80::2` on Gi0/0 and sends a new Ethernet frame across the transit link.

R2 matches its connected LAN route and resolves PC-B. The IPv6 source and destination addresses stay the same from PC-A to PC-B. Each router replaces the Ethernet header and decrements the **Hop Limit**, the IPv6 field that does the job of the IPv4 TTL.

The request on each of the three links, with a starting Hop Limit of 64 (a common host default) and the MAC addresses written as the device and interface that own them:

| Link | Source MAC | Destination MAC | IPv6 source → destination | Hop Limit |
|---|---|---|---|---|
| PC-A → R1 Gi0/2 | PC-A | R1 Gi0/2 | `2001:db8:10::11 → 2001:db8:20::12` | 64 |
| R1 Gi0/0 → R2 Gi0/0 | R1 Gi0/0 | R2 Gi0/0 (resolved from `fe80::2`) | `2001:db8:10::11 → 2001:db8:20::12` | 63 |
| R2 Gi0/2 → PC-B | R2 Gi0/2 | PC-B | `2001:db8:10::11 → 2001:db8:20::12` | 62 |

`fe80::2` never appears in the packet. R1 uses it only to find which MAC address to put in the frame on the middle link.

The reply is a separate routing problem. PC-B sends it to its own gateway, and R2 must have a route that covers `2001:db8:10::11`. R1 then delivers it through its connected LAN. The forward and return paths may use different links, as long as both work.

:::trap A router's own ping can mislead you
When R1 pings PC-B, it sources the packet from its exit interface, `2001:db8:12::1`. R2 is connected to that prefix, so the reply returns even when R2 has no route to PC-A's LAN. Test from the PCs, and note the source address of every ping you rely on.
:::

**Try it.** Follow PC-B's echo reply back to PC-A. PC-B starts the Hop Limit at 64. (a) What is the Hop Limit on each of the three links? (b) On the middle link, which source and destination MAC addresses and which IPv6 addresses does the frame carry? (c) Does a link-local address appear anywhere inside the packet? (d) R1's own ping to PC-B succeeds, and PC-A's fails. What is the likely cause, and why did R1's ping work? (e) Which protocol finds the next hop's MAC address? (f) Must the reply use the same link as the request?

:::solution
(a) 64 from PC-B to R2, 63 from R2 to R1, and 62 from R1 to PC-A.

(b) MAC: R2 Gi0/0 to R1 Gi0/0. IPv6: `2001:db8:20::12` to `2001:db8:10::11`, the same on every link.

(c) No. A router uses the link-local next hop only to find which MAC address to put in the frame.

(d) R2 has no route back to `2001:db8:10::/64`. R1 sourced its own ping from `2001:db8:12::1`, a prefix R2 is connected to, so that reply came back.

(e) Neighbor Discovery. IPv6 does not use ARP.

(f) No. The forward and return paths are separate routing decisions and may use different links, as long as both work.
:::

## Verify and troubleshoot

`show ipv6 route static` lists the static routes that are installed:

```output R1# show ipv6 route static
S   2001:DB8:20::/64 [1/0]             ← destination, distance, metric
     via FE80::2, GigabitEthernet0/0  ← complete scoped next hop
```

After a primary-link failure, the backup entry replaces it:

```output R1# show ipv6 route static
S   2001:DB8:20::/64 [5/0]
     via FE80::3, GigabitEthernet0/1  ← different link and neighbor
```

The brackets hold administrative distance and metric. A static route's metric is 0. This command shows only installed routes, so a floating route that is waiting does not appear. Use `show running-config` to see every configured route. To ask which single route the router would use for one destination, add the address: `show ipv6 route 2001:db8:20::12`.

The full table is worth reading line by line once. This is R1 with both LAN routes working, before any host or default route is added:

```output R1# show ipv6 route (excerpt)
IPv6 Routing Table - default - 8 entries
Codes: C - Connected, L - Local, S - Static, U - Per-user Static route
       O - OSPF Intra, OI - OSPF Inter, OE1 - OSPF ext 1, OE2 - OSPF ext 2
C   2001:DB8:10::/64 [0/0]
     via GigabitEthernet0/2, directly connected      ← PC-A's LAN
L   2001:DB8:10::1/128 [0/0]
     via GigabitEthernet0/2, receive                 ← R1's own address on it
C   2001:DB8:12::/64 [0/0]
     via GigabitEthernet0/0, directly connected
L   2001:DB8:12::1/128 [0/0]
     via GigabitEthernet0/0, receive
C   2001:DB8:13::/64 [0/0]
     via GigabitEthernet0/1, directly connected
L   2001:DB8:13::1/128 [0/0]
     via GigabitEthernet0/1, receive
S   2001:DB8:20::/64 [1/0]
     via FE80::2, GigabitEthernet0/0                 ← the static route
L   FF00::/8 [0/0]
     via Null0, receive                              ← multicast, always present
```

Read each entry in three parts. The code in the left column says where the route came from: `C` connected, `L` local, `S` static, `O` OSPF. The prefix and the bracket follow, with `[distance/metric]`; connected and local routes show `[0/0]`. The indented `via` line says how to forward: an interface for a connected route, `receive` for an address that belongs to the router itself, and a next hop for a static route. The header counts entries, and each interface with a global address contributes two of them, a `C` and an `L`. If you expect a static route and only `C` and `L` lines are present, the route is configured wrongly or not eligible.

For one destination, the address form gives the decision directly:

```output R1# show ipv6 route 2001:db8:20::12
Routing entry for 2001:DB8:20::/64                   ← the prefix that matched
  Known via "static", distance 1, metric 0
  Route count is 1/1, share count 0
  Routing paths:
    FE80::2, GigabitEthernet0/0                      ← where the packet will go
```

Add the faulty host route from the lab and the first line changes to `Routing entry for 2001:DB8:20::12/128`, while `show ipv6 route 2001:db8:20::13` still reports the /64. This is the quickest way to prove which of several overlapping routes a destination uses.

Troubleshooting splits into two questions: is the route in the table, and if it is, why does traffic still fail?

**The route is configured but missing.** `show running-config | include ipv6 route` shows the command; `show ipv6 route static` does not show the route. IOS installs a static route only when it can use it, so check its conditions in order. Is the exit interface up/up in `show ipv6 interface brief`? For a recursive route, does a route other than the default cover the next-hop address? Is another source offering the same prefix with a lower distance? A floating route that is absent while the primary works is behaving correctly.

**The route is installed but not used, or used and failing.** Start from the destination: `show ipv6 route 2001:db8:20::12` reveals a more specific prefix that is taking the traffic. Then check the next hop on its link: `show ipv6 neighbors` should show it as `REACH` or `STALE` on the named interface, and the peer's `show ipv6 interface brief` should list that address on the facing interface. Then check the far router's route onward and back. Finally, if the packets never reach the router at all, look at the PC's gateway: a host with a wrong gateway address never hands the router anything to route.

The classic faults, each with the check that separates it from the others:

| Symptom | Check | Cause |
|---|---|---|
| PCs ping their own gateways; nothing crosses R1; SLAAC hosts have no default gateway | `ipv6 unicast-routing` line in `show running-config` | `ipv6 unicast-routing` missing |
| `ipv6 route ... fe80::2` is rejected | The command itself | Link-local next hop with no exit interface |
| Route installed, `show ipv6 neighbors` shows the next hop `INCMP` | Peer's `show ipv6 interface brief` on the facing interface | Link-local next hop paired with the wrong interface, or a mistyped next hop |
| R1's ping to PC-B works; PC-A's ping to PC-B fails | `show ipv6 route 2001:db8:10::11` on R2 | Missing return route on R2 for PC-A's LAN |
| No host in the remote LAN is reachable, or only some are | `show ipv6 route` for a failing address; compare the configured prefix with the LAN's | Wrong prefix or length. `2001:db8:2::/64` is a different subnet; `2001:db8:20::/80` covers only addresses whose fifth hextet is 0, so `2001:db8:20::12` works and SLAAC hosts fail |
| Configured route absent from the table | `show ipv6 interface brief`; for a recursive route, the route to the next hop | Exit interface down, or recursive next hop not covered by a non-default route |
| Traffic uses the backup link while the primary is healthy | Distances of both routes for the same prefix | Floating route's distance not higher than the primary's, for example 5 against OSPF's 110 |

`show ipv6 neighbors` shows the neighbor cache, IPv6's equivalent of the ARP table. `REACH` means the neighbor answered recently. `STALE` means the entry has not been confirmed lately; it is normal and is rechecked when traffic next uses it. `INCMP` (incomplete) means the router asked for the MAC address and has no answer yet. An entry that stays incomplete while pings fail points to a wrong next-hop address or the wrong interface. Check the interface column as well as the address, because the same `fe80::` address can appear on two links.

```output R1# show ipv6 neighbors
IPv6 Address                              Age Link-layer Addr State Interface
FE80::2                                     0 0050.0f12.0002  REACH Gi0/0   ← primary next hop, answered recently
FE80::3                                    12 0050.0f12.0003  STALE Gi0/1   ← backup neighbor, unused lately; normal
2001:DB8:10::11                             0 0060.2f84.0011  REACH Gi0/2   ← PC-A on the LAN
```

**Try it.** After a change, PC-A cannot reach PC-B. On R1, `show ipv6 route static` shows `S 2001:DB8:20::/64 [1/0] via FE80::2, GigabitEthernet0/1`, and `show ipv6 neighbors` shows `FE80::2` as `INCMP` on Gi0/1. Gi0/1 is up/up. What is wrong, and what is the fix?

:::solution
The route pairs `fe80::2` with the wrong link. R2's address on Gi0/1's link is `fe80::3`; `fe80::2` is R2's address on the Gi0/0 link. IOS accepted the command and installed the route because Gi0/1 is up, but its Neighbor Solicitations for `fe80::2` on Gi0/1 get no answer, so the entry stays `INCMP` and packets are dropped. Remove the route with `no ipv6 route 2001:db8:20::/64 gigabitethernet0/1 fe80::2` and enter `ipv6 route 2001:db8:20::/64 gigabitethernet0/0 fe80::2`.
:::

## Exam focus

The exam asks you to configure and verify four IPv6 static route types and to find the fault in a broken one. Make sure you can do each of these from memory:

- Write a network, default (`::/0`), host (`/128`) and floating route from an address plan.
- Reject `ipv6 route 2001:db8:20::/64 fe80::2` on sight: a link-local next hop needs an exit interface.
- Spot a link-local next hop paired with the wrong interface. The command is accepted and the route is installed, but traffic fails.
- Read `[1/0]` and `[5/0]` as distance and metric, and explain why a floating route is missing from `show ipv6 route static`.
- Tell the three forms apart in the table: `via 2001:DB8:12::2` alone is recursive, `via FE80::2, GigabitEthernet0/0` is fully specified.
- Set a floating backup for an OSPF-learned prefix above 110.
- Pick the forwarding route by longest prefix match first, and use distance only between routes to the same prefix.
- Name `ipv6 unicast-routing` when the router answers pings but does not forward.
- Check the return route whenever a router's ping works and a PC's ping fails.

Static routes do not adapt when the network changes. Chapter 21 returns to IPv4 and introduces OSPF, which learns routes from neighboring routers, and Chapter 22 applies it to IPv6. Longest prefix match, next-hop scope and the return path stay your checks when routes are learned automatically.
