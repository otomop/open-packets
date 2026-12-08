---
title: Build, fault, and restore Layer 2 and Layer 3 LACP bundles
environment: packet-tracer
devices: ["2 × Catalyst 2960-24TT (SW1, SW2)", "2 × PC-PT (PC-A, PC-B)", "2 × Catalyst 3560-24PS (D1, D2), for the separate Layer 3 topology in Step 5"]
minutes: 55
---
The core lab, Steps 1–5, takes about 55 minutes: you build a two-member Layer 2 LACP trunk, verify each member, diagnose and repair a suspended member, save, and then build a routed Layer 3 port channel in a second file. The optional extension, Steps 6–10, adds about 35 minutes: you fail one member and restore it, create and repair a static/LACP mismatch, and diagnose a passive/passive pairing on paper.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

## Topology

```diagram
{"type":"topology","title":"Layer 2 LACP lab","caption":"Two FastEthernet links form Po1; both PCs use access VLAN 10.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"10.13.10.11/24","x":1,"y":3},{"id":"S1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"S2","kind":"switch","label":"SW2","x":8,"y":3},{"id":"B","kind":"pc","label":"PC-B","sub":"10.13.10.12/24","x":11,"y":3}],"links":[{"from":"A","to":"S1","toLabel":"Fa0/1"},{"from":"S1","to":"S2","label":"Po1: Fa0/23 + Fa0/24","accent":true},{"from":"S2","to":"B","fromLabel":"Fa0/1"}]}
```

| Device and port | Connected device and port | Cable | Purpose |
|---|---|---|---|
| PC-A FastEthernet0 | SW1 Fa0/1 | Copper straight-through | VLAN 10 endpoint |
| PC-B FastEthernet0 | SW2 Fa0/1 | Copper straight-through | VLAN 10 endpoint |
| SW1 Fa0/23 | SW2 Fa0/23 | Copper crossover | First Po1 member |
| SW1 Fa0/24 | SW2 Fa0/24 | Copper crossover | Second Po1 member |
| D1 Fa0/1 | D2 Fa0/1 | Copper crossover | Step 5: separate Layer 3 topology, first member |
| D1 Fa0/2 | D2 Fa0/2 | Copper crossover | Step 5: separate Layer 3 topology, second member |

Use the named models so that these interfaces exist. Auto-connect is acceptable if you inspect the chosen ports afterward. Do not substitute 3650 interface names into the 3560 instructions. Begin with new, empty devices. All physical members in this lab are FastEthernet: each is 100 Mbps, not 1 Gbps.

| Interface | IPv4 address | Mask | Gateway |
|---|---|---|---|
| PC-A FastEthernet0 | 10.13.10.11 | 255.255.255.0 | Leave blank |
| PC-B FastEthernet0 | 10.13.10.12 | 255.255.255.0 | Leave blank |
| D1 Port-channel1, Step 5 file | 10.13.12.1 | 255.255.255.252 | Not applicable |
| D2 Port-channel1, Step 5 file | 10.13.12.2 | 255.255.255.252 | Not applicable |

The PCs share a subnet, so this exercise needs no default gateway. The Layer 2 trunk carries VLAN 10 and uses VLAN 99 as its native VLAN. The Layer 3 bundle carries an IP subnet directly and has no trunk or native VLAN configuration.

## Step 1: Prepare the switches before connecting both uplinks

Place SW1, SW2, and the PCs. Connect the PC cables now; leave the two switch-to-switch cables disconnected until the selected members have been shut down below. This avoids creating temporary independent parallel links during configuration. Configure each device from its console; a 2960 does not ask the initial-configuration question. Typing `vlan 99` at the `(config-vlan)#` prompt moves you straight to VLAN 99.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# no ip domain-lookup
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# vlan 99
SW1(config-vlan)# name NATIVE
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# no shutdown
SW1(config-if)# interface range fastethernet0/23 - 24
SW1(config-if-range)# shutdown
SW1(config-if-range)# end
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# no ip domain-lookup
SW2(config)# vlan 10
SW2(config-vlan)# name USERS
SW2(config-vlan)# vlan 99
SW2(config-vlan)# name NATIVE
SW2(config-vlan)# exit
SW2(config)# interface fastethernet0/1
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 10
SW2(config-if)# no shutdown
SW2(config-if)# interface range fastethernet0/23 - 24
SW2(config-if-range)# shutdown
SW2(config-if-range)# end
```

Connect the two crossover uplinks exactly as the port table specifies. On each PC, use Desktop → IP Configuration and enter its address and mask. Leave gateway and DNS blank.

:::expected
Both VLANs exist on each switch. The PC ports belong to VLAN 10. Both uplink members remain administratively down, so the PCs cannot yet communicate across the switches: a ping from PC-B to `10.13.10.11` prints `Request timed out.` four times.
:::

```state
{"status":"Uplinks shut","cut":[["S1","S2"]],"wake":["A","B"],"focus":["S1","S2"],"chips":[{"node":"S1","text":"Fa0/23-24 shut"},{"node":"S2","text":"Fa0/23-24 shut"}],"rows":[["VLANs, each switch","10 USERS · 99 NATIVE"],["PC ports","Fa0/1 · access VLAN 10"],["Uplink members","Administratively down"],["PC-A to PC-B","Not yet across the switches","dim"]]}
```

## Step 2: Configure LACP on both ends, then enable the links

Complete both configuration blocks before enabling any uplink. The 2960 uses 802.1Q; do not add a trunk encapsulation selection command that this model does not require.

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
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

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# switchport mode trunk
SW2(config-if-range)# switchport trunk native vlan 99
SW2(config-if-range)# switchport trunk allowed vlan 10,99
SW2(config-if-range)# channel-group 1 mode active
SW2(config-if-range)# exit
SW2(config)# interface port-channel 1
SW2(config-if)# switchport mode trunk
SW2(config-if)# switchport trunk native vlan 99
SW2(config-if)# switchport trunk allowed vlan 10,99
SW2(config-if)# end
```

`channel-group` prints `Creating a port-channel interface Port-channel 1`. In Packet Tracer it also prints `%EC-5-L3DONTBNDL2: Fa0/23 suspended: LACP currently not enabled on the remote port.` for each member, which is expected while the links are still shut. `show etherchannel summary` now reads `Po1(SD)` with `Fa0/23(D) Fa0/24(D)`.

Do not type `no shutdown` on Po1. On a port-channel interface, `shutdown` and `no shutdown` are applied to every member, so that one command would enable both uplinks before the other switch is ready.

Now enable the members on both devices.

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# no shutdown
SW2(config-if-range)# end
```

:::expected
After link initialization, negotiation, and any STP transition, both physical links should join Po1. SW1 first logs its two members `changed state to down`, because SW2's ends are still shut. Once SW2 is enabled, both switches log Fa0/23, Fa0/24 and Port-channel1 `changed state to up`. In Packet Tracer the bundle forms within a few seconds, and spanning tree then needs about 30 seconds before Po1 forwards. Verify the state in the next step instead of assuming a fixed waiting period.
:::

```state
{"status":"LACP active, both ends","focus":["S1","S2"],"flows":[{"event":["S1","S2"],"wait":1.2,"tags":{"S1":"Fa0/23-24 active · no shutdown","S2":"Fa0/23-24 active · no shutdown"}}],"chips":[{"node":"S1","text":"Po1 trunk · native 99"},{"node":"S2","text":"Po1 trunk · native 99"}],"rows":[["Members","Fa0/23-24 · channel-group 1 active"],["Po1 trunk","Native 99 · allowed 10,99"],["Bundle state","Verify in step 3","dim"]]}
```

## Step 3: Prove the logical link and both members work

Before collecting output, predict the logical type, number of bundled members, allowed VLANs, and PC reachability. Keep those as four separate acceptance checks; one reassuring flag cannot answer all four.

```ios SW1
SW1# show etherchannel summary
SW1# show etherchannel port-channel
SW1# show interfaces trunk
SW1# show spanning-tree vlan 10
```

```ios SW2
SW2# show etherchannel summary
SW2# show etherchannel port-channel
SW2# show interfaces trunk
SW2# show spanning-tree vlan 10
```

`show spanning-tree vlan 10` is explained in chapter 14. For now, look only at its interface list: it should name Po1, not Fa0/23 and Fa0/24, which shows that spanning tree sees the bundle as one link. On real IOS you would also run `show lacp neighbor` to see each partner's LACP details; Packet Tracer does not have it, so the protocol and member flags in `show etherchannel summary` and `show etherchannel port-channel` are your LACP evidence.

On PC-A open Desktop → Command Prompt and run `ping 10.13.10.12`; on PC-B run `ping 10.13.10.11`. Repeat after address resolution if the first attempt loses a packet. This tests reachability, not aggregate throughput.

:::expected
A healthy summary is `Po1(SU) LACP Fa0/23(P) Fa0/24(P)`. `show etherchannel port-channel` adds `Protocol = LACP`, `Number of ports = 2` and both members with EC state `Active`. `show interfaces trunk` lists Po1, not the members: a trunk with native VLAN 99 and allowed VLANs 10,99. Its last section, the VLANs in spanning tree forwarding state, reads `none` until spanning tree finishes and `10,99` afterwards. STP represents the bundle as Po1, with cost 12 for two 100-Mbps members against 19 for the PC port; in this isolated two-switch topology it forwards VLAN 10 after convergence. Both PC pings succeed. Two 100-Mbps members provide up to 200 Mbps aggregate capacity per direction across suitably distributed traffic, but this ping does not measure it.
:::

```state
{"status":"Po1 up, two members","tone":"ok","focus":["S1","S2"],"flows":[{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12","tags":{"S1":"Po1 forwards VLAN 10 · tagged","S2":"Untagged out Fa0/1 · VLAN 10"}},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings 10.13.10.11"}],"chips":[{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok"},{"node":"S2","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok"}],"rows":[["Logical type","Po1(SU) · Layer 2, in use","ok"],["Bundled members","Fa0/23(P) Fa0/24(P)","ok"],["Po1 trunk","Native 99 · allowed 10,99","ok"],["PC pings","Both succeed · not a throughput test","ok"]]}
```

## Step 4: Diagnose a suspended member

Someone tidies the trunk on SW1 and changes the allowed list on one member only, Fa0/24, instead of on Po1. Predict Po1's flags, Fa0/24's flag, and whether PC-A can still reach PC-B.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# switchport trunk allowed vlan 10
SW1(config-if)# end
SW1# show etherchannel summary
SW1# show running-config
```

```ios SW2
SW2# show etherchannel summary
```

Repeat PC-A's ping to PC-B.

:::expected
SW1 logs `%EC-5-CANNOT_BUNDLE2: Fa0/24 is not compatible with Fa0/23 and will be suspended (vlan mask is different)`. The message names the odd port, the port it was compared with, and the reason. The summary reads `Po1(SU)` with `Fa0/23(P) Fa0/24(s)`: lowercase `s`, suspended, because Fa0/24's settings no longer match the bundle. A second log line reports the line protocol on FastEthernet0/24 going down. SW2's Fa0/24 has lost its bundling partner, so it does not show `(P)` either: SW2's summary reads `Fa0/23(P) Fa0/24(I)`. The ping succeeds through Fa0/23, four replies out of four. Po1 is in use on half its capacity, and only the member flags show it.

Compare this with the uppercase `S` in `Po1(SU)`, which means Layer 2, and with `I`, stand-alone, which SW2 shows because its partner port has stopped negotiating. `s` points to a settings mismatch on the switch that prints it, so compare the members' configurations there. In SW1's running configuration, Fa0/23 reads `switchport trunk allowed vlan 10,99` and Fa0/24 reads `switchport trunk allowed vlan 10`.

Fix the member that was changed, so that its list matches Po1 again:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# switchport trunk allowed vlan 10,99
SW1(config-if)# end
SW1# show etherchannel summary
```

The line protocol on Fa0/24 comes back up, and within about ten seconds both ends again show `Po1(SU)` with `Fa0/23(P) Fa0/24(P)`. The port does not need `shutdown` and `no shutdown`. Wait about 30 seconds for spanning tree, then repeat the ping.

Cisco documents that a change made on the port-channel interface applies to every physical port assigned to it, so on a real switch you can also repair this from `interface port-channel 1`. Packet Tracer 9.0.1 does not push the command to a suspended member: after `switchport trunk allowed vlan 10,99` on Po1, Fa0/24 still read `switchport trunk allowed vlan 10` and stayed `(s)`. Make later trunk changes on `interface port-channel 1`, not on a member, so the members never differ in the first place.
:::

Save each switch with `copy running-config startup-config`, completing one device's prompt before starting the other, and save the Packet Tracer file as `13-lacp-l2-working.pkt`. Step 5 uses a separate file.

```state
{"status":"Fa0/24 suspended, then rejoined","tone":"ok","focus":["S1"],"flows":[{"event":["S1"],"wait":1.2,"tags":{"S1":"Fa0/24 allowed 10 only · suspended"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12","tags":{"S1":"Po1 through Fa0/23 only"}},{"event":["S1"],"wait":1.2,"tags":{"S1":"Fa0/24's list matches Po1 again · it rejoins"}}],"chips":[{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(s)","tone":"bad","until":2},{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","from":2}],"rows":[["Fa0/24 alone changed","CANNOT_BUNDLE2 · (s)","bad"],["Ping","Still works · half capacity","warn"],["Fix","Fa0/24's list matched to Po1","ok"],["Saved","13-lacp-l2-working.pkt","ok"]]}
```

## Step 5: Build and verify a routed port channel in a separate file

Create `13-lacp-l3.pkt` with two new Catalyst 3560-24PS switches. Connect Fa0/1 to Fa0/1 and Fa0/2 to Fa0/2 with crossover cables only after the member shutdown commands have been entered. Each 3560 asks the initial-configuration question when it starts; answer `no`. The following blocks keep the members shut throughout configuration. Make the members routed and add them to the group first, then address the logical interface. Addresses belong to Po1, not to Fa0/1 or Fa0/2.

```diagram
{"type":"topology","title":"Layer 3 LACP lab","caption":"In a separate file, crossover cables join D1 Fa0/1 to D2 Fa0/1 and Fa0/2 to Fa0/2; each address belongs to Po1.","nodes":[{"id":"D1","kind":"l3switch","label":"D1","sub":"Po1 10.13.12.1/30","x":3,"y":3},{"id":"D2","kind":"l3switch","label":"D2","sub":"Po1 10.13.12.2/30","x":9,"y":3}],"links":[{"from":"D1","to":"D2","label":"First Po1 member","fromLabel":"Fa0/1","toLabel":"Fa0/1","accent":true},{"from":"D1","to":"D2","label":"Second Po1 member","fromLabel":"Fa0/2","toLabel":"Fa0/2","accent":true}]}
```

```ios D1
Switch> enable
Switch# configure terminal
Switch(config)# hostname D1
D1(config)# ip routing
D1(config)# interface range fastethernet0/1 - 2
D1(config-if-range)# shutdown
D1(config-if-range)# no switchport
D1(config-if-range)# no ip address
D1(config-if-range)# channel-group 1 mode active
D1(config-if-range)# exit
D1(config)# interface port-channel 1
D1(config-if)# ip address 10.13.12.1 255.255.255.252
D1(config-if)# end
```

```ios D2
Switch> enable
Switch# configure terminal
Switch(config)# hostname D2
D2(config)# ip routing
D2(config)# interface range fastethernet0/1 - 2
D2(config-if-range)# shutdown
D2(config-if-range)# no switchport
D2(config-if-range)# no ip address
D2(config-if-range)# channel-group 1 mode active
D2(config-if-range)# exit
D2(config)# interface port-channel 1
D2(config-if)# ip address 10.13.12.2 255.255.255.252
D2(config-if)# end
```

`channel-group` on routed members prints "Creating a port-channel interface Port-channel 1", and Po1 is already routed, so it takes the address directly. Packet Tracer rejects `no switchport` typed on Po1 at that point. On real IOS you may instead create Po1 first and make it routed with `no switchport`; either way, Po1 and every member must be routed. As in Step 2, leave `no shutdown` off Po1, because it would enable both members at once. `show etherchannel summary` now reads `Po1(RD)` with `Fa0/1(D) Fa0/2(D)`.

Connect the links and enable both member pairs.

```ios D1
D1# configure terminal
D1(config)# interface range fastethernet0/1 - 2
D1(config-if-range)# no shutdown
D1(config-if-range)# end
```

```ios D2
D2# configure terminal
D2(config)# interface range fastethernet0/1 - 2
D2(config-if-range)# no shutdown
D2(config-if-range)# end
```

While the links come up, Packet Tracer prints several lines such as `%EC-5-CANNOT_BUNDLE2: Fa0/1 is not compatible with Fa0/2 and will be suspended (duplex of Fa0/1 is full, Fa0/2 is half)`. One link has finished negotiating before the other. When both are up, the summary shows both members `(P)`.

After both ends are enabled, predict the subnet route and location of the IP addresses, then verify each side separately:

```ios D1
D1# show etherchannel summary
D1# show ip interface brief
D1# show ip route
D1# ping 10.13.12.2
```

```ios D2
D2# show etherchannel summary
D2# show ip interface brief
D2# show ip route
D2# ping 10.13.12.1
```

Repeat the pings after any needed address resolution. Name the interface that owns each address, the connected prefix, the two bundled members, and why no extra route is needed to ping the peer.

:::expected
A summary is `Po1(RU) LACP Fa0/1(P) Fa0/2(P)`: routed and in use, with two bundled members. Po1 owns `.1/30` or `.2/30`; the physical members have no IP addresses. `show ip interface brief` lists Port-channel1 with its address and `up up`, and Fa0/1 and Fa0/2 as `unassigned`. The connected route is `10.13.12.0/30` through Port-channel1. Packet Tracer's 3560 runs IOS 12.2 and prints it as `C 10.13.12.0 is directly connected, Port-channel1`, without the `L` host route that newer IOS adds. Each peer address responds to ping; the first attempt may print `.!!!!` while ARP resolves. No routing protocol or static route is required to reach the directly connected peer. Only after those checks pass, save D1 and D2 with `copy running-config startup-config`, completing each destination prompt separately, and save the second project.

This completes the core lab. Steps 6–10 are the optional extension and return to the Layer 2 file.
:::

```state
{"topology":2,"status":"Routed Po1 up · peers reply","tone":"ok","focus":["D1","D2"],"flows":[{"event":["D1","D2"],"wait":1.2,"tags":{"D1":"Fa0/1-2 active · no shutdown","D2":"Fa0/1-2 active · no shutdown"}}],"chips":[{"node":"D1","text":"Po1(RU) · Fa0/1(P) Fa0/2(P)","tone":"ok","from":0},{"node":"D2","text":"Po1(RU) · Fa0/1(P) Fa0/2(P)","tone":"ok","from":0}],"rows":[["Po1","Routed, in use · Fa0/1(P) Fa0/2(P)","ok"],["IP addresses","On Po1 only · members have none","ok"],["Connected route","10.13.12.0/30 via Port-channel1","ok"],["Peer pings","Both reply · no routing protocol needed","ok"],["Saved","D1 and D2 startup · 13-lacp-l3.pkt","ok"]]}
```

## Step 6: Extension: Fail one member and inspect the remaining capacity

Reopen `13-lacp-l2-working.pkt` from Step 4. Predict whether the bundle can remain in use, how many members should participate, and the remaining aggregate capacity. Then shut one member on SW1. Stop here and observe before doing the recovery step.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/23
SW1(config-if)# shutdown
SW1(config-if)# end
SW1# show etherchannel summary
```

```ios SW2
SW2# show etherchannel summary
```

Repeat the PC-A ping to PC-B. Inspect whether Fa0/24 remains bundled on both ends.

:::expected
With this lab's default configuration and no extra minimum-links policy, Po1 should remain in use through Fa0/24. Fa0/23 is no longer a forwarding member: both switches show `Po1(SU)` with `Fa0/23(D) Fa0/24(P)`. SW1's port is administratively down and SW2's has lost its link, and the summary flags both `D`. Aggregate link capacity has fallen from two 100-Mbps members to one. A brief interruption may occur, but no particular number of lost packets is guaranteed. Successful ping does not mean the missing member is healthy.
:::

```state
{"status":"Fa0/23 shut · Po1 up","tone":"warn","focus":["S1"],"flows":[{"event":["S1","S2"],"wait":1.2,"tags":{"S1":"Fa0/23 shut · Po1 stays in use","S2":"Po1 continues on Fa0/24"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12","tags":{"S1":"Out Po1 on Fa0/24 · VLAN 10"}}],"chips":[{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","until":0},{"node":"S1","text":"Po1 in use · Fa0/24 only","tone":"warn","from":0},{"node":"S2","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","until":0},{"node":"S2","text":"Po1 in use · Fa0/24 only","tone":"warn","from":0}],"rows":[["Po1","Still in use through Fa0/24"],["Fa0/23","No longer a forwarding member","warn"],["Capacity","One 100-Mbps member, not two","warn"],["PC-A to PC-B","Ping works · member still missing"]]}
```

## Step 7: Extension: Restore the failed member

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/23
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show etherchannel summary
```

```ios SW2
SW2# show etherchannel summary
```

First verify both members are bundled on both switches and repeat both PC pings. Then run `copy running-config startup-config` on SW1, complete its destination prompt, and wait for completion. Do the same on SW2 in its own CLI window. Save a Packet Tracer checkpoint as `13-lacp-l2-working.pkt`.

:::expected
Both members return to `(P)` and Po1 remains in use on both switches. PC-A and PC-B communicate. Keep this checkpoint before changing negotiation modes in Step 8.
:::

```state
{"status":"Both members back","tone":"ok","focus":["S1"],"flows":[{"event":["S1","S2"],"wait":1.2,"tags":{"S1":"Fa0/23 no shutdown · rejoins Po1","S2":"Fa0/23 bundled again"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12"},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings 10.13.10.11"}],"chips":[{"node":"S1","text":"Po1 in use · Fa0/24 only","tone":"warn","until":0},{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","from":0},{"node":"S2","text":"Po1 in use · Fa0/24 only","tone":"warn","until":0},{"node":"S2","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","from":0}],"rows":[["Members, both ends","Fa0/23(P) Fa0/24(P)","ok"],["PC-A ↔ PC-B","Both pings succeed","ok"],["Saved","Both switches · 13-lacp-l2-working.pkt","ok"]]}
```

## Step 8: Extension: Create a static/LACP mismatch

Before changing modes, predict what each switch reports when one end is set to `on` and the other stays `active`: which end forms a bundle, and what happens to the links at the other end. This is an intentional fault in the isolated lab. Shut the members on both switches, change SW2 from LACP to static, then enable the members again.

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# shutdown
SW1(config-if-range)# end
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# shutdown
SW2(config-if-range)# no channel-group
SW2(config-if-range)# channel-group 1 mode on
SW2(config-if-range)# end
```

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# no shutdown
SW2(config-if-range)# end
SW2# show etherchannel summary
```

```ios SW1
SW1# show etherchannel summary
SW1# show spanning-tree vlan 10
```

Record both summaries, then ping PC-B from PC-A twice. `no channel-group` removes only the group membership. The trunk settings stay on the members, as `show running-config` confirms.

:::expected
The two ends disagree. SW2 does not negotiate, so it bundles both links at once: `Po1(SU)` with `Fa0/23(P) Fa0/24(P)`. SW1 sends LACP and gets no answer, so it shows `Po1(SD)` with `Fa0/23(I) Fa0/24(I)`: the links are up, but each runs as a separate port. SW1's spanning tree lists Fa0/23 and Fa0/24 in place of Po1, and both forward. Packet Tracer still prints `LACP` in SW2's Protocol column; a real switch prints `-` for a static bundle.

The pings still succeed, which is why this fault is easy to miss. SW1 can send one frame out both links, and SW2 accepts both copies on its one Po1, so the first ping after the change may show five replies to four requests. On a real Catalyst, spanning tree's EtherChannel misconfiguration guard, which is on by default, usually detects the mismatch and puts SW2's members into the err-disabled state.
:::

```state
{"status":"Static/LACP mismatch","tone":"bad","focus":["S1","S2"],"flows":[{"event":["S1","S2"],"wait":1.2,"tags":{"S1":"mode active · no LACP answer","S2":"mode on · bundles without asking"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12","tags":{"S1":"Fa0/23 and Fa0/24 as separate ports","S2":"Both links accepted on Po1"}}],"chips":[{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","until":0},{"node":"S1","text":"Po1(SD) · Fa0/23(I) Fa0/24(I)","tone":"bad","from":0},{"node":"S2","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","until":0},{"node":"S2","text":"mode on · Po1(SU) on its own","tone":"warn","from":0}],"rows":[["SW2","mode on · Po1(SU) · Fa0/23(P) Fa0/24(P)","warn"],["SW1","mode active · Po1(SD) · members (I)","bad"],["SW1 spanning tree","Fa0/23 and Fa0/24, not Po1","bad"],["PC-A to PC-B","Replies · sometimes one too many","warn"]]}
```

## Step 9: Extension: Diagnose a passive/passive pairing on paper

Work this one on paper. Packet Tracer 9.0.1 forms a bundle between two `passive` ends, which no real switch does, so the simulator cannot show you this fault. Consider a record in which both members on SW1 and both members on SW2 use `channel-group 1 mode passive`. All four ports are up, and the VLAN, speed and duplex settings match. Say what `show etherchannel summary` shows on a real switch, and explain why waiting longer or changing a timer cannot produce a bundle.

:::solution Compare your diagnosis
A passive port answers LACP but never starts it. With both ends passive, neither sends the first LACP frame, so there is nothing to answer and no bundle forms however long you wait. The summary shows `Po1(SD)`, and the members carry `I` (stand-alone) or `s` (suspended), depending on the platform, in place of `P`. The repair is to set at least one end to `active`; active at both ends is the usual choice.
:::

```state
{"status":"Paper diagnosis only","tone":"dim","focus":["S1","S2"],"chips":[{"node":"S1","text":"Po1(SD) · Fa0/23(I) Fa0/24(I)","tone":"bad"},{"node":"S2","text":"mode on · Po1(SU) on its own","tone":"warn"}],"rows":[["Paper record","Both ends mode passive"],["Other settings","Ports up · VLAN, speed and duplex match"],["To explain","Why waiting cannot form a bundle","dim"],["Live lab","Unchanged · still on/active","bad"]]}
```

## Step 10: Extension: Restore LACP and save the Layer 2 exercise

Keep both pairs shut while SW2's membership changes. SW1 has been `active` throughout, so only SW2 needs a new mode.

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# shutdown
SW1(config-if-range)# end
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# shutdown
SW2(config-if-range)# no channel-group
SW2(config-if-range)# channel-group 1 mode active
SW2(config-if-range)# end
```

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# no shutdown
SW2(config-if-range)# end
SW2# show etherchannel summary
SW2# show interfaces trunk
```

```ios SW1
SW1# show etherchannel summary
SW1# show interfaces trunk
```

:::expected
Both members return to `(P)` on both ends, SW1 reads `Po1(SU)` again, and `show interfaces trunk` lists Po1 with native VLAN 99 and VLANs 10,99 on each switch. Repeat both PC pings. Then save each running configuration with `copy running-config startup-config`, completing one device's prompt before starting the other, and save `13-lacp-l2-complete.pkt`. Do not save the mismatch as your final working state.
:::

```state
{"status":"LACP restored · saved","tone":"ok","focus":["S1","S2"],"flows":[{"event":["S1","S2"],"wait":1.2,"tags":{"S1":"mode active · members rejoin Po1","S2":"mode active again · members rejoin Po1"}},{"path":["A","S1","S2","B"],"back":true,"label":"PC-A pings 10.13.10.12","tags":{"S1":"Po1 forwards VLAN 10 · tagged"}},{"path":["B","S2","S1","A"],"back":true,"label":"PC-B pings 10.13.10.11"}],"chips":[{"node":"S1","text":"Po1(SD) · Fa0/23(I) Fa0/24(I)","tone":"bad","until":0},{"node":"S1","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","from":0},{"node":"S2","text":"mode on · Po1(SU) on its own","tone":"warn","until":0},{"node":"S2","text":"Po1(SU) · Fa0/23(P) Fa0/24(P)","tone":"ok","from":0}],"rows":[["Both ends","LACP active · Fa0/23(P) Fa0/24(P)","ok"],["Po1 trunk","Native 99 · allowed 10,99","ok"],["PC pings","Both directions succeed","ok"],["Saved","Startup configs · 13-lacp-l2-complete.pkt","ok"]]}
```

## Evidence to keep

Keep both-end summaries, participating-member counts and the separate VLAN or IP service checks, including the suspended-member message from Step 4 and the routed Po1 checks from Step 5. If you did the extension, compare your predictions with the member-failure state and the two summaries from the static/LACP mismatch. Explain why a passing ping does not establish full capacity; neither ping nor a summary is a throughput measurement.

## Troubleshooting

- **Po1 is up but only one member has `(P)`:** inspect both ends of the missing link. Check shutdown state, physical connectivity, speed/duplex, group membership, and local compatibility. A successful ping does not clear this fault.
- **One end shows `(P)` and the other `(I)` (extension):** one end is static `on` and the other is LACP. Use LACP at both ends, with at least one end `active`. Do not try to repair the pairing by changing VLANs or group numbers.
- **Both ends are passive:** a real switch forms no bundle, so set one end to `active`. Packet Tracer 9.0.1 bundles this pairing anyway; do not rely on the simulator to catch it.
- **Members are suspended after a trunk change:** compare the logical interface and all members. Restore the intended native VLAN and allowed list consistently, then verify the far-end trunk too.
- **Po1 is bundled but PC ping fails:** verify PC addresses/masks, access VLAN 10, VLAN existence, and allowed/forwarding VLANs. LACP formation does not configure those services.
- **Routed Po1 is down or lacks its connected route:** confirm both Po1 and members use `no switchport`, member flags are correct, the logical interface is enabled, and its address/mask is correct.
- **`show lacp neighbor` is rejected:** Packet Tracer does not have it. Use `show etherchannel summary` and `show etherchannel port-channel`, and record the limit. An unavailable command is different from an observed protocol failure.
- **A member added later shows `(s)` in Packet Tracer (challenge):** the group was applied while that port was shut. With the link up, enter `no channel-group` on the port at both ends and apply `channel-group 1 mode active` again.

## Challenge

This challenge builds on the Layer 3 project from Step 5. Work from a copy of the successful Layer 3 project. Add a third physical member using Fa0/3 on each 3560, keeping the same Po1 addresses. Plan the cable, configuration mode, and verification before entering commands. Predict aggregate capacity and the limit for one flow when the load-balancing inputs consistently choose one member.

:::solution Check your third-member design
Use a crossover cable from D1 Fa0/3 to D2 Fa0/3. On each switch, enter privileged EXEC, then global configuration and `interface fastethernet0/3`, and apply `no switchport` and `no ip address`. When the new link is up at both ends, apply `channel-group 1 mode active` on D1 and on D2. Leave the existing Po1 addresses unchanged. Verify `Po1(RU)` with Fa0/1, Fa0/2, and Fa0/3 all `(P)`, then repeat peer pings.

On a real switch you can also keep the new port shut while you configure it, as in Step 5. Packet Tracer 9.0.1 handles that order badly when the bundle is already up. It compares the shut port with the running members, prints `%EC-5-CANNOT_BUNDLE2` with `duplex of Fa0/3 is half, Fa0/1 is full`, and leaves the port as `Fa0/3(s)` even after `no shutdown`. If that happens, enter `no channel-group` on Fa0/3 at both ends while the link is up, then `channel-group 1 mode active` again.

Three 100-Mbps members provide up to 300 Mbps aggregate link capacity per direction across appropriately distributed traffic; one stable hash-selected flow remains limited to one 100-Mbps member before overhead. Adding members does not require another IP subnet.
:::
