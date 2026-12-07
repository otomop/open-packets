---
title: Build data and voice VLANs, identify assignment faults, and verify power requirements
environment: mixed
devices: ["1 × Catalyst 2960-24TT (SW1)", "3 × PC-PT (PC-A, PC-B, PC-C)", "1 × Printer-PT", "1 × Cisco 7960 IP phone with its external power adapter", "optional PoE observation: Catalyst 3560-24PS (SW2)"]
minutes: 50
---
You will split one switch into the lesson's user, printer and voice VLANs, then cause the two faults that catch people out: a VLAN that has been deleted, and a port that is connected but in the wrong VLAN. Build the switching part as a new Packet Tracer project. The PoE budget in Step 9 and the endpoint table in Step 8 are paper exercises. The output quoted in this lab is what the 2960, the 3560 and the PCs print in Packet Tracer 9.0.1; other versions may word it differently. The endpoint table in Step 8 was added in December 2026 and is answered on paper, not in Packet Tracer. There is no router or call server, so traffic between VLANs fails by design and the phone does not register.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

## Topology

```diagram
{"type":"topology","title":"Data and voice access lab","caption":"PC-A connects through the powered phone; PC-A and PC-B use VLAN 10, while PC-C and the printer use VLAN 20.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"192.168.10.11/24","x":1,"y":1},{"id":"PH","kind":"phone","label":"Phone","sub":"External power","x":4,"y":1},{"id":"B","kind":"pc","label":"PC-B","sub":"192.168.10.12/24","x":1,"y":5},{"id":"S","kind":"switch","label":"SW1","sub":"2960-24TT","x":7,"y":3},{"id":"C","kind":"pc","label":"PC-C","sub":"192.168.20.13/24","x":11,"y":1},{"id":"PR","kind":"printer","label":"Printer","sub":"192.168.20.20/24","x":11,"y":5}],"links":[{"from":"A","to":"PH","toLabel":"PC"},{"from":"PH","to":"S","fromLabel":"Switch","toLabel":"Fa0/1"},{"from":"B","to":"S","toLabel":"Fa0/2"},{"from":"S","to":"C","fromLabel":"Fa0/3"},{"from":"S","to":"PR","fromLabel":"Fa0/4"}]}
```

Use copper straight-through cables for every connection. On PC-A, PC-B and PC-C, enter the addresses below under Desktop → IP Configuration. On Printer-PT, use its Config interface/IP settings. Leave gateways and DNS unset for this isolated local-subnet exercise.

| Endpoint | Switch path | Address and mask | Intended VLAN |
|---|---|---|---|
| PC-A Fa0 | Phone PC port → phone Switch port → SW1 Fa0/1 | `192.168.10.11`, `255.255.255.0` | 10 |
| PC-B Fa0 | SW1 Fa0/2 | `192.168.10.12`, `255.255.255.0` | 10 |
| PC-C Fa0 | SW1 Fa0/3 | `192.168.20.13`, `255.255.255.0` | 20 |
| Printer Fa0 | SW1 Fa0/4 | `192.168.20.20`, `255.255.255.0` | 20 |
| Phone | SW1 Fa0/1 | No voice IP service is configured | Voice VLAN 30 |

## Step 1: Build and inspect the physical setup

Place the devices and connect the cables. The 2960-24TT in this lab does not supply PoE. Open the phone's Physical tab. The adapter is listed as `IP_PHONE_POWER_ADAPTER` and pictured at the bottom right of the tab; drag that picture onto the round power socket at the lower left of the phone's back panel. Until you do, the phone's end of each cable shows a red marker in the workspace. A phone without power passes no traffic to PC-A, which looks like a VLAN fault but is not one.

Name the switch through its CLI. A 2960 does not ask the initial-configuration question.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# no ip domain-lookup
SW1(config)# end
SW1# show interfaces status
```

:::expected
Fa0/1–Fa0/4 show as `connected`, all still with `1` in the Vlan column, duplex `a-full` and speed `a-100`; every other port reads `notconnect`. The list pauses at `--More--`; press the space bar for the rest. Wait for the link lights to turn green before testing, which takes about 30 seconds. The phone has power but does not register, because there is no call server.
:::

```state
{"status":"Cabled · SW1 named","led":true,"focus":["S","PH"],"prompt":{"node":"S","text":"SW1#"},"chips":[{"node":"PH","text":"Powered by adapter","tone":"ok"}],"rows":[["Fa0/1–Fa0/4","Physically connected"],["Phone power","External adapter · SW1 has no PoE"],["Voice registration","Not expected","dim"]]}
```

## Step 2: Create the VLANs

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

:::expected
VLANs 10 `USERS`, 20 `PRINTERS` and 30 `VOICE` appear as `active` with no ports listed. Creating a VLAN moves no ports: all four are still on the `default` line of VLAN 1.
:::

```state
{"status":"VLANs 10, 20, 30 created","focus":["S"],"chips":[{"node":"S","text":"VLANs 10, 20, 30 active","tone":"ok"}],"rows":[["VLAN 10 · 20 · 30","USERS · PRINTERS · VOICE"],["Status","Active","ok"],["Host ports","Not yet reassigned","dim"]]}
```

## Step 3: Assign access ports and test local peers

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/1 - 2
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface range fastethernet0/3 - 4
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 20
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
SW1# show vlan brief
```

`interface range`, which you used in the Chapter 07 lab, applies the same commands to several ports at once. Before the first ping, predict the result of PC-A → PC-B, PC-C → printer, and PC-A → PC-C, and say which would need a router.

On PC-A, run `ping 192.168.10.12`. On PC-C, run `ping 192.168.20.20`. Then try `ping 192.168.20.13` from PC-A. Inspect the learned addresses:

```ios SW1
SW1# show mac address-table
SW1# show interfaces fastethernet0/2 switchport
```

:::expected
`show vlan brief` now lists Fa0/1 and Fa0/2 beside USERS and Fa0/3 and Fa0/4 beside PRINTERS. The two same-VLAN pings succeed with four replies and `TTL=128`; repeat one if its first echo times out. The ping from PC-A to PC-C prints `Request timed out.` four times: PC-C is off PC-A's subnet, PC-A has no gateway, and nothing routes between VLAN 10 and VLAN 20. The MAC table shows PC-A on Fa0/1 and PC-B on Fa0/2 in VLAN 10, and PC-C on Fa0/3 and the printer on Fa0/4 in VLAN 20. Packet Tracer ages these entries out within a minute or so, so if a VLAN is missing from the table, repeat its ping and read the table straight away. The switchport output for Fa0/2 reads `Administrative Mode: static access`, `Operational Mode: static access` and `Access Mode VLAN: 10 (USERS)`, and pauses at `--More--`.
:::

```state
{"status":"Access ports assigned","tone":"ok","focus":["S"],"flows":[{"path":["A","PH","S","B"],"back":true,"label":"PC-A pings PC-B","tags":{"S":"VLAN 10 lookup → Fa0/2"}},{"path":["C","S","PR"],"back":true,"with":true,"tone":"alt","label":"PC-C pings the printer","tags":{"S":"VLAN 20 lookup → Fa0/4"}},{"path":["A","PH"],"label":"PC-A pings 192.168.20.13","stop":"A","stopText":"Off subnet · no gateway"}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["PC-A ↔ PC-B","Replies · VLAN 10","ok"],["PC-C ↔ Printer","Replies · VLAN 20","ok"],["PC-A to PC-C","Fails: no router or gateway","dim"],["MACs learned","PC-A, PC-B in 10 · PC-C, printer in 20"]]}
```

## Step 4: Configure the voice VLAN

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# description Phone and PC-A
SW1(config-if)# switchport voice vlan 30
SW1(config-if)# end
SW1# show interfaces fastethernet0/1 switchport
SW1# show vlan brief
```

Repeat PC-A's ping to PC-B. Inspect the phone's displayed network settings if your simulator exposes them.

:::expected
Fa0/1 shows `Access Mode VLAN: 10 (USERS)` and `Voice VLAN: 30`, where Fa0/2 read `Voice VLAN: none`. `show vlan brief` lists Fa0/1 twice, beside USERS and beside VOICE. PC-A still reaches PC-B in VLAN 10. From time to time the MAC address table also lists a second address on Fa0/1, in VLAN 30: that is the phone itself, sending its own frames tagged for the voice VLAN. You have verified the switch side only: with no DHCP or call server, the phone gets no address and places no calls.
:::

```state
{"status":"Voice VLAN 30 on Fa0/1","tone":"ok","focus":["S","PH"],"flows":[{"path":["A","PH","S","B"],"back":true,"label":"PC-A pings PC-B","tags":{"S":"PC-A data stays in VLAN 10"}}],"chips":[{"node":"PH","text":"No voice lease or registration"}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["Fa0/1","Access VLAN 10 · voice VLAN 30","ok"],["PC-A ↔ PC-B","Still VLAN 10","ok"],["Voice call","Not established by this lab","dim"]]}
```

## Step 5: Remove a data VLAN and observe the fault

The lesson said that ports whose VLAN is deleted go inactive and do not return to VLAN 1. Predict which pair of hosts will fail and which will keep working, then delete VLAN 20 and leave its port assignments alone.

```ios SW1
SW1# configure terminal
SW1(config)# no vlan 20
SW1(config)# end
SW1# show vlan brief
SW1# show interfaces fastethernet0/3 switchport
SW1# show interfaces status
```

Repeat PC-C's ping to the printer. Also repeat PC-A's ping to PC-B.

:::expected
VLAN 20 is gone from `show vlan brief`, and Fa0/3 and Fa0/4 are listed under no VLAN at all. The switchport output shows `Access Mode VLAN: 20 (Inactive)`. The links stay up, and `show interfaces status` still lists both ports as `connected` with `20` in the Vlan column, yet PC-C's ping to the printer prints `Request timed out.` four times. PC-A still reaches PC-B in VLAN 10. The hosts' addresses are fine; the fault is the missing VLAN.

A real Catalyst switch lists these two ports in `show interfaces status` as `inactive`, not `connected`, as the lesson's troubleshooting table says. Packet Tracer does not model that status, so here the proof is `Access Mode VLAN: 20 (Inactive)` in the switchport output and the ports' absence from `show vlan brief`. On the exam, expect `inactive`.
:::

```state
{"status":"VLAN 20 deleted","tone":"bad","focus":["S"],"flows":[{"path":["A","PH","S","B"],"back":true,"label":"PC-A pings PC-B"},{"path":["C","S"],"with":true,"tone":"alt","label":"PC-C pings the printer","stop":"S","stopText":"VLAN 20 missing · not forwarded"}],"chips":[{"node":"S","text":"no vlan 20","tone":"bad"}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20 inactive","tone":"bad"},{"node":"S","peer":"PR","text":"VLAN 20 inactive","tone":"bad"}],"rows":[["Fa0/3–Fa0/4","Linked · still assigned VLAN 20"],["PC-C → Printer","Fails","bad"],["PC-A ↔ PC-B","Still works","ok"]]}
```

## Step 6: Restore the deleted VLAN

```ios SW1
SW1# configure terminal
SW1(config)# vlan 20
SW1(config-vlan)# name PRINTERS
SW1(config-vlan)# end
SW1# show vlan brief
SW1# show interfaces fastethernet0/3 switchport
```

Repeat PC-C's ping to the printer and record fresh MAC-table entries.

:::expected
VLAN 20 is active again and Fa0/3 and Fa0/4 reappear under it without any interface command: the ports kept their assignment all along. The switchport output reads `Access Mode VLAN: 20 (PRINTERS)` again. PC-C reaches the printer once the ports are forwarding: a ping sent a few seconds after the VLAN returns can lose its first two echoes.
:::

```state
{"status":"VLAN 20 restored","tone":"ok","focus":["S"],"flows":[{"event":["S"],"wait":1.6,"tags":{"S":"VLAN 20 PRINTERS active again"}},{"path":["C","S","PR"],"back":true,"tone":"alt","label":"PC-C pings the printer","tags":{"S":"VLAN 20 lookup → Fa0/4"}}],"chips":[{"node":"S","text":"no vlan 20","tone":"bad","until":0}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20 inactive","tone":"bad","until":0},{"node":"S","peer":"C","text":"VLAN 20","from":0},{"node":"S","peer":"PR","text":"VLAN 20 inactive","tone":"bad","until":0},{"node":"S","peer":"PR","text":"VLAN 20","from":0}],"rows":[["VLAN 20","Active · PRINTERS","ok"],["Fa0/3–Fa0/4","Existing assignments usable","ok"],["PC-C ↔ Printer","Recovers","ok"]]}
```

## Step 7: Move a port into the wrong VLAN

The second fault is harder to see because nothing is down or inactive. Leave PC-B at `192.168.10.12/24`, but move its port to VLAN 20. Predict whether PC-A can still reach it.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport access vlan 20
SW1(config-if)# end
SW1# show interfaces fastethernet0/2 switchport
```

Try PC-A's ping to PC-B again. Then send a ping from PC-B to PC-A and inspect SW1:

```ios SW1
SW1# show mac address-table interface fastethernet0/2
```

:::expected
The link is up and VLAN 20 is active, and the switchport output reads `Access Mode VLAN: 20 (PRINTERS)`, but both pings print `Request timed out.` four times: PC-B is now in a different broadcast domain from PC-A. `show mac address-table interface fastethernet0/2` prints one entry, PC-B's address with `20` in the Vlan column, which is the evidence that identifies this fault. Read it straight after PC-B's ping, before the entry ages out. `arp -a` on PC-A may still list 192.168.10.12 as `dynamic`, but the switch will not carry a VLAN 10 frame to a VLAN 20 port.
:::

```state
{"status":"PC-B in the wrong VLAN","tone":"bad","focus":["S","B"],"flows":[{"path":["A","PH","S","B"],"label":"PC-A pings PC-B","stop":"S","stopText":"Fa0/2 is now in VLAN 20"},{"path":["B","S","PH","A"],"tone":"alt","label":"PC-B pings PC-A","tags":{"S":"PC-B learned in VLAN 20"},"stop":"S","stopText":"PC-A's Fa0/1 is VLAN 10"}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 20","tone":"bad"},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["Fa0/2","Access VLAN 20 · link up","bad"],["PC-B address","Still 192.168.10.12/24"],["PC-A ↔ PC-B","Fails both ways","bad"],["PC-B MAC","Learned in VLAN 20"]]}
```

## Step 8: Restore membership and verify the endpoint plan

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport access vlan 10
SW1(config-if)# description PC-B user workstation
SW1(config-if)# end
SW1# show interfaces fastethernet0/2 switchport
SW1# show vlan brief
```

Repeat both same-VLAN tests. In your notes, list each endpoint's physical port, data VLAN, optional voice VLAN, address and power source. Explain why this setup needs neither a trunk nor an LACP bundle.

:::expected
Both same-VLAN pairs work again; PC-A's first echo to PC-B may time out just after the port moves back. Fa0/1 has data VLAN 10 and voice VLAN 30, Fa0/2 has data VLAN 10, and Fa0/3–Fa0/4 have data VLAN 20. No trunk is needed because no link carries more than one data VLAN to another switch, and no LACP bundle is needed because every endpoint has a single cable.
:::

Now extend the plan on paper to endpoints this lab does not contain. For each row, choose access port, access port with voice VLAN, trunk, or LACP bundle; name the VLAN or VLANs; and say whether the port must supply PoE.

| Endpoint | What it puts on the wire |
|---|---|
| Ceiling camera | One untagged network, VLAN 40; no local power socket |
| AP in a controller design | Its own management untagged in VLAN 50; tunnels all client traffic to the WLC; powered from the switch |
| AP switching clients locally | Management untagged in VLAN 100; staff clients tagged 110; guests tagged 120; powered from the switch |
| Virtualization host | Its virtual switch tags VLANs 10, 20 and 30 onto one uplink |
| Storage appliance | Two NICs configured as one LACP team, one VLAN 20 |

:::solution
- **Ceiling camera:** access port in VLAN 40, with PoE. One untagged network means access mode.
- **AP in a controller design:** access port in VLAN 50, with PoE. The client VLANs travel inside the tunnel, so the wire carries one untagged network.
- **AP switching clients locally:** trunk with native VLAN 100 and allowed VLANs 100, 110 and 120, with PoE. Several VLANs on one link need a trunk (Chapter 10).
- **Virtualization host:** trunk allowing 10, 20 and 30, no PoE. The number of SSIDs or VMs does not decide; whether the frames arrive tagged does.
- **Storage appliance:** an LACP port channel on two switch ports, both in access VLAN 20 (Chapter 13). Two separate access ports would not match an LACP team.
:::

```state
{"status":"Endpoint plan verified","tone":"ok","focus":["S"],"flows":[{"event":["S"],"wait":1.6,"tags":{"S":"Fa0/2 back in access VLAN 10"}},{"path":["A","PH","S","B"],"back":true,"label":"PC-A pings PC-B","tags":{"S":"VLAN 10 lookup → Fa0/2"}},{"path":["C","S","PR"],"back":true,"with":true,"tone":"alt","label":"PC-C pings the printer","tags":{"S":"VLAN 20 lookup → Fa0/4"}}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 20","tone":"bad","until":0},{"node":"S","peer":"B","text":"VLAN 10","from":0},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["Fa0/1","Data 10 · voice 30","ok"],["Fa0/2","Data 10","ok"],["Fa0/3–Fa0/4","Data 20","ok"],["Both local pairs","Recover","ok"]]}
```

## Step 9: Interpret a PoE allocation problem

Use this supplied evidence as a paper exercise. A PoE+ switch has a usable allocation budget of 370 W. Ten phones each reserve 6.3 W; ten APs each require 30 W of PSE allocation. A further AP requests 30 W. All cables, per-port limits and device compatibility have already been checked.

Predict the remaining budget before the additional request, whether the request fits, and a suitable correction that does not underpower an existing device.

SW1 cannot show you a PoE budget: the 2960-24TT has no PoE, so Packet Tracer rejects `power inline auto` and `show power inline` on it with `% Invalid input detected at '^' marker.` To see real PoE reporting, you may add a Catalyst 3560-24PS as SW2 in a separate lab segment. It asks the initial-configuration question when it starts; answer `no`. Then inspect:

```ios SW2
SW2> enable
SW2# show power inline
```

Its first line reads `Available:370.0(w)  Used:0.0(w)  Remaining:370.0(w)`. The table below lists every port with Admin `auto`, Oper `off`, 0.0 watts and a Max of `15.4`: nothing is attached, so nothing is drawn. Its per-port figures will not match the paper example.

:::solution
Phones reserve 63 W and the ten APs reserve 300 W, leaving `370 − 63 − 300 = 7 W`. The additional 30 W allocation does not fit. The fix is to connect the new AP to another PoE switch with enough budget, or to add power-supply capacity to this one. Capping the port at 7 W would make the numbers fit and leave the AP underpowered.
:::

```state
{"status":"PoE budget on paper","chips":[{"node":"S","text":"No PoE"}],"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["Usable budget","370 W"],["Reserved","10 phones × 6.3 W · 10 APs × 30 W"],["New request","One more AP · 30 W"],["This lab's SW1","No PoE · phone on its adapter","dim"]]}
```

## Step 10: Save the corrected setup

```ios SW1
SW1# copy running-config startup-config
```

Press Enter at the destination prompt and wait for SW1# to return. Then inspect the saved configuration and the separate VLAN database:

```ios SW1
SW1# show startup-config
SW1# show vlan brief
```

Save the project as `09-data-voice-vlans.pkt`.

:::expected
The startup configuration holds the port assignments but no `vlan` commands: under each interface you see `switchport access vlan 10` or `20` and `switchport mode access`, with `switchport voice vlan 30` on Fa0/1. The VLANs themselves are in `vlan.dat`, which is why you check them with `show vlan brief`. The output pauses at `--More--`; Packet Tracer does not accept a `| include` filter after `show startup-config`, so page through it. VLANs 10, 20 and 30 are active and neither fault remains.
:::

Before the challenge, check that you can explain each of these from what you saw:

| Step | What you should be able to explain |
|---|---|
| 3 | Why two pings worked and the ping between VLANs failed |
| 4 | How one access port carries a data VLAN and a voice VLAN |
| 5 and 6 | What a deleted VLAN does to its ports, and what restores them |
| 7 and 8 | How the MAC table exposed a port in the wrong VLAN, and which port type each endpoint in the table needs |
| 9 | Why spare ports do not mean spare power |

```state
{"status":"Corrected setup saved","tone":"ok","focus":["S"],"prompt":{"node":"S","text":"SW1#"},"roles":[{"node":"S","peer":"PH","text":"VLAN 10 · voice 30"},{"node":"S","peer":"B","text":"VLAN 10"},{"node":"S","peer":"C","text":"VLAN 20"},{"node":"S","peer":"PR","text":"VLAN 20"}],"rows":[["VLANs","10, 20, 30 active","ok"],["Deliberate faults","None remain","ok"],["Saved","startup-config · 09-data-voice-vlans.pkt","ok"]]}
```

## Troubleshooting

- **Phone and attached PC both lack a working link:** check the phone's external power and both Ethernet cables first.
- **Connected port, inactive VLAN:** compare the access VLAN with the VLAN database. Restore the intended VLAN before changing IP settings.
- **Active VLAN, but a moved PC cannot reach its peers:** compare documented membership, switchport output and freshly learned source MAC addresses.
- **PC data works through the phone:** this establishes the data path, not phone registration or voice addressing.
- **Different VLANs cannot communicate here:** expected; no Layer 3 forwarding path was configured.
- **PoE command rejected:** check the model. The 2960-24TT has no PoE and rejects `power inline` and `show power inline`; a 3560-24PS or 3650-24PS supplies PoE.
- **Power denied:** inspect the actual administrative setting, device requirement, per-port capability and remaining shared allocation before choosing a correction.

## Challenge

Add PC-D on SW1 Fa0/5 with `192.168.20.25/24`, no gateway, and a straight-through cable. Configure only the settings needed for it to reach PC-C and the printer. Predict whether it can reach PC-A. Then explain on paper what would happen if only PC-D's switchport changed to VLAN 10 while its address stayed unchanged. Write the configuration and predictions before opening the solution; the added endpoint must also leave both original local tests working.

:::solution
Under `interface fastethernet0/5`, enter `switchport mode access` and `switchport access vlan 20`. `show vlan brief` lists Fa0/3, Fa0/4 and Fa0/5 beside PRINTERS. Give the new port about 30 seconds to start forwarding. PC-D reaches PC-C and the printer; its ping to 192.168.10.11 prints `Request timed out.`, because nothing routes between the VLANs. If only its port moved to VLAN 10, PC-D would share a broadcast domain with PC-A and PC-B but still hold a `192.168.20.0/24` address, so it could reach nobody: its VLAN 20 peers are in another VLAN, and its VLAN 10 neighbors are in another subnet. You can try it: with Fa0/5 in VLAN 10, PC-D's pings to 192.168.20.13 and to 192.168.10.11 both time out. Put the port back in VLAN 20 afterward.
:::
