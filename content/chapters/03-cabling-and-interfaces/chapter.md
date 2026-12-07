---
id: cabling-and-interfaces
number: 3
title: Cabling & interfaces
subtitle: Choose the right connection and diagnose what the interface tells you.
part: foundations
domain: infra
minutes: { lesson: 105, lab: 60 }
summary: Compare copper and fiber links, understand speed and duplex, and use interface state and counters to investigate a fault without jumping to a conclusion.
objectives:
  v1: ["1.3", "1.3.a", "1.3.b", "1.4"]
  v2: ["1.1"]
prereqs: [network-models, components-and-topologies]
sources:
  - { title: "Cisco: CCNA 200-301 v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA 200-301 v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Troubleshoot Switch Port and Interface Problems", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/12027-53.html" }
  - { title: "Cisco: Configure and Verify Ethernet 10/100/1000Mb Half/Full Duplex Auto-Negotiation", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/ethernet/10561-3.html" }
  - { title: "Cisco: Catalyst 2960 interface characteristics and auto-MDIX", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swint.html" }
  - { title: "Cisco: Catalyst 9300 connector and cable specifications", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/connector-cable-specs.html" }
  - { title: "Cisco: Catalyst 9300 hardware product overview", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/hardware/install/b_c9300_hig/Product-overview.html" }
  - { title: "Cisco: 10-Gigabit SFP+ module data sheet", url: "https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/transceiver-modules/data_sheet_c78-455693.html" }
  - { title: "Cisco: Gigabit Ethernet SFP modules data sheet", url: "https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.pdf" }
  - { title: "Cisco: Catalyst 2960 show-interface command reference", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_ez/command/reference/cr2960/cli2.html" }
  - { title: "Cisco: Catalyst 9300 interface and transceiver command reference", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-3/command_reference/b_173_9300_cr/interface_and_hardware_commands.html" }
---

A PC has the right address and the right gateway, and still nothing works, or everything works slowly. Before you look at IP at all, check what lies underneath it: the cable, the two ports it joins, and the settings those ports agreed on. A link can be down, or it can be up and quietly damaging frames, and the two cases leave different evidence.

Chapter 02 separated a switch's forwarding job from a server's application job. This chapter goes one layer down, to the wire between them. By the end you will be able to choose copper or fiber for a given speed and distance, pick the right cable between two devices, explain half and full duplex, and read `show interfaces` output well enough to tell a shut-down port, a broken link and a duplex mismatch apart.

## Why the wire still matters

Before investigating routing or an application, establish whether the network interface can carry traffic. A disconnected cable, disabled port or incompatible pair of transceivers prevents communication regardless of the IP addresses. A link can also come up and then lose or corrupt traffic. That second case requires more than looking for a green light.

Ask two separate questions: **is the link operational, and is it carrying frames cleanly?** Interface state answers the first. Speed, duplex, error counters and tests from both ends help answer the second. Start by identifying the exact port and its far-end device. Otherwise, a perfectly valid command can show you the wrong link.

In v1.1, you compare media and identify interface problems. The announced v2.0 objective also explicitly includes diagnosing distance, signal level and pinout problems. This chapter teaches those basic diagnostic decisions. Optical planning calculations and the detailed electrical design of Ethernet are outside this lesson.

## Copper: standards, categories and pinouts

Most links to desks, phones and access points are copper twisted pair. Three things decide whether such a link works at the speed you want: the cable's category, its length, and whether each wire reaches the right pin at the far end.

:::facts
- Common twisted-pair Ethernet channels are designed for up to **100 m** with the specified cable category. Check the actual port or module specification; some copper transceiver modules have shorter limits.
- **100BASE-TX** uses two pairs; **1000BASE-T** uses all four pairs. Cat5e is the normal minimum choice for new 1 Gbps cabling.
- **Cat6A** supports 10GBASE-T over a 100 m channel. Cat6 carries 10GBASE-T only to about 55 m.
- A straight-through cable keeps the same pin numbers at both ends. A conventional 10/100 crossover exchanges pins **1 with 3** and **2 with 6**.
- On a full-duplex Ethernet link, normal operation has **no collisions**.
:::

**Twisted-pair cable** contains insulated copper conductors arranged in pairs. The twists help the pair reject interference; they are part of the cable's electrical design, not just a way to bundle wires. An Ethernet cable that looks intact may still have a broken conductor, damaged termination or excessive interference. The printed category indicates a performance specification, not the speed currently negotiated by the devices.

Link rates use bits per second: **Mbps** means one million bits per second and **Gbps** means one billion. Thus 1 Gbps is 1,000 Mbps. These are link rates, not a promise of the same application-file throughput; headers and other protocol work also consume capacity. Keep lowercase `b` for bits separate from uppercase `B` for bytes.

| Link type | Practical cable choice | Pairs used | Typical channel limit |
|---|---|---|---|
| 10BASE-T, 10 Mbps | Cat3 or better | 2 | 100 m |
| 100BASE-TX, 100 Mbps | Cat5 or better | 2 | 100 m |
| 1000BASE-T, 1 Gbps | Cat5e or better | 4 | 100 m |
| 10GBASE-T, 10 Gbps | Cat6A for the full distance | 4 | 100 m on supporting ports |

A channel includes the installed cable and patch leads. The usual structured-cabling arrangement allows 90 m of permanent link plus 10 m of patch cords. The port matters as well as the cable: Cisco's SFP-10G-T-X copper module, for example, reaches only 30 m at 10 Gbps over Cat6A.

The name of each standard encodes its rule. In **1000BASE-T**, `1000` is the speed in Mbps, `BASE` means baseband (one signal on the medium), and `T` means twisted pair. Fiber standards use letters for the optics instead, such as `SX` (short wavelength) and `LX` (long wavelength), as the fiber section shows. Cat6 is also common for new 1 Gbps runs; it has more margin than Cat5e but the same 100 m limit at that speed. Copper above 100 m needs either a switch in between to regenerate the signal, or fiber.

**Shielding.** Most office cable is **UTP**, unshielded twisted pair, which relies on the twists alone to reject interference. **STP** and other shielded types wrap the pairs in foil or braid for electrically noisy places such as factory floors. Shielded cable only works as intended when the shield is grounded through shielded connectors at both ends.

The common eight-position Ethernet connector is often called **RJ-45**. Numbered conductors must arrive at the intended pins. The physical pairs occupy pins 1–2, 3–6, 4–5 and 7–8. Notice that pins 3 and 6 form a pair even though they are not adjacent. Keeping the two wires of each pair together is essential.

For traditional 10/100 Ethernet without automatic pair correction, a PC, server or router port uses one transmit/receive arrangement, called **MDI**, while a switch or hub uses **MDI-X**. An MDI port transmits on pins 1 and 2 and receives on pins 3 and 6; an MDI-X port does the reverse. A straight-through cable therefore joins transmitter to receiver between unlike ports, such as a PC and a switch. Between like ports a **crossover** cable has to swap the pairs. The rule to memorize: a PC, server or router to a switch or hub uses straight-through; switch to switch, router to router, PC to PC, and PC to router use crossover.

| Device | Port type | Transmits on | Receives on |
|---|---|---|---|
| PC, server, router, wireless AP | MDI | 1, 2 | 3, 6 |
| Switch, hub | MDI-X | 3, 6 | 1, 2 |

Work it from the table rather than from memory. **Example 1:** SW1 to R1. SW1 is MDI-X and R1 is MDI, so SW1's pins 3 and 6 already meet R1's receive pins 3 and 6 on a straight-through cable. **Example 2:** SW1 to SW2. Both are MDI-X, both transmit on 3 and 6; a straight-through cable would join transmitter to transmitter, so you need a crossover. **Example 3:** PC-A to R1's Ethernet port. Both are MDI, so this is also crossover, although the two devices are at different layers. The test is never "is it a router"; it is "do the two ports use the same pins to transmit".

**Try it.** Which cable joins a PC directly to an AP's Ethernet port with no auto-MDIX?

:::solution
Crossover. Both are MDI and transmit on pins 1 and 2, so the cable must swap the pairs.
:::

A 1000BASE-T link sends and receives on all four pairs at once, so a gigabit crossover cable also swaps pins 4–5 with 7–8. In practice almost every 1000BASE-T port corrects the pair arrangement itself, which is why gigabit links rarely depend on the cable type.

**Auto-MDIX** detects the pair arrangement and compensates for it on supported ports. One working auto-MDIX end can remove the need to choose between straight-through and crossover. It is enabled by default on current Catalyst switches, and it works only while the port's speed and duplex are both `auto`: force either one and the port stops correcting the pinout, so a link that worked with the wrong cable can go down after a speed change. Cisco's documented 2960 procedure uses `speed auto`, `duplex auto` and `mdix auto`. Exam questions about cable choice assume there is no auto-MDIX unless they say otherwise. In Packet Tracer, use the cable each lab specifies.

A cable tester can identify an **open** conductor, a **short** between conductors and a wrong pin connection. A **split pair** can preserve pin-to-pin continuity while using conductors from different twisted pairs. A simple continuity check may therefore pass a cable that performs badly. Check its wire map and, when quality or distance is in doubt, use a suitable cable qualification or certification test.

:::trap A connector does not identify the protocol
A traditional rollover console cable reverses pins and carries a serial console connection. It is not an Ethernet crossover cable, even if the device end uses a similar-looking connector. Connect it to a port labeled Console, not an Ethernet port. USB console connections are another management option; check the device's installation guide.
:::

### Power over the same cable

Chapter 02 introduced Power over Ethernet: the switch port (the PSE) powers a phone, AP or camera (the PD) over the data cable. Copper is the only medium that can do this, which is often the deciding reason to run copper to an AP even where fiber would carry the data.

| Standard | Common name | Watts at the switch port | Pairs carrying power |
|---|---|---|---|
| 802.3af | PoE | 15.4 W | 2 |
| 802.3at | PoE+ | 30 W | 2 |
| 802.3bt Type 3 | PoE++ / 4PPoE | 60 W | 4 |
| 802.3bt Type 4 | PoE++ / 4PPoE | 90 W | 4 |

The cable matters for PoE as well as for data. More current through thin conductors means more heat, so higher-power PoE in large bundles needs good-quality Cat5e or better, and the 100 m limit still applies.

**Try it.** (a) What do the three parts of the name `1000BASE-T` say? (b) Which category do you pull for a 10 Gbps copper run of 80 m? Would Cat6 do? (c) A Cat5e run has to cover 130 m. Give the two ways to make that link work. (d) How many pairs does 100BASE-TX use, and how many does 1000BASE-T? (e) A camera draws 12 W and an AP draws 25 W. Which PoE standard is the minimum for each? (f) A simple continuity tester passes a cable that still performs badly at 1 Gbps. Which fault can do that?

:::solution
(a) `1000` is the speed in Mbps. `BASE` means baseband. `T` means twisted pair.

(b) Cat6A. Cat6 carries 10GBASE-T only to about 55 m.

(c) Put a switch in between to regenerate the signal, or use fiber. Copper stops at 100 m.

(d) Two pairs and all four pairs.

(e) 802.3af, with 15.4 W at the switch port, for the camera. 802.3at, PoE+, with 30 W for the AP.

(f) A split pair. Every pin reaches the right pin, but the two wires of a pair come from different twisted pairs. A wire map or a qualification test finds it.
:::

## Fiber: single-mode, multimode and optics

**Fiber-optic cable** carries light rather than an electrical signal. That makes it immune to electrical interference and lets it reach far beyond copper's 100 m; in exchange it costs more and cannot carry PoE. A **transceiver** converts between the device's electrical interface and the optical signal. The cable, transceivers and ports must form a compatible system: connector fit alone is insufficient. Check the module part number, supported Ethernet standard, fiber type, distance and switch support.

**Multimode fiber**, or MMF, has a larger core (50 or 62.5 µm) that lets light travel along many paths at once. The paths differ slightly in length, so a pulse spreads out as it travels, and that limits MMF to a few hundred meters. Its optics are cheaper, which makes it common inside buildings and data centers. **Single-mode fiber**, or SMF, has a much smaller core (about 9 µm) that carries a single path of laser light. It reaches kilometers and is used between buildings and between sites. Identify a fiber from its printed marking and documentation, not from its jacket color.

| Example module or standard | Fiber and wavelength | Documented reach to recognize |
|---|---|---|
| Cisco 1000BASE-SX SFP | MMF, 850 nm | Depends on fiber grade; commonly up to 550 m |
| Cisco 1000BASE-LX/LH SFP | SMF, 1310 nm | Up to 10 km on the specified SMF |
| 10GBASE-SR SFP+ | MMF, 850 nm | 300 m on OM3; 400 m on OM4 |
| 10GBASE-LR SFP+ | SMF, 1310 nm | 10 km on the specified SMF |

Reach depends on the fiber grade as well as the module: the SR module that reaches 300 m on OM3 reaches much less on older multimode fiber. For a real link, read the module's data sheet.

**SFP** and **SFP+** describe common pluggable module formats; 1 Gbps SFP and 10 Gbps SFP+ modules are familiar examples. The two look alike, but whether a slot accepts a given module depends on the device, so check its compatibility list. Most duplex modules take LC connectors.

| Connector or module | What it is | Where you meet it |
|---|---|---|
| RJ-45 | Eight-pin copper connector | Twisted-pair Ethernet; also many console ports |
| LC | Small push-and-click fiber connector, usually in a duplex pair | SFP and SFP+ modules |
| SC | Larger square push-pull fiber connector | Older patch panels and some provider equipment |
| SFP / SFP+ | Pluggable transceiver, 1 Gbps / 10 Gbps | Switch uplink slots; fiber or copper versions exist |
| QSFP+ | Larger pluggable transceiver for 40 Gbps | Data-center spine and leaf uplinks |

A pluggable slot lets one switch model serve different distances: the same SFP+ slot takes an SR module for 300 m of multimode inside a building, or an LR module for 10 km of single-mode to another site.

**Choosing the medium, worked.** Three links on one campus:

1. A desk 70 m from the wiring closet needs 1 Gbps and a PoE phone. Copper, Cat5e or Cat6, 1000BASE-T: within 100 m, and only copper carries PoE.
2. Two switches in the same building, 250 m apart, need 10 Gbps. Copper cannot reach; multimode with 10GBASE-SR on OM3 (300 m) fits.
3. Two buildings 3 km apart need 10 Gbps. Beyond multimode's reach; single-mode with 10GBASE-LR (10 km).

**Try it.** An uplink of 120 m at 1 Gbps runs past heavy electrical machinery. Which medium and standard?

:::solution
Fiber. Copper fails twice, on distance (over 100 m) and on interference; 1000BASE-SX on multimode covers 120 m and ignores electrical noise.
:::

A common duplex fiber link has two strands. The local transmitter must connect to the remote receiver, and the remote transmitter to the local receiver. If transmit is connected to transmit, both devices can be operational but no usable signal reaches the receivers. This is a **polarity** problem. Single-strand bidirectional modules are a separate design and require a compatible complementary pair.

```diagram
{"type":"topology","title":"Fig 03.1 — A duplex optical path","caption":"Each transmitter reaches the other device's receiver; connector fit alone does not establish correct polarity.","nodes":[{"id":"AT","kind":"switch","label":"Switch A · Tx","x":2,"y":1},{"id":"AR","kind":"switch","label":"Switch A · Rx","x":2,"y":5},{"id":"BT","kind":"switch","label":"Switch B · Tx","x":10,"y":1},{"id":"BR","kind":"switch","label":"Switch B · Rx","x":10,"y":5}],"links":[{"from":"AT","to":"BR","label":"strand 1"},{"from":"BT","to":"AR","label":"strand 2"}]}
```

Optical power is often displayed in **dBm**, a logarithmic value relative to 1 milliwatt. The readings are usually negative, and a more negative number means less light: −16 dBm is weaker than −8 dBm. All you need to do is compare a reading with the module's supported receive range. If a question supplies a low receive threshold of −12 dBm, −16 dBm is below that threshold.

Low received power suggests checking the far-end transmitter, fiber continuity, connectors, bends, polarity, distance and compatibility. It does not identify one unique cause. Excessive received power can also be a problem; use the module's upper limit rather than assuming more is always better. Never look into a live fiber or transceiver. Use the approved inspection and cleaning equipment for the installation.

## Shared media, point-to-point and duplex

A **shared-media** Ethernet segment places multiple devices on the same transmission medium. A historical Ethernet hub repeats signals between its ports; it does not learn MAC addresses or select one destination port. Devices on that segment must take turns transmitting. If two transmit at once, their signals collide. All the devices whose transmissions can collide with each other form one **collision domain**; a hub and everything attached to it is a single collision domain.

**Half duplex** allows transmission in one direction at a time. Traditional shared Ethernet uses carrier sense multiple access with collision detection, or **CSMA/CD**, to detect a collision and retry. Collisions can occur during normal half-duplex operation. They are not normal on a correctly operating full-duplex switched link.

**Full duplex** allows both ends to transmit and receive simultaneously. A modern switch-to-PC connection is normally a point-to-point, full-duplex link. Each switch port is its own collision domain, and with one full-duplex device on the port there is nothing left to collide with. A hub connected to a switch port still leaves the devices behind that hub sharing one collision domain.

Keep collision domains separate from **broadcast domains**. A switch splits collision domains but forwards a broadcast to every port in the VLAN, so all of those ports remain one broadcast domain. Only a router, or a separate VLAN, ends a broadcast domain. The count to remember: one collision domain per switch port, one broadcast domain per VLAN or router interface.

**Try it.** A 24-port switch has PCs on ports 1 to 23 and a hub with four PCs on port 24. Every port is in VLAN 1. (a) How many collision domains are there? (b) How many broadcast domains? (c) Ports 1 to 12 move to VLAN 10 and ports 13 to 24 to VLAN 20. How many broadcast domains now? (d) Which devices can still suffer collisions, and which duplex do they use? (e) What does CSMA/CD do for them? (f) A full-duplex link between a PC and the switch counts collisions. Is that normal?

:::solution
(a) 24, one for each switch port. The hub and its four PCs share the collision domain of port 24.

(b) One. A switch forwards a broadcast to every port in the VLAN.

(c) Two, one for each VLAN.

(d) The four PCs on the hub, together with switch port 24. They take turns, so they run half duplex.

(e) It detects a collision and makes the senders try again.

(f) No. A correctly working full-duplex link has no collisions. Compare the duplex at both ends.
:::

## Autonegotiation and the mismatch

**Autonegotiation** lets supported Ethernet interfaces exchange capabilities and choose compatible operating settings. For ordinary 10/100/1000 copper links, leaving both ends automatic is the usual starting point. Both sides must support the selected speed, and the cable must support it. An interface negotiating 100 Mbps does not by itself prove that the cable is defective: the far endpoint may only support 100 Mbps.

A useful CCNA case is a **10/100 link with one end forced to 100 Mbps full duplex and the other automatic**. The automatic end can detect speed without receiving a full negotiation exchange, but it cannot determine the forced end's duplex that way. The standard tells it to fall back to half duplex, so it settles at 100 Mbps half duplex. The link comes up even though its two ends disagree.

With a **duplex mismatch**, the full-duplex side transmits without the half-duplex side's collision-handling rules. Communication may work intermittently or become slow under load. The half-duplex end may record collisions and late collisions; the full-duplex end may record damaged received frames. Compare both operational settings before blaming a cable. This fallback is a 10/100 case; gigabit copper links depend on autonegotiation to come up at all.

The outcomes follow from two rules. When the far end does not negotiate, the auto end can still sense the speed from the signal, but it must guess duplex, and on 10 and 100 Mbps it guesses **half**. When both ends negotiate, they pick the best mode both support.

| SW1 Fa0/24 | SW2 Fa0/24 | Result on SW1 | Result on SW2 | Works? |
|---|---|---|---|---|
| auto | auto | 100 full | 100 full | Yes |
| auto | `speed 100`, `duplex full` | 100 **half** | 100 full | Duplex mismatch: slow, errors |
| auto | `speed 100`, `duplex half` | 100 half | 100 half | Yes, at half duplex |
| `speed 100`, `duplex full` | `speed 100`, `duplex full` | 100 full | 100 full | Yes |
| `speed 100`, `duplex half` | `speed 100`, `duplex full` | 100 half | 100 full | Duplex mismatch: slow, errors |
| `speed 10` | `speed 100` | down | down | No link |

The second row is the one the exam builds questions on, and the lab's Challenge asks you to predict it. The lab's Step 5 builds the fifth row, which forces the same mismatch by hand.

For this lab's 2960 FastEthernet link, restore both ends to automatic settings. Apply the following to SW1, and apply the equivalent block to SW2 separately.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# speed auto
SW1(config-if)# duplex auto
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces fastethernet0/24
```

If both 10/100 ends are manually set to the same supported speed and duplex, they can also work correctly. A manual speed mismatch, such as one end forced to 10 Mbps and the other to 100 Mbps, can prevent link establishment entirely. The right repair is a deliberate matching configuration at both ends, followed by a traffic test.

**Try it.** Predict each 10/100 link from the two rules. (a) Both ends are on auto. (b) SW1 is on auto, and SW2 is forced to 100 Mbps full duplex. (c) SW1 is on auto, and SW2 is forced to 100 Mbps half duplex. (d) SW1 is forced to 10 Mbps and SW2 to 100 Mbps. (e) A PC's port negotiates 100 Mbps on a gigabit switch. Does that prove the cable is bad? (f) Two switches are joined by a straight-through cable and the link works. You enter `speed 100` on both ends, and the link goes down. Why?

:::solution
(a) 100 Mbps full duplex at both ends. Both negotiate and pick the best mode they share.

(b) SW1 settles at 100 half and SW2 stays at 100 full. The link comes up with a duplex mismatch, slow and with errors.

(c) Both run 100 half. SW1 senses the speed and guesses half, which happens to match. The link works at half duplex.

(d) No link. Both ports stay down.

(e) No. The far end may support only 100 Mbps. Check what both ends can do before you blame the cable.

(f) Auto-MDIX corrects the pinout only while speed and duplex are both `auto`. With the speed forced on both ends, neither port corrects it, and two switch ports need a crossover cable.
:::

## Reading the output

Use `show interfaces status` for a compact switch-port overview, `show interfaces <interface>` for detailed operational state and counters, and `show running-config` to inspect configured values. Some IOS versions support a narrower `show running-config interface <interface>` command; use the full configuration if your simulator does not. Always compare the named physical connection at both ends.

The excerpts below come from 2960 switches; other platforms order some columns and counters differently.

```output SW1# show interfaces status
Port      Name               Status       Vlan       Duplex  Speed Type
Fa0/24    To-SW2             connected    1          a-half  a-100 10/100BaseTX  ← Automatically selected half duplex
```

```output SW2# show interfaces status
Port      Name               Status       Vlan       Duplex  Speed Type
Fa0/24    To-SW1             connected    1          full    100   10/100BaseTX  ← Forced full duplex at the other end
```

Both ends report `connected` at 100 Mbps, yet SW1 runs half duplex and SW2 full duplex. The `a-` prefix means the value was chosen automatically rather than configured. You find a duplex mismatch only by reading both ends.

```output SW1# show interfaces fastethernet0/24 — selected lines
FastEthernet0/24 is up, line protocol is up (connected)
  Half-duplex, 100Mb/s, media type is 10/100BaseTX
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     12 output errors, 86 collisions, 0 interface resets
     0 babbles, 12 late collision, 0 deferred
```

These are the half-duplex end's counters: collisions, late collisions and output errors, but no receive errors. Counters accumulate from the last reset, so a number alone does not tell you whether errors are still happening. Record a baseline, generate controlled traffic and compare a later reading. A **CRC error** means a received frame failed its error check; damaged cabling, interference, hardware faults or duplex issues can contribute. A **late collision** is one detected after the first 64 bytes of a frame have been sent, later than a correctly built half-duplex segment allows. Its usual causes are a duplex mismatch or a cable that is too long.

**Runts** are frames shorter than the 64-byte minimum, usually the remains of a collision. **Giants** are longer than the port's maximum, which is 1518 bytes for a standard frame and larger where VLAN tags or jumbo frames are configured. **Output drops** mean the port's output queue was full and frames were discarded: a sign of congestion, not of a bad cable.

Now the other end of the same link. SW2 is forced to full duplex, so it never backs off; SW1's half-duplex transmissions get cut off mid-frame and arrive at SW2 damaged. Here is the complete display, read from the top:

```output SW2# show interfaces fastethernet0/24
FastEthernet0/24 is up, line protocol is up (connected)          ← Physical state, then line protocol
  Hardware is Fast Ethernet, address is 0019.e86a.6f98 (bia 0019.e86a.6f98)  ← The port's own MAC
  Description: To-SW1                                             ← Your label for the far end
  MTU 1500 bytes, BW 100000 Kbit/sec, DLY 100 usec,               ← Largest IP packet; bandwidth in kbps
     reliability 255/255, txload 1/255, rxload 1/255              ← 255/255 is fully reliable; load is out of 255
  Encapsulation ARPA, loopback not set                            ← ARPA means Ethernet II framing
  Keepalive set (10 sec)
  Full-duplex, 100Mb/s, media type is 10/100BaseTX                ← Operating duplex and speed
  input flow-control is off, output flow-control is unsupported
  ARP type: ARPA, ARP Timeout 04:00:00
  Last input 00:00:00, output 00:00:01, output hang never         ← Time since the last frame in and out
  Last clearing of "show interface" counters 00:12:40              ← Counters below cover only this period
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0  ← No congestion
  Queueing strategy: fifo
  Output queue: 0/40 (size/max)
  5 minute input rate 41000 bits/sec, 37 packets/sec
  5 minute output rate 39000 bits/sec, 35 packets/sec
     28414 packets input, 3187215 bytes, 0 no buffer
     Received 214 broadcasts (198 multicasts)
     37 runts, 0 giants, 0 throttles                              ← Fragments under 64 bytes
     89 input errors, 52 CRC, 0 frame, 0 overrun, 0 ignored       ← Damaged frames received
     0 watchdog, 198 multicast, 0 pause input
     0 input packets with dribble condition detected
     27650 packets output, 3010488 bytes, 0 underruns
     0 output errors, 0 collisions, 0 interface resets            ← Full duplex: no collisions
     0 unknown protocol drops
     0 babbles, 0 late collision, 0 deferred
     0 lost carrier, 0 no carrier, 0 pause output
     0 output buffer failures, 0 output buffers swapped out
```

Put the two ends side by side and the pattern is the signature of a duplex mismatch: collisions and late collisions on the half-duplex end, runts and CRC errors on the full-duplex end, both at the same speed. **Input errors** is the total of the receive-side problems (runts, giants, CRC, frame, overrun, ignored and no-buffer), so it is always at least as large as any one of them: here 37 runts plus 52 CRC errors make 89.

| Counter | What it counts | What it points to |
|---|---|---|
| Runts | Received frames under 64 bytes | Collision fragments, usually a duplex mismatch or a half-duplex segment |
| Giants | Received frames over the maximum size | Far end sending larger frames, such as jumbo frames, than this port accepts |
| CRC | Received frames whose FCS check failed | Damaged or poorly terminated cable, interference, a failing port, or the full-duplex end of a duplex mismatch |
| Input errors | Sum of the receive error counters | Read the individual counters on the same line to see which one is rising |
| Collisions | Transmissions abandoned because another device sent at the same time | Normal in moderation on half duplex; on a link that should be full duplex, a duplex mismatch |
| Late collisions | Collisions after the first 64 bytes | Duplex mismatch, or a half-duplex segment longer than the standard allows |
| Output drops | Frames discarded because the output queue was full | Congestion: more traffic is aimed at the port than it can send |
| Interface resets | Times the port was reset | A link that keeps dropping, often a bad cable or connector |

**Worked diagnosis 1.** A PC's switch port shows `Full-duplex, 100Mb/s` at both ends. Over a ten-minute test, CRC rises by 300 and input errors by 300; collisions stay at 0. Both ends agree on duplex, so this is not a mismatch. CRC errors with no collisions point at the physical path: replace the patch cable, then check the wall jack and the run for damage or a nearby source of interference.

**Worked diagnosis 2.** Users on a link report that small transfers work but large ones crawl. One end shows `a-half` and rising late collisions; the other end shows `full` with rising runts and CRC errors. This is the forced-versus-auto mismatch: set both ends to `speed auto` and `duplex auto`, clear the counters and test again.

**Try it.** A port shows `Full-duplex, 1000Mb/s`, no CRC errors, no collisions, and output drops rising by thousands during the nightly backup. What is wrong?

:::solution
Nothing physical. Output drops with clean receive counters mean the port is congested: during the backup, more traffic is sent toward it than 1 Gbps can carry. The fix is capacity or traffic management (Chapter 28 covers QoS), not a new cable.
:::

The first line of `show interfaces` gives two states, and `show interfaces status` sums up the same condition in one word:

| First line of `show interfaces` | `show interfaces status` | Meaning |
|---|---|---|
| up, line protocol is up | connected | The link works. |
| down, line protocol is down | notconnect | No link: no cable, a faulty cable, or a far end that is off or shut down. |
| administratively down, line protocol is down | disabled | This port has `shutdown` configured. |
| down, line protocol is down (err-disabled) | err-disabled | A protection feature shut the port; find the cause before re-enabling it. |

`up/up` proves that the link works. It says nothing about addressing, routing or the application.

Use a repeatable sequence: identify both ends; check administrative and physical state; compare media, speed and duplex; compare counters over a test interval; change one justified item; retest. Keep the original readings. In an isolated lab, `clear counters fastethernet0/24` resets one port's counters so that a new test starts from zero. On hardware with optical modules, `show interfaces transceiver detail` reports transmit and receive power in dBm; Packet Tracer cannot simulate those readings.

## Exam focus

- Choose copper or fiber using speed, distance, environment and the actual interface/module specification.
- Recognize straight-through, crossover, console and auto-MDIX roles; a connector's shape does not prove compatibility.
- Know the common 100 m copper design limit and the Cat6A requirement for a full-distance 10GBASE-T channel.
- Compare single-mode and multimode fiber; match modules, fiber grade, reach and transmit-to-receive polarity.
- Distinguish shared half-duplex Ethernet from point-to-point full-duplex Ethernet, and count collision and broadcast domains.
- Recognize a 10/100 forced-versus-auto duplex mismatch by comparing both ends.
- Say what CRC errors, input errors, collisions, late collisions, runts, giants and output drops each indicate, and which end of a duplex mismatch shows which.
- Give the PoE port limits (15.4, 30, 60, 90 W) and recognize RJ-45, LC, SC, SFP, SFP+ and QSFP+.
- Compare optical receive power with supplied limits and verify the result of a repair.

Once you can identify the two ends of a link and distinguish physical failure from an incorrect interface setting, continue to Chapter 04. Its addressing work assumes those links can carry frames and asks whether the hosts and router have the correct IP addresses, masks and gateways.
