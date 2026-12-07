---
id: etherchannel
number: 13
title: EtherChannel
subtitle: Build and verify LACP bundles without confusing aggregate capacity with one flow.
part: switching
domain: switching
minutes: { lesson: 55, lab: 40 }
summary: Explain LACP negotiation, compatible member settings, Layer 2 and Layer 3 port channels, endpoint teaming requirements, and traffic distribution; configure, verify, fault, and restore both bundle types.
objectives:
  v1: ["2.4"]
  v2: ["2.1.c", "2.2.d", "2.2.e"]
prereqs: [trunks-dtp, inter-vlan-routing, cdp-lldp]
sectionIds:
  "Why links are bundled": "why-two-links-are-worse-than-one-bundle"
  "LACP negotiation and the alternatives": "negotiating-the-bundle-lacp-pagp-and-on"
  "Check both ends before configuring": "what-has-to-match"
  "Build Layer 2 and Layer 3 port channels": "configuring-layer-2-and-layer-3-port-channels"
  "Understand traffic distribution and capacity": "load-balancing-and-limits"
  "Read the bundle and partner state": "reading-the-output"
  "Verify traffic and correct faults": "verify-and-troubleshoot"
  "Exam focus": "exam-focus"
sources:
  - {"title": "Linux kernel: Ethernet bonding driver documentation", "url": "https://docs.kernel.org/networking/bonding.html"}
  - {"title": "Cisco: EtherChannels, Catalyst 3560 IOS 15.0(1)SE", "url": "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3560/software/release/15-0_1_se/configuration/guide/scg3560/swethchl.html"}
  - {"title": "Cisco: EtherChannels, Catalyst 9300 IOS XE 17.17", "url": "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/lyr2/b_1717_lyr2_9300_cg/configuring_etherchannels.html"}
  - {"title": "Cisco: EtherChannel load balancing and redundancy", "url": "https://www.cisco.com/c/en/us/support/docs/lan-switching/etherchannel/12023-4.html"}
---

The trunk between SW1 and SW2 is running out of capacity, so you add a second cable. Nothing gets faster. Spanning tree sees two parallel paths between the same switches, which is a loop, and blocks one of them. EtherChannel solves this by bundling the cables into one logical interface, a port channel, that spanning tree treats as a single link. Both cables forward, and if one fails the other carries on.

This chapter builds on trunks (chapter 10), routed ports (chapter 11) and neighbor tables (chapter 12). You will learn the three ways a bundle forms (LACP, PAgP and static), which mode pairs work, and what must match on every member. By the end you can configure and verify a Layer 2 and a Layer 3 EtherChannel with LACP, and explain why a port channel that is up may be running on fewer links than you intended.

## Why links are bundled

Without aggregation, two parallel switch links are separate Layer 2 paths. Ethernet has no general hop limit to stop a frame circulating around a switching loop. **Spanning Tree Protocol (STP)** prevents loops by blocking redundant paths, so the second parallel cable sits idle. Chapter 14 covers how STP chooses.

An **EtherChannel**, also called a **port channel**, groups its physical **member interfaces** into one logical link. STP sees one interface, so it has nothing to block between the two switches and every member forwards. STP still runs on the port channel and blocks the whole bundle if it forms a loop with some other path.

Two 1-Gbps members provide up to 2 Gbps of total capacity in each direction. A single transfer still runs at 1 Gbps, for reasons explained under traffic distribution below. If one member fails, the bundle continues through the surviving member with less capacity.

Port channels connect switches to switches, switches to routers, and switches to servers or appliances. A **NIC** is a network interface card. **NIC teaming** (called bonding on Linux) makes several server NICs act as one connection, and the team's mode decides the switch configuration. An LACP team needs an LACP port channel on the switch. A switch-independent team, the common default on servers and hypervisors, needs ordinary separate switch ports and no port channel at all.

```diagram
{"type":"topology","title":"Two physical members, one logical port channel","caption":"Several traffic flows may use different members of Po1; an individual hash result selects one member.","nodes":[{"id":"A","kind":"switch","label":"SW1","sub":"Po1","x":3,"y":3},{"id":"B","kind":"switch","label":"SW2","sub":"Po1","x":9,"y":3}],"links":[{"from":"A","to":"B","label":"Po1: two 1-Gbps members","fromLabel":"Gi0/1 + Gi0/2","toLabel":"Gi0/1 + Gi0/2","accent":true}]}
```

## LACP negotiation and the alternatives

:::facts
- **LACP** is the standards-based Link Aggregation Control Protocol, now specified by IEEE 802.1AX; older references use IEEE 802.3ad.
- LACP `active` initiates negotiation; `passive` responds. Active/active and active/passive can form a bundle; passive/passive cannot initiate one.
- **PAgP** is Cisco's Port Aggregation Protocol: `desirable` initiates, `auto` responds.
- `on` uses static aggregation without LACP or PAgP negotiation. Both endpoints need compatible static configuration.
- `S` means Layer 2, `R` means Layer 3, and `U` means in use in common `show etherchannel summary` output. Member `P` means bundled.
- Configure a routed port channel's IP address on the logical interface, not on each member.
- Every member must match in speed, duplex, access or trunk mode, and VLAN settings. A bundle has at most **8** active members.
:::

Each LACP frame carries the sender's system ID and port details. A switch bundles only ports that are compatible locally and that all hear the same partner system. Active and passive describe only who starts the LACP conversation; once the bundle forms, active and passive members forward traffic alike.

| One end | Other end | Result when the members are compatible |
|---|---|---|
| LACP `active` | LACP `active` or `passive` | Bundle forms |
| LACP `passive` | LACP `passive` | No bundle: neither end starts negotiation |
| PAgP `desirable` | PAgP `desirable` or `auto` | Bundle forms |
| PAgP `auto` | PAgP `auto` | No bundle: neither end starts negotiation |
| `on` | `on` | Bundle forms with no negotiation and no checking |
| `on` | Any LACP or PAgP mode | No bundle, and a risk of a loop |
| Any LACP mode | Any PAgP mode | No bundle: different protocols |

The keyword after `mode` selects the protocol as well as the behavior: `active` and `passive` are LACP, `desirable` and `auto` are PAgP, and `on` is neither. Both ends must use the same protocol. A port in `on` mode sends no negotiation frames and answers none, so pairing it with any LACP or PAgP mode fails. That pairing can also create a loop, because one switch bundles the links while the other treats them as separate ports. The labs use LACP, the standard and the usual choice.

The **channel-group number** identifies the local bundle. SW1 group 1 can connect to SW2 group 5; matching numbers are a convenience, not an LACP requirement. What matters is that all the links to one neighbor are in the same local group.

When negotiation fails, the members do not join the bundle. `show etherchannel summary` then flags each one `I` (stand-alone), `s` (suspended) or `D` (down), depending on the platform, instead of `P`.

## Check both ends before configuring

Start with a connection table: every local member, the far device and the far port. `show cdp neighbors` fills it in quickly (chapter 12). Every member must reach the same far switch; links to two independent switches cannot form one LACP bundle.

Member interfaces must match each other. Check speed, duplex, and Layer 2 versus routed mode. For a Layer 2 bundle, members also need the same access VLAN, or the same trunk settings including native VLAN and allowed list. LACP does not copy these settings for you.

| Check | Why it matters |
|---|---|
| Same intended partner on all links | Prevents grouping unrelated physical paths |
| Compatible member speed and duplex | Gives the aggregate a supported set of physical links |
| Layer 2 or Layer 3 on all members | Avoids mixing switched and routed interfaces |
| Consistent access VLAN or trunk settings | Ensures frames receive the same treatment on any member |
| Compatible protocol and modes | Allows both ends to agree on aggregation |
| Required VLANs configured at both ends | Makes the intended traffic service available after formation |

Two kinds of mismatch fail differently. A member that differs from its own bundle on the same switch is suspended and never joins. A trunk setting that differs between SW1's Po1 and SW2's Po1 leaves the bundle up while one VLAN fails across it, so test traffic after the bundle forms.

For a server, read its teaming mode first, then configure the switch to match it:

| Server team mode | Switch ports |
|---|---|
| LACP (802.3ad / 802.1AX) | `channel-group N mode active` or `passive` |
| Static link aggregation | `channel-group N mode on` |
| Switch-independent (active-backup, per-VM) | Separate ports, no channel-group |

Access or trunk is a separate choice, made from the VLANs the server needs, exactly as in chapter 10. A mismatch between the two is a common reason a server loses connectivity or runs on one link.

One LACP bundle must end on one partner system. A server cabled to two independent switches cannot form one LACP bundle across them; it needs the two switches to act as one, such as a switch stack or a multichassis design. Firewalls and other appliances follow the same rules.

## Build Layer 2 and Layer 3 port channels

For a Layer 2 trunk bundle, define the VLANs, make both members consistent, and apply `channel-group ... mode active`. Keep the members shut while you configure both ends, then enable them. Half-configured parallel links are exactly the loop STP would otherwise have to catch.

The example below is one side of a two-member Catalyst 2960 trunk. The lab supplies both endpoints, PC settings, and verification. `interface range` selects the physical members; `interface port-channel 1` selects their logical interface.

```ios SW1
SW1# configure terminal
SW1(config)# vlan 10
SW1(config-vlan)# exit
SW1(config)# vlan 99
SW1(config-vlan)# exit
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# shutdown
SW1(config-if-range)# switchport mode trunk
SW1(config-if-range)# switchport trunk native vlan 99
SW1(config-if-range)# switchport trunk allowed vlan 10,99
SW1(config-if-range)# channel-group 1 mode active
SW1(config-if-range)# exit
SW1(config)# interface port-channel 1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 99
SW1(config-if)# switchport trunk allowed vlan 10,99
SW1(config-if)# end
```

Once the bundle exists, make trunk changes on the port-channel interface; IOS applies them to the members. Changing only one member's allowed VLAN list makes that member inconsistent with the bundle, and the switch suspends it. To move a member to a different protocol or take it out of the bundle, shut it down, enter `no channel-group`, and then apply the new `channel-group` command.

A **Layer 3 EtherChannel** is a routed connection. Its members are routed ports, and the logical port channel holds one IP address for the local end. It does not carry a switchport access VLAN or trunk allowed list. The far end has another usable address in the same transit subnet, just as with an ordinary routed Ethernet link.

On the Catalyst 3560 used for the routed lab, create the routed logical interface and make its members routed before assigning the group. A Layer 2-only 2960 rejects `no switchport`, so this part needs the 3560.

```ios D1
D1# configure terminal
D1(config)# ip routing
D1(config)# interface port-channel 1
D1(config-if)# no switchport
D1(config-if)# ip address 10.13.12.1 255.255.255.252
D1(config-if)# no shutdown
D1(config-if)# exit
D1(config)# interface range fastethernet0/1 - 2
D1(config-if-range)# shutdown
D1(config-if-range)# no switchport
D1(config-if-range)# no ip address
D1(config-if-range)# channel-group 1 mode active
D1(config-if-range)# end
```

D2 uses 10.13.12.2/30 on its corresponding logical interface. After both endpoints are ready, enable the members, inspect the bundle and connected route, and ping across it. Recall the connected (C) and local (L) routes from chapter 11; the interface is now the logical bundle:

```output D1# show ip route
C  10.13.12.0/30 is directly connected, Port-channel1
L  10.13.12.1/32 is directly connected, Port-channel1
```

The connected /30 covers peer 10.13.12.2; the local /32 is D1's own address. Both name Port-channel1, never a member. A ping to 10.13.12.2 proves the routed bundle works; networks beyond D2 need routes, covered in chapters 17–18.

## Understand traffic distribution and capacity

EtherChannel does not split one frame across members or deal frames out in turn. For each frame, the switch runs a **hash** over chosen header fields (source MAC, destination MAC, source and destination IP, or a combination, set by the load-balancing method) and the result picks one member. The same inputs always give the same member, so all frames of one conversation take one link and arrive in order.

The method decides how evenly traffic spreads. With `src-mac`, every frame from one source MAC uses the same member, however many conversations that host has. Different inputs can also hash to the same member, so ten clients do not get ten-way balance.

That sets the capacity limits. A four-member 1-Gbps bundle offers up to 4 Gbps per direction in total, but one conversation uses one member and never exceeds 1 Gbps. A single large file copy runs no faster on the bundle than on one cable.

The method can also defeat the bundle. A distribution switch routing traffic down an EtherChannel to many clients sends every frame with its own SVI MAC as the source. Under `src-mac` all that traffic hashes to one member and the others sit idle. `src-dst-ip` uses the clients' different IP addresses and spreads the load.

`show etherchannel load-balance` displays the current method. On the Catalyst 2960 and 3560 the default is `src-mac`. The global command `port-channel load-balance` changes it, for example to `src-dst-ip`, and applies to every port channel on the switch. Each end chooses its own outbound member, so the two switches do not need the same method for the bundle to form.

A port channel on these Catalyst switches has at most eight active members. LACP lets you assign up to sixteen ports to one group: eight carry traffic and the rest wait in hot standby. PAgP and static bundles stop at eight.

## Read the bundle and partner state

`show etherchannel summary` prints its flag legend above the table. These excerpts match the two lab topologies.

```output SW1# show etherchannel summary
Flags: D - down        P - bundled in port-channel
       I - stand-alone s - suspended
       R - Layer3      S - Layer2
       U - in use
Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------
1      Po1(SU)       LACP        Fa0/23(P) Fa0/24(P)  ← Layer 2, in use, two bundled members
```

```output D1# show etherchannel summary
Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------
1      Po1(RU)       LACP        Fa0/1(P) Fa0/2(P)  ← routed logical interface, two bundled members
```

`U` describes the logical interface, while `P` describes each member. A port channel stays `U` with only one member bundled, so count the `(P)` members. Lowercase `s` means suspended; uppercase `S` means a Layer 2 port channel. Case matters.

`show lacp neighbor` lists, for each member, the partner's system ID and port. Both members should show the same partner system ID with different partner ports; a different system ID on one member means that cable goes to another switch. If Packet Tracer lacks the command, `show etherchannel port-channel` lists the members and their state.

## Verify traffic and correct faults

For a Layer 2 trunk channel, check the bundle, then `show interfaces trunk` on both ends: it lists `Po1`, not the members, as the trunk. Then ping between PCs in the same VLAN on opposite switches. `show spanning-tree` also lists `Po1` as a single port; chapter 14 explains its role and cost.

For a Layer 3 channel, check that the IP address is on `Port-channel1`, that the members are routed with no address, and that the connected /30 is in the routing table. Then ping the peer from each end.

When a member fails, its flag changes from `P` to `D` and its flows move to the surviving member, losing at most a few packets. The port channel stays up as long as one member remains, with less capacity.

When a bundle fails completely, compare both configurations with the connection table: physical state, LACP modes at both ends, partner system ID, routed versus switched mode, and VLAN settings. Change one thing, then check again. Never switch to `on` just to get the bundle up: it removes the checking that LACP was doing and can create a loop.

:::trap An up port channel can have reduced capacity
`Po1(SU)` tells you that a Layer 2 port channel is in use. It does not count the active members for you. If only one of two intended interfaces has `(P)`, investigate the other interface even when a ping succeeds.
:::

## Exam focus

- Explain why STP treats a Layer 2 bundle as one logical interface.
- Recognize compatible LACP modes and distinguish PAgP and static aggregation.
- Check physical members, partner identity, VLAN settings, and endpoint teaming requirements.
- Configure and verify both Layer 2 and Layer 3 LACP port channels.
- Interpret logical-interface flags separately from individual member flags.
- Explain aggregate capacity, hash-based distribution, and one-flow limitations.
- Diagnose a missing member or failed traffic service and verify recovery.
