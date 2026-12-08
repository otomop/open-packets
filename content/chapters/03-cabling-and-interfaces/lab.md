---
title: Establish a baseline and diagnose Ethernet link faults
environment: mixed
devices: ["2 × Catalyst 2960 (SW1, SW2)", "2 × PC-PT (PC-A, PC-B)", "Paper counter exhibits, optical and cable-test readings"]
minutes: 60
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build one small LAN in Packet Tracer, verify it, and introduce one interface fault at a time. You will compare both ends of the same link, restore service between tests, diagnose faults from supplied interface counters, and finish with supplied fiber and cable-test evidence.

Packet Tracer simulates speed, duplex and shutdown settings, but not error counters, cable defects or optical power. Where the simulator differs from real hardware, the step says so. The counter exercise in Step 7 and the fiber and cabling cases in Step 8 are done on paper. All nine steps are the core and take about 60 minutes; there is no extension. Steps 1–6 and 9 and the Challenge were run in Packet Tracer 9.0.1, and the output quoted is what it printed.

## Topology

Use two **2960** switches, named SW1 and SW2, and two **PC-PT** end devices, named PC-A and PC-B. Start a new file. The interswitch link deliberately uses FastEthernet ports so the 10/100 duplex exercise applies.

```diagram
{"type":"topology","title":"Fig 03.L1 — One LAN with a testable interswitch link","caption":"Both PCs share one subnet; the tests require switching but no router or default gateway.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"10.0.30.11/24","x":1,"y":3},{"id":"S1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"S2","kind":"switch","label":"SW2","x":8,"y":3},{"id":"B","kind":"pc","label":"PC-B","sub":"10.0.30.12/24","x":11,"y":3}],"links":[{"from":"A","to":"S1","toLabel":"Fa0/1","label":"straight-through"},{"from":"S1","to":"S2","fromLabel":"Fa0/24","toLabel":"Fa0/24","label":"crossover"},{"from":"S2","to":"B","fromLabel":"Fa0/1","label":"straight-through"}]}
```

| Device and interface | Connection or address | Cable or mask |
|---|---|---|
| PC-A FastEthernet0 | SW1 FastEthernet0/1 | Copper straight-through |
| SW1 FastEthernet0/24 | SW2 FastEthernet0/24 | Copper crossover |
| SW2 FastEthernet0/1 | PC-B FastEthernet0 | Copper straight-through |
| PC-A | `10.0.30.11` | `255.255.255.0` |
| PC-B | `10.0.30.12` | `255.255.255.0` |

Leave both PCs' default gateway and DNS fields blank. No switch management IP, trunk, VLAN change or route is needed. The switch ports remain in their default VLAN 1. Do not add a second interswitch link.

## Step 1: Cable, name and address the network

Connect the three cables exactly as listed. On each PC, open **Desktop → IP Configuration**, choose **Static**, and enter its address and mask. Packet Tracer fills in `255.0.0.0` when you type a 10.x address; replace it with `255.255.255.0`. Clear any leftover gateway or DNS address if you reused a device.

Open SW1's CLI, press Enter and decline the initial configuration dialog if present. If the prompt already reads `Switch(config)#`, the Config tab entered the first two commands for you when you set the display name; continue from `hostname SW1`. Enter its baseline configuration.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface fastethernet0/1
SW1(config-if)# description PC-A
SW1(config-if)# no shutdown
SW1(config-if)# interface fastethernet0/24
SW1(config-if)# description To-SW2
SW1(config-if)# speed auto
SW1(config-if)# duplex auto
SW1(config-if)# no shutdown
SW1(config-if)# end
```

Configure SW2 separately.

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# interface fastethernet0/1
SW2(config-if)# description PC-B
SW2(config-if)# no shutdown
SW2(config-if)# interface fastethernet0/24
SW2(config-if)# description To-SW1
SW2(config-if)# speed auto
SW2(config-if)# duplex auto
SW2(config-if)# no shutdown
SW2(config-if)# end
```

:::expected
The device prompts and cable endpoints match the diagram. After the switch ports initialize, all three links should be usable. The switch-to-switch link uses a crossover cable because the two ports are alike, and because auto-MDIX needs automatic speed and duplex, which Step 5 turns off. Packet Tracer 9.0.1 does not enforce the cable type between two 2960s: in a test after this lab, a straight-through cable also brought the link up, even with speed and duplex forced. Use the crossover anyway; it is the cable that works on switches without auto-MDIX.
:::

```state
{"status":"Cabled · named · addressed","cabled":true,"addressed":true,"led":true,"focus":["S1","S2"],"chips":[{"node":"S1","text":"SW1#"},{"node":"S2","text":"SW2#"}],"rows":[["Cables","2 straight-through · 1 crossover"],["Fa0/24, both ends","speed auto · duplex auto"],["PC gateway and DNS","Left blank"]]}
```

## Step 2: Record the working baseline

On PC-A's **Desktop → Command Prompt**, enter `ping 10.0.30.12`. Retry once if initial address resolution loses a first request. Repeat the test from PC-B to `10.0.30.11`. Then inspect the interswitch port at both ends.

```ios SW1
SW1# show interfaces status
SW1# show interfaces fastethernet0/24
SW1# show running-config
```

```ios SW2
SW2# show interfaces status
SW2# show interfaces fastethernet0/24
SW2# show running-config
```

Write down each end's administrative state, operational speed, duplex and displayed error counters. Find the FastEthernet0/24 stanza in each running configuration. Default automatic settings may be omitted from that display.

:::expected
Both PCs receive replies on a repeated test. Both interswitch ends should operate at 100 Mbps full duplex. In Packet Tracer 9.0.1 the compact row reads `Fa0/24 To-SW2 connected 1 a-full a-100 10/100BaseTX`; it is on the second screen, so press Space. The detailed output begins `FastEthernet0/24 is up, line protocol is up (connected)` and includes `Full-duplex, 100Mb/s`. If a compact display command is unavailable in your version, use the detailed interface output.

The running configuration shows only the `description` line under FastEthernet0/24: automatic speed and duplex are defaults, so they are not listed. Packet Tracer's counters are fixed sample numbers (`956 packets input`, `0 input errors`, `0 collisions`) that are the same on both switches and do not change during this lab.

Save the working topology as `03-interfaces-baseline.pkt`. Keep your first counter readings; later comparisons need a baseline.
:::

```state
{"status":"Baseline recorded","tone":"ok","focus":["S1","S2"],"flows":[{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.0.30.12"},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings 10.0.30.11"}],"roles":[{"node":"S1","peer":"S2","text":"a-full a-100","tone":"ok"},{"node":"S2","peer":"S1","text":"a-full a-100","tone":"ok"}],"rows":[["PC-A ↔ PC-B","Replies both ways","ok"],["Fa0/24, both ends","100 Mbps full duplex","ok"],["Physical / line protocol","up / up","ok"],["Saved as","03-interfaces-baseline.pkt"]]}
```

## Step 3: Identify an administrative shutdown

Disable **SW1's** interswitch port without touching the cable.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# shutdown
SW1(config-if)# end
SW1# show interfaces fastethernet0/24
```

Inspect the far end separately.

```ios SW2
SW2# show interfaces fastethernet0/24
SW2# show running-config
```

:::expected
SW1 logs `%LINK-5-CHANGED: Interface FastEthernet0/24, changed state to administratively down`, and its detailed output begins `FastEthernet0/24 is administratively down, line protocol is down`. SW2 logs `%LINK-3-UPDOWN: Interface FastEthernet0/24, changed state to down`, and its output begins `FastEthernet0/24 is down, line protocol is down`: it has lost the link but has not been administratively shut down, and its configuration still lacks `shutdown` on this port. In `show interfaces status` the same difference reads `disabled` on SW1 and `notconnect` on SW2. Packet Tracer ends both first lines with `(disabled)`; a real switch ends SW2's with `(notconnect)`. A down state at SW2 therefore does not tell you whether SW1 was disabled, disconnected or powered off. Inspecting both ends resolves that ambiguity. PC-A's ping to PC-B prints `Request timed out.` four times while the port is disabled.
:::

```state
{"status":"SW1 Fa0/24 shut down","tone":"bad","focus":["S1","S2"],"cut":[["S1","S2"]],"flows":[{"path":["A","S1","S2","B"],"label":"PC-A pings PC-B","stop":"S1","stopText":"Port disabled"}],"roles":[{"node":"S1","peer":"S2","text":"admin down","tone":"bad"},{"node":"S2","peer":"S1","text":"down","tone":"bad"}],"rows":[["SW1 Fa0/24","administratively down","bad"],["SW2 Fa0/24","Down, but not shut down"],["PC-A to PC-B","Ping fails","bad"]]}
```

## Step 4: Restore the administratively disabled port

Enable the SW1 port you just identified.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces fastethernet0/24
```

On SW2, run `show interfaces fastethernet0/24`. Repeat the PC-to-PC ping after the links become ready.

:::expected
SW1 logs `%LINK-5-CHANGED: Interface FastEthernet0/24, changed state to up`, both interswitch ports return to an operational state, and repeated pings receive replies. Allow about 30 seconds first: the link lights stay amber while the ports initialize, so wait for green before you ping. The repair targeted the port whose administrative state was wrong. If the test still fails, collect fresh evidence rather than assuming that command acceptance completed the repair.
:::

```state
{"status":"Port restored","tone":"ok","focus":["S1"],"flows":[{"event":["S1","S2"],"wait":1.6,"tags":{"S1":"no shutdown","S2":"Operational"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings PC-B"}],"rows":[["SW1 Fa0/24","no shutdown · operational","ok"],["SW2 Fa0/24","Operational again","ok"],["PC-A to PC-B","Replies again","ok"]]}
```

## Step 5: Introduce a controlled duplex mismatch

This is an isolated lab fault, not a recommended production configuration. Force **SW1** FastEthernet0/24 to 100 Mbps half duplex.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# speed 100
SW1(config-if)# duplex half
SW1(config-if)# end
SW1# show interfaces fastethernet0/24
```

Now force **SW2** FastEthernet0/24 to 100 Mbps full duplex.

```ios SW2
SW2# configure terminal
SW2(config)# interface fastethernet0/24
SW2(config-if)# speed 100
SW2(config-if)# duplex full
SW2(config-if)# end
SW2# show interfaces fastethernet0/24
```

Leave both settings in place while you inspect them. Repeat pings in each direction and compare new counter readings with Step 2. Do not assume a few small ping requests provide enough traffic to expose every performance symptom.

:::expected
The two configurations and operational displays should show matching speed but opposing duplex settings. A real Ethernet link can remain up in this condition. Under traffic, the half-duplex end may accumulate collisions or late collisions, while the other end may see receive errors.

Packet Tracer does not behave like hardware here. In Packet Tracer 9.0.1, SW1's change alone leaves the link up: SW1 shows `half` `100`, and SW2, still automatic, follows it and shows `a-half` `a-100`. The moment SW2 is forced to `duplex full`, both switches log `%LINK-3-UPDOWN: Interface FastEthernet0/24, changed state to down` and both link lights turn red. `show interfaces status` then reads `notconnect` at both ends, with `half` `100` on SW1 and `full` `100` on SW2, and the pings time out. No duplex-mismatch message is logged and the counters do not move. Other versions may keep the link up instead. On real switches the link stays up, and the evidence that identifies the fault is the half/full disagreement between the two ends.

For the counter part of your record, use this supplied example: before a transfer the half-duplex end shows 10 collisions and 0 late collisions; afterward it shows 420 and 180. Increases of 410 and 180 during one transfer are what a duplex mismatch looks like on the half-duplex end.
:::

```state
{"status":"Duplex mismatch","tone":"bad","focus":["S1","S2"],"flows":[{"event":["S1","S2"],"wait":1.6,"tags":{"S1":"Forced half","S2":"Forced full"}}],"roles":[{"node":"S1","peer":"S2","text":"half 100","tone":"warn","from":0},{"node":"S2","peer":"S1","text":"full 100","tone":"warn","from":0}],"rows":[["SW1, real hardware","Collisions and late collisions rise"],["SW2, real hardware","Runts and CRC errors rise"],["Decisive evidence","Half/full disagreement","bad"],["Packet Tracer 9.0.1","Link goes down · pings fail","warn"]]}
```

## Step 6: Restore duplex agreement and test again

Restore automatic settings on each switch, using the block for that device.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# speed auto
SW1(config-if)# duplex auto
SW1(config-if)# end
SW1# show interfaces fastethernet0/24
```

```ios SW2
SW2# configure terminal
SW2(config)# interface fastethernet0/24
SW2(config-if)# speed auto
SW2(config-if)# duplex auto
SW2(config-if)# end
SW2# show interfaces fastethernet0/24
```

:::expected
Both ends return to 100 Mbps full duplex (`a-full` `a-100`) after the link settles, and repeated pings work in both directions once the link lights turn green. In Packet Tracer the link comes back up as soon as SW1 returns to automatic settings, because its automatic end follows SW2's forced end. Restore SW2 as well: the repair is complete only when both configurations are automatic again. Old error totals need not disappear: they are historical counters. Compare new readings over a new test interval. If the display still shows half duplex, inspect the configuration at both physical ends before proceeding.
:::

```state
{"status":"Duplex agrees again","tone":"ok","focus":["S1","S2"],"flows":[{"event":["S1","S2"],"wait":1.6,"tags":{"S1":"Back to auto","S2":"Back to auto"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings PC-B"},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings PC-A"}],"roles":[{"node":"S1","peer":"S2","text":"half 100","tone":"warn","until":0},{"node":"S1","peer":"S2","text":"a-full a-100","tone":"ok","from":0},{"node":"S2","peer":"S1","text":"full 100","tone":"warn","until":0},{"node":"S2","peer":"S1","text":"a-full a-100","tone":"ok","from":0}],"rows":[["Fa0/24, both ends","100 Mbps full duplex","ok"],["Pings","Work in both directions","ok"],["Old error totals","Historical · compare a new interval"]]}
```

## Step 7: Diagnose faults from interface counters

Packet Tracer does not generate error counters, so read these supplied `show interfaces` excerpts from real switches. In each case the counters were cleared with `clear counters` at the start of the interval, so every number is a new increment. For each exhibit, name the counter that matters, the likely cause and the fix before you open the answer.

**Exhibit 1.** A PC's access port after ten minutes of normal use. The PC's end also reports full duplex at 100 Mb/s.

```output SW-X# show interfaces fastethernet0/7
FastEthernet0/7 is up, line protocol is up (connected)
  Full-duplex, 100Mb/s, media type is 10/100BaseTX
     0 runts, 0 giants, 0 throttles
     412 input errors, 412 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 0 interface resets
     0 babbles, 0 late collision, 0 deferred
```

**Exhibit 2.** Both ends of one switch-to-switch link after users report that large transfers crawl. SW-A's `show interfaces status` shows `a-half` for this port; SW-B's shows `full`.

```output SW-A# show interfaces fastethernet0/24
FastEthernet0/24 is up, line protocol is up (connected)
  Half-duplex, 100Mb/s, media type is 10/100BaseTX
     0 runts, 0 giants, 0 throttles
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     143 output errors, 1912 collisions, 0 interface resets
     0 babbles, 143 late collision, 0 deferred
```

```output SW-B# show interfaces fastethernet0/24
FastEthernet0/24 is up, line protocol is up (connected)
  Full-duplex, 100Mb/s, media type is 10/100BaseTX
     96 runts, 0 giants, 0 throttles
     267 input errors, 171 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 0 interface resets
     0 babbles, 0 late collision, 0 deferred
```

**Exhibit 3.** A server uplink during the two-hour nightly backup to the server on this port.

```output SW-X# show interfaces gigabitethernet0/1
GigabitEthernet0/1 is up, line protocol is up (connected)
  Full-duplex, 1000Mb/s, media type is 10/100/1000BaseTX
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 48211
     0 runts, 0 giants, 0 throttles
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 0 interface resets
```

**Exhibit 4.** A storage server's port, after the storage team changed the server's network settings.

```output SW-X# show interfaces gigabitethernet0/2
GigabitEthernet0/2 is up, line protocol is up (connected)
  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec,
  Full-duplex, 1000Mb/s, media type is 10/100/1000BaseTX
     0 runts, 3402 giants, 0 throttles
     3402 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     0 output errors, 0 collisions, 0 interface resets
```

:::solution
**Exhibit 1:** CRC errors with no collisions, and both ends agree on full duplex, so this is not a duplex mismatch. Received frames are arriving damaged: suspect the physical path. Replace the patch cable, then check the wall jack, the run and any nearby source of interference. Clear the counters and test again.

**Exhibit 2:** a duplex mismatch. Collisions and late collisions are on the half-duplex end (SW-A); runts and CRC errors are on the full-duplex end (SW-B). Both run at 100 Mb/s, so speed agrees. SW-B was forced to full duplex while SW-A was left on auto and fell back to half duplex. Set both ends to `speed auto` and `duplex auto` (or force both identically), clear the counters and retest. SW-B's input errors are the sum of its receive errors: 96 runts + 171 CRC = 267.

**Exhibit 3:** nothing physical. The receive counters are clean; only output drops rise. More traffic is aimed at this port during the backup than 1 Gbps can carry, so the output queue fills and frames are discarded. The fix is more capacity or traffic management (QoS, Chapter 28), not a new cable.

**Exhibit 4:** giants: received frames larger than this port's maximum. With no CRC errors the frames are intact, just too big. The server is now sending jumbo frames that this port does not accept. Make the frame size agree at both ends: return the server to standard frames, or enable larger frames on the switch if the design calls for them.
:::

```state
{"status":"Counters diagnosed on paper","roles":[{"node":"S1","peer":"S2","text":"a-full a-100","tone":"ok"},{"node":"S2","peer":"S1","text":"a-full a-100","tone":"ok"}],"rows":[["CRC only, both full","Cable or interference"],["Late collisions · runts and CRC","Duplex mismatch","bad"],["Output drops only","Congestion"],["Giants","Frame-size mismatch"]]}
```

## Step 8: Diagnose supplied physical-layer evidence

These cases are paper exercises. Use the module facts in the lesson and the readings supplied here; do not attempt to generate optical measurements in Packet Tracer.

| Case | Evidence | Decision to make |
|---|---|---|
| A | A 350 m OM3 path with 10GBASE-SR modules at both ends; the documented OM3 limit is 300 m | Is this path within the specified reach? |
| B | Compatible duplex modules are documented, but strand 1 connects Tx to Tx and strand 2 connects Rx to Rx | What connection must be corrected? |
| C | Receive reading −16 dBm; supplied acceptable range −12 through −1 dBm | Is received power within range, and what should be investigated? |
| D | A basic continuity tester passes pins 1–8, but a better tester reports a split pair | Why does the basic result not clear the cable? |
| E | A new 1 Gbps copper run measures 130 m including patch leads | What should be checked before blaming the IP configuration? |
| F | One FastEthernet end is forced to 10/full; its peer is forced to 100/full | Can the physical link operate with these settings? |
| G | Router R1's Gi0/0 connects to switch SW-A, which has four PCs on four ports. R1's Gi0/1 connects to switch SW-B, which has two PCs on two ports and a hub on a third port; the hub has three PCs. Each switch uses one VLAN. | How many collision domains and how many broadcast domains? |
| H | Name each: a small push-and-click duplex fiber connector on an SFP; an eight-pin copper connector; a pluggable 40 Gbps transceiver; a cable from a laptop to a port labeled Console | Which connector, module or cable is each? |

:::expected
A exceeds the supplied OM3 reach; use a design whose fiber and optics support the distance, such as suitable OM4 within the stated SR specification, after verifying the whole installation. B requires Tx at each end to reach Rx at the other. C is below the low limit: inspect the transmitter, path, connectors, polarity and compatibility rather than naming one unproven cause. D has the wrong physical pairing despite pin continuity, which can harm signal performance. E exceeds the normal 100 m channel design limit; verify measurement and redesign the physical path or select suitable fiber. F has a forced-speed mismatch despite matching duplex; coordinate compatible settings at both ends before retesting. You can see F in Packet Tracer: with one end of this lab's interswitch link at `speed 10` and the other at `speed 100`, the link goes down at once and both ends read `notconnect`. Changing an IP address cannot repair it.

G has **9** collision domains: SW-A has five links in use (four PCs and R1), and SW-B has four (two PCs, the hub port and R1); the hub and its three PCs share one medium, so they count once. It has **2** broadcast domains, one per router interface; the switches do not divide them. H: LC, RJ-45, QSFP+, and a rollover console cable, which is not an Ethernet crossover cable even if one end is RJ-45.
:::

```state
{"status":"Paper cases A–H","roles":[{"node":"S1","peer":"S2","text":"a-full a-100","tone":"ok"},{"node":"S2","peer":"S1","text":"a-full a-100","tone":"ok"}],"rows":[["Cases A–H","Decided on paper"],["Case G","9 collision · 2 broadcast domains"],["Optical readings","Supplied, not generated in PT"],["Packet Tracer LAN","Unchanged since Step 6"]]}
```

## Step 9: Preserve the restored baseline

Confirm both interswitch ends still use automatic speed and duplex and that neither is shut down. Repeat PC-A to PC-B and the reverse ping, then save each device separately:

```ios SW1
SW1# copy running-config startup-config
```

Accept the destination with Enter and wait for completion before opening SW2.

```ios SW2
SW2# copy running-config startup-config
```

:::expected
Accept SW2's destination and save the project as `03-interfaces-complete.pkt`. Keep the baseline, fault-state and recovery readings. A useful record names both ends, identifies the changed setting, distinguishes new counter increments from historical totals, and includes a successful retest.
:::

```state
{"status":"Restored baseline saved","tone":"ok","focus":["S1","S2"],"flows":[{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings PC-B"},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings PC-A"}],"roles":[{"node":"S1","peer":"S2","text":"a-full a-100","tone":"ok"},{"node":"S2","peer":"S1","text":"a-full a-100","tone":"ok"}],"chips":[{"node":"S1","text":"SW1#","tone":"ok"},{"node":"S2","text":"SW2#","tone":"ok"}],"rows":[["Fa0/24, both ends","Auto speed and duplex · not shut","ok"],["Pings","Succeed both ways","ok"],["Startup configuration","Saved on SW1 and SW2","ok"],["Project file","03-interfaces-complete.pkt"]]}
```

## Troubleshooting

- **No baseline ping:** verify PC addresses and masks, device power and all three cable endpoints. These PCs are on the same LAN and do not need a gateway.
- **A CLI command is rejected:** verify the prompt and port. Use the 2960 FastEthernet0/24 interfaces for these 10/100 tests, not a fixed-speed fiber interface.
- **A port is up but pings fail:** inspect the other ports in the path and endpoint settings. Local link-up is only one part of reachability.
- **Counters do not change during the mismatch:** record the simulator result. A mismatch is identified by comparing duplex at both ends, not by waiting for a specific synthetic error total.
- **Recovery commands seem ineffective:** inspect both switches' running configurations and detailed interface state. Changing only one end can leave the previous fault in place.
- **A physical optical link remains down after a repair:** recheck compatible module part numbers, supported ports, fiber grade, distance, polarity and measured receive levels. A successful command cannot prove an optical path is healthy.

## Challenge

With the recovery instructions closed, state which observations would justify calling a link repaired: matching operational settings on both ends and successful fresh traffic tests. Then attempt the optional variation below in a separate copy.

On paper first, predict the result of setting SW2 FastEthernet0/24 to `speed 100` and `duplex full` while leaving SW1 automatic. This is the lesson's second-row case, with the same switch names. Which end operates half duplex on a real 10/100 link, and why?

Test this optional variation in a copy of your Packet Tracer file. Compare the two operational displays, document any simulator limitation, then restore both ends to `speed auto` and `duplex auto`. Finish by proving communication works. Do not change the PCs' addresses or cable type during this test.

:::solution
The automatic SW1 end can detect 100 Mbps from the signal but cannot learn the duplex from the nonnegotiating forced end, so it falls back to half duplex and shows `a-half` `a-100`. SW2 remains full duplex. The link can be up despite disagreement. After both ends are restored to automatic settings, they should agree on 100 Mbps full duplex and repeated pings should succeed. Packet Tracer 9.0.1 does not model that fallback. In the run SW1 showed `a-full` `a-100`, SW2 showed `full` `100`, the link stayed up and pings were answered: its automatic end copies the forced end's duplex. The correct written explanation still gives the documented hardware behavior, `a-half` on SW1, and says that the simulation displayed something else.
:::
