---
id: capstone-branch-network
number: 44
title: "Capstone: the branch network"
subtitle: Combine switching, routing, addressing, translation and access policy, then verify the complete path.
part: capstone
domain: none
minutes: { lesson: 125, lab: 345 }
summary: Build a small branch and HQ network, record expected behavior, and diagnose separate trunk, OSPF and ACL faults from evidence.
objectives:
  v1: ["1.6", "2.1", "2.1.c", "2.2", "2.4", "2.5", "3.3", "3.4", "4.2", "4.3", "4.5", "4.6", "4.8", "5.3", "5.6"]
  v2: ["1.7", "2.1", "2.1.b", "2.1.c", "2.2", "2.4", "2.5", "3.1", "3.2", "3.3", "4.1", "4.3", "4.6", "5.6"]
prereqs: [ospfv2, nat-pat, acls, dhcp, etherchannel, stp-protection, ntp-syslog-snmp, ios-essentials, dns, troubleshooting-toolkit]
sectionIds:
  Define the required behavior: what-the-branch-must-do
  Plan addresses and packet paths: the-addressing-plan
  Establish the Layer 2 path: build-order-layer-2-first
  Add gateways, DHCP and OSPF: the-branch-router-subinterfaces-dhcp-and-ospf
  Connect the simulated external network: hq-and-the-internet-edge
  Apply policy and management controls: policy-and-management
  Verify the design and isolate faults: verify-and-troubleshoot
sources:
  - { title: "Cisco: CCNA v1.1 topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Configure NAT", url: "https://www.cisco.com/c/en/us/support/docs/ip/network-address-translation-nat/13772-12.html" }
  - { title: "Cisco: Configure commonly used IP ACLs", url: "https://www.cisco.com/c/en/us/support/docs/ip/access-lists/26448-ACLsamples.html" }
  - { title: "Cisco: Configuring OSPF", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_ospf/configuration/15-mt/iro-15-mt-book/iro-cfg.html" }
  - { title: "Cisco: Troubleshoot OSPF route database issues", url: "https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/7112-26.html" }
  - { title: "Cisco: Configure SSH on routers and switches", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html" }
  - { title: "Cisco: Catalyst IOS EtherChannel configuration", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3560/software/release/15-0_1_se/configuration/guide/scg3560/swethchl.html" }
  - { title: "Cisco: IOS XE DHCP server", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_config-dhcp-server-xe.html" }
  - { title: "RFC 5737: Documentation address blocks", url: "https://www.rfc-editor.org/rfc/rfc5737" }
---
A new branch office opens on Monday. Staff need addresses, the Internet and the HQ servers. Guests need the Internet and nothing else. You need to manage all of it from your desk. No single feature delivers that: the VLAN has to reach its gateway, the gateway needs a route, the return path has to exist, and NAT and the ACLs have to agree about the same packets.

You have built each of those pieces in its own chapter. This capstone joins them: VLANs, trunks, EtherChannel and spanning tree at Layer 2; router-on-a-stick, DHCP and OSPF at Layer 3; PAT at the edge; and an ACL, SSH, NTP and syslog on top. The lab contains every command. This lesson teaches what no earlier chapter did: how to turn a list of requirements into a build order and an addressing plan, how to prove each stage works before you build on it, and how to find a fault in a network where five technologies meet. By the end you can build the branch from its specification and locate a fault by reading evidence.

## Define the required behavior

:::facts
- This isolated IPv4 design uses staff VLAN **10**, guest VLAN **20**, management VLAN **99**, and an unused native VLAN **999**.
- SW1 and SW2 form **LACP Port-channel1**. SW1 is the Rapid PVST+ root. If one member link fails, traffic continues over the other, with a brief loss.
- R1 provides the VLAN gateways and local DHCP pools. It forms one OSPF area **0** adjacency with R2.
- R2 has the static default toward the simulated ISP and performs interface **PAT** for the two client subnets.
- The guest ACL permits DHCP, ICMP echo replies to staff, and external access, while denying other packets toward the specified internal networks. It does **not** track sessions.
- Only the staff subnet is permitted by the lab's VTY access list. SSH-only transport is separate from that source restriction.
:::

Write an **acceptance test** as a source, destination, service and expected result. “The network works” is too broad. “The guest PC obtains the correct lease and opens the external HTTP page, while a new guest ping to the staff PC fails” can be reproduced and compared after a change.

Before starting the build, explain one packet from a client to a remote server and its reply: the VLAN, gateway, route lookup, any translation and each ACL direction it meets. If one stage is unclear, revise its chapter from the table below first.

### From requirements to a build order

A requirements list says what the network must do, not the order to build it. The order comes from dependencies: a feature can be tested only when everything beneath it works, so build bottom-up and verify each stage before the next.

- **Layer 1 and 2 before Layer 3.** R1's G0/0.20 answers only frames tagged 20. Configure R1 first and a failed guest ping could be a router or a switch fault; build in order and it can only be the new layer.
- **Addressing before routing.** OSPF `network` statements, the DHCP pools, NAT-LANS and GUEST-IN all copy prefixes from the plan. A number changed later must be changed in every one of them.
- **Routing before services.** PAT translates only packets that reach R2, and R2 must route each reply back inside. A service tested before routing works fails for a reason unrelated to the service.
- **Services before security.** An ACL turns a working path into a deliberate failure. Applied too early, every failed test has two explanations: the policy, or a fault not yet found.
- **Verify at every stage.** A fault caught at its own stage costs one `show` command; caught three stages later, it costs a search.

For this branch the dependencies give seven build stages and a fault stage. The last column is where to revise when a stage will not pass its check.

| Stage | Lab steps | What you build | What must already work | Revise in |
|---|---|---|---|---|
| 1 Physical and external | 1 | Cabling, SRV-HQ, SRV-REMOTE, ISP | Nothing | [Chapter 03](#/chapter/cabling-and-interfaces) |
| 2 Layer 2 | 2–3 | VLANs, access ports, trunks, Po1, SW1 as root, management SVIs | Cabling | Chapters [09](#/chapter/vlans-and-access-ports), [10](#/chapter/trunks-dtp), [13](#/chapter/etherchannel), [14](#/chapter/spanning-tree), [15](#/chapter/stp-protection) |
| 3 Gateways and addressing | 4 | R1 subinterfaces, DHCP pools | Tagged VLANs 10, 20 and 99 reach R1 | Chapters [05](#/chapter/subnetting-vlsm), [11](#/chapter/inter-vlan-routing), [24](#/chapter/dhcp) |
| 4 Routing | 5 | Transit /30, OSPF, R2's static default | Gateways up; prefixes fixed | Chapters [17](#/chapter/routing-table), [18](#/chapter/static-routing-ipv4), [21](#/chapter/ospfv2) |
| 5 Edge services | 6 | PAT, browsing by name | Routes in both directions | Chapters [25](#/chapter/dns), [26](#/chapter/nat-pat) |
| 6 Security | 7–8 | GUEST-IN, SSH, MGMT-SOURCES | Every allowed flow passes | Chapters [08](#/chapter/ios-essentials), [34](#/chapter/acls) |
| 7 Management and baseline | 9–10 | NTP, syslog, saved baseline | Routes to SRV-HQ | [Chapter 27](#/chapter/ntp-syslog-snmp) |
| Faults and handover | 11–19 | Three controlled faults | A saved baseline | [Chapter 31](#/chapter/troubleshooting-toolkit) |
| Blind tickets | 20–22 | Three faults to find from the symptom alone | The handover file | [Chapter 31](#/chapter/troubleshooting-toolkit) |

NTP and syslog can follow security because GUEST-IN filters only traffic entering G0/0.20; packets the devices send themselves never meet it.

Each requirement maps to an implementation and to the evidence that proves it:

| Requirement | Implementation | Evidence to collect |
|---|---|---|
| Carry VLANs between switches and R1 | Access ports, LACP trunk, router trunk | VLAN membership, allowed/active VLANs, STP forwarding state |
| Address clients automatically | R1's two DHCP pools | Actual lease, mask, gateway, DNS and server binding |
| Reach HQ and the external test server | OSPF, R2 default, PAT | Neighbor, specific/default routes, application result and translation |
| Restrict guest traffic | Inbound extended ACL on R1's guest subinterface | Positive and negative tests with matching counter changes |
| Manage and observe the branch | Local SSH, staff-only VTY access, NTP and syslog | Fresh login, rejected source, selected time source and received log |

This is a teaching design. It has one router uplink, one WAN path and shared lab credentials, so the EtherChannel protects only the inter-switch link. IPv6, wireless, secure file transfer and automation stay in their own labs.

The evidence discipline from chapter 43 still applies when no AI is involved: keep a measured result separate from a hypothesis, choose a test that distinguishes competing causes, and verify the intended behavior after a repair. Chapter 45 then asks you to transfer these habits to a changed design with less guidance.

**Try it.** (a) Rewrite "the guest network works" as an acceptance test. (b) Why are the VLANs and trunks built before R1's subinterfaces? (c) Why is GUEST-IN applied only after PAT is proven? (d) The plan changes the guest subnet to `10.10.30.0/24`. Which parts of the configuration copy that prefix? (e) What must already work before you test browsing by name? (f) NTP and syslog are configured after GUEST-IN. Why does the ACL not block them?

:::solution
(a) Name a source, a destination, a service and the expected result. For example: PC-GUEST obtains a lease in `10.10.20.0/24` and opens the external HTTP page, and a new guest ping to the staff PC fails.

(b) R1's subinterface answers only frames tagged for its VLAN. With Layer 2 proven first, a failed gateway ping can only be a fault in the new layer.

(c) An ACL turns a working path into a deliberate failure. Applied too early, every failed test has two explanations: the policy, or a fault not yet found.

(d) R1's guest subinterface, the DHCP pool and its exclusions, the OSPF `network` statement, NAT-LANS on R2 and GUEST-IN. That is why addressing is fixed before routing.

(e) Routes in both directions, which is stage 4. PAT translates only packets that reach R2, and R2 must route each reply back inside.

(f) GUEST-IN filters only traffic that enters G0/0.20. Packets the devices send themselves never meet it.
:::

## Plan addresses and packet paths

The VLAN numbers and subnet numbers resemble each other for readability. They are independent values: changing a subnet does not require changing its VLAN ID. Infrastructure addresses are separate so you can recognize a router's source address when a test behaves differently from a client test.

| Segment | Prefix | Assigned addresses |
|---|---|---|
| Staff, VLAN 10 | `10.10.10.0/24` | R1 `.1`; DHCP candidates `.50–.254` |
| Guest, VLAN 20 | `10.10.20.0/24` | R1 `.1`; DHCP candidates `.50–.254` |
| Management, VLAN 99 | `10.10.99.0/24` | R1 `.1`, SW1 `.11`, SW2 `.12` |
| R1–R2 transit | `10.255.12.0/30` | R1 `.1`, R2 `.2` |
| HQ services | `10.255.20.0/24` | R2 `.1`, SRV-HQ `.10` |
| R2–ISP | `203.0.113.0/24` | R2 `.1`, ISP `.2` |
| External service | `198.51.100.0/24` | ISP `.1`, SRV-REMOTE `.10` |

The external ranges are documentation space, not public Internet services. Each DHCP pool has **205 addresses** to lease, `.50` to `.254`, after the exclusion of `.1–.49`. The server can hand out any free address in that range, so record the lease each client actually receives.

### Deriving the plan from host counts

Chapter 05's rule: a prefix with *h* host bits has 2^*h* − 2 usable addresses, since the all-zeros address names the network and the all-ones address is the broadcast. Give each segment the smallest *h* that fits, allocate largest first, and start each block on a multiple of its size so blocks cannot overlap.

**Worked example 1: a client VLAN.** Each client subnet reserves `.1–.49` (49 addresses) and leases 205, so it needs 254 usable addresses. Seven host bits give 2^7 − 2 = 126, too few; eight give 2^8 − 2 = 254, an exact fit. That is a /24, mask `255.255.255.0`, block size 256, so any `.0` address is a valid start; the plan picks third octets equal to the VLAN IDs.

**Worked example 2: the transit link.** R1–R2 needs two addresses. One host bit gives 0 usable; two give 2^2 − 2 = 2. That is a /30, mask `255.255.255.252`, block size 4. The first block of `10.255.12.0/24` has network `.0`, R1 `.1`, R2 `.2` and broadcast `.3`; the next /30 would start at `.4`. The OSPF wildcard is `255.255.255.255` minus the mask, `0.0.0.3`.

Allocated largest first, the plan reads:

| Order | Segment | Addresses needed | Host bits | Prefix | Block in this plan |
|---|---|---|---|---|---|
| 1 | Staff, VLAN 10 | 254 | 8 | /24 | `10.10.10.0`–`10.10.10.255` |
| 2 | Guest, VLAN 20 | 254 | 8 | /24 | `10.10.20.0`–`10.10.20.255` |
| 3 | HQ services | Set by HQ | 8 | /24 | `10.255.20.0`–`10.255.20.255` |
| 4 | Management, VLAN 99 | 3 today | 3 minimum | /24 by choice | `10.10.99.0`–`10.10.99.255` |
| 5 | R1–R2 transit | 2 | 2 | /30 | `10.255.12.0`–`10.255.12.3` |

No two /24s share their first three octets, and the /30 sits in `10.255.12.0/24`, which nothing else uses, so nothing overlaps. Management gets more than its minimum because private space is plentiful and a third octet equal to the VLAN ID is readable at a glance.

The grouping is a design decision too: clients in `10.10.0.0/16`, infrastructure in `10.255.0.0/16`. GUEST-IN line 60, `deny ip 10.10.20.0 0.0.0.255 10.255.0.0 0.0.255.255`, therefore blocks the transit link and the HQ server with one entry.

**Try it.** The management VLAN holds three devices today. Size it for those three plus three more switches. Give the prefix, the mask and the range if the block starts at `10.10.99.0`, and say whether the current addresses still fit.

:::solution
Six addresses need three host bits: 2^3 − 2 = 6. That is a /29, mask `255.255.255.248`, block size 8: network `10.10.99.0`, usable `.1–.6`, broadcast `.7`. R1's `.1` fits, but SW1's `.11` and SW2's `.12` fall in the next block, `10.10.99.8/29`, so both switch SVIs would need new addresses. The plan keeps the /24 to avoid that.
:::

```diagram
{"type":"topology","title":"Fig 44.1 — The integrated branch","caption":"Staff traffic crosses R1 for routing and R2 for external translation; the guest also depends on the inter-switch trunk.","nodes":[{"id":"S","kind":"pc","label":"PC-STAFF","sub":"VLAN 10","x":0.5,"y":1},{"id":"G","kind":"pc","label":"PC-GUEST","sub":"VLAN 20","x":0.5,"y":5},{"id":"SW1","kind":"switch","label":"SW1","sub":"Root · .99.11","x":2.7,"y":1},{"id":"SW2","kind":"switch","label":"SW2","sub":".99.12","x":2.7,"y":5},{"id":"R1","kind":"router","label":"R1","sub":"Gateways / DHCP","x":5,"y":3},{"id":"R2","kind":"router","label":"R2","sub":"HQ / PAT","x":7.3,"y":3},{"id":"HQ","kind":"server","label":"SRV-HQ","sub":"10.255.20.10","x":7.3,"y":5.5},{"id":"ISP","kind":"router","label":"ISP","x":9.5,"y":3},{"id":"WEB","kind":"server","label":"SRV-REMOTE","sub":"198.51.100.10","x":11.7,"y":3}],"links":[{"from":"S","to":"SW1"},{"from":"G","to":"SW2"},{"from":"SW1","to":"SW2","label":"Po1 · two members","accent":true},{"from":"SW1","to":"R1","label":"802.1Q"},{"from":"R1","to":"R2","label":"OSPF · /30"},{"from":"R2","to":"HQ"},{"from":"R2","to":"ISP","label":"PAT outside"},{"from":"ISP","to":"WEB"}],"trace":{"flows":[{"path":["G","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"Guest HTTP request","tags":{"SW2":"VLAN 20 · over the Po1 trunk","R1":"Gateway 10.10.20.1 · routes to R2","R2":"PAT · 10.10.20.x → 203.0.113.1"},"backTags":{"ISP":"dst 203.0.113.1 · connected","R2":"203.0.113.1 → 10.10.20.x · via R1"}}]}}
```

Trace both directions before configuration. Staff traffic to HQ keeps its source address; R2 needs a route back to the staff subnet. External traffic uses R2's `203.0.113.1` as its translated source; the ISP can return to that connected subnet. R2 then needs both the translation state and the inside route to deliver the reply.

Router IDs `1.1.1.1` and `2.2.2.2` only name the OSPF routers. No interface has those addresses, so they do not answer a ping. Likewise, the `.0` and `.3` addresses of `10.255.12.0/30` are its network and broadcast addresses, not additional router addresses.

## Establish the Layer 2 path

Create each VLAN on both switches, assign host ports, then configure matching trunk properties. Bundle the two inter-switch ports with LACP after checking speed, duplex and Layer 2 settings. At least one end must initiate with `active`; this lab uses active at both ends. On a healthy Layer 2 channel, the summary identifies an in-use port-channel and bundled members.

```output SW1# show etherchannel summary
Group  Port-channel  Protocol  Ports
1      Po1(SU)       LACP      Fa0/23(P) Fa0/24(P)  ← S: Layer 2; U: in use; P: bundled
```

Read the flags on both switches: `SU` on the port-channel and `P` on each member mean a working Layer 2 bundle. Each conversation is hashed onto one member link, so two links add capacity for many flows but do not double the speed of one.

Set SW1's priority to **24576** for the four VLANs and leave SW2 at the default **32768**; the lower value wins the root election. The switch adds the VLAN ID to the priority it displays, so VLAN 20 shows `24576 + 20 = 24596`. The `root primary` macro would also work: it sets 24576 when the current root has the default priority.

PortFast and BPDU guard go on the two PC ports only, never on the inter-switch channel. VLAN 999 has no routed address and no access ports. Making an unused VLAN native on both ends means every client VLAN crosses the trunks tagged; the allowed list then controls which VLANs cross at all.

The router-facing trunk does not appear in `show interfaces trunk` until R1's physical port is enabled and the link is up. The reverse trap matters more for troubleshooting: R1's G0/0.20 stays up/up even when VLAN 20 is removed from the switch's allowed list, because a subinterface follows the physical link. Check both ends of the trunk before you trust either.

**Try it.** (a) `show etherchannel summary` shows `Po1(SU)` with `Fa0/23(P) Fa0/24(P)`. What do S, U and P say? (b) Both ends of the bundle are set to LACP `passive`. Does it form? (c) One file transfer between two hosts crosses Po1. Does it run at twice the speed of one link? (d) SW1 has priority 24576. Which root priority does `show spanning-tree vlan 99` display, and why? (e) Which ports get PortFast and BPDU guard? (f) VLAN 20 is removed from the allowed list on the switch port that faces R1. What does R1 show for G0/0.20?

:::solution
(a) S: the port-channel is Layer 2. U: it is in use. P: the member is bundled in the port-channel.

(b) No. At least one end must be `active` to start the negotiation.

(c) No. Each conversation is hashed onto one member link. Two links add capacity for many flows.

(d) 24675. The switch adds the VLAN ID to the priority it displays: `24576 + 99`.

(e) The two PC ports only. Never the inter-switch channel.

(f) Still up/up. A subinterface follows the physical link, so the fault shows only on the switch, in `show interfaces trunk`.
:::

## Add gateways, DHCP and OSPF

R1's physical interface carries tagged frames; its subinterfaces bind VLAN tags to gateway addresses. Enable the parent and leave it unaddressed. The unused native subinterface has its encapsulation but no IPv4 address. A new tagged client subinterface has this essential configuration:

```ios R1
R1(config)# interface gigabitethernet0/0.20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 10.10.20.1 255.255.255.0
R1(config-subif)# exit
```

The DHCP pool's network must match that subinterface's subnet. Configure the exclusions before any client asks for a lease, then check every option the client receives: address, mask, gateway and DNS. The DNS option points to the external server. A client gets a valid lease as soon as R1 is configured, long before the external route or PAT exists, so a lease proves only the local VLAN path.

R1 is the DHCP server on the client subnet, so no helper is needed. If DHCP moved to HQ, `ip helper-address` would go on the **client-facing subinterface**, and the HQ server would need a pool for the branch subnet and a route back to it.

For OSPF, make the R1–R2 link point-to-point at both ends, which skips the DR/BDR election. Put the LAN networks in area 0 but make their interfaces passive: `passive-interface default` followed by one `no passive-interface` for the transit. A passive interface sends no hellos, so no neighbor forms on it, but its subnet is still advertised over the transit adjacency.

Check the neighbor first, then the routing table. FULL means the two routers have synchronized their databases. It does not mean every LAN you need was put into OSPF, so confirm each required prefix in `show ip route` on both routers.

## Connect the simulated external network

R2 uses a static default route to the ISP and announces it into OSPF with `default-information originate`. Without the `always` keyword, R2 advertises the default only while it has one in its own routing table, so if the static route goes, R1 loses its default too.

PAT needs three things: `ip nat inside` and `ip nat outside` on the right interfaces, an ACL that selects which sources to translate, and the `overload` mapping to one outside address. Here NAT-LANS selects the staff and guest subnets; management and transit are left out on purpose. The selector is not a filter. A packet it does not match is not dropped; it leaves R2 with its original private source and the ISP has no route back.

```ios R2
R2(config)# ip nat inside source list NAT-LANS interface gigabitethernet0/1 overload
```

The guided lab supplies the interfaces and ACL before this command. Verify with fresh client traffic, the page actually loading and `show ip nat translations`. An entry in the table shows that the outbound packet was translated; the page loading shows that the reply came back.

A plain ping from R1 uses its exit interface's address, `10.255.12.1`, as the source. NAT-LANS does not match it, so it leaves untranslated and fails. An extended ping sourced from `10.10.10.1` matches and succeeds. That is a useful router-side check of the selector, but the real test is still a client, which also exercises its gateway, DNS and the guest ACL.

:::trap An empty translation table is a symptom
An empty table can mean no traffic has arrived, an ACL dropped it earlier, a route is missing, the inside and outside roles are swapped, or the entries have aged out. Find which before you change the NAT configuration.
:::

**Try it.** (a) PC-GUEST has a correct lease. What has that proved, and what has it not? (b) R1's LAN subinterfaces are passive. Are their subnets advertised to R2? Does a neighbor form on them? (c) R1 and R2 are FULL, and R2 has no route to `10.10.20.0/24`. Give a likely cause. (d) R2's static default route is removed. What happens to R1's default route, and which keyword would change that? (e) A plain `ping 198.51.100.10` from R1 fails, and the same ping sourced from `10.10.10.1` succeeds. Is PAT broken? (f) SW1, at `10.10.99.11`, sends a packet toward the external server. NAT-LANS does not match it. Does R2 drop the packet?

:::solution
(a) Only the local VLAN path: the access port, the trunks, R1's subinterface and the pool. It says nothing about OSPF, PAT or the external server.

(b) The subnets are advertised over the transit adjacency. No neighbor forms on the LAN side, because a passive interface sends no hellos.

(c) The guest subnet was never put into OSPF on R1. FULL says the databases are synchronized. It does not say every LAN is in them.

(d) R1 loses its default route too. Without `always`, R2 advertises a default only while it has one in its own table. `default-information originate always` would keep advertising it.

(e) No. The plain ping leaves from `10.255.12.1`, the transit address, which NAT-LANS leaves out on purpose. It goes out untranslated, and the ISP has no route back.

(f) No. The selector is not a filter. The packet leaves R2 with its private source address, and the reply never returns because the ISP has no route back.
:::

## Apply policy and management controls

The guest policy is defined in packet terms. Permit DHCP client-to-server traffic first because initial requests use source `0.0.0.0`. Permit guest ICMP echo replies to staff so a staff diagnostic ping can finish. Deny other guest packets to staff, management and the HQ/transit block, then permit the intended guest source toward other destinations.

The ACL is stateless: it judges each packet alone and keeps no record of sessions. The echo-reply permit lets a staff ping to a guest complete, but replies to other staff-initiated traffic, such as a TCP connection to a guest, are still dropped by the deny that follows. The `established` keyword from the [ACL chapter](#/chapter/acls) would admit TCP replies by checking for the ACK or RST flag; the capstone keeps to the ICMP exception.

Apply `GUEST-IN` inbound on R1's guest subinterface. A staff ping to the guest leaves R1 outbound through that subinterface, which has no outbound list, and the guest's reply comes back inbound, where line 20 permits it. Traffic between two guests in VLAN 20 is switched and never reaches R1, so this ACL cannot control it.

Protect management separately. GUEST-IN's final permit lets guest packets reach the guest gateway address `10.10.20.1`, including its SSH port. A standard access list permitting only `10.10.10.0/24`, applied to the VTY lines with `access-class`, together with `login local` and `transport input ssh`, limits logins to staff sources using SSH. Keep the console open and prove a fresh staff login before you close the session. The simulated ISP is not managed in this exercise.

NTP and syslog give you timestamps you can trust and a record of events. Use the HQ server as the time source and record the stratum each router reports. For syslog, create a harmless interface event and confirm SRV-HQ received it: a configured `logging host` only sends messages over UDP, and nothing confirms delivery except looking at the receiver. Record a feature the simulator does not support as unsupported, not as passed.

**Try it.** GUEST-IN is applied inbound on G0/0.20. (a) Why does the DHCP permit come first? (b) A staff PC pings PC-GUEST. Which line lets the test finish, and in which direction does that packet meet the ACL? (c) A staff PC opens a TCP connection to a service on PC-GUEST. Does it work? (d) Two guest PCs in VLAN 20 ping each other. Does GUEST-IN see the packets? (e) A guest opens SSH to `10.10.20.1`, which GUEST-IN permits. What stops the login? (f) R1 has `logging host 10.255.20.10` in its configuration. Does that show that SRV-HQ received the messages?

:::solution
(a) A new client's first requests come from source `0.0.0.0`. A line written for the guest subnet does not match them, and without the permit the guest gets no lease.

(b) The line that permits guest ICMP echo replies to staff. The request leaves R1 outbound through G0/0.20, where no list is applied. The reply comes back inbound, and that line permits it.

(c) No. The ACL is stateless, so the guest's TCP replies meet the deny that follows. The `established` keyword would admit them, and the capstone does not use it.

(d) No. That traffic is switched inside VLAN 20 and never reaches R1.

(e) The standard access list applied to the VTY lines with `access-class`. It permits only sources in `10.10.10.0/24`.

(f) No. The command only sends the messages over UDP. Create a harmless event and look for it on the server.
:::

## Verify the design and isolate faults

Verify twice: at the end of each build stage, and end to end when the build is complete. The stage checks catch a fault where it was made:

| Stage | Command (device) | A pass looks like |
|---|---|---|
| 1 Physical and external | `show ip interface brief` (ISP); `ping 198.51.100.1` (SRV-REMOTE) | Gi0/1 up/up; the ping replies |
| 2 Layer 2 | `show vlan brief`, `show etherchannel summary`, `show interfaces trunk` (both switches); `show spanning-tree vlan 20` (SW2) | VLANs 10, 20, 99, 999 on both; `Po1(SU)` with both members `(P)`; Po1 allows 10,20,99,999 with native 999; root priority 24596; SW2 pings `10.10.99.11` |
| 3 Gateways and addressing | `show ip interface brief`, `show ip dhcp binding` (R1); `ipconfig /all` (PCs) | Subinterfaces up/up; one binding per PC; each lease in `.50–.254` with gateway `.1` and DNS `198.51.100.10` |
| 4 Routing | `show ip ospf neighbor`, `show ip route` (R1 and R2) | `FULL/  -` on both; R1 has `O 10.255.20.0/24` and `O*E2 0.0.0.0/0`; R2 has the three branch /24s; staff pings `10.255.20.10` |
| 5 Edge services | `show ip nat translations` (R2); browser on both PCs | Page loads by address and by name; entries with inside global `203.0.113.1` and each lease as inside local |
| 6 Security | `show ip interface gigabitethernet0/0.20`, `show access-lists GUEST-IN` (R1); SSH from both PCs | `Inbound access list is GUEST-IN`; denied tests fail as their line's counter rises; allowed tests still pass; only staff SSH logs in |
| 7 Management | `show ntp associations`, `show ntp status` (R1, R2); SRV-HQ SYSLOG list | `*` beside `10.255.20.10`; `Clock is synchronized`; the test event appears on the server |

Use the following end-to-end checks after the build and after every recovery:

| Test | Expected result | What it does not establish alone |
|---|---|---|
| Both channel members bundled | Po1 in use; both members participate | No loss during failure or doubled single-flow speed |
| DHCP on each client | Correct subnet, gateway and DNS | External service availability |
| Staff to HQ | Ping and configured service succeed | PAT, which is not used on that path |
| Both clients to external HTTP | Page by address and by name succeeds | All protocols or destinations work |
| Guest policy | Guest-to-staff request denied; staff ping receives a reply | Stateful protection or same-VLAN isolation |
| Staff SSH and guest SSH | Staff logs in; guest is denied | Every management plane is protected |
| NTP and syslog | Selected time source and actual received event | Perfect time accuracy or guaranteed log delivery |

Record your actual addresses and counters, not the example numbers. Pair every deny test with an allowed test from the same source: if the guest's external page loads but its ping to staff fails, the routing works and the ACL is doing the blocking. Read the ACL counters just before and just after each new probe. If the expected line's counter did not move, an earlier line matched the packet or it never reached R1.

Save a working checkpoint, introduce one fault, observe it, and restore the intended state in a separate step. Removing VLAN 20 from the router trunk cuts off the guest while staff and OSPF keep working. Making the transit passive drops the OSPF neighbor and its routes while a ping across the connected /30 still works. An overly broad guest deny blocks the guest's gateway and the Internet while DHCP, matched by an earlier line, still works.

Each symptom has more than one possible cause, so confirm before you repair. A FULL neighbor with missing routes can mean a LAN was never put into OSPF, or that the two ends disagree on network type; compare `show ip ospf interface` on both routers. A client with no lease can have a VLAN, trunk, pool or ACL fault; trace the path one hop at a time.

### A method for faults that cross technologies

Here a failed page load can come from any of the seven stages, so work in a fixed order:

1. **State the symptom as a failed test** (source, destination, service) and find the closest test from the same source that still works. The fault lies where the two paths differ.
2. **Split the path in half.** Staff to SRV-REMOTE crosses SW1, R1, R2 and the ISP. A ping to SRV-HQ, `10.255.20.10`, tests everything up to R2's inside: if it works, look beyond R2; if not, between the PC and R2.
3. **Check the failing half one layer at a time from the bottom**: link and VLAN, addressing and gateway, routes in both directions, translation, policy. The stage checks above give the command for each.
4. **Change one thing**, then repeat the failed test and one that was working.

**Worked fault 1: a guest without an address.** *Symptom:* after a renewal PC-GUEST has a `169.254.x.x` address; staff browsing works. *Evidence:* staff works, so R1, OSPF and PAT are fine; the guest's path differs at SW2, Po1 and VLAN 20, so start at SW2. `show interfaces status` reports Fa0/2 `inactive`, not `connected`; `show vlan brief` has no VLAN 20 row and Fa0/2 is in no row. `show interfaces fastethernet0/2 switchport` shows `Access Mode VLAN: 20 (Inactive)`. *Cause:* someone deleted VLAN 20 on SW2 with `no vlan 20`; the port keeps its access VLAN command but has no VLAN to forward in. *Fix:* on SW2, `vlan 20` and `name GUEST`. Renew, confirm a lease in `10.10.20.50–254`, and repeat the guest policy tests. This is chapter 09's missing-VLAN fault, found by splitting the path instead of guessing.

**Worked fault 2: no external access from either client.** *Symptom:* neither PC loads `http://198.51.100.10` or the page by name. *Evidence:* staff pings `10.255.20.10`, so Layer 2, the gateways and OSPF work; look beyond R2's inside. Routing first: R1 has `O*E2 0.0.0.0/0` via `10.255.12.2`, R2 has `S* 0.0.0.0/0` via `203.0.113.2`, and R2's own ping to `198.51.100.10` replies, because its source `203.0.113.1` is on a subnet the ISP knows. Routing is sound, so move up to translation. While a client retries, R2's `show ip nat translations` stays empty, and `show ip nat statistics` lists GigabitEthernet0/1 under outside interfaces and nothing under inside. *Cause:* `ip nat inside` is missing from R2's G0/0. Requests leave with private sources, and the ISP drops the replies because it has no route to `10.10.0.0`. DNS fails for the same reason: its server is also `198.51.100.10`. *Fix:* `ip nat inside` on R2's G0/0. Browse again: translations to `203.0.113.1` appear, and staff-to-HQ still passes.

The second fault is harder because every routing check passes. The method still finds it: the half-split cleared the branch, and translation was the first layer to fail its check.

**Try it.** Both PCs reach SRV-HQ but nothing external, by address or by name. On R1, `show ip ospf neighbor` shows R2 `FULL/  -`, `show ip route` still lists `O 10.255.20.0/24`, and the routing table begins `Gateway of last resort is not set`. Which device holds the fault, what do you check there, and what is the repair?

:::solution
R1 learns its default only from R2's `default-information originate`, which without `always` advertises a default only while R2 has one itself. So the fault is on R2. Check `show ip route` for `S* 0.0.0.0/0`, then `show running-config | include ip route` and `show ip interface brief`: either `ip route 0.0.0.0 0.0.0.0 203.0.113.2` was removed, or G0/1 is down, which withdraws the static route because its next hop is unreachable. Restore it and R1 shows `O*E2 0.0.0.0/0` again. A static default on R1 would not help: R2, with no default of its own, would drop the packets.
:::

Finish with a concise handover: topology, addressing, tested requirements, observed limitations, fault causes and exact repairs. Rebuild from the specification later to check that the reasoning transfers. Use the individual chapter labs for the objectives this integrated network does not contain.

## Exam focus

- Relate each requirement to a feature, its device/interface placement, and observable proof.
- Size a subnet from its host count with 2^*h* − 2, largest first, and derive the matching mask and wildcard.
- Localize a fault by splitting the path, then checking one layer at a time from the bottom.
- Distinguish VLAN existence, trunk allowance, forwarding state and router subinterface state.
- Check OSPF neighbors, required routes and return paths separately.
- Evaluate the actual NAT source and the role of each interface; translation selection is not filtering.
- Follow both directions through a stateless ACL and test management-source restrictions separately.
- Compare a known baseline with one changed condition; repair the supported cause and repeat the original tests.
