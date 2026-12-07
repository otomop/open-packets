---
id: vlans-and-access-ports
number: 9
title: VLANs & access ports
subtitle: Assign data and voice VLANs, choose host-facing port settings, and verify connectivity and power.
part: switching
domain: switching
minutes: { lesson: 95, lab: 50 }
summary: Separate Layer 2 broadcast domains, configure access and voice VLANs, and read VLAN, interface and MAC-table evidence. Choose endpoint connectivity from its traffic requirements and check both per-port PoE capability and the shared power budget.
objectives:
  v1: ["2.1", "2.1.a", "2.1.b"]
  v2: ["2.2", "2.2.a", "2.2.b", "2.2.c", "2.2.d", "2.2.e"]
prereqs: [ethernet-switching, ipv4-addressing, ios-essentials]
sectionIds:
  Separate Layer 2 networks with VLANs: why-one-switch-needs-many-broadcast-domains
  Create and verify the VLAN database: vlan-numbers-names-and-where-they-live
  Configure an access port: access-ports-how-an-untagged-frame-gets-a-vlan
  Carry voice and data on a phone port: voice-vlan-two-vlans-on-one-access-port
  Check PoE capability and the power budget: poe-power-as-a-negotiated-budget
  Choose the port from the endpoint requirements: one-template-per-endpoint
sources:
  - { title: "Cisco: IEEE 802.3bt and UPOE+ power types, including PSE and PD limits", url: "https://www.cisco.com/c/en/us/solutions/collateral/enterprise-networks/nb-06-upoe-plus-it-ot-wp-cte-en.html" }
  - { title: "Cisco: Catalyst VLAN configuration guide", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/vlan/vlan-configuration-guide/configure-vlan.html" }
  - { title: "Cisco: Catalyst 2960 voice VLAN configuration", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swvoip.html" }
  - { title: "Cisco: Voice VLAN configuration and phone traffic", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst_microswitches/software/releases/15_2_7_e/configuration_guide/vlan/b_1527e_vlan_cms_cg/configuring_voice_vlans.html" }
  - { title: "Cisco: Catalyst 3560 interface and PoE configuration", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3560/software/release/15-0_2_se/configuration/guide/scg3560/swint.html" }
  - { title: "Cisco: Catalyst 3650 interface and hardware command reference", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3650/software/release/16-2/command_reference/b_162_consolidated_3650_cr/b_162_consolidated_3650_cr_chapter_0100.html" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
---

One 24-port switch serves an office: user PCs, printers and IP phones. Out of the box, every port is in a single broadcast domain, so every broadcast from any device reaches all the others, and nothing separates the users from the printers or the phones. Buying a switch for each group would fix that, at a cost. VLANs give you the same separation on one switch through configuration alone.

Chapter 07 showed that every MAC-table entry and every forwarding decision carries a VLAN number. Here you put that number to work. By the end you will be able to create VLANs, place host ports in them, add a voice VLAN for a phone, find a port that is connected but in the wrong network, choose the right port settings for each kind of endpoint, and check that a switch can power the devices attached to it.

## Separate Layer 2 networks with VLANs

A **virtual LAN (VLAN)** is a logical Layer 2 broadcast domain: in effect, a separate switch inside the switch. A broadcast received in VLAN 10 is flooded only to the other ports in VLAN 10. It never reaches a VLAN 20 port, although both VLANs share the same hardware.

The same holds for everything else the switch does. It learns source MAC addresses per VLAN, looks up destinations within the frame's VLAN, and floods an unknown unicast only inside that VLAN.

Four problems drive the design, and each is solved by that one rule:

- **Broadcast load.** Every host processes every broadcast it receives: ARP, DHCP, and discovery protocols. In one flat network of 400 hosts, each ARP request interrupts 399 others. Split into four VLANs of 100, each broadcast reaches 99.
- **Security.** Traffic cannot cross from one VLAN to another without a router, so you can put guests, printers or management interfaces where user PCs cannot reach them at Layer 2, and filter what crosses at Layer 3 (Chapter 34 adds access lists).
- **Grouping by role, not location.** Membership is a port setting, so the finance PC on floor 3 and the finance PC on floor 1 can share a VLAN, and a user who moves desks keeps their network by changing one port.
- **Fault containment.** A broadcast storm or a misbehaving host floods only its own VLAN.

The cost is that hosts in different VLANs now need a router to talk to each other. That is intended: the router becomes the one place where traffic between groups can be controlled.

A **subnet** is an IP-layer address grouping determined by a prefix or mask. A VLAN and a subnet are related design choices, but they are not the same object. A common campus design uses one IP subnet per VLAN. That gives hosts a consistent local network and a router or multilayer-switch interface to use as their gateway.

```diagram
{"type":"topology","title":"Two VLANs on one switch","caption":"An ARP broadcast from PC-A reaches PC-B in VLAN 10, while the VLAN 20 ports remain a separate Layer 2 network.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"192.168.10.11/24","x":1,"y":1},{"id":"B","kind":"pc","label":"PC-B","sub":"192.168.10.12/24","x":1,"y":5},{"id":"S","kind":"switch","label":"SW1","x":6,"y":3},{"id":"C","kind":"pc","label":"PC-C","sub":"192.168.20.13/24","x":11,"y":1},{"id":"D","kind":"printer","label":"Printer","sub":"192.168.20.20/24","x":11,"y":5}],"links":[{"from":"A","to":"S","toLabel":"Fa0/1 · VLAN 10"},{"from":"B","to":"S","toLabel":"Fa0/2 · VLAN 10"},{"from":"S","to":"C","fromLabel":"Fa0/3 · VLAN 20"},{"from":"S","to":"D","fromLabel":"Fa0/4 · VLAN 20"}],"trace":{"flows":[{"path":["A","S","B"],"label":"ARP request for 192.168.10.12","tags":{"A":"ARP for 192.168.10.12","S":"Broadcast · VLAN 10 ports only"}}]}}
```

Consider PC-A at `192.168.10.11/24` and PC-B at `192.168.10.12/24`. Both regard the other address as local, so PC-A uses ARP for PC-B rather than sending the packet to a gateway. If a technician moves PC-B's switchport into VLAN 20 without changing its IP configuration, the ARP request remains in VLAN 10. The physical link can be healthy while the host is attached to the wrong broadcast domain.

The reverse fault also occurs. Two hosts in the same VLAN whose addresses fall in different subnets cannot talk directly either, because each treats the other as remote and looks for a gateway. Check both the VLAN and the IP addressing.

Hosts in different VLANs can communicate only through a router, which Chapter 11 adds. Until then, a failed ping between VLANs is the expected result.

**Try it.** Use the diagram above; there is no router. (a) PC-A sends an ARP broadcast. Which devices receive it? (b) PC-C pings the printer. Does it need a router? (c) PC-A pings the printer. What happens? (d) A technician moves PC-B's port into VLAN 20 and leaves its address at `192.168.10.12/24`. Which of the other three devices can PC-B reach?

:::solution
(a) Only PC-B, the one other port in VLAN 10.

(b) No. Both are in VLAN 20 and in `192.168.20.0/24`, so PC-C uses ARP for the printer and sends the frame directly.

(c) It fails. To PC-A the printer's address is in another subnet, so PC-A looks for a default gateway, and no router exists. Even with a wrong mask, PC-A's ARP broadcast would stay in VLAN 10.

(d) None. PC-A is now in a different VLAN, so PC-B's ARP for it is never delivered. PC-C and the printer share PC-B's VLAN but not its subnet, so PC-B treats them as remote and has no gateway to send to.
:::

:::facts
- VLAN membership is Layer 2; a subnet mask determines a host's IP network membership.
- On the Catalyst platforms used here, normal-range VLANs are `1–1005`; extended-range VLANs are `1006–4094`.
- VLAN `0` is used for priority-tagged frames rather than ordinary VLAN membership; `4095` is reserved. Neither is an ordinary configurable user VLAN.
- VLAN `1` is the default VLAN: every port starts in it, and it cannot be deleted or renamed. Legacy VLANs `1002–1005` also exist by default and cannot be deleted. Use ordinary user VLANs such as `10`, `20` and `30` in this exercise.
- `switchport mode access` fixes the port's mode; `switchport access vlan 10` sets its data VLAN. These are separate settings.
- A deleted data VLAN does not automatically move assigned ports back into VLAN 1.
:::

## Create and verify the VLAN database

A VLAN's number is its forwarding identity. Its name is an administrative label. Two switches can use different names for VLAN 10, but that does not create different VLAN tags; keep names consistent to make the documentation easier to follow.

| VLAN range | Use in this course |
|---|---|
| `1` | Default VLAN: every port starts here, and it cannot be deleted |
| `2–1001` | Ordinary normal-range user VLANs |
| `1002–1005` | Legacy reserved VLANs displayed by the lab Catalyst image |
| `1006–4094` | Extended-range VLANs; support and persistence depend on platform/VTP behavior |

The ranges come from the 12-bit VLAN ID in the 802.1Q tag, which Chapter 10 dissects: 12 bits give 4096 values, `0`–`4095`, and the two ends are reserved. On a Catalyst 2960 running VTP version 1 or 2 in its default server mode, `vlan 2000` is rejected; extended-range VLANs need VTP transparent mode on those switches. For the exam, know the numbers and use normal-range VLANs in your labs.

Create the VLAN before you assign ports to it. If you assign a port to a VLAN that does not exist, IOS creates the VLAN for you with a default name, but do not rely on that.

```ios SW1
SW1# configure terminal
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# exit
SW1(config)# vlan 20
SW1(config-vlan)# name PRINTERS
SW1(config-vlan)# exit
SW1(config)# vlan 30
SW1(config-vlan)# name VOICE
SW1(config-vlan)# end
SW1# show vlan brief
```

`show vlan brief` is the first command to run on any VLAN question. Read it one row at a time, and read each column for a different fact. The output below is from SW1 after the ports in this chapter are assigned: `Fa0/1` for the phone with PC-A behind it (configured in the voice section below), `Fa0/2` for PC-B, and `Fa0/3`–`Fa0/4` for PC-C and the printer.

```output SW1# show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/5, Fa0/6, Fa0/7, Fa0/8   ← unassigned ports stay in VLAN 1
                                                Fa0/9, Fa0/10, Fa0/11, Fa0/12
                                                ...
10   USERS                            active    Fa0/1, Fa0/2                 ← access ports in VLAN 10
20   PRINTERS                         active    Fa0/3, Fa0/4
30   VOICE                            active    Fa0/1                        ← Fa0/1 again: its voice VLAN
1002 fddi-default                     act/unsup                              ← legacy VLANs, always present
1003 token-ring-default               act/unsup
1004 fddinet-default                  act/unsup
1005 trnet-default                    act/unsup
```

- **VLAN** and **Name**: the VLAN exists in the database. A VLAN missing from this list does not exist on this switch, whatever the port configuration says.
- **Status**: `active` forwards traffic. `act/lshut` means the VLAN was shut down locally with `shutdown` in VLAN configuration mode; its ports stay listed but forward nothing in that VLAN. `suspended` means `state suspend` was configured, with the same effect. `act/unsup` marks the legacy VLANs, which are not used on Ethernet.
- **Ports**: the access ports in that VLAN. A port with a voice VLAN appears twice, under its access VLAN and its voice VLAN. Two kinds of port are absent from every row: **trunk ports**, which Chapter 10 covers, and access ports assigned to a VLAN that does not exist. An access port that has vanished from `show vlan brief` is your first clue to a missing VLAN.

VLANs are not stored with the rest of the configuration. Normal-range VLANs live in the VLAN database, the file `vlan.dat` in flash, while port assignments are interface commands in the running configuration. That is why `show vlan brief`, not `show running-config`, tells you which VLANs exist, and why erasing the startup configuration leaves the VLANs in place until `vlan.dat` is deleted too.

**VTP**, the VLAN Trunking Protocol, can copy VLAN definitions between switches. These labs do not use it: you create the VLANs on each switch yourself.

Deleting a VLAN with `no vlan 20` removes the VLAN but not the port assignments. Ports assigned to it keep `switchport access vlan 20`, become inactive and forward no data until you recreate the VLAN or move them to one that exists. They do not fall back to VLAN 1. A voice VLAN on the same port is a separate VLAN and is not affected.

**Try it.** Answer from the `show vlan brief` output above. (a) Which VLAN is `Fa0/7` in, and why? (b) `Fa0/1` is listed twice. Is that a fault? (c) The uplink `Gi0/1` has a link but is in no row. Give two possible reasons and the command that tells them apart. (d) Someone enters `no vlan 20`. Where are `Fa0/3` and `Fa0/4` listed now, and what is in their running configuration?

:::solution
(a) VLAN 1. Nobody assigned it, and every port starts in the default VLAN.

(b) No. It is listed under its access VLAN, 10, and its voice VLAN, 30, which is what a phone port looks like.

(c) It is a trunk, or it is an access port whose VLAN does not exist. `show interfaces gigabitethernet0/1 switchport` separates them: an operational mode of `trunk`, or an access VLAN marked `(Inactive)`.

(d) Nowhere. The VLAN 20 row is gone and the ports do not move to VLAN 1. Each still has `switchport access vlan 20` and forwards nothing until VLAN 20 exists again.
:::

## Configure an access port

A PC knows nothing about VLANs, so the switch port decides for it. An **access port** carries one data VLAN for an endpoint that sends ordinary, untagged Ethernet frames. On reception, the switch classifies those frames into the access VLAN. When it sends ordinary data frames back toward that endpoint, they are untagged. The endpoint does not need to know the switch's VLAN number.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/2
SW1(config-if)# description User workstation
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces fastethernet0/2 switchport
```

The two `switchport` commands do different jobs. A Catalyst port's default mode is dynamic, which means it can negotiate itself into a trunk with whatever is plugged in. `switchport mode access` fixes it as an access port, which is what you want on every host-facing port. `switchport access vlan 10` then chooses the VLAN. Chapter 10 explains trunks and their negotiation.

In the output below, the **administrative mode** is what you configured and the **operational mode** is what the port is doing now. Read the access VLAN's status as well: `10 (USERS)` is a working VLAN, while `10 (Inactive)` means VLAN 10 does not exist on this switch, even though the link is up.

```output SW1# show interfaces fastethernet0/2 switchport — excerpt
Name: Fa0/2
Switchport: Enabled
Administrative Mode: static access  ← explicitly configured access mode
Operational Mode: static access
Access Mode VLAN: 10 (USERS)         ← the data VLAN
Voice VLAN: none
```

The full output runs to about twenty lines, most of which matter only on trunks. Compare the lines that change between an unconfigured port and the configured `Fa0/2`:

| Line | Unconfigured port with a PC attached | `Fa0/2` after configuration | What it tells you |
|---|---|---|---|
| `Administrative Mode` | `dynamic auto` | `static access` | What the configuration asks for |
| `Operational Mode` | `static access` | `static access` | What the port is doing now; the default port became access only because the PC did not ask for a trunk |
| `Negotiation of Trunking` | `On` | `Off` | Whether the port still sends and answers trunk negotiation |
| `Access Mode VLAN` | `1 (default)` | `10 (USERS)` | The data VLAN and its name, or `(Inactive)` if it does not exist |
| `Voice VLAN` | `none` | `none` | The voice VLAN, if configured |

The unconfigured port is the trap. It works as an access port in VLAN 1 today, but plug in a switch whose port is set to `trunk` or `dynamic desirable` and the two negotiate a trunk. That is why every host-facing port gets `switchport mode access`.

**Worked example: assigning a range.** To put `Fa0/3` and `Fa0/4` into VLAN 20 in one step, use an interface range. Every command entered applies to each port in the range:

```ios SW1
SW1(config)# interface range fastethernet0/3 - 4
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 20
SW1(config-if-range)# end
```

`show vlan brief` now lists `Fa0/3, Fa0/4` under VLAN 20 and no longer under VLAN 1. A port belongs to exactly one access VLAN, so assigning it to VLAN 20 removes it from VLAN 1 without a separate command.

One kind of access port carries a second VLAN: a port with a phone on it. The next section covers it.

**Try it.** (a) What does `switchport mode access` do, and what does `switchport access vlan 10` do? (b) A PC is plugged into `Fa0/2`, an access port in VLAN 10. Does the PC have to be set for VLAN 10? Are the frames that the switch sends to the PC tagged? (c) `show interfaces fastethernet0/5 switchport` shows `Administrative Mode: dynamic auto` and `Operational Mode: static access`. Is `Fa0/5` ready to be a host port? (d) On `Fa0/6` the same command shows `Access Mode VLAN: 40 (Inactive)`, and the link is up. What is wrong, and what is the fix? (e) Write the commands that make `Fa0/7` to `Fa0/10` access ports in VLAN 20. (f) `Fa0/5` is in VLAN 1, and you enter `switchport access vlan 20` on it. Must you also remove it from VLAN 1?

:::solution
(a) The first fixes the port as an access port, so it can no longer negotiate a trunk. The second chooses the data VLAN.

(b) No, and no. The switch port places the PC's frames in VLAN 10, and the frames it sends to the PC are untagged.

(c) No. It is an access port only because the attached device did not ask for a trunk. A switch set to `trunk` or `dynamic desirable` on that port would turn it into a trunk. Enter `switchport mode access`.

(d) VLAN 40 does not exist on this switch. Create it with `vlan 40` in global configuration mode.

(e) `interface range fastethernet0/7 - 10`, then `switchport mode access` and `switchport access vlan 20`.

(f) No. A port belongs to exactly one access VLAN, so the new assignment replaces the old one.
:::

## Carry voice and data on a phone port

A desk usually has one wall socket but two devices, a phone and a PC. An IP phone therefore contains a small three-port switch: one port faces the access switch, one connects the PC, and one is the phone itself. Voice suffers when it competes with data, so the PC's data stays in the access VLAN while the phone's traffic uses a separate **voice VLAN**, both over the one cable.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# description Phone with attached PC
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# switchport voice vlan 30
SW1(config-if)# no shutdown
SW1(config-if)# end
```

An **802.1Q tag** is added information in an Ethernet frame that identifies its VLAN. For the configured tagged-voice behavior, the PC's frames arrive untagged and are classified into VLAN 10. The phone sends its voice-VLAN frames tagged with VLAN ID 30. The port remains an access port with the voice-VLAN feature; it is not configured as a general-purpose trunk carrying an arbitrary list of VLANs. Chapter 10 develops the tag format and trunk configuration.

| Traffic presented to the switch | Classification in this example |
|---|---|
| Untagged PC data relayed through the phone | Access VLAN 10 |
| Phone traffic correctly tagged for the configured voice VLAN | Voice VLAN 30 |
| Phone discovery/control traffic | Interpret by the protocol; it does not prove that a voice call is established |

Nobody configures the voice VLAN on the phone by hand. The switch tells the phone which VLAN to tag its traffic with, using Cisco Discovery Protocol (**CDP**) for Cisco phones or **LLDP-MED**, the standards-based equivalent. Both run between directly connected devices; Chapter 12 teaches them.

Follow two frames through `Fa0/1` to see the two VLANs share one cable:

1. PC-A sends an ARP request. It leaves PC-A untagged, the phone's internal switch passes it on unchanged, and SW1 classifies it into access VLAN 10. SW1 learns PC-A's MAC in VLAN 10 on `Fa0/1` and floods the broadcast to the other VLAN 10 port, `Fa0/2`. No VLAN 20 or VLAN 30 port receives it.
2. The phone sends a voice packet. It adds an 802.1Q tag with VLAN ID 30 and sets the tag's 3-bit priority field, the **class of service (CoS)**, to 5 so the switch can queue voice ahead of data. SW1 classifies the frame into VLAN 30 and learns the phone's MAC in VLAN 30 on `Fa0/1`.

`show mac address-table interface fastethernet0/1` therefore lists two MACs on one access port, in two VLANs. That is normal for a phone port and a clue that a port has a phone behind it. The switchport output confirms both VLANs while the mode stays access:

```output SW1# show interfaces fastethernet0/1 switchport (excerpt)
Name: Fa0/1
Switchport: Enabled
Administrative Mode: static access   ← still an access port
Operational Mode: static access      ← not a trunk, even though it carries two VLANs
Access Mode VLAN: 10 (USERS)         ← data VLAN for PC-A's untagged frames
Voice VLAN: 30 (VOICE)               ← VLAN the phone tags its traffic with
```

Because the port is not a trunk, it does not appear in `show interfaces trunk`, which Chapter 10 introduces.

To verify the switch side, check that the voice VLAN exists and is active, that the port shows the intended access and voice VLANs, and that the phone has power. A PC that works through the phone proves only the data VLAN. The phone's own address and its registration with a call server depend on services outside this chapter.

On many Catalyst switches, configuring a voice VLAN also enables PortFast on the port, which Chapter 15 explains.

**Try it.** Use the `Fa0/1` configuration above. (a) Which three ports does the switch inside an IP phone have? (b) PC-A's frames and the phone's voice frames both arrive on `Fa0/1`. Which of them are tagged, and which VLAN does SW1 place each in? (c) Is `Fa0/1` a trunk? Is it listed in `show interfaces trunk`? (d) How does the phone learn that its voice VLAN is 30? (e) `show mac address-table interface fastethernet0/1` lists two MAC addresses in two VLANs. Is that a fault? (f) The PC behind the phone browses the web normally. What does that prove about the voice VLAN? (g) Which CoS value does the phone set on its voice frames, and why?

:::solution
(a) One faces the access switch, one connects the PC, and one is the phone itself.

(b) PC-A's frames are untagged, and SW1 places them in access VLAN 10. The phone's voice frames carry a tag with VLAN ID 30, and SW1 places them in voice VLAN 30.

(c) No, and no. It is an access port with the voice VLAN feature. Both mode lines read `static access`.

(d) The switch tells it, with CDP for a Cisco phone or with LLDP-MED.

(e) No. It is normal on a phone port: the PC's address is in VLAN 10 and the phone's is in VLAN 30.

(f) Nothing. It proves only the data VLAN. For voice, check that VLAN 30 exists and is active, that the port shows both VLANs, and that the phone has power.

(g) 5, so that the switch can queue voice ahead of data.
:::

## Check PoE capability and the power budget

Phones, access points and cameras are often mounted where there is no power socket. **Power over Ethernet (PoE)** supplies their power over the same copper cable that carries their data. The switch or injector is the **power sourcing equipment (PSE)**; the phone, AP or other endpoint is the **powered device (PD)**. A non-PoE Ethernet port cannot be made into a PoE port by adding a configuration command.

There are two separate capacity checks. First, the port, cable and powered device must support the required power level. Second, the switch's shared budget must have enough allocation remaining. A switch with many PoE+ ports does not necessarily have enough total power to run every port at its maximum simultaneously.

| Standard | Maximum PSE power | Power available at the PD under the standard's limits |
|---|---:|---:|
| IEEE 802.3af | 15.4 W | 12.95 W |
| IEEE 802.3at (PoE+) | 30 W | 25.5 W |
| IEEE 802.3bt Type 3 | Up to 60 W | Up to 51 W |
| IEEE 802.3bt Type 4 | Up to 90 W | Up to 71.3 W |

The difference between the two columns is the power lost in the cable. In an exam question, check which end a figure refers to: an AP that needs 25 W at its own input fits 802.3at, whose device-side limit is 25.5 W.

For example, suppose a switch has a usable PoE budget of 370 W. Ten phones reserve 6.3 W each, leaving `370 − 63 = 307 W`. If each additional AP requires a 30 W allocation, ten APs fit because `10 × 30 = 300 W`; eleven do not. The switch budgets by what it has allocated to each port, not by what the devices happen to draw at that moment.

**Try it.** (a) A switch has a 740 W PoE budget and 24 phones that are each allocated 15.4 W. How many access points allocated 30 W each can it also power? (b) An AP needs 28 W at its own input. Which is the lowest standard in the table that can supply it? (c) A camera needs 12 W at its input. Does 802.3af cover it?

:::solution
(a) The phones reserve `24 × 15.4 = 369.6 W`, leaving `740 − 369.6 = 370.4 W`. `370.4 ÷ 30 = 12.3`, so twelve APs fit and a thirteenth is denied.

(b) 802.3bt Type 3. PoE+ sends 30 W from the switch, but only 25.5 W is guaranteed at the device, which is less than 28 W.

(c) Yes. 802.3af guarantees 12.95 W at the device, just above the 12 W needed.
:::

```ios SW2
SW2# show power inline
SW2# configure terminal
SW2(config)# interface gigabitethernet1/0/1
SW2(config-if)# power inline auto
SW2(config-if)# end
SW2# show power inline
```

These commands exist only on PoE switches. `auto`, the default, detects a powered device and allocates power to it; `never` disables PoE on the port. `power inline auto max 7000` caps the port at 7000 mW, or 7 W. Lowering the cap does not help a device that really needs more power.

:::trap A connected Ethernet cable does not prove enough power
Check PSE capability, PD requirements, administrative PoE state, cabling and the shared budget. A power-denied indication needs those checks; an arbitrary VLAN change does not increase the power budget. A powered AP can also run with reduced features when its available power is insufficient for its full operating mode.
:::

## Choose the port from the endpoint requirements

Not everything at the edge of the network is a PC, and the v2.0 exam asks you to pick port settings for each kind of endpoint. Begin with what the endpoint puts on the wire. Does it send one untagged network or several tagged ones? Does it need PoE? Does it forward frames from other devices? Does it use several links as one bundle?

A **trunk** carries several VLANs over one physical link while retaining their separate identities. A virtual host can run several software-based computers, so its uplink may need several such networks. A **tunnel** carries one traffic exchange inside another; an AP can carry client traffic to its controller inside the AP's own IP exchange instead of presenting each client's VLAN separately on the local wire. For this selection exercise, use the stated tagged or untagged requirements; building virtual hosts and wireless tunnels comes later.

**Link Aggregation Control Protocol (LACP)** helps peers agree to treat several compatible physical links as one logical bundle. One ordinary host cable does not need a bundle. Chapter 13 teaches its negotiation, configuration and failure behavior.

| Endpoint requirement | Starting connectivity choice | Continue with |
|---|---|---|
| PC, printer or IoT device using one untagged network | Access port in its intended VLAN; PoE only where required | Verification in this chapter |
| Cisco phone with a PC behind it | Data access VLAN plus the intended voice VLAN | Phone provisioning and power checks |
| AP carrying its own untagged management traffic and tunneling client traffic to a controller | An access VLAN can serve that uplink | Wireless architecture in Chapter 37 |
| AP or virtual host presenting several VLANs on one uplink | A trunk whose tagging matches the endpoint | Trunk configuration in Chapter 10 |
| Server or appliance configured for LACP | Compatible bundle at both ends | EtherChannel in Chapter 13 |
| Appliance that bridges other devices' frames | Review VLANs, MAC sources and loop behavior before applying edge assumptions | Chapters 14–16 |

This chapter teaches the choice and the access and voice configuration. [Trunks](#/chapter/trunks-dtp), [EtherChannel](#/chapter/etherchannel), [STP protection](#/chapter/stp-protection) and [Layer 2 security](#/chapter/layer2-security) provide those complete procedures.

**Try it.** Choose the starting port configuration for each endpoint. (a) A network printer. (b) A Cisco phone with a PC plugged into it. (c) A virtualization host whose virtual machines are in VLANs 10, 20 and 30. (d) An access point that sends its own traffic untagged and tunnels all client traffic to a controller. (e) A server with two network cards set up for LACP.

:::solution
(a) An access port in the printers' VLAN, with `switchport mode access`.

(b) An access port with the PC's data VLAN and a voice VLAN for the phone, on a PoE port.

(c) A trunk that carries VLANs 10, 20 and 30, because the host tags its frames.

(d) An access port in the AP management VLAN, with PoE; the client VLANs do not appear on this cable.

(e) Two ports in one EtherChannel that negotiates with LACP, with the same VLAN settings on both.
:::

## Verify and troubleshoot

Use a short evidence chain: physical state, operational port mode, active VLAN membership, learned MAC addresses, then host addressing and reachability. Each command answers a different part of that chain.

| Command or test | What it establishes | What it does not establish alone |
|---|---|---|
| `show interfaces status` | Link state and a summary of the port's VLAN/mode | Correct host IP settings or application access |
| `show vlan brief` | Defined VLANs, status and displayed port membership | The full state of trunks or host reachability |
| `show interfaces fa0/1 switchport` | Administrative/operational mode and data/voice settings | Phone registration or a complete end-to-end VLAN path |
| `show mac address-table` | Where source addresses have been learned by VLAN | A successful application session |
| `show power inline` | Reported PoE state and allocation information | Correct VLAN/IP configuration |

Three VLAN faults account for most "link is up but the host cannot reach its neighbor" tickets on a single switch. Each one leaves a different fingerprint in the same two commands, so learn to tell them apart.

**VLAN missing.** Someone enters `no vlan 20`. `Fa0/3` and `Fa0/4` keep `switchport access vlan 20`, but VLAN 20 is gone from `show vlan brief` and so are both ports: they appear under no VLAN at all. `show interfaces fastethernet0/3 switchport` shows `Access Mode VLAN: 20 (Inactive)`. `show interfaces status` reports the ports as `inactive` instead of `connected`: the link is up, but there is no VLAN to forward in. Nothing is shut down or err-disabled, which is why this fault hides. The fix is `vlan 20` with its name; the ports return to service without any interface change.

**Port in the wrong VLAN.** A technician types `switchport access vlan 20` on `Fa0/2` instead of `Fa0/4`. Everything looks healthy: the port is `connected`, VLAN 20 is `active`, and `Fa0/2` is listed under VLAN 20 in `show vlan brief`. The evidence is the mismatch between that row and the address plan: PC-B's `192.168.10.12` belongs to VLAN 10. `show mac address-table` shows PC-B's MAC learned in VLAN 20. PC-B can no longer reach PC-A and cannot reach the printer either, because the printer is in a different subnet. The fix is `switchport access vlan 10` on `Fa0/2`.

**VLAN shut down.** Someone enters `shutdown` under `vlan 10`. VLAN 10 stays in `show vlan brief` with its ports listed, but its status reads `act/lshut`, and no VLAN 10 host can reach another. The fix is `no shutdown` under `vlan 10`. This is the one fault where the port list looks right and only the status column shows the problem.

| Symptom | Check | Cause | Fix |
|---|---|---|---|
| Link up but `show interfaces status` says `inactive`, port missing from every row of `show vlan brief`, switchport shows `(Inactive)` | `show vlan brief`, `show interfaces … switchport` | The access VLAN does not exist (deleted, never created, or typed wrong) | Create the VLAN |
| Port listed under an unexpected VLAN; host MAC learned in that VLAN | `show vlan brief` against the address plan, `show mac address-table` | Wrong `switchport access vlan` | Set the intended access VLAN |
| VLAN listed with its ports, status `act/lshut` or `suspended` | `show vlan brief` status column | VLAN shut down or suspended | `no shutdown` or `state active` under the VLAN |
| Port missing from `show vlan brief`, but the VLAN exists | `show interfaces trunk`, `show interfaces … switchport` | The port negotiated a trunk because it was left in a dynamic mode | `switchport mode access` |
| Port `disabled` or `err-disabled` in `show interfaces status` | `show interfaces status` | Interface shut down, or disabled by a protection feature | `no shutdown`; Chapter 15 covers err-disabled recovery |
| Port, VLAN and MAC entry all correct, ping still fails | Host IP settings | Host address or mask in a different subnet | Correct the host addressing |

For a moved workstation, compare its documented VLAN with the actual port. If its MAC is learned in VLAN 20 but its address plan belongs to VLAN 10, do not change the host address merely to fit the mistaken port. Restore the intended assignment, generate fresh traffic, and verify the MAC is learned in the correct VLAN.

For a newly created or restored VLAN, check that it is active before testing again. On a single-switch lab, same-VLAN peers with compatible addresses should communicate once links and forwarding state are ready. Different VLANs need an appropriate Layer 3 path; failure between them is expected when no router is present.

**Try it.** Name the fault behind each observation and give the fix. (a) `show interfaces status` lists `Fa0/4` as `inactive`. (b) The VLAN 10 row of `show vlan brief` reads `act/lshut`. (c) PC-B's MAC address is learned in VLAN 20 on `Fa0/2`, and its address is `192.168.10.12`. (d) `Fa0/6` has a link and is in no row of `show vlan brief`, although VLAN 1 exists and the port was never configured.

:::solution
(a) The port's access VLAN does not exist on the switch. Create it with `vlan 20`; the port returns to service by itself.

(b) VLAN 10 was shut down. Enter `no shutdown` under `vlan 10`.

(c) The port is in the wrong VLAN for the host's subnet. Set `switchport access vlan 10` on `Fa0/2`; do not change the PC's address to suit the mistake.

(d) The port was left in its default dynamic mode and has negotiated a trunk with whatever was plugged in. `show interfaces trunk` confirms it, and `switchport mode access` fixes it.
:::

## Exam focus

- Distinguish a VLAN, an IP subnet, a physical link and a host's gateway.
- Create and name VLANs; configure and verify static access-port membership.
- Know the default VLAN: every port starts in VLAN 1, which cannot be deleted.
- Explain what happens to ports whose VLAN is deleted: they go inactive and do not return to VLAN 1.
- Read administrative versus operational mode and VLAN status from switchport output.
- Read `show vlan brief`: `active` versus `act/lshut`, a voice port listed twice, and trunk ports and ports in a missing VLAN listed nowhere.
- Tell the three classic faults apart: VLAN missing, port in the wrong VLAN, VLAN shut down.
- Explain untagged data and tagged voice for the stated phone configuration.
- Choose access, voice or later trunk/bundle work from the endpoint's actual requirements.
- Check PoE capability and budget separately, using the correct units and allocation assumptions.
- Diagnose from VLAN, MAC-table, interface and host evidence rather than link lights alone.

Before continuing, prove same-VLAN communication and explain why an active but wrongly assigned port can fail. Chapter 10 extends these same VLANs to a second switch over one trunk; it does not yet add a path between different VLANs.
