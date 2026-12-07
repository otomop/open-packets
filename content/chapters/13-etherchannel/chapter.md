---
id: etherchannel
number: 13
title: EtherChannel
subtitle: Build and verify LACP bundles without confusing aggregate capacity with one flow.
part: switching
domain: switching
minutes: { lesson: 100, lab: 55 }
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

The two 100-Mbps members in the figure provide up to 200 Mbps of total capacity in each direction. A single transfer still runs at 100 Mbps, for reasons explained under traffic distribution below. If one member fails, the bundle continues through the surviving member with less capacity.

Port channels connect switches to switches, switches to routers, and switches to servers or appliances. A **NIC** is a network interface card. **NIC teaming** (called bonding on Linux) makes several server NICs act as one connection, and the team's mode decides the switch configuration. An LACP team needs an LACP port channel on the switch. A switch-independent team, the common default on servers and hypervisors, needs ordinary separate switch ports and no port channel at all.

```diagram
{"type":"topology","title":"Two physical members, one logical port channel","caption":"Several traffic flows may use different members of Po1; an individual hash result selects one member.","nodes":[{"id":"A","kind":"switch","label":"SW1","sub":"Po1","x":3,"y":3},{"id":"B","kind":"switch","label":"SW2","sub":"Po1","x":9,"y":3}],"links":[{"from":"A","to":"B","label":"Po1: two 100-Mbps members","fromLabel":"Fa0/23 + Fa0/24","toLabel":"Fa0/23 + Fa0/24","accent":true}]}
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

Read the pairs from one rule: a bundle needs the same protocol at both ends and at least one end that starts the negotiation.

| `channel-group N mode` keyword | Protocol | Sends negotiation frames first? | Standard |
|---|---|---|---|
| `active` | LACP | Yes | IEEE |
| `passive` | LACP | No, only answers | IEEE |
| `desirable` | PAgP | Yes | Cisco proprietary |
| `auto` | PAgP | No, only answers | Cisco proprietary |
| `on` | None | Never sends or answers | Static |

The keyword after `mode` selects the protocol as well as the behavior: `active` and `passive` are LACP, `desirable` and `auto` are PAgP, and `on` is neither. Both ends must use the same protocol. A port in `on` mode sends no negotiation frames and answers none, so pairing it with any LACP or PAgP mode fails. That pairing can also create a loop, because one switch bundles the links while the other treats them as separate ports. The labs use LACP, the standard and the usual choice.

The **channel-group number** identifies the local bundle. SW1 group 1 can connect to SW2 group 5; matching numbers are a convenience, not an LACP requirement. What matters is that all the links to one neighbor are in the same local group.

When negotiation fails, the members do not join the bundle. `show etherchannel summary` then flags each one `I` (stand-alone), `s` (suspended) or `D` (down), depending on the platform, instead of `P`.

Packet Tracer 9.0.1 gets one pairing wrong: it bundles two `passive` ends. Trust the table above, not the simulator. It does model the `on`/`active` mismatch, which the lab extension uses.

**Try it.** Three pairs of switches are each cabled with two links. Pair 1 uses `active` on one switch and `passive` on the other. Pair 2 uses `auto` and `auto`. Pair 3 uses `on` and `passive`. Which pairs form a bundle?

:::solution
Only pair 1. `active` starts LACP and `passive` answers. Pair 2 runs PAgP at both ends, but `auto` only answers, so nobody starts. Pair 3 mixes static aggregation with LACP: the `on` end bundles its ports without asking, while the `passive` end waits for LACP frames that never come and keeps its ports separate.
:::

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

The local check happens when the switch tries to bundle a port, and the switch logs which setting failed. Suppose Fa0/23 and Fa0/24 are both in channel group 1 on SW1, but someone has removed VLAN 10 from Fa0/24's allowed list only:

```output SW1 log
%EC-5-CANNOT_BUNDLE2: Fa0/24 is not compatible with Fa0/23 and will be suspended (vlan mask is different)
```

The message names the odd port, the port it was compared with, and the reason in brackets. Other reasons you will meet are a different speed, duplex, native VLAN or switchport mode. `show etherchannel summary` then shows `Fa0/23(P) Fa0/24(s)`: Po1 is up on one member. The fix is to make the member match the bundle again; the simplest way is to set the trunk options on `interface port-channel 1`, which IOS copies to every member.

For a server, read its teaming mode first, then configure the switch to match it:

| Server team mode | Switch ports |
|---|---|
| LACP (802.3ad / 802.1AX) | `channel-group N mode active` or `passive` |
| Static link aggregation | `channel-group N mode on` |
| Switch-independent (active-backup, per-VM) | Separate ports, no channel-group |

Access or trunk is a separate choice, made from the VLANs the server needs, exactly as in chapter 10. A mismatch between the two is a common reason a server loses connectivity or runs on one link.

One LACP bundle must end on one partner system. A server cabled to two independent switches cannot form one LACP bundle across them; it needs the two switches to act as one, such as a switch stack or a multichassis design. Firewalls and other appliances follow the same rules.

**Try it.** (a) Fa0/23 and Fa0/24 are in channel group 1, and VLAN 10 has been removed from the allowed list of Fa0/24 only. What happens to Fa0/24, and what does `show etherchannel summary` show? (b) Po1 on SW1 allows `10,99`, and Po1 on SW2 allows `99`. Does the bundle form? What fails? (c) Does LACP copy trunk settings from one member to another? (d) A server's team is switch-independent. How do you configure its two switch ports? (e) Another server uses static link aggregation. Which channel-group mode matches it? (f) A server has one cable to SW1 and one to SW2, two independent switches. Can the two links form one LACP bundle?

:::solution
(a) The switch suspends it and logs `%EC-5-CANNOT_BUNDLE2`. The summary shows `Fa0/23(P) Fa0/24(s)`, so Po1 is up on one member.

(b) The bundle forms and stays up. VLAN 10 fails across it. That is why you test traffic after the bundle forms.

(c) No. You make the members match. The simplest way is to set the trunk options on `interface port-channel 1`, which IOS copies to every member.

(d) As two separate ordinary ports with no `channel-group`.

(e) `channel-group N mode on`.

(f) No. One LACP bundle must end on one partner system. The two switches would have to act as one, as a stack does.
:::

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

`shutdown` and `no shutdown` work the same way: entered on the port-channel interface, they shut or enable every member. That is why the lab enables the member ports themselves, and only when both switches are configured.

A **Layer 3 EtherChannel** is a routed connection. Its members are routed ports, and the logical port channel holds one IP address for the local end. It does not carry a switchport access VLAN or trunk allowed list. The far end has another usable address in the same transit subnet, just as with an ordinary routed Ethernet link.

On the Catalyst 3560, the lab makes the members routed with `no switchport` and then assigns the group, so Po1 is created already routed; on real IOS you can instead create Po1 first and make it routed with `no switchport`. A Layer 2-only 2960 rejects `no switchport`, so this part needs the 3560.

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

**Try it.** (a) Why are the members kept shut down while both ends are configured? (b) Po1 is up as a trunk. Where do you add VLAN 20 to the allowed list, and what happens if you add it on Fa0/24 only? (c) You enter `shutdown` on `interface port-channel 1`. What happens to the members? (d) A member has to leave its bundle and join another. In which order do you enter the commands? (e) On a Layer 3 EtherChannel, where does the IP address go, and which settings does the port channel not carry? (f) D1's routed bundle is up. Which interface do its connected and local routes name?

:::solution
(a) Half-configured parallel links are a loop, and STP would have to catch it.

(b) On `interface port-channel 1`. IOS applies the change to the members. Added on Fa0/24 only, it makes that member inconsistent, and the switch suspends it.

(c) Every member is shut down. `no shutdown` on the port channel enables them all again.

(d) `shutdown`, then `no channel-group`, then the new `channel-group` command.

(e) On the port-channel interface, which is routed with `no switchport`. It carries no access VLAN and no trunk allowed list.

(f) `Port-channel1`, never a member.
:::

## Understand traffic distribution and capacity

EtherChannel does not split one frame across members or deal frames out in turn. For each frame, the switch runs a **hash** over chosen header fields (source MAC, destination MAC, source and destination IP, or a combination, set by the load-balancing method) and the result picks one member. The same inputs always give the same member, so all frames of one conversation take one link and arrive in order.

The method decides how evenly traffic spreads. With `src-mac`, every frame from one source MAC uses the same member, however many conversations that host has. Different inputs can also hash to the same member, so ten clients do not get ten-way balance.

That sets the capacity limits. A four-member 1-Gbps bundle offers up to 4 Gbps per direction in total, but one conversation uses one member and never exceeds 1 Gbps. A single large file copy runs no faster on the bundle than on one cable.

The method can also defeat the bundle. A distribution switch routing traffic down an EtherChannel to many clients sends every frame with its own SVI MAC as the source. Under `src-mac` all that traffic hashes to one member and the others sit idle. `src-dst-ip` uses the clients' different IP addresses and spreads the load.

The Catalyst 2960 and 3560 offer six methods. Larger platforms add Layer 4 port numbers, but these six are the ones to know:

| `port-channel load-balance` keyword | Hash input | Spreads well when |
|---|---|---|
| `src-mac` | Source MAC | Many hosts send toward few destinations |
| `dst-mac` | Destination MAC | Traffic goes to many different hosts |
| `src-dst-mac` | Source and destination MAC together | Many host pairs talk within the VLANs |
| `src-ip` | Source IP | Many clients send to one server |
| `dst-ip` | Destination IP | One router sends to many destinations |
| `src-dst-ip` | Source and destination IP together | Routed traffic between many address pairs |

**Worked example.** SW1 forwards to SW2 over Po1 with Fa0/23 and Fa0/24, method `src-mac`. PC-A copies a large file to a server behind SW2 while PC-B, also on SW1, browses. If PC-A's MAC hashes to Fa0/23 and PC-B's to Fa0/24, the two share the bundle neatly; if both hash to Fa0/23, Fa0/24 carries nothing from them. Either way PC-A's copy never exceeds 100 Mbps, the speed of one member. Changing to `src-dst-ip` cannot speed up that single copy, but it gives the switch more combinations to spread many conversations across both members.

**Try it.** A backup server and a storage server sit behind two switches joined by a four-member 1-Gbps LACP bundle that uses `src-dst-ip`. One nightly backup stream runs between the two servers. How fast can it go, and would a fifth member help?

:::solution
At most 1 Gbps. One pair of IP addresses always hashes to the same member, so the stream uses one link however many the bundle has. A fifth member adds capacity for other conversations and changes nothing for this one. A single stream gets faster only on faster members, such as 10-Gbps links.
:::

`show etherchannel load-balance` displays the current method. On the Catalyst 2960 and 3560 the default is `src-mac`. The global command `port-channel load-balance` changes it, for example to `src-dst-ip`, and applies to every port channel on the switch. Each end chooses its own outbound member, so the two switches do not need the same method for the bundle to form.

A port channel on these Catalyst switches has at most eight active members. LACP lets you assign up to sixteen ports to one group: eight carry traffic and the rest wait in hot standby. PAgP and static bundles stop at eight.

### Which members are active: LACP priorities

With more than eight ports in an LACP group, something has to choose the eight that carry traffic, and both switches must arrive at the same choice. LACP settles it with two priorities. In both, the lower number wins.

- The **LACP system priority** belongs to the switch. The default is 32768, and `lacp system-priority` in global configuration changes it. A switch's LACP system ID is this priority followed by its MAC address, and the switch with the lower system ID is put in charge of the decision. `show lacp sys-id` displays the value.
- The **LACP port priority** belongs to each member. The default is also 32768, and `lacp port-priority` on the interface changes it. The switch in charge makes its eight ports with the lowest port priority active and leaves the rest in **hot standby**, flag `H`. Between equal priorities, the lower port number goes first.

The other switch follows that choice, whatever its own port priorities say. When an active member fails, a hot-standby port takes its place with no reconfiguration.

**Worked example.** SW1 and SW2 are joined by ten links, Fa0/1 to Fa0/10 on each, all in LACP group 1 with default settings. Both system priorities are 32768, so the lower MAC address decides: say it is SW1's. All of SW1's port priorities are equal, so its eight lowest-numbered ports, Fa0/1 to Fa0/8, become active and Fa0/9 and Fa0/10 show `(H)`. To make Fa0/9 one of the active eight, lower its priority on SW1, the switch that decides:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/9
SW1(config-if)# lacp port-priority 100
SW1(config-if)# end
SW1# show etherchannel summary
```

Fa0/9 now outranks the other nine, so Fa0/8 drops to hot standby in its place. Setting `lacp system-priority 4096` on SW2 instead would hand the decision to SW2, and SW2's port priorities would then be the ones that count.

On a two-link bundle such as the lab's, every member is active and the priorities change nothing you can see. The exam point is what each priority decides and that lower wins.

## Read the bundle and partner state

`show etherchannel summary` prints its flag legend above the table. These excerpts match the two lab topologies.

```output SW1# show etherchannel summary
Flags:  D - down        P - bundled in port-channel
        I - stand-alone s - suspended
        H - Hot-standby (LACP only)
        R - Layer3      S - Layer2
        U - in use      f - failed to allocate aggregator

        M - not in use, minimum links not met
        u - unsuitable for bundling
        w - waiting to be aggregated
        d - default port

Number of channel-groups in use: 1
Number of aggregators:           1

Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------
1      Po1(SU)       LACP        Fa0/23(P) Fa0/24(P)  ← Layer 2, in use, two bundled members
```

The flags you need on the exam fall into two groups:

| Applies to | Flag | Meaning |
|---|---|---|
| Port channel | `S` / `R` | Layer 2 (switched) or Layer 3 (routed) |
| Port channel | `U` | In use: at least one member is bundled |
| Port channel | `D` | Down: no member is bundled |
| Member | `P` | Bundled and forwarding in the port channel |
| Member | `I` | Stand-alone: the port forwards as an ordinary separate port, outside the bundle |
| Member | `s` | Suspended: the port is not compatible with the bundle and does not forward |
| Member | `H` | LACP hot standby: a ninth or later member waiting for a slot |
| Member | `D` | Down: no physical link |

So `Po1(SU)` is a working Layer 2 bundle, `Po1(RU)` a working routed one, and `Po1(SD)` a Layer 2 bundle with no working member at all.

```output D1# show etherchannel summary
Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------
1      Po1(RU)       LACP        Fa0/1(P) Fa0/2(P)  ← routed logical interface, two bundled members
```

`U` describes the logical interface, while `P` describes each member. A port channel stays `U` with only one member bundled, so count the `(P)` members. Lowercase `s` means suspended; uppercase `S` means a Layer 2 port channel. Case matters.

`show lacp neighbor` lists, for each member, the partner's system ID and port. Both members should show the same partner system ID with different partner ports; a different system ID on one member means that cable goes to another switch. If Packet Tracer lacks the command, `show etherchannel port-channel` lists the members and their state.

```output SW1# show lacp neighbor (excerpt)
Flags:  S - Device is sending Slow LACPDUs
        F - Device is sending Fast LACPDUs
        A - Device is in Active mode
        P - Device is in Passive mode

Channel group 1 neighbors
          Partner               Partner
Port      System ID             Port Number  Age  Flags
Fa0/23    32768,0019.e86a.6f80  0x18         19s  SA  ← partner is active
Fa0/24    32768,0019.e86a.6f80  0x19         21s  SA  ← same system ID
```

Every column describes the partner, not SW1. The partner system ID is its LACP system priority and MAC address, the value `show lacp sys-id` prints on that switch. `SA` is a partner in active mode that sends slow LACPDUs, one every 30 seconds; `SP` would be a passive partner. A port that is up but missing from this list is receiving no LACP frames: its far end is set to `on`, runs PAgP or is not in a channel group. The column layout varies between IOS releases; some print the partner's MAC address alone under the heading `Dev ID`.

`show interfaces port-channel 1` shows the logical interface as routing protocols and STP see it. Two lines matter:

```output SW1# show interfaces port-channel 1 (excerpt)
Port-channel1 is up, line protocol is up (connected)
  MTU 1500 bytes, BW 200000 Kbit/sec, DLY 100 usec,  ← sum of the bundled members: 2 × 100 Mbps
  Members in this channel: Fa0/23 Fa0/24  ← only bundled members are listed
```

With one member down, BW drops to `100000 Kbit/sec` and only one member is listed, another way to spot a bundle running below its intended capacity.

**Try it.** (a) Read `Po1(SU)`, `Po1(RU)` and `Po1(SD)`. (b) A summary line reads `Po2(SU)  LACP  Gi0/1(P) Gi0/2(s) Gi0/3(D)`. How many links carry traffic, and what is wrong with the other two? (c) Twelve links are in one LACP group with default settings. How many are active, and which flag do the rest show? (d) SW1 has LACP system priority 32768 and SW2 has 4096. Whose port priorities decide which members are active? (e) In `show lacp neighbor`, Fa0/23 and Fa0/24 show different partner system IDs. What does that tell you? (f) Po1 has two 100-Mbps members, and `show interfaces port-channel 1` reports `BW 100000 Kbit/sec`. What has happened?

:::solution
(a) A working Layer 2 bundle. A working routed bundle. A Layer 2 bundle with no working member.

(b) One. Gi0/2 is suspended, because it is not compatible with the bundle. Gi0/3 has no physical link. Po2 still reads `U`, so count the `(P)` members.

(c) Eight are active. The other four show `H`, hot standby.

(d) SW2's. The lower system priority gives it the lower system ID, which puts it in charge of the choice.

(e) The two cables go to different switches.

(f) One member is no longer bundled. The bandwidth is the sum of the bundled members.
:::

## Verify traffic and correct faults

For a Layer 2 trunk channel, check the bundle, then `show interfaces trunk` on both ends: it lists `Po1`, not the members, as the trunk. Then ping between PCs in the same VLAN on opposite switches. `show spanning-tree` also lists `Po1` as a single port; chapter 14 explains its role and cost.

For a Layer 3 channel, check that the IP address is on `Port-channel1`, that the members are routed with no address, and that the connected /30 is in the routing table. Then ping the peer from each end.

When a member fails, its flag changes from `P` to `D` and its flows move to the surviving member, losing at most a few packets. The port channel stays up as long as one member remains, with less capacity.

When a bundle fails completely, compare both configurations with the connection table: physical state, LACP modes at both ends, partner system ID, routed versus switched mode, and VLAN settings. Change one thing, then check again. Never switch to `on` just to get the bundle up: it removes the checking that LACP was doing and can create a loop.

A real Catalyst has a safety net for that case. Spanning tree's **EtherChannel misconfiguration guard**, enabled by default, notices when one switch bundles links that the other switch treats as separate ports, and puts the bundled members into the err-disabled state. Correct the modes first, then bring the ports back with `shutdown` and `no shutdown` on the port-channel interface. Packet Tracer does not model the guard, so in the lab extension the mismatched links stay up.

| Symptom | Check | Likely cause |
|---|---|---|
| `Po1(SD)`, members `(I)` at both ends | `show etherchannel summary`, then the `channel-group` lines at both ends | Both ends `passive` (or both `auto`), so nobody starts negotiation; or the protocols differ (LACP against PAgP) |
| `Po1(SD)` with members `(I)` or `(s)` on one end, `Po1(SU)` on the other | Modes at both ends | One end is `on` and bundles by itself; the other end negotiates and hears no partner |
| `Po1(SU)`, one member `(s)`, log shows `CANNOT_BUNDLE2` | The reason in brackets; `show running-config interface` for both members | That member's speed, duplex, VLAN or trunk settings differ from the bundle |
| `Po1(SU)`, one member `(D)` | `show interfaces status` | Cable or far-end port down |
| `Po1(SU)` on both switches, one VLAN fails across it | `show interfaces trunk` on both ends | Allowed VLAN list or native VLAN differs between SW1's Po1 and SW2's Po1 |
| One member `(P)`, the other not bundled; `show lacp neighbor` lists a second partner system ID | `show cdp neighbors` | Members cabled to two different switches |
| One member carries almost all traffic | `show etherchannel load-balance` | Hash input that barely varies, such as `src-mac` behind a router |
| Members `err-disabled` on the end set to `on` | `show interfaces status err-disabled`, then the modes at both ends | A static bundle facing ports that are not bundled; the misconfiguration guard shut them |
| Extra members show `(H)` | Count the members; `show lacp sys-id` on both ends | More than eight ports in an LACP group; the rest wait in hot standby |

**Worked diagnosis 1.** SW1 shows `1 Po1(SD) LACP Fa0/23(I) Fa0/24(I)`. Both members are up, so the cables are fine, and `I` says they are working as separate ports. `show running-config` on both switches shows `channel-group 1 mode passive` on all four ports. Neither side sends the first LACP frame. Change one side to `active`; within seconds both ends show `Po1(SU)` with `(P)` members.

**Worked diagnosis 2.** SW1 shows `Po1(SU)` with `Fa0/23(P) Fa0/24(s)`, and PCs can still ping. The bundle works on half its capacity. The log contains `Fa0/24 is not compatible with Fa0/23 and will be suspended (vlan mask is different)`. Comparing the two members shows that someone typed `switchport trunk allowed vlan 10` on Fa0/24 only. Reapply `switchport trunk allowed vlan 10,99` on `interface port-channel 1`; Fa0/24 returns to `(P)`.

**Try it.** SW1's members use `channel-group 1 mode active`. SW2's members use `channel-group 1 mode desirable`. Both cables are up. Predict the flags on SW1 and the fix.

:::solution
The bundle cannot form, because `active` is LACP and `desirable` is PAgP: the protocols differ, so neither end hears a partner it understands. SW1 shows `Po1(SD)` with its members not `(P)` (typically `(I)`). Change SW2 to `mode active` or `mode passive` (shut the members, `no channel-group 1`, then the new command) so both ends run LACP.
:::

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
- Tell `I` (stand-alone, negotiation failed) from `s` (suspended, settings differ) and read the reason in `%EC-5-CANNOT_BUNDLE2`.
- Name the six 2960 load-balancing methods and pick one that varies for the traffic at hand.
- Say what the LACP system priority and port priority decide: which switch chooses, and which eight of up to sixteen ports are active. Lower wins; both default to 32768.
- Read `show lacp neighbor`: the flags and system ID describe the partner, and the same system ID on every member means one partner switch.
