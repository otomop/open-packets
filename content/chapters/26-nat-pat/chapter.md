---
id: nat-pat
number: 26
title: NAT and PAT
subtitle: Translate addresses, share an outside address, and verify both directions of a connection.
part: services
domain: services
minutes: { lesson: 95, lab: 50 }
summary: Configure static, dynamic pool and overload translations, read address and port mappings, and separate translation evidence from routing and application failures.
objectives:
  v1: ["4.1"]
  v2: ["4.3"]
prereqs: [static-routing-ipv4, tcp-udp-ports]
sectionIds:
  Identify the four address terms: the-four-address-terms
  Configure static NAT: static-nat
  Select sources and allocate a pool: dynamic-nat-with-a-pool
  Share an interface or pool with PAT: pat-overload-on-an-interface-or-a-pool
  Platform behavior and entry lifetimes: ios-xe-and-packet-tracer-specifics
sources:
  - { title: "Cisco IOS XE 17: NAT address conservation", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_iadnat-addr-consv-xe.html" }
  - { title: "Cisco: Configure Network Address Translation", url: "https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/13772-12.html" }
  - { title: "Cisco: Verify and troubleshoot basic NAT connectivity", url: "https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/221481-8605-13.html" }
  - { title: "Cisco IOS XE 17: Monitoring and maintaining NAT", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_iadnat-monmain-xe.html" }
  - { title: "Cisco: NAT order of operation", url: "https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/6209-5.html" }
  - { title: "Cisco: NAT translation command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-i4.html" }
  - { title: "RFC 1918: Private address space", url: "https://www.rfc-editor.org/rfc/rfc1918.html" }
  - { title: "RFC 3022: Traditional NAT and NAPT", url: "https://www.rfc-editor.org/rfc/rfc3022.html" }
---

A branch office has 200 hosts, and its provider has assigned it one public IPv4 address. The hosts use private addresses, which the Internet will not route back to you, and there are far too few public IPv4 addresses to give every host its own. The edge router has to make each host appear on the Internet as an address the provider will deliver replies to, and then hand every reply back to the right host.

That job is address translation. This chapter builds on the address and port pairs from Chapter 6 and the return-path checks from Chapter 18. By the end you will be able to name the four NAT address terms in any translation table, configure static NAT, a dynamic pool and PAT on IOS, and work out why a translation that looks correct still carries no traffic.

## Why translation exists

:::facts
- **NAT** changes IP address information. **PAT**, also called NAT overload, additionally distinguishes TCP/UDP translations by ports; ICMP query translation uses identifiers.
- RFC 1918 private ranges are `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`. They are usable in routed private networks but are not globally unique public Internet addresses.
- Static NAT supplies a configured address mapping. Ordinary dynamic NAT borrows an address from a pool. PAT allows multiple inside hosts to share an address.
- This chapter uses classic **inside source** NAT: mark the inside and outside interfaces, define the mapping, and verify the forward and return routes.
- `show ip nat translations` shows mappings; `show ip nat statistics` shows roles, allocation and counters. Neither command alone proves application success.
:::

**Network Address Translation (NAT)** rewrites the source or destination address of a packet as it crosses a router. The common case is a branch edge: hosts keep private addresses inside, and the router replaces each packet's source with an address the provider can route. The router records the substitution in a translation table so that it can reverse it on the reply.

Private addresses do not need NAT to be routed. Two company sites can route `10.0.0.0/8` between themselves like any other prefix. NAT is needed where the far side has no route back to your addresses, and the Internet has none for RFC 1918 space.

NAT is not a security feature. It encrypts nothing, and it is not an access policy: a static mapping makes an inside host reachable from outside, and only filtering decides what may reach it.

The chapter takes three forms in turn: **static NAT** (one fixed inside address to one fixed outside address), **dynamic NAT** (inside hosts borrow addresses from a pool) and **PAT** (many inside hosts share one address and are told apart by port).

## Identify the four address terms

Every packet through a NAT router involves two hosts, and each host can be known by two addresses, one on each side of the router. Cisco names the four possibilities with two words. The first word says whose address it is: **inside** is a host on your network, **outside** is a host on the far side. The second word says where the address is used: **local** on the inside network, **global** on the outside network. In this chapter only the inside host is translated, so the outside host's two addresses are the same.

| Term | Meaning in this example | Address |
|---|---|---|
| Inside local | Inside host on its own network | `10.20.30.10` |
| Inside global | The same host represented outside | `198.51.100.17` |
| Outside local | Outside server as the inside sees it | `203.0.113.10` |
| Outside global | Outside server on its own network | `203.0.113.10` |

```diagram
{"type":"topology","title":"One host has two address representations","caption":"The outside server's address is unchanged. Only the inside host's address changes across EDGE.","nodes":[{"id":"PC","kind":"pc","label":"PC-A","sub":"10.20.30.10","x":1,"y":3},{"id":"EDGE","kind":"router","label":"EDGE","sub":"NAT","x":4.5,"y":3,"highlight":true},{"id":"ISP","kind":"router","label":"ISP","x":8,"y":3},{"id":"WEB","kind":"server","label":"WEB","sub":"203.0.113.10","x":11,"y":3}],"links":[{"from":"PC","to":"EDGE","label":"inside local"},{"from":"EDGE","to":"ISP","label":"inside global .17","accent":true},{"from":"ISP","to":"WEB"}],"trace":{"flows":[{"path":["PC","EDGE","ISP","WEB"],"back":true,"label":"PC-A to WEB and back","tags":{"EDGE":"src 10.20.30.10 → 198.51.100.17","ISP":"dst 203.0.113.10 unchanged"},"backTags":{"WEB":"Reply dst 198.51.100.17","EDGE":"dst 198.51.100.17 → 10.20.30.10"}}]}}
```

The outbound packet changes from `10.20.30.10 → 203.0.113.10` to `198.51.100.17 → 203.0.113.10`. The reply arrives as `203.0.113.10 → 198.51.100.17`; EDGE restores the destination to `10.20.30.10`. The ultimate destination remains the server, not the ISP router's next-hop address.

Pin the four terms to that one exchange at the four points where you could capture it:

| Where the packet is | Source address (term) | Destination address (term) |
|---|---|---|
| 1. Request, PC-A to EDGE (inside) | `10.20.30.10` inside local | `203.0.113.10` outside local |
| 2. Request, EDGE to ISP (outside) | `198.51.100.17` inside global | `203.0.113.10` outside global |
| 3. Reply, ISP to EDGE (outside) | `203.0.113.10` outside global | `198.51.100.17` inside global |
| 4. Reply, EDGE to PC-A (inside) | `203.0.113.10` outside local | `10.20.30.10` inside local |

Two rules fall out of the table. First, every address seen on the inside network is a local address and every address seen on the outside is a global address. Second, the terms follow the hosts, not the fields: in the reply, PC-A's address moves to the destination field but is still the inside local or inside global address. EDGE rewrites the source on the way out (point 1 to 2) and the destination on the way back (point 3 to 4).

The outside local and outside global addresses differ only when the router also translates the outside host's address, for example when two merged networks use the same private range. CCNA questions with inside source NAT always show them as equal.

The `198.51.100.0/24` and `203.0.113.0/24` ranges used here are reserved for documentation and stand in for public addresses.

:::trap A viewpoint is not an address classification
If `192.168.4.20` is represented to a partner as `172.16.9.20`, the latter is the inside global address even though both are private. Identify the host and configured translation rather than guessing from the first octet.
:::

**Try it.** PC-B is `10.20.30.11`, and EDGE translates it to `198.51.100.21`. It talks to a server at `203.0.113.50`. (a) Name the four addresses. (b) Write the source and destination of the request on the inside, and then on the outside. (c) Write the source and destination of the reply on the outside, and then on the inside. (d) In the reply on the outside, which term names the destination address? (e) A branch host `192.168.4.20` is presented to a partner as `172.16.9.20`. Which term names `172.16.9.20`? (f) Do two sites of one company need NAT to route `10.0.0.0/8` between them?

:::solution
(a) Inside local `10.20.30.11`. Inside global `198.51.100.21`. Outside local and outside global are both `203.0.113.50`.

(b) Inside: `10.20.30.11 → 203.0.113.50`. Outside: `198.51.100.21 → 203.0.113.50`.

(c) Outside: `203.0.113.50 → 198.51.100.21`. Inside: `203.0.113.50 → 10.20.30.11`.

(d) Inside global. The term follows the host, not the field it sits in.

(e) Inside global, although both addresses are private.

(f) No. Private prefixes route like any others where both sides hold the routes. NAT is needed where the far side has no route back, as on the Internet.
:::

## Configure static NAT

**Static NAT** is a permanent one-to-one mapping that you type in. Use it for a host that outside clients must be able to reach first, such as a server. The entry is in the table before any traffic flows and never ages out, so the host is always known outside by the same address.

This example uses an IOS XE-style interface layout. EDGE's LAN is `10.20.30.0/24`, its outside link is `198.51.100.0/30`, and its neighbor is `.2`. The separate translation block is `198.51.100.16/28`. The lab supplies the neighbor and endpoints.

```ios EDGE
EDGE# configure terminal
EDGE(config)# interface gigabitethernet0/0/0
EDGE(config-if)# ip address 10.20.30.1 255.255.255.0
EDGE(config-if)# ip nat inside
EDGE(config-if)# no shutdown
EDGE(config-if)# exit
EDGE(config)# interface gigabitethernet0/0/1
EDGE(config-if)# ip address 198.51.100.1 255.255.255.252
EDGE(config-if)# ip nat outside
EDGE(config-if)# no shutdown
EDGE(config-if)# exit
EDGE(config)# ip nat inside source static 10.20.30.10 198.51.100.17
EDGE(config)# ip route 0.0.0.0 0.0.0.0 198.51.100.2
EDGE(config)# end
EDGE# show ip nat translations
```

Every form of NAT in this chapter needs the same three things. `ip nat inside` and `ip nat outside` mark the interfaces, and a packet is translated only when it crosses from one role to the other. An `ip nat inside source` rule defines the mapping; in the static form the address order is **inside local, then inside global**. And routing must work in both directions. A static entry appears in `show ip nat translations` as soon as you configure it, even when the roles or routes are wrong, so the entry alone does not show that traffic is passing.

The return route is the part most often forgotten. On the way out, EDGE routes the packet first and then translates its source. On the way back, EDGE translates the destination first and then routes toward the inside host. The reply arrives only if the upstream router has a route to `.17`, and its connected `198.51.100.0/30` does not contain `.17`. In the lab, a static route for `198.51.100.16/28` via EDGE provides it.

Static NAT works in both directions, which is the reason to use it. Dynamic NAT and PAT create an entry only when an inside host sends first. A static entry already exists, so WEB can open a connection to `198.51.100.17` and EDGE translates the destination to `10.20.30.10` on the way in. Once traffic flows, IOS adds a row per conversation under the permanent mapping:

```output EDGE# show ip nat translations (static NAT after PC-A pings WEB)
Pro  Inside global      Inside local       Outside local      Outside global
icmp 198.51.100.17:1    10.20.30.10:1      203.0.113.10:1     203.0.113.10:1   ← this conversation; ages out
---  198.51.100.17      10.20.30.10        ---                ---              ← the static mapping; permanent
```

The `:1` after each address is the ICMP query identifier, which stands in for a port. The address part of the flow row is the same as the static row, because static NAT never changes which global address the host uses.

Follow a connection that WEB opens, the case only static NAT allows. WEB sends to `198.51.100.17`, the address it was given for the server; the ISP router forwards it to EDGE using its route for `198.51.100.16/28`. The packet arrives on EDGE's outside interface, and this time EDGE rewrites the **destination**:

| Where the packet is | Source address (term) | Destination address (term) |
|---|---|---|
| 1. WEB's request, ISP to EDGE (outside) | `203.0.113.10` outside global | `198.51.100.17` inside global |
| 2. Request, EDGE to PC-A (inside) | `203.0.113.10` outside local | `10.20.30.10` inside local |
| 3. PC-A's reply, PC-A to EDGE (inside) | `10.20.30.10` inside local | `203.0.113.10` outside local |
| 4. Reply, EDGE to ISP (outside) | `198.51.100.17` inside global | `203.0.113.10` outside global |

The terms are exactly those of the outbound example; only the order of events has changed. That is the point of naming addresses by host and side rather than by field. In `show ip nat statistics`, a router with only this mapping reports `Total active translations: 1 (1 static, 0 dynamic; 0 extended)` before traffic, and the count of extended rows rises as conversations start.

**Static PAT** maps a TCP or UDP service instead of an entire address:

```ios EDGE
EDGE# configure terminal
EDGE(config)# ip nat inside source static tcp 10.20.30.50 80 198.51.100.18 80
EDGE(config)# end
```

This is what home routers call port forwarding. Only TCP port 80 on `.18` is delivered to the server at `10.20.30.50`. The mapping does nothing for other ports and leaves other NAT rules as they are.

**Try it.** (a) Write the static NAT rule that presents `10.20.30.25` as `198.51.100.19`. Which address comes first? (b) Name the three things every NAT configuration in this chapter needs. (c) The rule is in place and no traffic has passed. What does `show ip nat translations` show? (d) An outside client opens a connection to `198.51.100.19`. Does it reach the server? Would it with PAT alone? (e) The ISP router's only route toward EDGE is the connected `198.51.100.0/30`. What happens to packets for `198.51.100.19`? (f) Write the rule that forwards only TCP port 443 on `198.51.100.18` to `10.20.30.50`.

:::solution
(a) `ip nat inside source static 10.20.30.25 198.51.100.19`. The inside local address comes first, then the inside global.

(b) Interfaces marked `ip nat inside` and `ip nat outside`, an `ip nat inside source` rule, and routing that works in both directions.

(c) One row, the static mapping, with dashes in the outside columns. It is there before any traffic and never ages out.

(d) Yes. The static entry already exists, so EDGE translates the destination on the way in. With PAT alone it would not, because an entry is created only when an inside host sends first.

(e) They never reach EDGE. The /30 does not contain `.19`, so the ISP router needs a route for the translation block, such as `198.51.100.16/28` via EDGE.

(f) `ip nat inside source static tcp 10.20.30.50 443 198.51.100.18 443`.
:::

## Select sources and allocate a pool

Static NAT needs one outside address per host, typed in by hand. **Dynamic NAT** lets a group of hosts borrow addresses from a pool as they need them. It has three parts. An **access control list (ACL)** is a numbered list of `permit` and `deny` lines that match packets; here it picks out the source addresses to translate. A pool lists the outside addresses available. An inside-source rule connects the two. This is not an ACL's usual job, and it filters nothing here. A source that matches a `permit` is translated. A source that matches no line falls to the **implicit deny** at the end of every ACL, which here means only that this rule leaves it alone. Remove the static example before you configure this one.

```ios EDGE
EDGE# configure terminal
EDGE(config)# access-list 1 permit 10.20.30.0 0.0.0.255
EDGE(config)# ip nat pool PUBPOOL 198.51.100.20 198.51.100.21 netmask 255.255.255.240
EDGE(config)# ip nat inside source list 1 pool PUBPOOL
EDGE(config)# end
```

The second value in the ACL line is a **wildcard mask**, the inverse of a subnet mask: a zero bit must match and a one bit may be anything. `10.20.30.0 0.0.0.255` therefore matches every address in `10.20.30.0/24`. That is all the ACL knowledge NAT needs; [chapter 34](#/chapter/acls) teaches ACLs as filters, which is the role they take when applied to an interface with `ip access-group`.

A packet that the ACL does not select is still forwarded if a route exists. It leaves with its private source address unchanged, and normally no reply comes back. This is an exam trap: a wrong NAT ACL does not drop traffic at the router, it sends the traffic out untranslated.

PUBPOOL contains two addresses, `.20` and `.21`. Without overload, each inside host that is translating holds one pool address for itself, so two hosts can be translated at once. A third host gets no translation, and its packets are dropped until an entry times out or is cleared. `show ip nat statistics` shows this state as `total addresses 2, allocated 2 (100%)`.

Walk through it with the lab's three PCs. PC-A pings WEB first. Its source `10.20.30.10` matches ACL 1, so EDGE takes the first free pool address and builds two rows: an address row that reserves `.20` for PC-A, and a flow row for the ping.

```output EDGE# show ip nat translations (after PC-A and PC-B ping WEB)
Pro  Inside global      Inside local       Outside local      Outside global
icmp 198.51.100.20:1    10.20.30.10:1      203.0.113.10:1     203.0.113.10:1
---  198.51.100.20      10.20.30.10        ---                ---              ← .20 now belongs to PC-A
icmp 198.51.100.21:1    10.20.30.11:1      203.0.113.10:1     203.0.113.10:1
---  198.51.100.21      10.20.30.11        ---                ---              ← .21 now belongs to PC-B
```

PC-B gets `.21` the same way. Each address row stays until it has been idle for the dynamic NAT timeout, and while it stays, every new conversation from that host reuses the same address. When PC-C sends, its source matches the ACL, so EDGE must translate it, but there is no free address. EDGE drops the packet. It does not send it untranslated, which is the difference from an ACL that fails to match. The pool's counters record the failure:

```output EDGE# show ip nat statistics (excerpt)
Total active translations: 4 (0 static, 4 dynamic; 2 extended)
Outside interfaces:
  GigabitEthernet0/0/1
Inside interfaces:
  GigabitEthernet0/0/0
Hits: 12  Misses: 3
Dynamic mappings:
-- Inside Source
[Id: 1] access-list 1 pool PUBPOOL refcount 4
 pool PUBPOOL: netmask 255.255.255.240
        start 198.51.100.20 end 198.51.100.21
        type generic, total addresses 2, allocated 2 (100%), misses 1
```

Read it from the top. `Total active translations` counts every row; `extended` are the rows with ports or identifiers, so 4 rows with 2 extended means two address rows and two flow rows. The two interface lists are your check that `ip nat inside` and `ip nat outside` are on the interfaces you intended. `Hits` counts packets that found an existing entry and `Misses` counts packets that found none and needed a new one. The `Dynamic mappings` block names the ACL and pool each rule uses. Its last line is the capacity: `allocated 2 (100%)` says the pool is full, and the pool's own `misses 1` is PC-C's failed allocation. The fixes are a bigger pool, waiting for entries to age out, `clear ip nat translation *`, or adding `overload`.

The `netmask` in the pool command only describes the subnet the pool addresses belong to. It does not create a route, so the upstream router still needs its own route to the pool.

**Try it.** EDGE has `access-list 1 permit 10.20.30.0 0.0.0.255`, a pool holding `198.51.100.20` and `.21`, and `ip nat inside source list 1 pool PUBPOOL` with no overload. (a) PC-A, PC-B and then PC-C start pings to WEB. What happens to each? (b) A host at `10.20.40.9` behind EDGE sends a packet to WEB. Does EDGE drop it? (c) State the difference between the failures in (a) and (b) in one sentence each. (d) `show ip nat statistics` reads `Total active translations: 4 (0 static, 4 dynamic; 2 extended)`. What are the four rows? (e) Which line of that output shows that the pool is used up? (f) Does the `netmask` in the pool command give the upstream router a route to the pool?

:::solution
(a) PC-A gets `.20` and PC-B gets `.21`. PC-C matches the ACL and finds no free address, so EDGE drops its packets until an entry times out or is cleared.

(b) No. The ACL does not select it, so EDGE forwards it with its private source address unchanged. Normally no reply comes back.

(c) A source the ACL does not match leaves untranslated. A source the ACL matches, with no address free, is dropped at the router.

(d) Two address rows, one for each host, and two flow rows. The flow rows are the extended ones, because they carry identifiers.

(e) `total addresses 2, allocated 2 (100%)`. The `misses` count beside it records requests that found no address.

(f) No. It only describes the subnet the pool addresses belong to. The upstream router still needs a route to them.
:::

## Share an interface or pool with PAT

A pool without overload still needs one outside address per active host. **Port Address Translation (PAT)**, configured with the keyword `overload`, removes that limit by translating the source port as well as the source address. Every TCP or UDP conversation already has a source port, chosen by the client. The router records each inside address and port against the shared outside address and a port that is unique on that address. When a reply arrives, its destination address and port identify the table entry, and so the inside host.

Use one of these alternatives with the existing selector and interface roles:

```ios EDGE — interface overload
EDGE# configure terminal
EDGE(config)# ip nat inside source list 1 interface gigabitethernet0/0/1 overload
EDGE(config)# end
```

```ios EDGE — pool overload
EDGE# configure terminal
EDGE(config)# ip nat inside source list 1 pool PUBPOOL overload
EDGE(config)# end
```

The first form uses whatever address the outside interface has. It suits a site with a single provider-assigned address and needs no extra return route, because the upstream router already knows the connected link. The second form shares the pool's addresses. Its only difference from plain dynamic NAT is the word `overload`: leave it out and you are back to one address per host.

Here is the table after two clients connect to the same server, with the interface form configured:

```output EDGE# show ip nat translations (excerpt)
Pro Inside global          Inside local           Outside local        Outside global
tcp 198.51.100.1:49200      10.20.30.10:49200       203.0.113.10:443      203.0.113.10:443  ← PC-A; port kept
tcp 198.51.100.1:1024       10.20.30.11:49200       203.0.113.10:443      203.0.113.10:443  ← PC-B; port changed
```

Read each row left to right as "this outside address and port stands for this inside host and port, talking to this server". Row 1: PC-A's connection from port 49200 to WEB's HTTPS port 443 appears outside as `198.51.100.1:49200`. Row 2: PC-B also chose source port 49200. IOS keeps a client's original port when it is free on the shared address, but 49200 was already PC-A's, so IOS gave PC-B the first free port in the same range. IOS divides ports into the ranges 0–511, 512–1023 and 1024–65535 and searches from the start of the original port's range, so PC-B gets `1024`. There are no address-only `---` rows: with overload nothing is reserved per host, only per conversation.

Follow PC-B's connection out and back, with ports, to see what EDGE rewrites:

| Where the packet is | Source | Destination |
|---|---|---|
| 1. PC-B to EDGE (inside) | `10.20.30.11:49200` | `203.0.113.10:443` |
| 2. EDGE to ISP (outside) | `198.51.100.1:1024` | `203.0.113.10:443` |
| 3. WEB's reply, ISP to EDGE (outside) | `203.0.113.10:443` | `198.51.100.1:1024` |
| 4. EDGE to PC-B (inside) | `203.0.113.10:443` | `10.20.30.11:49200` |

At point 3, the destination address alone cannot identify PC-B, because both clients share `198.51.100.1`. The destination port, `1024`, picks out row 2, and EDGE restores both address and port.

```output EDGE# show ip nat statistics (excerpt, interface overload)
Total active translations: 2 (0 static, 2 dynamic; 2 extended)   ← both rows carry ports
Outside interfaces:
  GigabitEthernet0/0/1
Inside interfaces:
  GigabitEthernet0/0/0
Hits: 48  Misses: 2                                               ← 2 new flows, 48 packets matched
Dynamic mappings:
-- Inside Source
[Id: 2] access-list 1 interface GigabitEthernet0/0/1 refcount 2    ← rule, its ACL and the shared address
```

Every dynamic row is extended under PAT, and there is no pool block to fill up, because the rule names an interface. `refcount 2` is the number of translations currently using the rule.

Practice on a busier table. EDGE runs interface PAT on `198.51.100.1`:

```output EDGE# show ip nat translations
Pro Inside global          Inside local           Outside local        Outside global
tcp 198.51.100.1:51000      10.20.30.10:51000       203.0.113.10:443      203.0.113.10:443
tcp 198.51.100.1:1024       10.20.30.11:51000       203.0.113.10:443      203.0.113.10:443
tcp 198.51.100.1:51001      10.20.30.12:51001       203.0.113.20:80       203.0.113.20:80
```

**Try it.** Using the table above, say where EDGE delivers each packet. (a) A packet from `203.0.113.10:443` to `198.51.100.1:1024`. (b) A packet from `203.0.113.20:80` to `198.51.100.1:51001`. (c) A packet from `203.0.113.99:50500` to `198.51.100.1:3389`.

:::solution
(a) Row 2: destination rewritten to `10.20.30.11:51000`, so PC-B receives it. The address `198.51.100.1` is shared, and only the port `1024` separates PC-B from PC-A.

(b) Row 3: destination rewritten to `10.20.30.12:51001`, PC-C.

(c) No row has inside global port 3389, so EDGE has nothing to translate it to and it reaches no inside host. With PAT an outside host can only answer; to accept a new inbound connection you need static NAT or static PAT.
:::

Ping has no ports. For ICMP Echo, PAT uses the **query identifier** in the ICMP header, which the reply carries back, in place of a port. This is a different field from the IPv4 Identification field used for fragments.

| Property | Static NAT | Dynamic NAT | PAT overload |
|---|---|---|---|
| Address relationship | Configured one-to-one | Allocated one-to-one | Shared, with flow distinctions |
| Typical use | Predictable host representation | Pool for eligible hosts | Many clients using limited addresses |
| Source selector here | Explicit host | ACL | ACL |
| Initial mapping | Configured | Eligible traffic | Eligible traffic |
| Capacity check | Nonconflicting address | Free pool addresses | Translation/port and platform resources |

A port number is 16 bits, so one address can in theory carry about 65,000 translations for each protocol.

## Platform behavior and entry lifetimes

The commands in this chapter are the same on classic IOS and IOS XE. What differs is the interface names: IOS XE routers such as the 4331 use three-part names like `GigabitEthernet0/0/1`. Check `show ip interface brief` before you type an interface into a NAT rule.

Dynamic entries are temporary. Each has an idle timer and is removed when no packet has used it for that long. The IOS defaults are 24 hours for a dynamic NAT address entry and for an established TCP translation, 5 minutes for UDP and 1 minute for ICMP and DNS. Static entries have no timer.

```ios EDGE
EDGE# show ip nat translations verbose
EDGE# show ip nat statistics
```

The verbose form shows each entry's remaining lifetime. `clear ip nat translation *` removes every dynamic entry at once; the NAT rules and static mappings stay.

IOS refuses to remove a rule or pool that still has entries in use. Every dynamic row records which rule and pool created it, and the router needs that rule to translate the next packet of the conversation, so it will not delete the rule out from under a live entry. Typing `no ip nat pool PUBPOOL` while hosts hold pool addresses produces `%Pool PUBPOOL in use, cannot destroy`, and removing the `ip nat inside source list 1 pool PUBPOOL` rule is refused the same way. Clearing alone is often not enough, because a busy client creates a new entry a second later. The reliable order is: stop new translations by removing `ip nat inside` from the LAN interface (or stop the client traffic), run `clear ip nat translation *`, change the rule or pool, then put `ip nat inside` back. A single entry can also be cleared, for example `clear ip nat translation inside 198.51.100.20 10.20.30.10` for PC-A's pool address.

## Verify and troubleshoot

Check NAT in the order a packet meets it. Does the client reach its gateway? Does the router have a route out? Does the packet enter an `inside` interface and leave an `outside` one? Does the ACL select its source? Is an address or port free? Can the reply get back to the translated address? Test from a client. A ping typed on the router itself is sent from the outside interface's own address, is not translated and proves nothing about NAT.

The table's columns are **Inside global, Inside local, Outside local, Outside global**. That is the reverse of the static command, which takes the local address first. A row with `---` in the protocol and outside columns is an address-only mapping: a static entry, or a pool address that dynamic NAT has lent to a host. Rows with a protocol and ports are individual conversations.

Exam exhibits often show a single row and ask you to name an address. Read the header, not your memory of the command. Take `udp 198.51.100.1:53000 10.20.30.12:53000 203.0.113.53:53 203.0.113.53:53`. The first address column is inside global, `198.51.100.1:53000`: PC-C as the Internet sees it. The second is inside local, `10.20.30.12:53000`: PC-C's real address and port. The last two are the DNS server, `203.0.113.53` on UDP port 53, untranslated, so outside local equals outside global. The reply from the server leaves EDGE toward the LAN as source `203.0.113.53:53`, destination `10.20.30.12:53000`.

**Try it.** A row reads `tcp 198.51.100.21:1024 10.20.30.14:49152 203.0.113.10:80 203.0.113.10:80`. Which address is the inside global, what kind of NAT produced the row, and what are the source and destination of the server's reply as it arrives on EDGE's outside interface?

:::solution
The inside global is `198.51.100.21`, port 1024, the first column. The inside host is `10.20.30.14`, port 49152. The port was changed and `.21` is not the interface address `.1`, so this is PAT with a pool: `ip nat inside source list 1 pool PUBPOOL overload`. The reply arrives as source `203.0.113.10:80`, destination `198.51.100.21:1024`, both global addresses because the packet is on the outside.
:::

```output EDGE# show ip nat translations (static configuration, before traffic)
Pro Inside global      Inside local       Outside local      Outside global
--- 198.51.100.17      10.20.30.10        ---                ---  ← address mapping; no remote flow is identified
```

Most NAT faults on the exam are one of a few, and each leaves a different mark in the two show commands:

| Symptom | Check | Cause and fix |
|---|---|---|
| No new dynamic entries for anyone; clients fail | `show ip nat statistics`: the `Inside interfaces` and `Outside interfaces` lists | `ip nat inside` and `ip nat outside` swapped, or one missing. Put `ip nat inside` on the LAN interface and `ip nat outside` on the provider-facing one |
| Some hosts work; others have no rows and get no replies | `show access-lists` against the failing hosts' addresses | The NAT ACL does not match their source, so their packets leave untranslated. Correct the ACL's address and wildcard mask |
| Rows are created and `Hits` rise, but clients get no replies | `show ip route` on the upstream router for the inside global address | No route back to the inside global address or pool. Add a route for the translated block pointing to EDGE |
| Existing hosts work, new hosts fail; `allocated 2 (100%)` and rising pool `misses` | `show ip nat statistics`, pool block | Pool exhausted. Enlarge the pool, add `overload`, or clear idle entries |
| Only one host at a time (or one per pool address) gets out; the table shows `---` address rows | The `ip nat inside source` line in `show running-config` | `overload` missing from the rule. Add it, after clearing the table |
| A ping from EDGE to WEB works; a ping from PC-A fails | Repeat the test from the client | Router-originated traffic leaves from the outside address untranslated, so the router test proves nothing; work through the rows above |

Work one case through. PC-A reaches WEB and PC-C cannot; PC-B is switched off. `show ip nat translations` has rows for PC-A only. The interface lists in `show ip nat statistics` are correct, and the pool shows `allocated 1 (50%)`, so there is a free address. That leaves the selector. `show access-lists 1` reads `permit 10.20.30.8, wildcard bits 0.0.0.3`. A wildcard of `0.0.0.3` leaves only the last two bits free, so the line matches `.8` to `.11`: PC-A (`.10`) is selected and PC-C (`.12`) is not. PC-C's packets leave untranslated, so ISP has no route for their reply. Correcting the ACL fixes it without touching the NAT rule. In the same situation with `allocated 2 (100%)`, the answer would have been the pool.

**Try it.** After a change window, no client reaches WEB. `show ip nat translations` is empty even while PC-A pings. `show ip nat statistics` shows `Outside interfaces: GigabitEthernet0/0/0` and `Inside interfaces: GigabitEthernet0/0/1`, and `access-list 1 permit 10.20.30.0 0.0.0.255` is unchanged. What is wrong, and what is the fix?

:::solution
The roles are swapped: Gi0/0/0 is the LAN and must be `inside`, Gi0/0/1 faces the provider and must be `outside`. PC-A's packets enter an outside interface and leave an inside one, so the inside-source rule never applies, and no entries appear. On Gi0/0/0 enter `no ip nat outside` and `ip nat inside`; on Gi0/0/1 enter `no ip nat inside` and `ip nat outside`. The ACL and pool are correct and need no change.
:::

`debug ip nat` prints a line for each packet as it is translated, which lets you watch both directions in a lab. Lines for the outbound packets with none for the replies point at the return path. Debugging loads the CPU, so turn it on for one test and off again with `undebug all`.

After repair, repeat the same client request, inspect its translated values, confirm the application's response and save the verified configuration.

## Exam focus

- Inside or outside says whose address it is; local or global says where it is used. The inside global address is your host's translated address.
- Every form needs `ip nat inside`, `ip nat outside`, an `ip nat inside source` rule and a return route to the translated address.
- Static NAT is permanent and one-to-one: `ip nat inside source static LOCAL GLOBAL`.
- Dynamic NAT is an ACL, a pool and a rule joining them. Each active host holds one address, so the pool can run out.
- PAT adds `overload`, with a pool or with `interface`. Hosts share an address and are told apart by port.
- The NAT ACL selects and does not filter: an unmatched packet leaves untranslated. A matched packet that finds the pool full is dropped.
- Pin the terms to a packet: on the inside both addresses are local, on the outside both are global, and the reply keeps the same terms with source and destination swapped.
- In `show ip nat statistics`, check the inside and outside interface lists and the pool's `allocated` percentage and `misses`.
- `show ip nat translations`, `show ip nat statistics` and `clear ip nat translation *`, which removes dynamic entries only.
