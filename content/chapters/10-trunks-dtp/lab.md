---
title: "Build and diagnose a static trunk"
environment: packet-tracer
devices: ["2 × Catalyst 2960 switches", "4 × PC-PT", "Optional: 2 additional PC-PT for the challenge"]
minutes: 60
---
Build two working VLANs across one trunk. Then remove one allowed VLAN and introduce a native mismatch, recording each fault before restoring it. The core lab, Steps 1–10, takes about 60 minutes: you watch DTP negotiate (or fail to), build the static trunk, prove the baseline, break and repair the allowed list twice and the native VLAN once, and save the working configuration at the end of Step 10. The optional extension, Steps 11–12, adds about 15 minutes: you apply trunk settings to a disconnected AP port and save the final configuration.

Use a fresh Packet Tracer file and the devices' CLI tabs, which provide console access independent of the trunk. A 2960 does not ask the initial-configuration question. These instructions use the Packet Tracer 2960 model's `FastEthernet0/1`, `FastEthernet0/2` and `GigabitEthernet0/1` interfaces. Inspect the selected model before wiring. The output quoted in this lab is what the 2960 and the PCs print in Packet Tracer 9.0.1; other versions may word it differently. If your display differs, rely on the stated configuration and connectivity checks.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

## Topology

```diagram
{"type":"topology","title":"Lab 10 — Four PCs across one static trunk","caption":"Each VLAN has one PC on each switch. No router or default gateway is needed for same-subnet tests.","nodes":[{"id":"a","kind":"pc","label":"PC-A","sub":"192.168.10.11","x":1,"y":1},{"id":"b","kind":"pc","label":"PC-B","sub":"192.168.20.11","x":1,"y":5},{"id":"s1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"s2","kind":"switch","label":"SW2","x":8,"y":3},{"id":"c","kind":"pc","label":"PC-C","sub":"192.168.10.12","x":11,"y":1},{"id":"d","kind":"pc","label":"PC-D","sub":"192.168.20.12","x":11,"y":5}],"links":[{"from":"a","to":"s1","toLabel":"Fa0/1"},{"from":"b","to":"s1","toLabel":"Fa0/2"},{"from":"s1","to":"s2","fromLabel":"Gi0/1","toLabel":"Gi0/1","label":"trunk 10,20,99"},{"from":"s2","to":"c","fromLabel":"Fa0/1"},{"from":"s2","to":"d","fromLabel":"Fa0/2"}]}
```

| Device / port | Peer / port | VLAN | Address / mask |
|---|---|---|---|
| PC-A FastEthernet0 | SW1 Fa0/1 | 10 | `192.168.10.11 / 255.255.255.0` |
| PC-B FastEthernet0 | SW1 Fa0/2 | 20 | `192.168.20.11 / 255.255.255.0` |
| PC-C FastEthernet0 | SW2 Fa0/1 | 10 | `192.168.10.12 / 255.255.255.0` |
| PC-D FastEthernet0 | SW2 Fa0/2 | 20 | `192.168.20.12 / 255.255.255.0` |
| SW1 Gi0/1 | SW2 Gi0/1 | Trunk 10,20,99; native 99 | No IP address |

Use copper straight-through cables for PC-to-switch links and a copper crossover cable for the switch-to-switch link. Packet Tracer's automatic connection tool is an alternative if it selects the intended ports. Leave every PC's gateway and DNS fields blank. VLAN 99 has no host; it is the agreed unused native VLAN.

## Step 1: Cable, address and name the devices

Place and connect the devices as listed. On each PC, open Desktop → IP Configuration, select Static, and enter its address and mask. Open Desktop → Command Prompt and run `ipconfig` to check your entries.

Name the switches from their CLI tabs. A new switch initially displays `Switch>`.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# end
SW1# show interfaces status
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# end
SW2# show interfaces status
```

:::expected
The three cabled ports on each switch should establish a physical connection: `show interfaces status` lists Fa0/1, Fa0/2 and Gig0/1 as `connected`, in VLAN `1`, with duplex `a-full`, and every other port as `notconnect`. The list pauses at `--More--`; press the space bar for the rest. Initial amber indicators reflect spanning-tree startup, which takes about 30 seconds; allow the simulator to advance before testing. Confirm that the port names match the table. On each PC, `ipconfig` prints a `FastEthernet0 Connection` block with your address and mask and a default gateway of `0.0.0.0`, followed by a Bluetooth block you can ignore. Do not expect the default interswitch connection to carry VLANs 10 and 20 yet.
:::

```state
{"status":"Cabled, addressed, named","cabled":true,"addressed":true,"led":true,"focus":["s1","s2"],"chips":[{"node":"s1","text":"SW1#"},{"node":"s2","text":"SW2#"}],"rows":[["Cabled ports","3 per switch · connected"],["PC addresses","Static · checked with ipconfig"],["VLANs 10 and 20","Not across the link yet","dim"]]}
```

## Step 2: Create the VLANs and access ports

Create the same three VLANs locally on both switches. Explicit access mode removes dependence on default negotiation settings at the PC ports.

```ios SW1
SW1# configure terminal
SW1(config)# vlan 10
SW1(config-vlan)# name USERS10
SW1(config-vlan)# exit
SW1(config)# vlan 20
SW1(config-vlan)# name USERS20
SW1(config-vlan)# exit
SW1(config)# vlan 99
SW1(config-vlan)# name UNUSED-NATIVE
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 20
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show vlan brief
```

```ios SW2
SW2# configure terminal
SW2(config)# vlan 10
SW2(config-vlan)# name USERS10
SW2(config-vlan)# exit
SW2(config)# vlan 20
SW2(config-vlan)# name USERS20
SW2(config-vlan)# exit
SW2(config)# vlan 99
SW2(config-vlan)# name UNUSED-NATIVE
SW2(config-vlan)# exit
SW2(config)# interface fastethernet0/1
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 10
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# interface fastethernet0/2
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 20
SW2(config-if)# no shutdown
SW2(config-if)# end
SW2# show vlan brief
```

:::expected
Each switch lists VLAN 10 `USERS10` with Fa0/1 and VLAN 20 `USERS20` with Fa0/2. VLAN 99 `UNUSED-NATIVE` exists and is `active`, with no port beside it. Gig0/1 is still listed beside VLAN 1, because it is not a trunk yet. VLAN names are helpful labels; matching VLAN IDs are what preserve membership across the trunk.
:::

```state
{"status":"Access ports in VLANs","focus":["s1","s2"],"chips":[{"node":"s1","text":"VLANs 10, 20, 99"},{"node":"s2","text":"VLANs 10, 20, 99"}],"rows":[["Fa0/1, both switches","Access VLAN 10"],["Fa0/2, both switches","Access VLAN 20"],["VLAN 99","Active · no PC access port"]]}
```

## Step 3: Watch DTP decide whether the link trunks

Gi0/1 has not been configured on either switch, so both ends are in the 2960 default mode, `dynamic auto`. Predict whether the link is a trunk now, and whether PC-A can ping PC-C. Then check both ends:

```ios SW1
SW1# show interfaces gigabitethernet0/1 switchport
SW1# show interfaces trunk
```

```ios SW2
SW2# show interfaces gigabitethernet0/1 switchport
```

From PC-A, run `ping 192.168.10.12`.

:::expected
Both ends read `Administrative Mode: dynamic auto`, `Operational Mode: static access` and `Negotiation of Trunking: On`. `show interfaces trunk` lists no port. Auto only answers a request, and neither end asks, so the link is an access link in VLAN 1. PC-A's ping times out: its VLAN 10 frames cannot cross a VLAN 1 access link.
:::

Now make SW1 ask. Predict the mode each end shows once the link trunks.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode dynamic desirable
SW1(config-if)# end
SW1# show interfaces trunk
```

```ios SW2
SW2# show interfaces trunk
SW2# show interfaces gigabitethernet0/1 switchport
```

Repeat PC-A's ping to PC-C after about 30 seconds.

:::expected
SW1 asks, SW2 answers, and the link trunks. `show interfaces trunk` lists Gi0/1 as `trunking` with native VLAN 1 on both switches; the Mode column reads `desirable` on SW1 and `auto` on SW2, where a static trunk reads `on`. The Encapsulation column reads `n-802.1q`; the `n-` marks an encapsulation that was negotiated. The allowed list is the default `1-1005`, and the forwarding list reads `none` until spanning tree finishes. SW2's switchport output reads `Administrative Mode: dynamic auto` with `Operational Mode: trunk`. PC-A now reaches PC-C, because VLAN 10 is carried tagged across the negotiated trunk.

A negotiated trunk depends on the neighbor's DTP messages, and a user port left in a dynamic mode can be asked to trunk by any device. Return SW1 to the default so Step 4 starts from two untouched ports:

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode dynamic auto
SW1(config-if)# end
```

Before Step 4, predict one more case. You will configure SW1 first as `switchport mode trunk` with `switchport nonegotiate` while SW2 is still `dynamic auto`. Predict whether SW2 becomes a trunk before it gets its own `switchport mode trunk`. Step 4's expected output gives the answer and the log messages that state produces.
:::

```state
{"status":"DTP negotiation seen","focus":["s1","s2"],"chips":[{"node":"s1","text":"Gi0/1 dynamic auto"},{"node":"s2","text":"Gi0/1 dynamic auto"}],"rows":[["auto + auto","Access link · no trunk","bad"],["desirable + auto","Trunk · Mode desirable / auto","ok"],["SW1 Gi0/1","Back to dynamic auto"]]}
```

## Step 4: Configure the trunk at both ends

Enter the complete settings on SW1, then SW2. Use the console tabs throughout; transient differences while configuring the two ends will not disconnect your console.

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
```

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# description Trunk-to-SW1-Gi0/1
SW2(config-if)# switchport mode trunk
SW2(config-if)# switchport trunk native vlan 99
SW2(config-if)# switchport trunk allowed vlan 10,20,99
SW2(config-if)# switchport nonegotiate
SW2(config-if)# no shutdown
SW2(config-if)# end
SW2# show interfaces trunk
```

:::expected
Gi0/1 is an operational 802.1Q trunk with native VLAN 99 at both ends: the first line of `show interfaces trunk` reads `Gig0/1`, mode `on`, `802.1q`, `trunking`, native VLAN `99`. The allowed list is 10,20,99, and so is the list of VLANs allowed and active. The last list, VLANs in the spanning-tree forwarding state, reads `none` straight after the change and 10,20,99 about 30 seconds later. The 2960 does not need an encapsulation-selection command.

While only SW1 is configured, the two ends disagree, and both consoles say so. `switchport mode trunk` first logs the line protocol on Gi0/1 going down and coming back up. SW2, still an access port, logs `%SPANTREE-2-RECV_PVID_ERR: Received 802.1Q BPDU on non trunk GigabitEthernet0/1 VLAN1.` and `%SPANTREE-2-BLOCK_PVID_LOCAL: Blocking GigabitEthernet0/1 on VLAN0001. Inconsistent port type.`, and its `show interfaces trunk` prints nothing. SW1 logs `%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (99), with SW2 GigabitEthernet0/1 (1).` When SW2 receives its own `switchport trunk native vlan 99`, it logs `%SPANTREE-2-UNBLOCK_CONSIST_PORT: Unblocking GigabitEthernet0/1 on VLAN0099. Port consistency restored.` These messages can appear in the middle of the command you are typing; keep typing, the command is not damaged.
:::

```state
{"status":"Static trunk on Gi0/1","focus":["s1","s2"],"chips":[{"node":"s1","text":"Gi0/1 trunk · native 99"},{"node":"s2","text":"Gi0/1 trunk · native 99"}],"rows":[["Mode, both ends","Trunk · nonegotiate"],["Native VLAN","99 at both ends"],["Allowed","10,20,99"],["Forwarding","10,20,99 after convergence"]]}
```

## Step 5: Prove a working baseline

Before the first test, predict both same-VLAN results and PC-A's result to PC-D. For a VLAN 20 frame, identify which two links carry untagged access traffic and which link carries its 802.1Q tag. Then test your predictions.

From PC-A's Command Prompt, ping PC-C. From PC-B, ping PC-D. Repeat after initial address resolution if the first echo is lost.

```text PC-A
ping 192.168.10.12
```

```text PC-B
ping 192.168.20.12
```

After generating traffic, inspect both switches:

```ios SW1
SW1# show interfaces trunk
SW1# show mac address-table
```

```ios SW2
SW2# show interfaces trunk
SW2# show mac address-table
```

:::expected
Both same-VLAN pairs communicate: four replies each, with `TTL=128`, because no router is in the path. SW1 learns PC-A and PC-B on their local access ports and remote PC-C and PC-D through Gi0/1, in their respective VLANs: VLAN 10 has one address on Fa0/1 and one on Gig0/1, and VLAN 20 has one on Fa0/2 and one on Gig0/1. The table also lists the neighboring switch's own port address on Gig0/1, in VLAN 1 and in one or more of the trunk's VLANs. Packet Tracer ages the PC entries out within a minute or two, so if the table shows only the switch's address, ping again and read the table straight away. A ping from PC-A to 192.168.20.12 fails with `Request timed out.` four times: the destination is off subnet and there is no gateway. Record the successful tests and save the Packet Tracer file as `10-trunk-working.pkt` using File → Save As. This is a working checkpoint, not yet a startup-configuration save.
:::

For the VLAN 20 path, the PC-to-switch access links carry ordinary untagged frames. The interswitch trunk carries VLAN 20 tagged because its native VLAN is 99.

```state
{"status":"Both VLANs work","tone":"ok","focus":["s1","s2"],"flows":[{"path":["a","s1","s2","c"],"back":true,"label":"PC-A pings PC-C","tags":{"s1":"Tagged VLAN 10 onto Gi0/1","s2":"Untagged out Fa0/1"}},{"path":["b","s1","s2","d"],"back":true,"with":true,"tone":"alt","label":"PC-B pings PC-D","tags":{"s1":"Tagged VLAN 20 onto Gi0/1","s2":"Untagged out Fa0/2"}},{"path":["a","s1"],"label":"PC-A pings 192.168.20.12","stop":"a","stopText":"Off subnet · no gateway"}],"rows":[["PC-A ↔ PC-C","Replies · VLAN 10","ok"],["PC-B ↔ PC-D","Replies · VLAN 20","ok"],["PC-A to 192.168.20.12","Fails: no gateway","dim"],["Trunk","Native 99, so both VLANs are tagged"]]}
```

## Step 6: Remove VLAN 20 and record the fault

Save a separate working copy as `10-trunk-experiments.pkt`. Write which client pair should be affected and which should remain usable. On SW1 only, remove VLAN 20 from the trunk. Do not repair it until you have collected evidence.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan remove 20
SW1(config-if)# end
SW1# show interfaces trunk
```

Repeat the two successful pings from step 5 and inspect SW2's trunk list.

```ios SW2
SW2# show interfaces trunk
```

:::expected
PC-A to PC-C still works; PC-B to PC-D fails with `Request timed out.` four times. SW1's allowed list is now 10,99, and so are its active and forwarding lists, while SW2 still shows 10,20,99 in all three. The link remains up, and both ends still report `trunking`. Record those three facts together: physical operation, a VLAN-specific failure, and different allowed lists. A successful VLAN 10 ping does not prove VLAN 20 is permitted.
:::

```state
{"status":"VLAN 20 removed on SW1","tone":"bad","focus":["s1"],"flows":[{"path":["a","s1","s2","c"],"back":true,"label":"PC-A pings PC-C"},{"path":["b","s1","s2","d"],"with":true,"tone":"alt","label":"PC-B pings PC-D","stop":"s1","stopText":"VLAN 20 not allowed on Gi0/1"}],"chips":[{"node":"s1","text":"allowed 10,99","tone":"bad"},{"node":"s2","text":"allowed 10,20,99"}],"rows":[["PC-A ↔ PC-C","Still works","ok"],["PC-B ↔ PC-D","Fails","bad"],["Gi0/1","Up and trunking"]]}
```

## Step 7: Restore VLAN 20 without replacing the list

Add VLAN 20 back on SW1. Predict the final list before entering the command.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan add 20
SW1(config-if)# end
SW1# show interfaces trunk
```

:::expected
The list again contains 10,20,99, and the forwarding list shows VLAN 20 at once. Both same-VLAN ping pairs succeed straight away. `add 20` preserves VLANs 10 and 99; a bare `allowed vlan 20` would remove them. Check both pairs before moving to the next fault.
:::

```state
{"status":"VLAN 20 restored","tone":"ok","focus":["s1"],"flows":[{"event":["s1"],"wait":1.6,"tags":{"s1":"add 20 → allowed 10,20,99"}},{"path":["a","s1","s2","c"],"back":true,"label":"PC-A pings PC-C"},{"path":["b","s1","s2","d"],"back":true,"with":true,"tone":"alt","label":"PC-B pings PC-D","tags":{"s1":"VLAN 20 allowed on Gi0/1"}}],"chips":[{"node":"s1","text":"allowed 10,99","tone":"bad","until":0},{"node":"s1","text":"allowed 10,20,99","tone":"ok","from":0},{"node":"s2","text":"allowed 10,20,99"}],"rows":[["SW1 allowed","10,20,99","ok"],["add 20","Keeps VLANs 10 and 99"],["PC-A ↔ PC-C","Replies","ok"],["PC-B ↔ PC-D","Replies again","ok"]]}
```

## Step 8: Forget the word `add`

A colleague is asked to prepare the trunk for a future VLAN 30 and, on SW1, types the allowed list without `add`. VLAN 30 has not been created yet. Predict SW1's allowed list, its "allowed and active" list, and which ping pairs still work.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 30
SW1(config-if)# end
SW1# show interfaces trunk
```

Repeat both same-VLAN pings.

:::expected
The command replaced the list. Section 2 of `show interfaces trunk` now reads `30`, and section 3, the VLANs allowed and active, reads `none`: VLAN 30 is allowed but does not exist on SW1. The forwarding list below it reads `none` as well. Both pairs fail with `Request timed out.`, because VLANs 10 and 20 may no longer cross the link. The link itself is still up and trunking. On a live network this is the slip that drops every VLAN at once, including the one your remote session uses.

Restore the full list in one command, then check all three VLAN sections again:

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 10,20,99
SW1(config-if)# end
SW1# show interfaces trunk
```

The allowed list and the allowed-and-active list read 10,20,99 at once. The forwarding list reads `none` at first and 10,20,99 about 30 seconds later, without restarting the port, and both pairs reply. If a VLAN stays out of the forwarding list, compare both ends of the trunk before changing anything. To add a VLAN later, use `switchport trunk allowed vlan add 30` after creating VLAN 30 at both ends.
:::

```state
{"status":"List replaced, then restored","tone":"ok","focus":["s1"],"flows":[{"event":["s1"],"wait":1.6,"tags":{"s1":"allowed vlan 30 · replaced the list"}},{"path":["a","s1"],"label":"PC-A pings PC-C","stop":"s1","stopText":"VLAN 10 not allowed"},{"path":["a","s1","s2","c"],"back":true,"label":"After the restore"}],"chips":[{"node":"s1","text":"allowed 30","tone":"bad","until":1},{"node":"s1","text":"allowed 10,20,99","tone":"ok","from":1}],"rows":[["Without add","List becomes 30 · active none","bad"],["Both pairs","Fail until restored","bad"],["Restored","10,20,99","ok"]]}
```

## Step 9: Introduce a native mismatch and inspect both ends

Change SW2's native VLAN to 999 while leaving SW1 at 99. Create VLAN 999 locally and allow it so its local existence is not an additional fault. Before the commands, predict the VLAN into which SW2 would classify an ordinary untagged frame from SW1. No PC uses the native VLAN, so this step is about reading the mismatch, not about a failed ping.

```ios SW2
SW2# configure terminal
SW2(config)# vlan 999
SW2(config-vlan)# name TEMP-NATIVE-FAULT
SW2(config-vlan)# exit
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# switchport trunk allowed vlan add 999
SW2(config-if)# switchport trunk native vlan 999
SW2(config-if)# end
SW2# show interfaces gigabitethernet0/1 switchport
SW2# show interfaces trunk
```

```ios SW1
SW1# show interfaces gigabitethernet0/1 switchport
SW1# show interfaces trunk
```

:::expected
`show interfaces trunk` reports native VLAN 99 on SW1 and 999 on SW2. On SW2, `show interfaces gigabitethernet0/1 switchport` reads `Administrative Mode: trunk`, `Operational Mode: trunk`, `Negotiation of Trunking: Off`, `Trunking Native Mode VLAN: 999 (TEMP-NATIVE-FAULT)` and `Trunking VLANs Enabled: 10,20,99,999`, and pauses at `--More--`.

Spanning tree reacts first. As soon as the native VLAN changes, SW2 logs `%SPANTREE-2-RECV_PVID_ERR: Received BPDU with inconsistent peer vlan id 99 on GigabitEthernet0/1 VLAN999.` and `%SPANTREE-2-BLOCK_PVID_LOCAL: Blocking GigabitEthernet0/1 on VLAN0999. Inconsistent local vlan.` SW1 logs the mirror image, peer VLAN ID 999 on VLAN99 and `Blocking GigabitEthernet0/1 on VLAN0099`, so the forwarding list in SW1's `show interfaces trunk` shrinks to 10,20. Both consoles also log `%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (99), with SW2 GigabitEthernet0/1 (999).`, with the names and numbers swapped on SW2, and repeat it about once a minute: CDP is a Cisco neighbor protocol, covered in chapter 12, that compares the native VLAN each end advertises. Record the messages you see. The fault itself is that an untagged frame sent by SW1 in VLAN 99 is placed in VLAN 999 by SW2. The VLAN 10 and 20 pings carry tags, so they still pass.
:::

```state
{"status":"Native mismatch 99 / 999","tone":"bad","focus":["s1","s2"],"flows":[{"event":["s2"],"wait":1.6,"tags":{"s2":"Native VLAN 99 → 999"}}],"chips":[{"node":"s1","text":"native 99"},{"node":"s2","text":"native 99","until":0},{"node":"s2","text":"native 999","tone":"bad","from":0}],"rows":[["SW1 native","99"],["SW2 native","999","bad"],["Untagged frame from SW1","Sent as 99, classified 999","bad"],["Pings","No particular failure required","dim"]]}
```

## Step 10: Restore the native agreement

Restore the intended native VLAN and allowed list on SW2. Remove the temporary VLAN only after the port no longer uses it.

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# switchport trunk native vlan 99
SW2(config-if)# switchport trunk allowed vlan remove 999
SW2(config-if)# exit
SW2(config)# no vlan 999
SW2(config)# end
SW2# show interfaces trunk
```

Then read SW1's side of the same trunk:

```ios SW1
SW1# show interfaces trunk
SW1# show spanning-tree vlan 99
```

:::expected
Both ends again use native VLAN 99 and allow 10,20,99. SW2 logs `%SPANTREE-2-UNBLOCK_CONSIST_PORT: Unblocking GigabitEthernet0/1 on VLAN0099. Port consistency restored.`, and the same line for VLAN0999.

SW1 may not recover by itself. In Packet Tracer 9.0.1 its forwarding list still read 10,20 several minutes later, and `show spanning-tree vlan 99` listed Gi0/1 as `BKN*` with the type `P2p *PVID_Inc`: the port was still blocked for VLAN 99 as inconsistent. If you see that, restart the port on SW1: enter `interface gigabitethernet0/1`, then `shutdown`, then `no shutdown`. About 30 seconds later the forwarding list reads 10,20,99. VLAN 99 carries no PC traffic, so the pings do not depend on it, but a trunk left with a blocked VLAN is not restored.

Allow convergence and repeat both successful baseline pings. If either pair still fails, compare both ends and PC settings with the working checkpoint before adding any new configuration.
:::

This completes the core lab. Once both pairs reply, save each switch with `copy running-config startup-config`, pressing Enter at the `Destination filename [startup-config]?` prompt, and save the Packet Tracer file as `10-trunk-core.pkt`. Steps 11–12 are optional.

```state
{"status":"Native agreement restored","tone":"ok","focus":["s2"],"flows":[{"event":["s2"],"wait":1.6,"tags":{"s2":"Native back to 99 · 999 removed"}},{"path":["a","s1","s2","c"],"back":true,"label":"PC-A pings PC-C"},{"path":["b","s1","s2","d"],"back":true,"with":true,"tone":"alt","label":"PC-B pings PC-D"}],"chips":[{"node":"s1","text":"native 99"},{"node":"s2","text":"native 999","tone":"bad","until":0},{"node":"s2","text":"native 99","tone":"ok","from":0}],"rows":[["Native VLAN","99 at both ends","ok"],["Allowed","10,20,99 at both ends","ok"],["VLAN 999","Removed from SW2"],["Baseline pings","Both pairs reply","ok"]]}
```

## Step 11: Extension: Prepare a disconnected AP port

Leave SW1 Gi0/2 uncabled and administratively shut down. Configure only the switch side of an AP design: untagged management VLAN 100 and tagged client VLANs 110 and 120. No AP is attached; you are practicing the switch-side template from the lesson. Write the required mode, native VLAN, allowed list and DTP setting before opening the reference. Then apply it to the disconnected port and record what configuration can prove without a working link.

:::solution Switch-side reference

```ios SW1
SW1# configure terminal
SW1(config)# vlan 100
SW1(config-vlan)# name AP-MANAGEMENT
SW1(config-vlan)# exit
SW1(config)# vlan 110
SW1(config-vlan)# name WIRELESS-STAFF
SW1(config-vlan)# exit
SW1(config)# vlan 120
SW1(config-vlan)# name WIRELESS-GUEST
SW1(config-vlan)# exit
SW1(config)# interface gigabitethernet0/2
SW1(config-if)# shutdown
SW1(config-if)# description Prepared-AP-untagged100-tagged110-120
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 100
SW1(config-if)# switchport trunk allowed vlan 100,110,120
SW1(config-if)# switchport nonegotiate
SW1(config-if)# end
SW1# show interfaces gigabitethernet0/2 switchport
SW1# show running-config
```

The administrative configuration is trunk, native 100, allowed 100,110,120, with DTP disabled. `shutdown` logs `%LINK-5-CHANGED: Interface GigabitEthernet0/2, changed state to administratively down`. The switchport output reads `Administrative Mode: trunk`, `Operational Mode: down`, `Negotiation of Trunking: Off`, `Trunking Native Mode VLAN: 100 (AP-MANAGEMENT)` and `Trunking VLANs Enabled: 100,110,120`, and Gi0/2 does not appear in `show interfaces trunk`. To jump to the two uplink ports in the running configuration, use `show running-config | begin Ethernet0/24`. The disconnected, shut port is not an operational trunk. Write down the AP-side requirements: management untagged in 100, staff clients tagged 110, guests tagged 120. None of those VLANs has been extended over Gi0/1 or given a gateway, so the prepared port alone cannot deliver a wireless service. For a virtual host that tags all three VLANs, use an agreed unused native VLAN instead; leave this AP exercise unchanged.
:::

```state
{"status":"Gi0/2 prepared for an AP","focus":["s1"],"chips":[{"node":"s1","text":"Gi0/2 shut · uncabled"}],"rows":[["SW1 Gi0/2","Uncabled · shut down"],["Untagged","Management VLAN 100"],["Tagged","Client VLANs 110 and 120"]]}
```

## Step 12: Extension: Save the restored configuration

Verify the main trunk and both baseline pings once more. Save each switch from privileged EXEC mode, completing the interactive prompt before moving to the next device.

```ios SW1
SW1# copy running-config startup-config
```

If asked `Destination filename [startup-config]?`, press Enter. Wait for the completion message and the `SW1#` prompt.

```ios SW2
SW2# copy running-config startup-config
```

Complete the same destination prompt. Then save the Packet Tracer file as `10-trunk-complete.pkt`.

:::expected
The saved configuration has a working Gi0/1 trunk on each switch and a deliberately shut, disconnected AP preparation port on SW1. No temporary native mismatch remains. Keep your fault observations alongside the file so you can explain why the repairs worked without looking at the commands.
:::

Submit the following evidence before completion:

| Outcome | Evidence |
|---|---|
| DTP | `auto` with `auto` stays access; `desirable` with `auto` trunks |
| VLAN frame path | Access versus trunk tagging for one predicted exchange |
| Healthy trunk | Allowed, active and forwarding sets at both ends |
| Selective failure | Failed VLAN 20 test and unaffected VLAN 10 test |
| Native agreement | Both native IDs and the predicted untagged classification |
| Recovery | Original tests restored before saving |
| Changed requirement | Independently add VLAN 30 while all original services remain usable |

```state
{"status":"Baseline saved","tone":"ok","focus":["s1","s2"],"flows":[{"path":["a","s1","s2","c"],"back":true,"label":"PC-A pings PC-C"},{"path":["b","s1","s2","d"],"back":true,"with":true,"tone":"alt","label":"PC-B pings PC-D"}],"chips":[{"node":"s1","text":"SW1#"},{"node":"s2","text":"SW2#"},{"node":"s1","text":"Gi0/2 shut · uncabled"}],"rows":[["Gi0/1 trunk","Working on both switches","ok"],["Native mismatch","None remains","ok"],["SW1 Gi0/2","Shut, disconnected AP port"],["Saved","Both switches · 10-trunk-complete.pkt","ok"]]}
```

## Troubleshooting

- No physical connection: inspect exact ports, cable type, power and administrative shutdown before VLAN settings.
- One VLAN fails across the trunk: compare its access membership, allowed list, local VLAN existence and forwarding at both switches.
- Gi0/2 is missing from operational trunks: expected in step 11 because it is shut and uncabled; inspect its administrative configuration.
- Pings between different VLANs fail: expected in this lab because no inter-VLAN gateway exists.
- First ping partly fails: repeat after ARP resolution and spanning-tree startup. Persistent failure needs investigation.
- No native-mismatch message appears: the settings are still the evidence. Compare the native VLAN in `show interfaces trunk` on both switches.

## Challenge

Add PC-E on SW1 Fa0/3 and PC-F on SW2 Fa0/3 using straight-through cables. Put them in VLAN 30 with `192.168.30.11/24` and `192.168.30.12/24`, leaving gateways blank. Extend VLAN 30 over the existing trunk without removing any current VLAN. Write your required VLAN database, access-port and trunk changes before opening the solution. Predict the final allowed lists and native setting. Prove all three same-VLAN pairs communicate, then save a separate challenge file.

:::solution
Create VLAN 30 and assign Fa0/3 on **both** switches. Add 30 to both existing allowed lists; leave native VLAN 99 unchanged.

```ios SW1
SW1# configure terminal
SW1(config)# vlan 30
SW1(config-vlan)# name USERS30
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/3
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 30
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan add 30
SW1(config-if)# end
SW1# show interfaces trunk
```

```ios SW2
SW2# configure terminal
SW2(config)# vlan 30
SW2(config-vlan)# name USERS30
SW2(config-vlan)# exit
SW2(config)# interface fastethernet0/3
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 30
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# switchport trunk allowed vlan add 30
SW2(config-if)# end
SW2# show interfaces trunk
```

Both allowed lists become 10,20,30,99, and `show vlan brief` lists `USERS30` with Fa0/3. The new access ports take about 30 seconds to start forwarding, and the forwarding list can take as long to include 30. With VLAN 30 added to only one end of the trunk, PC-E's ping prints `Request timed out.` four times; the trunk must allow the VLAN at both ends. Once both switches are done, PC-E pings 192.168.30.12 with four replies; the original VLAN 10 and 20 pairs must still pass. SW1's MAC address table then lists PC-E on Fa0/3 and PC-F on Gig0/1, both in VLAN 30. VLAN 30 does not need a router for these same-subnet tests.
:::
