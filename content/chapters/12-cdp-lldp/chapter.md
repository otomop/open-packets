---
id: cdp-lldp
number: 12
title: "CDP & LLDP"
subtitle: "Identify adjacent devices, verify both ends of a link, and correct network documentation."
part: switching
domain: switching
minutes: { lesson: 50, lab: 45 }
summary: "Configure CDP and LLDP, interpret local and remote neighbor fields, assess cached evidence and management reachability, and build an accurate link inventory."
objectives:
  v1: ["2.3"]
  v2: ["2.3"]
prereqs: ["ethernet-switching", "ios-essentials", "inter-vlan-routing"]
sectionIds:
  "What neighbor discovery tells you": "why-a-diagram-needs-a-witness"
  "Configure and verify CDP": "cdp-the-cisco-protocol"
  "Configure and verify LLDP": "lldp-the-standard-everyone-speaks"
  "Read local and remote fields correctly": "reading-a-neighbour-table"
  "Check and correct network documentation": "validating-a-diagram-against-the-output"
  "Choose where discovery should operate": "security-what-you-are-broadcasting"
  "Verify state, lifetime, and reachability separately": "reading-the-output"
  "Exam focus": "exam-focus"
sources:
  - {"title": "Cisco: CDP Version 2, IOS 15M&T", "url": "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/cdp/configuration/15-mt/cdp-15-mt-book/nm-cdp-discover.html"}
  - {"title": "Cisco: LLDP and LLDP-MED, Catalyst 2960 IOS 15.2(2)E", "url": "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-2_2_e/configuration/guide/b_1522e_2960_2960c_2960s_2960sf_2960p_cg/m_1522e_int_lldp_2960s_cg.html"}
  - {"title": "IEEE: 802.1AB Station and Media Access Control Connectivity Discovery", "url": "https://standards.ieee.org/ieee/802.1AB/6047/"}
---

A diagram says SW1 Gi0/1 connects to SW2 Gi0/2. Before you change that trunk, shut a port or trace a fault, you need to know whether the diagram is still true, and walking to the wiring closet is slow. CDP and LLDP let every device announce itself on each link, so one show command lists the neighbor on the far end of each local port.

Earlier chapters built links and tested them with ping. This chapter adds a different kind of evidence: what is physically adjacent, learned at Layer 2 with no IP configuration at all. By the end you can turn CDP and LLDP on and off globally and per interface, read a neighbor table without mixing up the local and remote ports, recall the default timers, and correct a wrong diagram from the output.

## What neighbor discovery tells you

Chapter 11 gave each switch a management SVI. Neighbor discovery is a different kind of evidence: it tells you what is physically adjacent, whether or not IP works. A switch whose management SVI is unreachable still advertises itself to its neighbors. The lab reuses Chapter 11's SVI setup so you can compare the two.

A **neighbor discovery protocol** exchanges information over a local link. **Cisco Discovery Protocol (CDP)** is Cisco's discovery protocol; **Link Layer Discovery Protocol (LLDP)** is the vendor-neutral standard defined by IEEE 802.1AB. They are separate protocols. Enabling LLDP does not enable CDP, and a device running only one cannot discover advertisements sent only in the other format.

CDP and LLDP frames carry no IP header, so they need no IP configuration. Two switches with wrong management addresses still list each other, and two devices with discovery turned off still pass user traffic. A neighbor entry and a ping answer different questions.

Each entry is built from the neighbor's own advertisement: its name, the port it sent from, its capabilities, its software, and a management address. The advertisement is a list of **type-length-value fields (TLVs)**: each states what the field is, how long it is, and its value. LLDP requires only the chassis ID, port ID and time-to-live TLVs; everything else is optional. A missing management address or software version means the neighbor chose not to send it.

Advertisements travel one hop. A switch or router that runs the protocol reads each advertisement it receives and does not forward it, so the table lists directly connected neighbors and nothing beyond them. Each protocol sends to its own reserved multicast MAC address: `0100.0ccc.cccc` for CDP and `0180.c200.000e` for LLDP. A hub, which runs neither protocol, repeats the frames unseen, so a neighbor entry names the nearest device that speaks the protocol, which is normally the other end of the cable.

## Configure and verify CDP

:::facts
- CDP and LLDP are Layer 2 discovery protocols; a neighbor entry does not prove IP reachability.
- CDP defaults: **enabled**; advertisements every **60 seconds**, holdtime **180 seconds**, version **2**.
- CDP controls: global `cdp run`; interface `cdp enable`. Both levels must permit operation.
- LLDP defaults on Catalyst switches: **disabled**; once enabled, advertisements every **30 seconds**, holdtime **120 seconds**, reinitialization delay **2 seconds**.
- LLDP controls: global `lldp run`; interface `lldp transmit` and `lldp receive` are separate.
- Read a row as **local device/local interface → neighbor identity/neighbor port**.
:::

CDP is Cisco-proprietary and is on by default, globally and on every interface, on Cisco routers and Catalyst switches. Check `show cdp` for the global timers and `show cdp interface` for the interfaces taking part.

Two timers control every entry. The **CDP timer**, 60 seconds, is how often a device sends. The **holdtime**, 180 seconds, travels inside each advertisement and tells the receiver how long to keep the entry if nothing newer arrives. The receiver uses the holdtime the sender advertised, not its own setting.

Follow one entry on SW1. R1's advertisement arrives and SW1 sets R1's entry to 180 seconds, then counts down. Sixty seconds later, at 120, the next advertisement arrives and resets it to 180. With default timers the `Holdtme` column therefore cycles between about 180 and 120. A reading of 155 means R1's last advertisement arrived 25 seconds ago. A reading below 120 means at least one advertisement was missed. If R1's advertisements stopped now, SW1 would keep listing R1 for another 155 seconds and then delete the entry. Three advertisements fit inside one holdtime, so one lost frame never deletes a neighbor. A link-down event or `clear cdp table` removes entries at once.

Use `no cdp run` to disable CDP globally. Use `no cdp enable` under an interface to disable it on that port. The interface command cannot override global disablement. Every command below is a default, written out so you can see where each one lives; on a new Cisco device you type none of them:

```ios SW1
SW1# configure terminal
SW1(config)# cdp run
SW1(config)# cdp timer 60
SW1(config)# cdp holdtime 180
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# cdp enable
SW1(config-if)# end
SW1# show cdp
SW1# show cdp interface
SW1# show cdp neighbors
```

`show cdp` confirms the global settings, and `show cdp interface` repeats them for each port where CDP runs. A port missing from `show cdp interface` has `no cdp enable`.

```output SW1# show cdp
Global CDP information:
        Sending CDP packets every 60 seconds  ← cdp timer
        Sending a holdtime value of 180 seconds  ← cdp holdtime, carried to neighbors
        Sending CDPv2 advertisements is  enabled
```

`cdp timer` and `cdp holdtime` change what this device sends. Keep the holdtime larger than the timer, normally three times it; a holdtime shorter than the timer makes neighbors expire between advertisements and reappear.

CDPv2 carries the sending port's native VLAN and duplex. When they differ from the receiving port's settings, IOS logs `%CDP-4-NATIVE_VLAN_MISMATCH` or `%CDP-4-DUPLEX_MISMATCH`, naming both ports. CDP only reports the mismatch. Fix whichever end differs from the design.

## Configure and verify LLDP

LLDP is the protocol to use when the network mixes vendors, or includes phones, APs and servers that speak it. A device appears only if it runs LLDP; a PC with no LLDP agent never appears, however well it answers ping.

LLDP is off by default on Catalyst switches. `lldp run` turns it on globally, and every interface then transmits and receives unless you turn a direction off. `lldp transmit` allows advertisements out of the selected interface and `lldp receive` allows incoming advertisements to be processed; each has a `no` form. The global commands `lldp timer`, `lldp holdtime` and `lldp reinit` change the 30-second, 120-second and 2-second defaults. The reinitialization delay is how long LLDP waits before it initializes on an interface.

The timers work exactly like CDP's, only faster. SW2 advertises every 30 seconds with a holdtime of 120 seconds, which LLDP carries in its time-to-live (TTL) TLV. SW1 keeps the entry for 120 seconds after each advertisement, so it survives three missed advertisements and disappears within two minutes of the last one. The default holdtime is four times the timer; with CDP it is three times. On the exam, remember the pairs: CDP 60/180, LLDP 30/120.

```output SW1# show lldp
Global LLDP Information:
    Status: ACTIVE  ← lldp run is in effect
    LLDP advertisements are sent every 30 seconds
    LLDP hold time advertised is 120 seconds
    LLDP interface reinitialisation delay is 2 seconds
```

If `show lldp` returns `% LLDP is not enabled`, `lldp run` is missing.

```ios SW1
SW1# configure terminal
SW1(config)# lldp run
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# lldp transmit
SW1(config-if)# lldp receive
SW1(config-if)# end
SW1# show lldp
SW1# show lldp interface gigabitethernet0/1
SW1# show lldp neighbors detail
```

SW1 can learn SW2 only when SW2 transmits toward SW1 and SW1 receives on that link, with LLDP globally operating on both devices. SW1's own transmit setting determines what SW2 can learn. That distinction explains one-way visibility without requiring a broken cable or an IP-routing fault.

```diagram
{ "type": "matrix", "title": "Conditions for SW1 to learn SW2", "rows": ["SW2 transmits", "SW2 does not transmit"], "cols": ["SW1 receives", "SW1 does not receive"], "cells": [["Can refresh entry", "Cannot refresh entry"], ["Cannot refresh entry", "Cannot refresh entry"]], "tones": {"Can refresh entry":"accent", "Cannot refresh entry":"neutral"}, "caption": "Assume LLDP is globally enabled and the link works; existing cached entries can remain temporarily after a direction is disabled." }
```

LLDP identifies the sending device with a **chassis ID** and the sending interface with a **port ID**. A Cisco switch sends a MAC address as its chassis ID and a short interface name such as `Gi0/2` as its port ID. Other vendors send a name, an IP address or an interface number instead, so the optional System Name and Port Description TLVs are often the readable identity.

**LLDP-MED**, Media Endpoint Discovery, extends LLDP for compatible endpoints such as phones. It can communicate network policy, including voice VLAN and QoS parameters, along with power and location information. The phone learns its voice VLAN from the switch this way and then gets its IP address from DHCP as usual. Cisco phones learn the same information from CDP.

## Read local and remote fields correctly

Always note which device ran the command first. In an SW1 table, `Local Intrfce` belongs to SW1; every other column describes the neighbor. Two rows for the same neighbor mean two cables to it, such as the members of an EtherChannel, so record both port pairs.

This is SW1's table in the lab topology:

```output SW1# show cdp neighbors
Capability Codes: R - Router, T - Trans Bridge, B - Source Route Bridge
                  S - Switch, H - Host, I - IGMP, r - Repeater, P - Phone
Device ID   Local Intrfce  Holdtme  Capability  Platform  Port ID
R1          Gig 0/2        155      R           C2911     Gig 0/0  ← SW1 Gi0/2 reaches R1 Gi0/0
SW2         Gig 0/1        162      S I         WS-C2960  Gig 0/2  ← SW1 Gi0/1 reaches SW2 Gi0/2
```

Read each column in turn:

| Column | Whose? | What it tells you |
|---|---|---|
| `Device ID` | Neighbor | Its hostname; with `ip domain-name` set, the name includes the domain, such as `SW2.lab.local` |
| `Local Intrfce` | This device | The local port the advertisement arrived on |
| `Holdtme` | Neighbor's advertisement | Seconds left before the entry expires unless refreshed |
| `Capability` | Neighbor | What the device is, decoded with the legend above the table |
| `Platform` | Neighbor | Its hardware model, such as `C2911` or `WS-C2960` |
| `Port ID` | Neighbor | The neighbor's port that sent the advertisement |

So the first row reads: on SW1's Gi0/2 there is a router called R1, model C2911, whose Gi0/0 faces SW1. It does not mean R1 uses Gi0/2. Check from the other end by logging in to R1: its row for SW1 shows local Gi0/0 and port ID Gi0/2. Write the device name beside every port in your notes so tables from several devices do not get mixed up.

`show lldp neighbors` gives the same picture with slightly different columns:

```output SW1# show lldp neighbors
Capability codes:
    (R) Router, (B) Bridge, (T) Telephone, (C) DOCSIS Cable Device
    (W) WLAN Access Point, (P) Repeater, (S) Station, (O) Other

Device ID           Local Intf     Hold-time  Capability      Port ID
SW2                 Gi0/1          120        B               Gi0/2

Total entries displayed: 1
```

R1 is absent because LLDP runs only on the two switches in this lab. `Device ID` is SW2's advertised System Name, `Local Intf` is SW1's port, and `Port ID` is SW2's sending port. There is no `Platform` column; the model appears only in the detail view. `Hold-time` is the 120-second holdtime SW2 advertised; the live countdown is `Time remaining` in `show lldp neighbors detail`.

Each command needs its own legend. In CDP, `S` means switch and `R` router. In LLDP, `B` (bridge) means a switch and `S` means station, an end host. A phone is `P` in CDP and `T` in LLDP. The letters are what the neighbor advertises about itself.

| Field | Useful conclusion | Conclusion requiring other evidence |
|---|---|---|
| Local interface and remote port ID | Observed connection between protocol speakers | Complete physical cable path through passive or transparent equipment |
| Capability | Advertised device function | Actual routing configuration and forwarding success |
| Management address | An address the neighbor advertises | Address is reachable from your current source |
| Lifetime or time remaining | Entry is retained according to protocol state | Cable and peer are still working now |

## Check and correct network documentation

Validating a diagram is a four-step routine:

1. Run `show cdp neighbors` (or `show lldp neighbors`) on every device and copy each row into one table: local device, local interface, neighbor, neighbor port.
2. Pair the rows. Each cable should appear twice, once from each end, with the ports swapped: SW1 Gi0/1 → SW2 Gi0/2 on SW1 and SW2 Gi0/2 → SW1 Gi0/1 on SW2.
3. Compare each confirmed pair with the diagram.
4. Correct the diagram, and the `description` on both interfaces, from the confirmed pairs.

Suppose the existing drawing says SW1 Gi0/1 connects to R1 Gi0/0, while SW1 Gi0/2 connects to SW2 Gi0/1. SW1's CDP table above disagrees with both links. R1's table shows local Gi0/0 to SW1 Gi0/2, and SW2's shows local Gi0/2 to SW1 Gi0/1. Both pairs match from both ends, so the corrections are SW1 Gi0/2 to R1 Gi0/0 and SW1 Gi0/1 to SW2 Gi0/2.

| Existing drawing | Current SW1 observation | Proposed correction |
|---|---|---|
| SW1 Gi0/1 → R1 Gi0/0 | R1 on local Gi0/2, remote Gi0/0 | Change SW1 end to Gi0/2 |
| SW1 Gi0/2 → SW2 Gi0/1 | SW2 on local Gi0/1, remote Gi0/2 | Correct both switch ends |

If a link appears from only one end, the cable is fine: frames arrive in one direction. The silent side is not sending or the listening side is not receiving, so check `cdp run` and `cdp enable`, or `lldp run`, `lldp transmit` and `lldp receive`, on both devices. If the same Device ID appears on two unrelated ports, two devices may share a hostname; tell them apart by platform, management address or, in LLDP, chassis ID.

Interface descriptions are typed by people and go stale; neighbor tables are rebuilt every minute. When a description disagrees with a fresh two-way neighbor pair, correct the description. One exception: a neighbor's hostname is whatever its administrator configured, so a device you do not manage can advertise any name.

## Choose where discovery should operate

Every advertisement hands your hostname, model, IOS version, management address and native VLAN to whatever is plugged into the port, in clear text and without authentication. Inside your network that is what makes the neighbor tables useful. On a port facing an ISP, a public area or any device you do not manage, it is a free reconnaissance report for an attacker.

So turn discovery off per interface, on the edge, and leave it on inside. If SW1's Fa0/24 faced an ISP's equipment, it would get:

```ios SW1
SW1(config)# interface fastethernet0/24
SW1(config-if)# no cdp enable
SW1(config-if)# no lldp transmit
SW1(config-if)# no lldp receive
```

`no lldp transmit` alone stops your advertisements but still accepts and displays the neighbor's; add `no lldp receive` to stop LLDP on the port completely. Avoid `no cdp run` for one external port: it also wipes the internal neighbor tables you use for documentation.

Leave discovery on toward IP phones. A Cisco phone learns its voice VLAN from CDP, and other phones from LLDP-MED; with discovery off on its port, the phone ends up in the wrong VLAN.

## Verify state, lifetime, and reachability separately

The brief tables identify neighbors; the `detail` forms add everything else each advertisement carried, one block per neighbor. This is SW1's CDP entry for SW2, shortened:

```output SW1# show cdp neighbors detail
-------------------------
Device ID: SW2
Entry address(es):
  IP address: 192.168.12.12  ← SW2's management address (its VLAN 1 SVI)
Platform: cisco WS-C2960-24TT-L,  Capabilities: Switch IGMP
Interface: GigabitEthernet0/1,  Port ID (outgoing port): GigabitEthernet0/2
Holdtime : 162 sec
Version :
Cisco IOS Software, C2960 Software (C2960-LANBASEK9-M), Version 15.0(2)SE4, RELEASE SOFTWARE (fc1)
advertisement version: 2
Native VLAN: 1
Duplex: full
```

Read it top to bottom. `Entry address(es)` is the neighbor's IP address, the one you would SSH to; here it is SW2's SVI, not an address on the cable. `Interface` is SW1's local port and `Port ID (outgoing port)` is SW2's, the same pair as the brief table with full names. `Holdtime` counts down exactly as in the brief table. `Version` gives SW2's exact IOS release, which is how you check software across a network without logging in to each device. `Native VLAN` and `Duplex` describe SW2's port; they are what CDP compares to produce its mismatch messages.

The LLDP detail entry carries the same kind of information under standard TLV names:

```output SW1# show lldp neighbors detail
Chassis id: 0011.2233.4455
Port id: Gi0/2
Port Description: GigabitEthernet0/2
System Name: SW2
System Capabilities: B
Enabled Capabilities: B
Management Addresses:
    IP: 192.168.12.12
Time remaining: 93 seconds  ← countdown from SW2's 120-second holdtime
```

`Chassis id` and `Port id` are SW2's identity and sending port. `System Capabilities` lists what SW2 can do and `Enabled Capabilities` what it has turned on, so a device that can route but has routing off lists `R` only in the first line. `Time remaining` is the live countdown from SW2's 120-second holdtime: 93 seconds left means the last advertisement arrived 27 seconds ago.

None of this proves SW1 can reach 192.168.12.12. If SW2's SVI had the wrong mask or sat in the wrong VLAN, ping would fail while LLDP kept working over the same cable. Fix the addressing; the neighbor entry is not the fault.

After changing a discovery setting, wait for old entries to expire or run `clear cdp table` (or `clear lldp table`) on the device you are checking, then watch the entries return. Clearing affects only the local table: the neighbor's table is untouched, and your entries reappear when each neighbor's next periodic advertisement arrives, within 60 seconds for CDP or 30 for LLDP.

:::trap An advertised address is not a reachability test
A neighbor can advertise a management address even when your device has no route to it. Verify the address, VLAN, routing, and permitted management service separately. A CDP or LLDP entry does not establish that ping or SSH will work.
:::

## Exam focus

- Configure CDP globally and per interface; verify both levels.
- Configure LLDP globally and check transmit and receive directions separately.
- Read local interface, remote port, identity, capability, and management address correctly.
- Recall the defaults: CDP on, 60/180 seconds; LLDP off, 30/120 seconds with a 2-second reinitialization delay.
- Distinguish cached neighbor information from current link state and IP reachability.
- Compare observations from both ends with a documented topology and justify corrections.
- Explain discovery policy on internal, endpoint, and external links.
