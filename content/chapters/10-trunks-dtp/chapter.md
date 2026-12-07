---
id: trunks-dtp
number: 10
title: "802.1Q trunks"
subtitle: "Carry several VLANs over one link, agree on tagging, and prove which VLANs can cross."
part: switching
domain: switching
minutes: { lesson: 105, lab: 60 }
summary: "Configure static 802.1Q trunks, interpret native and allowed VLAN settings, and diagnose a VLAN that cannot cross a link. Apply the same tagging rules to access points and virtual hosts."
objectives:
  v1: ["2.2", "2.2.a", "2.2.b", "2.2.c"]
  v2: ["2.1.b", "2.2.b", "2.2.d", "2.2.e"]
prereqs: [vlans-and-access-ports]
sectionIds:
  "Native VLAN and untagged traffic": native-vlan-the-one-vlan-that-travels-untagged
  "Configure a static trunk": configuring-trunks-on-2960-3560-and-9200
  "Recognize DTP negotiation": dtp-how-a-port-decides-to-trunk
sources:
  - { title: "Cisco: Catalyst 2960 IOS 15.0(2)SE — Configuring VLANs", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swvlan.html" }
  - { title: "Cisco: Catalyst 9300 IOS XE 17.12 — Configuring VLAN Trunks", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/vlan/b_1712_vlan_9300_cg/configuring_vlan_trunks.html" }
  - { title: "Cisco: Configure 802.1Q Trunking Between Catalyst Switches", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6000-series-switches/10599-88.html" }
  - { title: "Cisco: InterSwitch Link and IEEE 802.1Q Frame Format", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/8021q/17056-741-4.html" }
  - { title: "Cisco: Catalyst 3650 VLAN Command Reference — Native VLAN Tagging", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/16-1/command_reference/b_161_consolidated_3650_cr/b_161_consolidated_3650_cr_chapter_010001.html" }
  - { title: "Cisco: QoS in ACI — 802.1Q PCP, DEI and VID field definitions", url: "https://www.cisco.com/c/en/us/support/docs/cloud-systems-management/application-policy-infrastructure-controller-apic/215015-qos-in-cisco-aci-within-a-pod.html" }
  - { title: "Cisco: Wireless Controller 8.10 — FlexConnect", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/flexconnect.html" }
  - { title: "Cisco: VMware Infrastructure in a Cisco Network — VLAN tagging architecture", url: "https://www.cisco.com/c/en/us/td/docs/solutions/Enterprise/Data_Center/vmware/vmware/VMware.html" }
---

You have two switches, and each has PCs in VLAN 10 and VLAN 20. Chapter 9 gave every access port exactly one VLAN, so joining the switches with access ports would cost one cable and two ports for every VLAN you extend. A trunk removes that cost: one link carries many VLANs, and a small tag on each frame says which VLAN it belongs to.

In this chapter you follow a frame across a trunk, read the 802.1Q tag, and configure both ends of a static trunk with a native VLAN and an allowed list. You also learn how Cisco's DTP can form a trunk by negotiation, and why you normally turn it off. By the end you can build a trunk, predict what any two DTP modes produce, and work out why one VLAN fails on a link that is otherwise up.

## Why one link must carry many VLANs

:::facts
- An 802.1Q trunk carries every VLAN that is allowed and active on that link.
- Tagging identifies a frame's VLAN; it does not route between VLANs.
- An 802.1Q tag adds **4 bytes**. Its VLAN ID field is **12 bits**.
- Usable VLAN IDs are **1–4094**; 0 and 4095 are reserved.
- The native VLAN is **1** by default. Frames in the native VLAN cross the trunk untagged.
- A Catalyst 2960 port defaults to **dynamic auto**: it becomes a trunk only if the other end asks.
:::

Suppose SW1 has a PC in VLAN 10 and another in VLAN 20. SW2 has the same arrangement. Connecting an access port in VLAN 10 on each switch extends VLAN 10, but does nothing for VLAN 20. Two separate access links could carry the two VLANs, but that consumes another port and cable for every added VLAN. A trunk carries both on one connection while retaining their identities.

Follow a VLAN 20 frame from an ordinary PC. It enters SW1 without a VLAN tag. SW1 associates it with VLAN 20 because the receiving access port belongs to VLAN 20. If the destination is reachable through the trunk, SW1 transmits the frame with VLAN 20 identification. SW2 reads that identification, performs its Layer 2 forwarding decision within VLAN 20, and sends an untagged frame from the destination PC's access port.

```diagram
{"type":"topology","title":"Fig 10.1 — Two separate VLANs share one cable","caption":"PC-A reaches PC-C within VLAN 10; PC-B reaches PC-D within VLAN 20. The trunk does not connect VLAN 10 to VLAN 20.","nodes":[{"id":"a","kind":"pc","label":"PC-A","sub":"VLAN 10","x":1,"y":1},{"id":"b","kind":"pc","label":"PC-B","sub":"VLAN 20","x":1,"y":5},{"id":"s1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"s2","kind":"switch","label":"SW2","x":8,"y":3},{"id":"c","kind":"pc","label":"PC-C","sub":"VLAN 10","x":11,"y":1},{"id":"d","kind":"pc","label":"PC-D","sub":"VLAN 20","x":11,"y":5}],"links":[{"from":"a","to":"s1","label":"access 10"},{"from":"b","to":"s1","label":"access 20"},{"from":"s1","to":"s2","label":"802.1Q: 10,20,99","accent":true},{"from":"s2","to":"c","label":"access 10"},{"from":"s2","to":"d","label":"access 20"}],"trace":{"flows":[{"path":["a","s1","s2","c"],"label":"PC-A to PC-C within VLAN 10"},{"path":["b","s1","s2","d"],"with":true,"tone":"alt","label":"A VLAN 20 frame, PC-B to PC-D","tags":{"s1":"Access VLAN 20 → tagged on trunk","s2":"Reads VLAN 20 · untagged out"}}]}}
```

Switches are not the only devices that understand tags. A router with subinterfaces, an AP carrying locally switched client VLANs, and a virtual host can all terminate a trunk. Choose access or trunk from the traffic the peer must carry: one VLAN untagged means access, several VLANs means trunk.

## The 802.1Q tag

The tag sits after the source MAC address and before the original EtherType field. It preserves the Ethernet source and destination addresses. Adding or removing the tag changes the frame contents, so the switch recalculates the frame check sequence. An ordinary Ethernet frame with a 1,500-byte payload is 1,518 bytes from destination MAC through FCS; adding one tag makes that 1,522 bytes, not counting the preamble and start delimiter. The IP payload stays 1,500 bytes; only the Layer 2 header grew.

```diagram
{"type":"bits","title":"Fig 10.2 — The four-byte 802.1Q tag","caption":"The VID carries VLAN identification. Priority and drop-eligibility fields serve different purposes.","fields":[{"label":"TPID","bits":16,"note":"0x8100"},{"label":"PCP","bits":3,"note":"priority 0–7"},{"label":"DEI","bits":1,"note":"drop eligibility"},{"label":"VID","bits":12,"note":"VLAN identifier","highlight":true}]}
```

The **tag protocol identifier**, or TPID, identifies the 802.1Q tag. The **priority code point** is a three-bit Layer 2 priority value used by QoS; it has nothing to do with VLAN choice. The **drop eligible indicator** marks frames that can be dropped first under congestion. The **VLAN identifier**, or VID, determines the tagged VLAN. Older documentation may call the one-bit field CFI; DEI is the terminology used here.

The TPID occupies the exact position where an untagged frame carries its EtherType, which is how a receiver recognizes a tag: it reads `0x8100` where it expected `0x0800` (IPv4) or `0x86DD` (IPv6), knows a tag follows, and finds the real EtherType four bytes later. The other three fields share the remaining 16 bits, together called the **tag control information**: 3 bits of PCP, 1 bit of DEI, then 12 bits of VID. Reading a tag in a capture is a small binary exercise, the same skill as reading an IPv4 address in binary.

**Worked example 1: PC-B's frame on the trunk.** SW1 tags PC-B's VLAN 20 frame with PCP 0 and DEI 0. VID 20 in 12 bits is `0000 0001 0100`. The 16 bits of tag control information are `0000 0000 0001 0100`, or `0x0014`. The four tag bytes on the wire are `81 00 00 14`.

**Worked example 2: a phone's voice frame.** Chapter 9's IP phone tags voice with VLAN 30 and CoS 5. PCP 5 is `101`, DEI is `0`, and VID 30 is `0000 0001 1110`. Together: `1010 0000 0001 1110`, or `0xA01E`. The tag bytes are `81 00 A0 1E`. The first hex digit carries the priority, so a voice frame's tag starts with `A` while an ordinary data frame's starts with `0`.

**Try it.** A capture on the trunk shows the tag bytes `81 00 60 0A`. What are the PCP, DEI and VLAN?

:::solution
`0x600A` is `0110 0000 0000 1010`. The first three bits, `011`, give PCP 3. The next bit gives DEI 0. The last twelve bits, `0000 0000 1010`, give VLAN 10: this frame belongs to PC-A's VLAN.
:::

Twelve bits provide 4,096 numeric values. VID 0 is used for priority tagging without identifying a VLAN, and 4095 is reserved. That leaves identifiers 1 through 4094. Cisco reserves 1002–1005 for legacy uses, so the labs stay with ordinary numbers such as 10, 20, 30 and 99.

## Native VLAN and untagged traffic

A trunk needs a rule for a frame that arrives with no VLAN tag. It puts that frame in the port's **native VLAN**. In the other direction, frames that belong to the native VLAN leave the trunk untagged, and frames in every other allowed VLAN carry a tag. The native VLAN is 1 unless you change it. Configure native VLAN 99 at both ends and an untagged frame stays in VLAN 99 across the link.

A native mismatch breaks that agreement. If SW1 sends VLAN 99 frames untagged but SW2's native VLAN is 999, SW2 puts those frames in VLAN 999. Traffic leaks from one VLAN into the other, and hosts in the native VLAN lose contact. Cisco switches usually warn you: CDP (chapter 12) logs `%CDP-4-NATIVE_VLAN_MISMATCH`, and per-VLAN spanning tree can block the affected VLANs on that port. The reliable check is to compare the `Native vlan` column of `show interfaces trunk` on both ends.

Follow the frames to see exactly what leaks and what does not, with SW1 Gi0/1 set to native 99 and SW2 Gi0/1 set to native 999:

| Frame | Sent by | On the wire | Classified by the receiver into |
|---|---|---|---|
| PC-A's VLAN 10 frame | SW1 | Tagged VID 10 | VLAN 10 on SW2: correct |
| PC-D's VLAN 20 frame | SW2 | Tagged VID 20 | VLAN 20 on SW1: correct |
| Any VLAN 99 frame | SW1 | Untagged | VLAN 999 on SW2: wrong VLAN |
| Any VLAN 999 frame | SW2 | Untagged | VLAN 99 on SW1: wrong VLAN |

Tagged VLANs are untouched, which is why the trunk looks healthy and user pings in VLANs 10 and 20 succeed. Only native traffic crosses into the wrong VLAN, in both directions. If VLAN 99 and VLAN 999 had hosts in the same subnet, they could now reach each other although the design separates them.

CDP sends the native VLAN in its advertisements, so each switch compares the neighbor's value with its own and logs the difference. The message on SW1 reads:

```output SW1 log message
%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (99), with SW2 GigabitEthernet0/1 (999).
```

The first interface and number in brackets are local: SW1's Gi0/1 uses native 99. The second pair is the neighbor's: SW2's Gi0/1 uses 999. SW2 logs the mirror image. The message repeats while the mismatch lasts, and it disappears if CDP is disabled, so the `show interfaces trunk` comparison remains the proof.

| Setting | What it controls | What it does not establish |
|---|---|---|
| Native VLAN | Default classification and transmission of untagged data | Which VLAN contains an administrator |
| Management VLAN | Where device management IP connectivity is placed | Whether its frames must be untagged |
| Allowed VLAN list | Which VLANs are eligible to use a trunk | Whether each VLAN exists and is forwarding |
| Access VLAN | VLAN membership for ordinary data on an access port | Membership of all tagged traffic on a trunk |

Management traffic can be tagged. Calling VLAN 99 “management” does not make it native; setting it as native does not give any device an IP address. In the main lab, VLAN 99 is an unused native VLAN with no attached endpoints.

:::trap The native VLAN is not negotiated
Each end sets its own native VLAN and nothing forces them to match. A trunk with mismatched native VLANs still comes up and still carries its tagged VLANs, so the mistake is easy to miss. Set the same native VLAN on both ends. Common practice is to use a VLAN with no hosts, such as 99, so that no user traffic crosses the trunk untagged.
:::

**Try it.** SW1 Gi0/1 has native VLAN 99, and SW2 Gi0/1 is left at native VLAN 1. Both ends allow VLANs 1, 10, 20 and 99. (a) Does the trunk come up? (b) PC-A and PC-C are in VLAN 10 on the two switches. Does their ping work? (c) SW1 sends a VLAN 99 frame. How does it look on the wire, and where does SW2 put it? (d) SW2 sends a VLAN 1 frame. Where does SW1 put it? (e) Which log message appears, and which check is the proof? (f) Does making VLAN 99 native make it the management VLAN?

:::solution
(a) Yes. The native VLAN is not negotiated, and nothing forces the two ends to match.

(b) Yes. VLAN 10 is tagged at both ends, so the mismatch does not touch it.

(c) Untagged. SW2 puts it in VLAN 1, its own native VLAN.

(d) In VLAN 99.

(e) `%CDP-4-NATIVE_VLAN_MISMATCH`. The proof is the `Native vlan` column of `show interfaces trunk` on both ends, because the message disappears when CDP is off.

(f) No. The native VLAN only decides how untagged frames are classified. The management VLAN is where the switch's management address sits, and its frames can be tagged.
:::

## The allowed VLAN list

The **allowed list** is set separately on each trunk port and limits which VLANs may cross it. By default a trunk allows all VLANs, 1–4094. Listing only the VLANs you need keeps unwanted broadcasts off the link and makes the design easy to review. A VLAN crosses the trunk only if both ends allow it and the VLAN exists on both switches.

The difference between replacing and modifying a list matters. If the current list is `10,20,99`, the command `switchport trunk allowed vlan 30` replaces it with just 30. The command `switchport trunk allowed vlan add 30` preserves the existing list and adds 30. Likewise, `remove 20` removes only VLAN 20. The `all` keyword restores the default of every VLAN. Forgetting `add` on a live trunk is a classic outage: every VLAN except the one you typed stops crossing the link, including the one your SSH session uses.

Two more keywords complete the set. `except 30` allows every VLAN from 1 to 4094 except 30, and `none` allows no VLANs at all, so a later `add` builds the list from empty.

| Command under the trunk interface | Resulting list |
|---|---|
| `switchport trunk allowed vlan 10,20,99` | `10,20,99` (replaces whatever was there) |
| `switchport trunk allowed vlan add 30` | Current list plus `30` |
| `switchport trunk allowed vlan remove 20` | Current list without `20` |
| `switchport trunk allowed vlan except 30` | `1-29,31-4094` |
| `switchport trunk allowed vlan none` | Empty |
| `switchport trunk allowed vlan all` | `1-4094`, the default |

**Worked example 1.** SW1 Gi0/1 has the lab list `10,20,99`. You enter `remove 20` and then `add 30`. The first command leaves `10,99`; the second gives `10,30,99`. VLAN 20 traffic stops crossing the link at the first command.

**Worked example 2.** A trunk is at its default. You enter `except 1-9`, then `remove 100-4094`, then `add 5`. The first command gives `10-4094`; the second trims it to `10-99`; the third gives `5,10-99`. `show interfaces trunk` displays the list in exactly that compact range form.

**Try it.** A trunk shows `10,20,99`. A colleague adds VLAN 30 with `switchport trunk allowed vlan 30`, then notices the mistake and enters `switchport trunk allowed vlan add 10,20`. What is the list, and which VLAN is still broken?

:::solution
The first command replaced the list with `30`, and the second made it `10,20,30`. VLAN 99, the native VLAN, is still missing, so user frames in VLAN 99 no longer cross the link. In the lab no host uses VLAN 99, so every ping still succeeds, which is exactly why this slip goes unnoticed until someone relies on that VLAN. `add 99` restores it.
:::

An allowed VLAN still might not forward. Ask three questions in order: is it allowed, is it active locally, and is this port forwarding it? Spanning tree blocks a VLAN on a redundant path to prevent a loop (chapter 14), so a link can be up while one VLAN on it is blocked.

Removing VLAN 1 from the allowed list stops user data in VLAN 1, but the switch still sends its own link-control protocols, such as CDP and DTP, on that trunk. The allowed list filters user traffic; it does not turn those protocols off.

## Configure a static trunk

A **static trunk** does not depend on a peer requesting trunk formation. The example below assumes VLANs 10, 20 and 99 already exist on both switches, and SW1 Gi0/1 connects to SW2 Gi0/1. Enter the same trunk settings on SW2. The full lab supplies both configurations.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# description Trunk-to-SW2-Gi0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 99
SW1(config-if)# switchport trunk allowed vlan 10,20,99
SW1(config-if)# switchport nonegotiate
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces trunk
SW1# show interfaces gigabitethernet0/1 switchport
```

The mode command establishes the local trunk configuration. The native and allowed commands define its VLAN behavior. `switchport nonegotiate` suppresses DTP messages; 802.1Q tagging carries on.

A Catalyst 2960 uses 802.1Q without an encapsulation-selection command. Some older interfaces that support a choice of trunk encapsulations require `switchport trunk encapsulation dot1q` before accepting static trunk mode. The other choice on those interfaces is ISL, Cisco's older proprietary trunk encapsulation. Current switches support only 802.1Q.

## Trunks to APs and virtual hosts

An **SSID** is the service set identifier: the name of a wireless network. **WLAN** means wireless LAN. The number of SSIDs does not decide the switch port; where client traffic leaves the AP does. In a centrally switched design the AP tunnels client traffic to a wireless LAN controller (WLC), so its wired port carries only the tunnel and sits in one access VLAN. In a locally switched design (FlexConnect local switching) the AP puts each WLAN's client frames straight onto a wired VLAN, so its uplink carries several VLANs and must be a trunk.

Take a locally switching AP whose management traffic is untagged in VLAN 100, with staff clients tagged 110 and guest clients tagged 120. The AP's native VLAN and WLAN-to-VLAN mappings say the same thing on its side. The switch port is:

```ios SW-EDGE
SW-EDGE# configure terminal
SW-EDGE(config)# interface gigabitethernet0/2
SW-EDGE(config-if)# description AP-management100-clients110-120
SW-EDGE(config-if)# switchport mode trunk
SW-EDGE(config-if)# switchport trunk native vlan 100
SW-EDGE(config-if)# switchport trunk allowed vlan 100,110,120
SW-EDGE(config-if)# switchport nonegotiate
SW-EDGE(config-if)# end
```

Native VLAN 100 matches the AP sending management untagged. If the AP tags its management traffic instead, the switch must carry VLAN 100 tagged, so choose a different native VLAN on both sides.

A **virtual host** runs virtual machines through a hypervisor. Its virtual switch places each VM's virtual adapter in a VLAN and tags those VLANs onto the host's physical uplink, exactly as a switch tags onto a trunk. Suppose the host tags management VLAN 100 and VM VLANs 110 and 120. Configure a static trunk allowing `100,110,120` with an unused native VLAN such as 999. If you made VLAN 100 native, the switch would send management frames to the host untagged, and the host, expecting tag 100, would drop them. A host with only one untagged network uses an access port.

Firewalls and other appliances follow the same rule. An interface configured with tagged subinterfaces needs a trunk; an interface with one untagged address needs an access port. Bundling several cables to one device is EtherChannel, covered in chapter 13.

**Try it.** Choose the port mode for each, with the native VLAN and allowed list where it is a trunk. (a) An AP in a centrally switched design, with management in VLAN 100 and three SSIDs. (b) A locally switching AP: management untagged in VLAN 100, staff tagged 110, guests tagged 120. (c) The same AP, now tagging its management traffic too. (d) A hypervisor host that tags VLANs 100, 110 and 120. (e) A firewall interface with one untagged address in VLAN 50. (f) The host in (d) is given native VLAN 100 by mistake. What fails?

:::solution
(a) An access port in VLAN 100. The AP tunnels client traffic to the controller, so the number of SSIDs does not matter.

(b) A trunk with native VLAN 100, allowing `100,110,120`.

(c) A trunk allowing `100,110,120` with a different native VLAN on both sides, such as an unused 999. VLAN 100 now crosses tagged.

(d) A trunk allowing `100,110,120` with an unused native VLAN such as 999.

(e) An access port in VLAN 50.

(f) Host management. The switch sends VLAN 100 frames untagged, and the host, expecting tag 100, drops them. The VM VLANs keep working.
:::

## Recognize DTP negotiation

**Dynamic Trunking Protocol (DTP)** is a Cisco protocol that lets two switch ports agree whether their link is a trunk. It is separate from 802.1Q: DTP decides whether the link trunks, and 802.1Q is how frames are tagged once it does. Only Cisco switches speak DTP. Routers, servers, firewalls and APs do not, so a port that faces one of them must be made a trunk by hand.

| Mode command | What the port does |
|---|---|
| `switchport mode access` | Never trunks |
| `switchport mode trunk` | Always trunks, and still sends DTP so that a dynamic neighbor follows |
| `switchport mode dynamic auto` | Passive: trunks only if the neighbor is `trunk` or `dynamic desirable` |
| `switchport mode dynamic desirable` | Active: asks the neighbor to trunk |

The rule behind every combination is that one side must ask. `trunk` and `dynamic desirable` ask; `dynamic auto` only answers; `access` refuses.

```diagram
{"type":"matrix","title":"Fig 10.3 — What two DTP modes produce","rows":["dynamic auto","dynamic desirable","trunk","access"],"cols":["dynamic auto","dynamic desirable","trunk","access"],"cells":[["Access","Trunk","Trunk","Access"],["Trunk","Trunk","Trunk","Access"],["Trunk","Trunk","Trunk","Mismatch"],["Access","Access","Mismatch","Access"]],"tones":{"Trunk":"accent","Access":"neutral","Mismatch":"bad"},"caption":"Rows are one end, columns the other. Trunk with access is a misconfiguration: one end tags frames and the other does not."}
```

Two results are worth memorizing. Auto with auto stays an access link, because neither side asks. The Catalyst 2960 and most current Catalyst switches default to dynamic auto, so two new switches cabled together do not trunk until you configure one end. Older models defaulted to dynamic desirable, which is why the exam gives you the modes instead of expecting you to assume them.

`switchport nonegotiate` stops a port sending DTP. It is not a fifth mode: you add it to a port already set to `trunk` or `access`. The trunk keeps tagging frames, but a dynamic auto neighbor no longer hears a request and stays an access port, so set the neighbor to `trunk` as well. Leaving DTP running on ports that face users lets an attacker's device ask for a trunk, which is the main reason to configure every port as a static access or trunk port and disable negotiation.

**Worked example 1.** SW1 Gi0/1 is set to `dynamic desirable`; SW2 Gi0/1 is left at the 2960 default, `dynamic auto`. SW1 asks, SW2 answers, and the link trunks. You can tell it was negotiated from the `Mode` column of `show interfaces trunk`: SW1 shows `desirable` and SW2 shows `auto`, where a static trunk shows `on`. `show interfaces gigabitethernet0/1 switchport` on SW2 reads `Administrative Mode: dynamic auto`, `Operational Mode: trunk` and `Negotiation of Trunking: On`. On switches that also support ISL, a negotiated encapsulation is shown with an `n-` prefix, as in `n-802.1q`.

**Worked example 2.** SW1 Gi0/1 is `switchport mode trunk` with `switchport nonegotiate`; SW2 Gi0/1 is still `dynamic auto`. SW1 is a trunk regardless, but SW2 never receives a DTP request, so it stays an access port in VLAN 1. SW1 now sends VLAN 10 and 20 frames tagged to a port that is not a trunk, and those VLANs fail across the link. SW1 lists Gi0/1 in `show interfaces trunk`; SW2 does not, and its switchport output shows `Operational Mode: static access`. Comparing the two ends exposes the problem in seconds.

**Try it.** SW1 Gi0/1 is `dynamic desirable`, and SW2 Gi0/1 is `switchport mode access`. What does each end become, and does Gi0/1 appear in `show interfaces trunk` on either switch?

:::solution
Both ends operate as access ports. SW1 asks, but an access port refuses, so neither switch lists Gi0/1 in `show interfaces trunk`, and SW1's switchport output shows `Administrative Mode: dynamic desirable` with `Operational Mode: static access`. The link carries one VLAN, untagged: each end's access VLAN, which is VLAN 1 unless configured otherwise.
:::

## Verify and troubleshoot

Start with `show interfaces trunk`, then inspect a specific port with `show interfaces gigabitethernet0/1 switchport`. The first lists only ports that are operationally trunking; the second shows `Administrative Mode` beside `Operational Mode`, so you can see a port configured as a trunk that is not trunking. If a configured trunk is missing from `show interfaces trunk`, the port is down or negotiated to access: check the cable, `shutdown`, and the DTP modes at both ends.

Here SW1 allows VLAN 30 but has not created it:

```output SW1# show interfaces trunk
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      99  ← Check mode and native VLAN at both ends

Port        Vlans allowed on trunk
Gi0/1       10,20,30,99  ← Configured eligibility

Port        Vlans allowed and active in management domain
Gi0/1       10,20,99  ← VLAN 30 is not active locally

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,99  ← These VLANs are forwarding on this local trunk
```

VLAN 30 is allowed but missing from the active list, so it does not exist (or is shut down) on SW1. `show vlan brief` confirms it, and the fix is `vlan 30`, not a change to the trunk. This output describes SW1 only; run the same command on SW2. A VLAN that is active but missing from the last list is blocked by spanning tree or pruned on this port; the cable is fine.

Each of the four sections narrows the one before it, so read them top to bottom and stop at the first section where your VLAN disappears:

| Section | What it lists | A VLAN missing here means |
|---|---|---|
| 1. `Mode`, `Encapsulation`, `Status`, `Native vlan` | One line per operational trunk. `Mode` is `on` for a static trunk, `desirable` or `auto` if DTP formed it. | If the port itself is missing, it is down or did not become a trunk |
| 2. `Vlans allowed on trunk` | The configured allowed list | The VLAN is not allowed on this end |
| 3. `Vlans allowed and active in management domain` | Allowed VLANs that exist and are not shut down on this switch | The VLAN does not exist, or is shut down, locally |
| 4. `Vlans in spanning tree forwarding state and not pruned` | Active VLANs this port forwards right now | Spanning tree is blocking the VLAN on this port, or VTP pruning removed it |

Then do the same on the other switch. A VLAN works across the link only if it reaches section 4 on both ends.

| Symptom | Check | Cause | Fix |
|---|---|---|---|
| One VLAN fails across the trunk, others work | Section 2 on both ends | VLAN missing from one end's allowed list, often after a list was replaced instead of added to | `switchport trunk allowed vlan add` |
| VLAN in section 2 but not in section 3 | `show vlan brief` | VLAN not created, or shut down, on this switch | `vlan N`, or `no shutdown` under it |
| VLAN in section 3 but not in section 4 | `show spanning-tree vlan N` | Blocked by spanning tree on a redundant path, or removed by VTP pruning | Expected on a redundant design; Chapter 14 |
| Port missing from `show interfaces trunk` at one or both ends | `show interfaces … switchport` on both ends | Link down, or DTP produced access (auto with auto, or `nonegotiate` facing a dynamic port) | `switchport mode trunk` on both ends |
| Native columns differ; `%CDP-4-NATIVE_VLAN_MISMATCH` logged | Section 1 on both ends | Native VLAN set differently at each end | Same `switchport trunk native vlan` on both ends |
| Every tagged VLAN fails between the switches | Section 1 and switchport output on both ends | One end trunks while the other is access | Make both ends static trunks |

Finish with endpoint tests. If two hosts in the same VLAN talk on one switch but not across the trunk, compare that VLAN's lists at both ends. If same-VLAN traffic crosses the trunk but traffic to another VLAN fails, that is expected: nothing routes yet. A trunk carries VLANs; it is not a gateway.

**Pruning** stops a VLAN's flooded traffic on a trunk that leads to no ports in that VLAN; it is the other reason a VLAN can be allowed but not forwarded. You do not configure it here. A VLAN works across the link only if it appears in the last list on both ends. If SW1 forwards `10,20,99` and SW2 forwards `20,30,99`, only `20,99` cross.

**Try it.** `show interfaces trunk` on SW1 lists Gi0/1 with allowed `10,20,30,99`, active `10,20,99` and forwarding `10,99`. (a) Why is VLAN 30 missing from the third list, and what is the fix? (b) Why is VLAN 20 missing from the fourth list? Is the cable at fault? (c) SW1 forwards `10,30,99` and SW2 forwards `10,30,40,99`. Which VLANs cross? (d) A port is meant to trunk and is absent from `show interfaces trunk`. Give two causes, and name the command that shows the configured mode beside the operational one. (e) Hosts in VLAN 10 on the two switches ping each other, and a host in VLAN 10 cannot ping one in VLAN 20. Is the trunk at fault? (f) Every tagged VLAN fails between the switches. What do you suspect?

:::solution
(a) VLAN 30 does not exist, or is shut down, on SW1. Create it with `vlan 30`. The trunk needs no change.

(b) Spanning tree is blocking VLAN 20 on this port, or pruning removed it. The cable is fine. On a redundant design this is expected.

(c) `10,30,99`. A VLAN crosses only if it is in the last list on both ends.

(d) The link is down, or DTP produced an access port. `show interfaces gigabitethernet0/1 switchport` shows `Administrative Mode` beside `Operational Mode`.

(e) No. The trunk carries VLANs. It is not a gateway, and nothing routes between the two VLANs yet.

(f) One end is trunking while the other is an access port. Make both ends static trunks.
:::

## Exam focus

- Explain how tagging preserves VLAN identity across a shared link.
- Identify the four-byte tag, twelve-bit VID and usable identifier range; decode PCP, DEI and VID from the two bytes after `0x8100`.
- Trace which frames a native mismatch misclassifies, and read both halves of the `%CDP-4-NATIVE_VLAN_MISMATCH` message.
- Configure static trunk mode and consistent native VLAN settings.
- Distinguish replacement of an allowed list from `add` and `remove`.
- Interpret allowed, active and forwarding VLAN lists separately, at both ends, and stop at the first section where a VLAN disappears.
- Tell a negotiated trunk (`desirable`/`auto` in the Mode column) from a static one (`on`).
- Match AP, host and appliance tagging to the peer's actual requirements.
- Recognize DTP auto/desirable behavior and the purpose of `nonegotiate`.
- Diagnose a specific VLAN with evidence from both ends and endpoint tests.

You can now extend a VLAN across switches and check its complete Layer 2 path. The next chapter adds the missing gateways, using either router subinterfaces on a trunk or logical VLAN interfaces on a multilayer switch. Keep the distinction clear: carrying VLANs and routing between them are separate jobs.
