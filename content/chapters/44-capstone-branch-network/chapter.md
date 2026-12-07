---
id: capstone-branch-network
number: 44
title: "Capstone: the branch network"
subtitle: Combine switching, routing, addressing, translation and access policy, then verify the complete path.
part: capstone
domain: none
minutes: { lesson: 70, lab: 300 }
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

You have built each of those pieces in its own chapter. This capstone joins them: VLANs, trunks, EtherChannel and spanning tree at Layer 2; router-on-a-stick, DHCP and OSPF at Layer 3; PAT at the edge; and an ACL, SSH, NTP and syslog on top. The lab contains every command. This lesson explains why each choice was made and how to prove the result, so that by the end you can build the branch from its specification and locate a fault by reading evidence.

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

This chapter combines skills already practised separately. Before starting the build, explain one packet from a client to a remote server and its reply: identify the VLAN, gateway, route lookup, any translation and each applicable ACL direction. If one stage is unclear, use the corresponding earlier lesson before continuing. The guided build joins those stages into one verified design.

| Bring into this lab | Earlier teaching to revisit if needed |
|---|---|
| Calculate client and transit prefixes; identify the return route | [Subnetting, chapter 05](#/chapter/subnetting-vlsm) and [static routing, chapter 18](#/chapter/static-routing-ipv4) |
| Carry VLANs over a bundle and reach their gateways | [Trunks, chapter 10](#/chapter/trunks-dtp), [inter-VLAN routing, chapter 11](#/chapter/inter-vlan-routing) and [EtherChannel, chapter 13](#/chapter/etherchannel) |
| Choose the STP root and distinguish edge from switch-to-switch ports | [Spanning tree, chapter 14](#/chapter/spanning-tree) and [STP protection, chapter 15](#/chapter/stp-protection) |
| Advertise LANs passively and originate a default from the edge | [OSPFv2, chapter 21](#/chapter/ospfv2) |
| Provide DHCP/DNS, select translated sources and verify real client traffic | [DHCP, chapter 24](#/chapter/dhcp), [DNS, chapter 25](#/chapter/dns) and [NAT/PAT, chapter 26](#/chapter/nat-pat) |
| Apply first-match policy, restrict SSH sources and collect timed evidence | [ACLs, chapter 34](#/chapter/acls), [secure access, chapter 08](#/chapter/ios-essentials), [logging/time, chapter 27](#/chapter/ntp-syslog-snmp) and [troubleshooting, chapter 31](#/chapter/troubleshooting-toolkit) |

| Requirement | Implementation | Evidence to collect |
|---|---|---|
| Carry VLANs between switches and R1 | Access ports, LACP trunk, router trunk | VLAN membership, allowed/active VLANs, STP forwarding state |
| Address clients automatically | R1's two DHCP pools | Actual lease, mask, gateway, DNS and server binding |
| Reach HQ and the external test server | OSPF, R2 default, PAT | Neighbor, specific/default routes, application result and translation |
| Restrict guest traffic | Inbound extended ACL on R1's guest subinterface | Positive and negative tests with matching counter changes |
| Manage and observe the branch | Local SSH, staff-only VTY access, NTP and syslog | Fresh login, rejected source, selected time source and received log |

This is a teaching design. It has one router uplink, one WAN path and shared lab credentials, so the EtherChannel protects only the inter-switch link. IPv6, wireless, secure file transfer and automation stay in their own labs.

The evidence discipline from chapter 43 still applies when no AI is involved: keep a measured result separate from a hypothesis, choose a test that distinguishes competing causes, and verify the intended behavior after a repair. Chapter 45 then asks you to transfer these habits to a changed design with less guidance.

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

```diagram
{"type":"topology","title":"Fig 44.1 — The integrated branch","caption":"Staff traffic crosses R1 for routing and R2 for external translation; the guest also depends on the inter-switch trunk.","nodes":[{"id":"S","kind":"pc","label":"PC-STAFF","sub":"VLAN 10","x":0.5,"y":1},{"id":"G","kind":"pc","label":"PC-GUEST","sub":"VLAN 20","x":0.5,"y":5},{"id":"SW1","kind":"switch","label":"SW1","sub":"Root · .99.11","x":2.7,"y":1},{"id":"SW2","kind":"switch","label":"SW2","sub":".99.12","x":2.7,"y":5},{"id":"R1","kind":"router","label":"R1","sub":"Gateways / DHCP","x":5,"y":3},{"id":"R2","kind":"router","label":"R2","sub":"HQ / PAT","x":7.3,"y":3},{"id":"HQ","kind":"server","label":"SRV-HQ","sub":"10.255.20.10","x":7.3,"y":5.5},{"id":"ISP","kind":"router","label":"ISP","x":9.5,"y":3},{"id":"WEB","kind":"server","label":"SRV-REMOTE","sub":"198.51.100.10","x":11.7,"y":3}],"links":[{"from":"S","to":"SW1"},{"from":"G","to":"SW2"},{"from":"SW1","to":"SW2","label":"Po1 · two members","accent":true},{"from":"SW1","to":"R1","label":"802.1Q"},{"from":"R1","to":"R2","label":"OSPF · /30"},{"from":"R2","to":"HQ"},{"from":"R2","to":"ISP","label":"PAT outside"},{"from":"ISP","to":"WEB"}],"trace":{"flows":[{"path":["G","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"Guest HTTP request","tags":{"SW2":"VLAN 20 · over the Po1 trunk","R1":"Gateway 10.10.20.1 · routes to R2","R2":"PAT · 10.10.20.x → 203.0.113.1"},"backTags":{"ISP":"dst 203.0.113.1 · connected","R2":"203.0.113.1 → 10.10.20.x · via R1"}}]}}
```

Trace both directions before configuration. Staff traffic to HQ keeps its source address; R2 needs a route back to the staff subnet. External traffic uses R2's `203.0.113.1` as its translated source; the ISP can return to that connected subnet. R2 then needs both the translation state and the inside route to deliver the reply.

Router IDs `1.1.1.1` and `2.2.2.2` only name the OSPF routers. No interface has those addresses, so they do not answer a ping. Likewise, the `.0` and `.3` addresses of `10.255.12.0/30` are its network and broadcast addresses, not additional router addresses.

## Establish the Layer 2 path

Create each VLAN on both switches, assign host ports, then configure matching trunk properties. Bundle the two inter-switch ports with LACP after checking speed, duplex and Layer 2 settings. At least one end must initiate with `active`; this lab uses active at both ends. On a healthy Layer 2 channel, the summary identifies an in-use port-channel and bundled members.

```output Representative EtherChannel summary
Group  Port-channel  Protocol  Ports
1      Po1(SU)       LACP      Fa0/23(P) Fa0/24(P)  ← S: Layer 2; U: in use; P: bundled
```

Read the flags on both switches: `SU` on the port-channel and `P` on each member mean a working Layer 2 bundle. Each conversation is hashed onto one member link, so two links add capacity for many flows but do not double the speed of one.

Set SW1's priority to **24576** for the four VLANs and leave SW2 at the default **32768**; the lower value wins the root election. The switch adds the VLAN ID to the priority it displays, so VLAN 20 shows `24576 + 20 = 24596`. The `root primary` macro would also work: it sets 24576 when the current root has the default priority.

PortFast and BPDU guard go on the two PC ports only, never on the inter-switch channel. VLAN 999 has no routed address and no access ports. Making an unused VLAN native on both ends means every client VLAN crosses the trunks tagged; the allowed list then controls which VLANs cross at all.

The router-facing trunk does not appear in `show interfaces trunk` until R1's physical port is enabled and the link is up. The reverse trap matters more for troubleshooting: R1's G0/0.20 stays up/up even when VLAN 20 is removed from the switch's allowed list, because a subinterface follows the physical link. Check both ends of the trunk before you trust either.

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

## Apply policy and management controls

The guest policy is defined in packet terms. Permit DHCP client-to-server traffic first because initial requests use source `0.0.0.0`. Permit guest ICMP echo replies to staff so a staff diagnostic ping can finish. Deny other guest packets to staff, management and the HQ/transit block, then permit the intended guest source toward other destinations.

The ACL is stateless: it judges each packet alone and keeps no record of sessions. The echo-reply permit lets a staff ping to a guest complete, but replies to other staff-initiated traffic, such as a TCP connection to a guest, are still dropped by the deny that follows. The `established` keyword from the [ACL chapter](#/chapter/acls) would admit TCP replies by checking for the ACK or RST flag; the capstone keeps to the ICMP exception.

Apply `GUEST-IN` inbound on R1's guest subinterface. A staff ping to the guest leaves R1 outbound through that subinterface, which has no outbound list, and the guest's reply comes back inbound, where line 20 permits it. Traffic between two guests in VLAN 20 is switched and never reaches R1, so this ACL cannot control it.

Protect management separately. GUEST-IN's final permit lets guest packets reach the guest gateway address `10.10.20.1`, including its SSH port. A standard access list permitting only `10.10.10.0/24`, applied to the VTY lines with `access-class`, together with `login local` and `transport input ssh`, limits logins to staff sources using SSH. Keep the console open and prove a fresh staff login before you close the session. The simulated ISP is not managed in this exercise.

NTP and syslog give you timestamps you can trust and a record of events. Use the HQ server as the time source and record the stratum each router reports. For syslog, create a harmless interface event and confirm SRV-HQ received it: a configured `logging host` only sends messages over UDP, and nothing confirms delivery except looking at the receiver. Record a feature the simulator does not support as unsupported, not as passed.

## Verify the design and isolate faults

Use the following checks after the build and after every recovery:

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

Finish with a concise handover: topology, addressing, tested requirements, observed limitations, fault causes and exact repairs. Rebuild from the specification later to check that the reasoning transfers. Use the individual chapter labs for the objectives this integrated network does not contain.

## Exam focus

- Relate each requirement to a feature, its device/interface placement, and observable proof.
- Distinguish VLAN existence, trunk allowance, forwarding state and router subinterface state.
- Check OSPF neighbors, required routes and return paths separately.
- Evaluate the actual NAT source and the role of each interface; translation selection is not filtering.
- Follow both directions through a stateless ACL and test management-source restrictions separately.
- Compare a known baseline with one changed condition; repair the supported cause and repeat the original tests.
