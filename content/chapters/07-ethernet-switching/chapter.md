---
id: ethernet-switching
number: 7
title: Ethernet switching
subtitle: How source addresses build the MAC table and destination addresses determine forwarding.
part: foundations
domain: switching
minutes: { lesson: 105, lab: 45 }
summary: Follow frames through a switched LAN, distinguish learning from forwarding, read the MAC address table, and investigate flooding, aging, and an incorrect static entry.
objectives:
  v1: ["1.13", "1.13.a", "1.13.b", "1.13.c", "1.13.d"]
  v2: []
prereqs: [network-models, cabling-and-interfaces, tcp-udp-ports]
sources:
  - { title: "Cisco: Catalyst 2960 IOS 15.0(2)SE — Managing the MAC address table", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swadmin.html" }
  - { title: "Cisco: Unicast Flooding in Switched Campus Networks", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6000-series-switches/23563-143.html" }
  - { title: "Cisco: Catalyst 2960 — Configuring IGMP Snooping and MVR", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swigmp.html" }
  - { title: "Cisco: Configure Jumbo/Giant Frame Support on Catalyst Switches", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6000-series-switches/24048-148.html" }
  - { title: "Cisco: Nexus 9000 CRC identification — forwarding mode and FCS", url: "https://www.cisco.com/c/en/us/support/docs/switches/nexus-9000-series-switches/216239-nexus-9000-cloud-scale-asic-crc-identifi.pdf" }
  - { title: "Cisco: Troubleshoot Switch Port and Interface Problems", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/12027-53.html" }
  - { title: "IEEE: Registration Authority FAQs", url: "https://standards.ieee.org/faqs/regauth/" }
  - { title: "IEEE: Guidelines for EUI, OUI and CID", url: "https://standards-support.ieee.org/hc/en-us/articles/4888705676564-Guidelines-for-Use-of-Extended-Unique-Identifier-EUI-Organizationally-Unique-Identifier-OUI-and-Company-ID-CID" }
  - { title: "IEEE: Standard Group MAC Addresses", url: "https://standards.ieee.org/wp-content/uploads/import/documents/tutorials/macgrp.pdf" }
  - { title: "IETF RFC 826: Ethernet Address Resolution Protocol", url: "https://www.rfc-editor.org/rfc/rfc826.html" }
---

You plug a new PC into any free port on a switch and it works. Nobody told the switch which computer is on which port, yet a frame for that PC comes out of the right port and no other. When it does not, and a host is unreachable or traffic shows up on ports where it should not, you need to know how the switch decides. It builds a table by watching the source addresses of arriving frames, and it reads that table to forward each frame by its destination address.

Earlier chapters used a switch as a box that joins hosts on one subnet, and Chapter 01 showed a host using ARP to find a neighbor's MAC address. This chapter opens the box. By the end you will be able to follow any frame through a switch and say what the switch learns and where the frame goes, read `show mac address-table`, explain flooding and aging, and count collision and broadcast domains.

## Why a switch and not a hub

A **hub** repeats every received signal out of all its other ports. Every device on it shares one Ethernet medium: only one can send at a time, simultaneous transmissions collide, and CSMA/CD makes the senders back off and retransmit. Everyone also receives everyone else's traffic.

A **switch** reads each Ethernet frame and decides where to send it. A frame for a known destination goes out of one port only, each port is a separate link, and a full-duplex link between two devices has no collisions. That is why switches replaced hubs.

:::facts
- A MAC address is **48 bits**, written as **12 hexadecimal digits**. The Ethernet broadcast destination is `ffff.ffff.ffff`.
- For normal dynamic learning, record the **source MAC**, **ingress port**, and **VLAN**. For forwarding, look up the **destination MAC in that VLAN**.
- Flood ordinary broadcast and unknown-unicast traffic to eligible forwarding ports in the same VLAN, excluding the ingress port.
- A MAC table maps **MAC + VLAN → port**. An IPv4 ARP table maps an on-link **IP address → MAC address**. They are separate tables.
- A dynamic entry ages out after **300 seconds** (5 minutes) without a frame from that source. This is the Catalyst default.
:::

The switch keeps what it has learned in the **MAC address table**, also called the forwarding table or CAM table. A Layer 2 switch forwards within a VLAN from this table alone; it does not look at IP addresses or routes to do so.

## Anatomy of an Ethernet frame

Everything a switch decides, it decides from the first few fields of the frame. An **Ethernet frame** carries a destination address, a source address, information identifying the payload, the payload itself, and an error-detection trailer. In ordinary Ethernet II, the **EtherType** identifies the payload protocol. The prefix `0x` marks a hexadecimal number: `0x0800` identifies IPv4, `0x0806` identifies ARP, and `0x86DD` identifies IPv6. The receiving protocol stack uses that distinction; the basic MAC lookup still concerns the destination MAC and VLAN.

| Field in an untagged Ethernet II frame | Size (bytes) | Purpose |
|---|---|---|
| Destination MAC | `6` | Identifies the intended recipient or group |
| Source MAC | `6` | Identifies the sender on this Ethernet link; used for learning |
| EtherType | `2` | Identifies the payload protocol |
| Data and any padding | `46–1500` for the basic frame described here | Carries the packet or other payload |
| Frame check sequence | `4` | Detects corruption using a CRC |

Read the fields in the order they arrive on the wire, because the order is the reason a switch can work quickly:

1. **Destination MAC** comes first, so a switch knows where the frame is going after only six bytes. Cut-through switching, covered later in this chapter, depends on that.
2. **Source MAC** comes next. The switch uses it for learning only; it never affects where this frame goes.
3. **Type/Length** is a two-byte field with two meanings. A value of `0x0600` (1536) or higher is an EtherType, as in Ethernet II. A value of 1500 or lower is a length, which marks an IEEE 802.3 frame whose payload begins with an 802.2 LLC header that names the protocol instead. Almost all IP traffic uses Ethernet II; switch control protocols such as spanning tree and CDP use the 802.3/LLC form.
4. **Data** is the Layer 3 packet. If the packet is shorter than 46 bytes, the sender adds padding to reach 46.
5. **FCS** comes last, because the sender can only calculate it after sending everything before it.

```diagram
{ "type": "bits", "title": "Fig 7.1 — Basic untagged Ethernet II frame",
  "fields": [
    { "label": "Destination MAC", "bits": 48, "note": "6 bytes · forwarding lookup", "highlight": true },
    { "label": "Source MAC", "bits": 48, "note": "6 bytes · learning", "highlight": true },
    { "label": "Type", "bits": 16, "note": "2 bytes" },
    { "label": "Data + padding", "bits": 368, "note": "minimum 46 bytes illustrated" },
    { "label": "FCS", "bits": 32, "note": "4 bytes · error detection" }
  ], "caption": "The 64-byte minimum includes destination MAC through FCS; preamble, start delimiter, and interframe gap are excluded." }
```

For the basic untagged frame with a 1500-byte maximum payload, the frame length is **64–1518 bytes**, measured from destination MAC through FCS. Before each frame the sender transmits a 7-byte preamble and a 1-byte start frame delimiter so the receiver can synchronize. The preamble is the pattern `10101010` repeated seven times, which gives the receiver's clock a steady rhythm to lock on to; the start frame delimiter is `10101011`, and its final two set bits say "the destination MAC starts with the next bit." These 8 bytes are not counted in the frame length.

An ARP message provides a simple calculation. A 28-byte ARP message needs padding to reach the 46-byte minimum data area in this untagged frame. Add 14 bytes of header and 4 bytes of FCS: `14 + 46 + 4 = 64`. The **MTU** refers to the maximum Layer 3 packet size carried without fragmentation on that link, not the total frame including Ethernet header and trailer.

The **frame check sequence**, or FCS, contains a cyclic redundancy check calculated by the sender. A receiver can use it to detect corruption; it does not repair damaged bits. A store-and-forward switch checks the complete frame and discards one that fails that check. Recovery, if any, comes from another mechanism such as TCP or application retry, not from the FCS itself.

:::note Frame size depends on the framing and platform
An 802.1Q VLAN tag adds four bytes, so a tagged frame with a 1500-byte payload is 1522 bytes and is valid. Some interfaces are also configured for larger "jumbo" frames. A frame shorter than 64 bytes is a **runt**, and a frame longer than the interface allows is a **giant**; `show interfaces` counts both as errors.
:::

**Try it.** (a) Give the size in bytes of the destination MAC, the source MAC, the EtherType and the FCS. (b) A 28-byte ARP message is sent in an untagged frame. How much padding is added, and how long is the frame? (c) How long is an untagged frame that carries a 1,500-byte packet? And with an 802.1Q tag? (d) The Type/Length field holds `0x0800` in one frame and 1,200 in another. What does each value mean? (e) A frame of 60 bytes arrives. What is it called? (f) A receiver's FCS check fails. Does Ethernet repair the frame?

:::solution
(a) 6, 6, 2 and 4 bytes.

(b) 18 bytes of padding, to reach the 46-byte minimum. The frame is `14 + 46 + 4 = 64` bytes.

(c) `14 + 1500 + 4 = 1518` bytes. The tag adds four, giving 1522, which is still valid.

(d) `0x0800` is 1536 or higher, so it is an EtherType, here IPv4. 1,200 is 1500 or lower, so it is a length, which marks an IEEE 802.3 frame.

(e) A runt, because it is shorter than 64 bytes.

(f) No. The FCS only detects corruption. The frame is discarded, and any recovery comes from a higher layer such as TCP.
:::

## MAC addresses: OUI, unicast, multicast, broadcast

A MAC address such as `0050.56be.1a2b` can also be written as `00:50:56:be:1a:2b` or `00-50-56-BE-1A-2B`. The punctuation and capitalization change the presentation, not the value. IOS uses the dotted form, Windows the hyphenated form. Match all twelve digits when you look for a host in a table.

A **unicast** address identifies an individual interface; a **multicast** address identifies a group. The all-ones **broadcast** address, `ffff.ffff.ffff`, addresses the broadcast domain. In the first octet, the least-significant bit is the individual/group bit: a set bit indicates a group address. Thus `01` as the first octet indicates a group, while `00` indicates an individual address. Valid ordinary Ethernet source addresses are individual addresses, so switches do not dynamically learn a broadcast destination as a host source.

The first 24 bits of a manufacturer's address are its **organizationally unique identifier**, or OUI, which the IEEE assigns to the manufacturer; the manufacturer assigns the last 24 bits. **Locally administered** addresses are set by software instead, as virtual machines and phones with address randomization do. An OUI lookup is therefore a useful clue to the vendor, not proof.

Each hexadecimal digit represents four bits, so the first octet `01` is `00000001` in binary. Its rightmost bit is set, identifying a group address. This uses the same bit positions you worked with in IPv4 addressing; the notation has changed from decimal to hexadecimal.

| Destination type | Example | Forwarding consideration |
|---|---|---|
| Individual unicast | `0050.56be.1a2b` | Look up that MAC within the VLAN |
| Broadcast | `ffff.ffff.ffff` | Flood to eligible forwarding ports in the VLAN |
| IPv4 multicast | `0100.5e01.0203` | Multicast forwarding state can restrict delivery |
| Link-local bridge group | `0180.c200.0000` | Reserved control traffic has special bridge handling |

For ordinary user multicast with snooping and multicast restrictions disabled, the switch floods to the other eligible forwarding ports in the VLAN, excluding ingress. **IGMP**, the Internet Group Management Protocol, communicates IPv4 multicast group membership. **IGMP snooping** lets a switch observe that membership information and use it to restrict delivery. Reserved control addresses such as the spanning-tree group are processed by the switch itself and are not flooded like user traffic.

**Try it.** (a) Windows shows `00-50-56-BE-1A-2B`. Write the address as IOS prints it. (b) Which part of that address is the OUI, and who assigned it? (c) Is `0100.5e01.0203` an individual or a group address? How do you tell from the first octet? (d) What does a switch do with a frame for `ffff.ffff.ffff`? (e) Which address in a frame does a switch use to learn, and which to forward? (f) An OUI lookup names a vendor. Is that proof of what the device is?

:::solution
(a) `0050.56be.1a2b`. Only the punctuation and the capitals change.

(b) The first 24 bits, `00:50:56`. The IEEE assigned them to the manufacturer, and the manufacturer assigned the last 24 bits.

(c) A group address, here IPv4 multicast. The first octet is `01`, binary `00000001`, and its rightmost bit is set.

(d) It floods the frame to every eligible forwarding port in the VLAN except the one it arrived on.

(e) The source MAC to learn, and the destination MAC to forward.

(f) No. It is a clue. Virtual machines and phones that randomize their address use locally administered addresses.
:::

## Learn, forward, filter, flood

A switch does two separate things with every frame it receives, and keeping them apart is the whole skill. First, it learns or refreshes the **source** address on the ingress port in the frame's VLAN. Second, it looks up the **destination** in that VLAN and forwards, filters or floods. The source never decides where the frame goes: a frame from a new sender to a known destination is forwarded, not flooded.

| Operation | Condition | Result |
|---|---|---|
| Learn or refresh | Valid source received with learning enabled | Associate source MAC and VLAN with ingress port |
| Forward known unicast | Destination is on another forwarding port | Send toward that port |
| Filter same-port traffic | Destination is known through the ingress port | Do not send it back onto the same segment |
| Flood unknown unicast | No destination entry in this VLAN | Send copies to eligible forwarding ports except ingress |
| Flood ordinary broadcast | Destination is Ethernet broadcast | Send copies within the VLAN, subject to port state and policy |

**Worked example 1: one switch.** Imagine PC-A on `Fa0/1`, PC-B on `Fa0/2`, and PC-C on `Fa0/3` of SW1, all in VLAN 1. All three ports are up and forwarding, no filtering policy is configured, and both the host ARP caches and switch's dynamic table start empty. PC-A knows PC-B's IPv4 address from the ping command but must first obtain its MAC address. Follow the sequence below without skipping the source-learning decision.

| Frame arriving at the switch | Source learned | Destination decision | Egress ports |
|---|---|---|---|
| A's ARP request to broadcast | A on `Fa0/1` | Broadcast | `Fa0/2`, `Fa0/3` |
| B's ARP reply to A | B on `Fa0/2` | A already known | `Fa0/1` |
| A's ICMP echo request to B | Refresh A | B known | `Fa0/2` |
| B's ICMP echo reply to A | Refresh B | A known | `Fa0/1` |

PC-C receives the broadcast but does not answer an ordinary ARP request for PC-B's address. Merely receiving a frame does not put C into the switch's dynamic table: the switch needs to see a frame with C as its source. The ARP reply is forwarded out of one port because the request has just taught the switch where A is. After these four frames the table holds exactly two dynamic entries, A on `Fa0/1` and B on `Fa0/2`, both in VLAN 1. C stays unknown until it sends something, and the first frame anyone addresses to C will be flooded.

Now clear the switch's dynamic entries while A retains B's mapping in its ARP cache. A can immediately construct a unicast Ethernet frame addressed to B, without sending ARP again. The switch has no destination entry for B, so it floods that **unknown unicast** to B's and C's eligible ports. B's reply teaches B's location again, after which the next request can use known-unicast forwarding.

:::trap Flooding does not rewrite the destination
An unknown-unicast frame keeps its original unicast destination MAC. Flooding describes the switch making copies, not the sender addressing a broadcast. In ordinary host operation, C rejects the copy addressed to B. Exclude the ingress port, other VLANs, down ports, and ports not forwarding for this VLAN when listing flood destinations.
:::

A single switch port can lead to many hosts. If B and C sit behind a second switch reached through `Fa0/24`, the first switch can learn both addresses on `Fa0/24`. That entry means “the path toward this address,” not “the address is physically plugged into this port.” If a frame arrives from that segment for another address already known through the same ingress port, the switch filters it instead of sending it back.

**Worked example 2: two switches.** Move B and C behind SW2: SW1 `Fa0/24` connects to SW2 `Fa0/24`, B is on SW2 `Fa0/2` and C on SW2 `Fa0/3`. PC-A stays on SW1 `Fa0/1`. Both tables start empty. Each switch applies the same two steps independently; neither knows what the other has learned.

| Frame | SW1 learns | SW1 sends out | SW2 learns | SW2 sends out |
|---|---|---|---|---|
| 1. A's ARP request (broadcast) | A on `Fa0/1` | `Fa0/24` and its other ports in VLAN 1 | A on `Fa0/24` | `Fa0/2`, `Fa0/3` |
| 2. B's ARP reply to A | B on `Fa0/24` | `Fa0/1` (A known) | B on `Fa0/2` | `Fa0/24` (A known) |
| 3. C's ARP request for A (broadcast) | C on `Fa0/24` | `Fa0/1` and its other ports in VLAN 1 | C on `Fa0/3` | `Fa0/2`, `Fa0/24` |
| 4. A's ARP reply to C | Refresh A | `Fa0/24` (C known) | Refresh A | `Fa0/3` (C known) |
| 5. B's unicast to C | Nothing; the frame never reaches SW1 | None | Refresh B | `Fa0/3` (C known) |

Frame 5 is the one to notice. SW2 knows C locally, so the frame never crosses the uplink and SW1 learns nothing from it. SW1 now shows A on `Fa0/1` and both B and C on `Fa0/24`; SW2 shows A on `Fa0/24`, B on `Fa0/2` and C on `Fa0/3`.

**Try it.** SW2 reloads and comes back with an empty table, while SW1 keeps its entries. A sends a unicast frame to C. Which ports does each switch send it out of, and what does each switch learn?

:::solution
SW1 has C on `Fa0/24`, so it forwards the frame out of `Fa0/24` only and refreshes A on `Fa0/1`. SW2 learns A on `Fa0/24`, finds no entry for C, and floods the unknown unicast out of `Fa0/2` and `Fa0/3`. B discards its copy because the destination MAC is not its own. C's reply teaches SW2 that C is on `Fa0/3`, and that reply is forwarded out of `Fa0/24` alone because A is now known.
:::

## Aging, static entries and the table commands

A table that only grew would fill with hosts that have left, so learned entries expire. A **dynamic** entry is learned from traffic and is removed when the switch has seen no frame from that source for the aging time, **300 seconds** by default. Each frame from the source resets its timer. Frames sent to a host do not, which is how a quiet host can drop out of the table while others keep sending to it; the next frame for it is then flooded until it speaks again.

Aging is not the only way an entry changes. A frame from the same source on a different port moves the entry at once, and a port going down removes the entries learned on it. A host that moves to another port is therefore relearned as soon as it sends a frame.

Follow one entry through time with the default timer. PC-C sends a frame at 10:00:00, so SW1 learns C on `Fa0/3` and starts its 300-second timer. A and B then send C a stream of frames, and SW1 forwards each one out of `Fa0/3`, but C itself stays silent. Those frames have C as their destination, not their source, so none of them resets C's timer. Shortly after 10:05:00 the entry is removed. The next frame for C is an unknown unicast and is flooded to every other port in VLAN 1. C's next transmission relearns the entry and forwarding returns to one port.

Most active hosts never age out because they keep sending something, such as TCP acknowledgments or ARP replies. The hosts that do are one-way receivers, such as a syslog server that only receives UDP messages and never answers them. Once its entry ages out, frames for it are flooded until it next sends a frame, which is a known cause of unexplained traffic appearing on other ports in the VLAN.

Examine the table from privileged EXEC mode. The first command displays all entries; the filtered commands answer narrower questions. Packet Tracer supports fewer filters than real IOS, so read the full table if one is missing.

```ios SW1
SW1# show mac address-table
SW1# show mac address-table dynamic
SW1# show mac address-table address 0050.56be.1a2b
SW1# show mac address-table interface fastethernet0/24
SW1# show mac address-table vlan 10
SW1# show mac address-table aging-time
```

The last command confirms the timer on real IOS; Packet Tracer rejects it, so the lab works aging on paper. A global value applies to every VLAN unless a per-VLAN value is listed beneath it.

```output SW1# show mac address-table aging-time
Global Aging Time:  300     ← seconds; the default
Vlan    Aging Time
----    ----------          ← empty: no VLAN overrides the global value
```

A **static entry** explicitly associates an address and VLAN with an interface. It does not age like an ordinary dynamic entry and survives a dynamic-table clear. A static entry on the wrong port therefore keeps sending that host's traffic the wrong way until someone removes it. Ordinary hosts rely on dynamic learning; static entries are rare.

```ios SW1
SW1# configure terminal
SW1(config)# mac address-table aging-time 600
SW1(config)# mac address-table static 0050.56be.1a2b vlan 10 interface fastethernet0/5
SW1(config)# end
SW1# show mac address-table
```

The snippet demonstrates syntax, not a complete VLAN 10 topology. In the lab you will use the actual host MAC and the existing VLAN 1 ports, then remove the change. `clear mac address-table dynamic` removes learned entries; it does not remove a configured static entry. Use the matching `no mac address-table static ...` command for that configuration and verify the result before saving.

**Try it.** The aging time is the default. (a) PC-C sends one frame at 10:00:00 and then only receives. When does its entry leave the table, and what happens to frames for C after that? (b) Suppose C sends another frame at 10:03:00. When does the entry expire now? (c) A PC is moved from Fa0/3 to Fa0/9 and sends a frame. What happens to its entry? (d) A static entry points at the wrong port. Does `clear mac address-table dynamic` correct it? (e) Why is a syslog server more likely to age out than a user's PC?

:::solution
(a) At 10:05:00, after 300 seconds without a frame from C. Frames for C are then flooded as unknown unicast until C sends again.

(b) At 10:08:00. Each frame from the source restarts the timer.

(c) Unplugging the PC takes Fa0/3 down, which removes its entry, and the first frame on Fa0/9 is learned there at once. Had Fa0/3 stayed up, a frame from the same source on another port would still have moved the entry without waiting for the timer.

(d) No. That command removes learned entries only. Remove the static entry with the matching `no mac address-table static` command.

(e) It only receives. Frames sent to a host do not refresh its entry, and a PC keeps sending something, such as acknowledgments and ARP replies.
:::

## Switching methods and domains

A switch can start sending a frame at two different moments. **Store-and-forward** switching receives the complete frame, checks the FCS, and only then forwards it, so a corrupted frame goes no further. **Cut-through** switching starts forwarding as soon as it has read the destination address, which is faster but passes on a damaged frame because the FCS has not arrived yet. An older compromise, **fragment-free**, waits for the first 64 bytes so that collision fragments are not forwarded. The Catalyst access switches in this course use store-and-forward.

Two counting questions follow from all this. A **collision domain** is a set of devices whose half-duplex transmissions can collide. Each switch port is its own collision domain; a hub and everything attached to it form one. Exam questions count one collision domain per switch port, even though a full-duplex link never has a collision.

A **broadcast domain** is the set of devices that receive one another's broadcasts. A switch does not divide it: all ports in one VLAN, across however many switches, form a single broadcast domain. Each VLAN is a separate broadcast domain, and so is each router interface. A router with two LAN interfaces separates two broadcast domains.

Counting is a procedure: count collision domains link by link, then count broadcast domains by VLAN and router interface.

**Worked example 1.** SW1 has PC-A, PC-B and PC-C on `Fa0/1`–`Fa0/3`, all in VLAN 1. Three switch ports in use give **3 collision domains**. One VLAN and no router give **1 broadcast domain**.

**Worked example 2.** Router R1 connects `G0/0` to SW1 and `G0/1` to SW2. SW1 has the same three PCs. SW2 has two PCs on their own ports and a hub on a third port with four PCs attached to the hub. Collision domains: SW1 has 4 links in use (three PCs plus R1), so 4; SW2 has the two PCs, the hub port and the R1 link, so 4, because the hub and its four PCs share one medium. Total **8**. Each router link is counted once, since the switch port and router interface are the two ends of one link. Broadcast domains: R1's two interfaces separate them, so **2**.

**Try it.** One switch has six PCs on `Fa0/1`–`Fa0/6`; three are in VLAN 10 and three in VLAN 20. A hub on `Fa0/7`, in VLAN 10, has three more PCs. How many collision domains and broadcast domains?

:::solution
The answer is 7 collision domains, one for each switch port in use, with the hub and its PCs counting as one. There are 2 broadcast domains, one per VLAN; the hub's PCs join VLAN 10's broadcast domain.
:::

### Duplex, speed and the counters that reveal a mismatch

Collision domains still matter on a switched network for one reason: a port running half duplex still uses CSMA/CD, and a duplex mismatch brings collisions back. Every Catalyst copper port defaults to `speed auto` and `duplex auto`. With autonegotiation on both ends, the two devices advertise their capabilities and both pick the best common mode: the highest shared speed and full duplex.

Hard-coding both settings turns autonegotiation off on that port:

```ios SW2
SW2(config)# interface fastethernet0/24
SW2(config-if)# speed 100
SW2(config-if)# duplex full
```

The trouble starts when only one end is hard-coded. The other end, still on auto, receives no capability advertisement. It can still detect the speed from the incoming signal, but it cannot learn the duplex, so it falls back to the IEEE default: **half duplex at 10 or 100 Mb/s**, full duplex at 1000 Mb/s. Gigabit copper needs autonegotiation to bring the link up at all (Chapter 3), so the mismatch you will meet is the 10/100 one. Now SW2 sends whenever it likes, as full duplex allows, while SW1 listens before sending and treats any frame arriving during its own transmission as a collision. SW1 stops sending, which leaves SW2 receiving truncated frames that fail the FCS check.

The link stays up and pings succeed, so the fault hides. The evidence is in the status column and the counters:

```output SW1# show interfaces status
Port      Name               Status       Vlan       Duplex  Speed Type
Fa0/1                        connected    1          a-full  a-100 10/100BaseTX  ← "a-": negotiated with PC-A
Fa0/24                       connected    1          a-half  a-100 10/100BaseTX  ← no advertisement from SW2, so half duplex
```

```output SW1# show interfaces fastethernet0/24 (excerpt)
FastEthernet0/24 is up, line protocol is up (connected)
  Half-duplex, 100Mb/s, media type is 10/100BaseTX   ← the half-duplex side
     0 runts, 0 giants, 0 throttles
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     187 output errors, 2314 collisions, 0 interface resets   ← collisions on a switch-to-switch link; late collisions count as output errors
     0 babbles, 187 late collision, 0 deferred   ← collision after the first 64 bytes: the classic mismatch sign
```

```output SW2# show interfaces fastethernet0/24 (excerpt)
  Full-duplex, 100Mb/s, media type is 10/100BaseTX   ← the hard-coded full-duplex side
     142 runts, 0 giants, 0 throttles   ← frames cut short when SW1 backed off
     389 input errors, 247 CRC, 0 frame, 0 overrun, 0 ignored   ← damaged frames rejected by the FCS check
```

Read the two ends together: **collisions and late collisions on the half-duplex end, runts and CRC errors on the full-duplex end**. A **late collision** is one detected after the first 64 bytes of a frame have been sent; on a correctly working half-duplex segment it cannot happen, so its counter is the clearest single sign of a duplex mismatch. When CDP runs between two Cisco devices, it also reports the mismatch in the log:

```output SW1 log message
%CDP-4-DUPLEX_MISMATCH: duplex mismatch discovered on FastEthernet0/24 (not full duplex), with SW2 FastEthernet0/24 (full duplex).
```

A **speed** mismatch behaves differently. If both ends are hard-coded to different speeds, they cannot understand each other's signal and the link does not come up: the port shows `notconnect` and `down/down`. If one end is on auto, it detects the other end's speed and the link comes up at that speed.

| Symptom | Check | Likely cause | Fix |
|---|---|---|---|
| Link up, pings work, transfers are slow | `show interfaces status` shows `half` or `a-half` on one end | One end hard-coded, the other on auto | Set both ends to auto, or hard-code both ends identically |
| Late collisions on one end, CRC errors and runts on the other | `show interfaces` on both ends | Duplex mismatch | Same as above |
| CRC errors on one end only, both ends full duplex | `show interfaces`, inspect the cable | Damaged cable, bad connector or interference | Replace the cable or move the port |
| Port `notconnect`, cable known good | `show running-config interface` on both ends | Both ends hard-coded to different speeds | Match the speeds or return both to auto |

**Try it.** SW2 Fa0/24 is hard-coded to `speed 100` and `duplex full`, and SW1 Fa0/24 is left on auto. (a) Which speed and duplex does SW1 show in `show interfaces status`? (b) Which counters rise on SW1, and which on SW2? (c) Does the link go down, and do pings fail? (d) Give two ways to correct it. (e) On another link, both ends are full duplex and one end counts CRC errors with no collisions. What do you suspect? (f) Two ends are hard-coded to 100 Mb/s and 10 Mb/s. What do the ports show?

:::solution
(a) `a-100` and `a-half`. SW1 detects the speed from the signal and cannot learn the duplex, so it falls back to half.

(b) On SW1, the half-duplex end: collisions and late collisions. On SW2, the full-duplex end: runts and CRC errors.

(c) No to both. The link stays up and pings succeed, which is why the fault hides. Large transfers are slow.

(d) Return SW2 to auto so both ends negotiate, or hard-code SW1 to the same speed and duplex.

(e) The cable, a connector or interference. A mismatch would show collisions at the other end.

(f) `notconnect`, with the interface down/down. The two ends cannot read each other's signal.
:::

## Why VLANs and spanning tree exist

Flooding is what makes a switch work, and it is also its weakness: every broadcast reaches every port, and a loop keeps flooded frames alive. Two features contain it. A **VLAN** keeps a group of switch ports in its own logical Layer 2 domain, so a broadcast received in VLAN 10 is never flooded into VLAN 20. That is why the VLAN is part of every table entry and every lookup in this chapter. The same numerical MAC value can have separate forwarding entries in different VLANs.

Redundant Layer 2 paths create another problem. An ordinary Ethernet frame has no hop-count field equivalent to IP TTL to stop its circulation through a bridging loop. Flooded traffic can travel around the loop repeatedly, consume capacity, and make source locations appear to move between ports. **Spanning Tree Protocol** establishes a loop-free forwarding topology while retaining redundant physical links for recovery.

Spanning tree does this by blocking some ports, which is why a port that is up is not always a flood destination: a blocked port is excluded. Chapter 14 teaches the roles, states and convergence. For now, remember the symptom of a loop: the same MAC address keeps moving between ports in the table.

## Reading the output

Read the VLAN column first, then the MAC, entry type, and port. PC-A is directly attached to `Fa0/1`; B and C are reached through the second switch on `Fa0/24`. Multiple distinct MACs on that uplink are expected.

```output SW1# show mac address-table
          Mac Address Table
-------------------------------------------
Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
   1    00aa.aaaa.aaaa    DYNAMIC     Fa0/1   ← PC-A has transmitted on this link
   1    00bb.bbbb.bbbb    DYNAMIC     Fa0/24  ← path toward PC-B, behind another switch
   1    00cc.cccc.cccc    DYNAMIC     Fa0/24  ← PC-C shares the uplink, not B's address
  10    0050.56be.1a2b    STATIC      Fa0/5   ← configured entry in a different VLAN
```

Read each column for what it proves. **Vlan** is part of the key: the same MAC in two VLANs is two entries. **Type** `DYNAMIC` means learned from a source address and subject to aging; `STATIC` means configured, or reserved by the switch itself. **Ports** names the egress interface the switch will use for that destination, which for a remote host is the uplink. On a real Catalyst switch the full table also begins with several entries whose VLAN is `All`, type `STATIC` and port `CPU`, such as `0100.0ccc.cccc`; these are reserved addresses the switch delivers to its own processor for protocols such as CDP and spanning tree. Skip them when you look for hosts, or use `show mac address-table dynamic` to hide them.

To find a host, start at any switch and follow its MAC address. If the entry points to an uplink, log in to the switch at the other end and look again, until the entry points to an access port. If the host is missing from the table, check its link and VLAN, make it send traffic, and look again. If the entry points to a port you did not expect, check whether it is static and whether the host has moved.

Keep **ARP** and switching evidence separate. A host uses ARP to find the MAC for an on-link IPv4 next hop; the switch uses its MAC table to select an egress port. Clearing the host's ARP cache does not directly clear the switch's MAC entries, and clearing the switch table does not clear the host's ARP cache. A switch may also have an ARP table for its own IP functions, which remains distinct from its bridging table.

**Try it.** Use SW1's table above. (a) SW1 receives a frame in VLAN 1 for `00cc.cccc.cccc`. Which port does it leave by? Is PC-C attached to that port? (b) Two MAC addresses are listed on `Fa0/24`. Is that a fault? (c) A frame arrives in VLAN 1 for `0050.56be.1a2b`. Does the entry for that address apply, and what does SW1 do with the frame? (d) What is the difference between a `DYNAMIC` entry and a `STATIC` entry? (e) On a real Catalyst switch the table begins with entries whose VLAN is `All` and whose port is `CPU`. What are they, and which command hides them? (f) You want to find the port that PC-B is plugged into, starting from SW1. What do you do? (g) PC-A is missing from the table. What do you check and do? (h) You clear the ARP cache on PC-A. What happens to SW1's MAC address table?

:::solution
(a) `Fa0/24`. No: PC-C is behind the second switch, and `Fa0/24` is the uplink toward it.

(b) No. Every host behind the second switch is reached through that uplink.

(c) No. The VLAN is part of the key, and that entry is in VLAN 10. In VLAN 1 the address is unknown, so SW1 floods the frame to the other VLAN 1 ports.

(d) A dynamic entry was learned from a source address and ages out. A static entry was configured, or is reserved by the switch itself.

(e) Reserved addresses that the switch delivers to its own processor for protocols such as CDP and spanning tree. `show mac address-table dynamic` hides them.

(f) PC-B's entry points to the uplink `Fa0/24`, so log in to the switch at the other end and look the address up again. Repeat until the entry points to an access port.

(g) Check its link and its VLAN, make it send traffic, and look again.

(h) Nothing directly. The host's ARP cache and the switch's MAC address table are separate.
:::

## Exam focus

- Learn from source MAC, ingress port, and VLAN; forward using destination MAC in that VLAN.
- Work through initial ARP and ping traffic one frame at a time, updating the table after each source is observed.
- Distinguish known unicast, unknown unicast, and broadcast; apply VLAN, ingress-port, and forwarding-state exclusions.
- Recognize multicast forwarding and reserved-control-traffic exceptions to a simple flooding rule.
- Explain dynamic aging, source refresh, static entries, and why multiple MACs on one uplink are normal.
- Read `show mac address-table` and distinguish it from a host or router ARP table.
- Explain FCS as error detection, frame-length counting scope, VLAN broadcast domains, and the reason spanning tree prevents loops.
- Count collision and broadcast domains in a mixed hub, switch and router drawing.
- Predict the result of one hard-coded end and one auto end (half duplex at 10/100), and match late collisions to the half-duplex end and CRC errors and runts to the full-duplex end.

Before moving on, follow an ARP request, its reply, and the resulting unicast frames through a switch without confusing the host's ARP cache with the switch's MAC table. The next chapter secures remote access to a router through this switched LAN. The router terminates the IP management session; the switch carries its frames without needing its own management address. Switch management addressing follows in Chapter 11.
