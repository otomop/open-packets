---
title: Discover neighbors and correct a link inventory
environment: packet-tracer
devices: ["2 × Catalyst 2960 switches (SW1, SW2)", "1 × Cisco 2911 router (R1)", "1 × PC-PT (PC-A)"]
minutes: 50
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build one small management LAN, collect neighbor evidence from both switches, and correct a deliberately inaccurate connection record. Then create one-way LLDP visibility and restore it without changing IP addressing.

Packet Tracer runs both CDP and LLDP on these models. Where it lacks a single show command, the step gives the alternative; do not treat a missing simulator command as a cabling fault. The output quoted in this lab is what the 2960, the 2911 and the PC print in Packet Tracer 9.0.1; other versions may word it differently. Step 3's inherited record was replaced in December 2026; it is answered from your own Step 2 tables.

## Topology

```diagram
{ "type":"topology", "title":"Discovery across three network devices", "caption":"Record local and remote ports separately; all links use the default VLAN 1 for this isolated exercise.", "nodes":[{"id":"P","kind":"pc","label":"PC-A","sub":"192.168.12.100/24","x":1,"y":3},{"id":"S1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"S2","kind":"switch","label":"SW2","x":8,"y":1},{"id":"R","kind":"router","label":"R1","x":8,"y":5}], "links":[{"from":"P","to":"S1","fromLabel":"Fa0","toLabel":"Fa0/1"},{"from":"S1","to":"S2","fromLabel":"Gi0/1","toLabel":"Gi0/2"},{"from":"S1","to":"R","fromLabel":"Gi0/2","toLabel":"Gi0/0"}] }
```

| Connection | Cable |
|---|---|
| PC-A Fa0 → SW1 Fa0/1 | Copper straight-through |
| SW1 Gi0/1 → SW2 Gi0/2 | Copper crossover, or automatic selection with ports verified |
| SW1 Gi0/2 → R1 Gi0/0 | Copper straight-through |

| Device/interface | Address/mask | Gateway |
|---|---|---|
| SW1 VLAN 1 | 192.168.12.11 / 255.255.255.0 | 192.168.12.1 |
| SW2 VLAN 1 | 192.168.12.12 / 255.255.255.0 | 192.168.12.1 |
| R1 Gi0/0 | 192.168.12.1 / 255.255.255.0 | None required for this connected LAN |
| PC-A Fa0 | 192.168.12.100 / 255.255.255.0 | 192.168.12.1 |

These management addresses support a separate IP test; discovery itself does not require them. The default VLAN is used only to keep this lab focused. Do not copy it as an organization's management-VLAN policy.

## Step 1: Build, name, and address the devices

Start a new project, select the exact models, and connect the listed ports. The 2960s do not ask the initial-configuration question; R1 does, so answer `no`. Type commands after the prompts. `cdp run` and `cdp enable` are already the defaults; they are entered here so that the two levels of CDP control appear in your configuration notes.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# cdp run
SW1(config)# interface range gigabitethernet0/1 - 2
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 1
SW1(config-if-range)# cdp enable
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 1
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# interface vlan 1
SW1(config-if)# ip address 192.168.12.11 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 192.168.12.1
SW1(config)# end
SW1# show ip interface brief | include up
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# cdp run
SW2(config)# interface gigabitethernet0/2
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 1
SW2(config-if)# cdp enable
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# interface vlan 1
SW2(config-if)# ip address 192.168.12.12 255.255.255.0
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# ip default-gateway 192.168.12.1
SW2(config)# end
```

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# cdp run
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 192.168.12.1 255.255.255.0
R1(config-if)# cdp enable
R1(config-if)# no shutdown
R1(config-if)# end
```

Set PC-A using **Desktop → IP Configuration → Static**, including the exact mask and gateway in the table.

:::expected
After the ports become operational, each switch SVI becomes up/up because VLAN 1 has active forwarding members, and the console logs `%LINEPROTO-5-UPDOWN: Line protocol on Interface Vlan1, changed state to up`. On SW1, `show ip interface brief | include up` lists FastEthernet0/1, GigabitEthernet0/1, GigabitEthernet0/2 and Vlan1 with 192.168.12.11. GigabitEthernet0/2 comes up only once R1's Gi0/0 is enabled, so repeat the command after configuring R1 if it is missing. On R1, `show ip interface brief` shows GigabitEthernet0/0 with 192.168.12.1 as `up` and `up`, and the interfaces you did not configure as `administratively down`. Check each network device and PC-A's `ipconfig` before continuing.
:::

```state
{"status":"Built · named · addressed","cabled":true,"addressed":true,"led":true,"focus":["S1","S2","R"],"chips":[{"node":"S1","text":"SW1#"},{"node":"S2","text":"SW2#"},{"node":"R","text":"R1#"}],"rows":[["SW1, SW2 VLAN 1","192.168.12.11, .12 · up/up"],["R1 Gi0/0","192.168.12.1 · enabled"],["PC-A","192.168.12.100 · gateway .1"],["CDP","cdp run · cdp enable on Gi ports"]]}
```

## Step 2: Read the CDP tables from both ends

Before collecting output, draw the expected rows for each network device using the cable table. Do not expect PC-A to advertise. Run the following on SW1, then run the same three show commands on SW2 and R1 at their privileged prompts.

```ios SW1
SW1# show cdp
SW1# show cdp interface
SW1# show cdp neighbors
```

:::expected
`show cdp` prints `Sending CDP packets every 60 seconds`, `Sending a holdtime value of 180 seconds` and `Sending CDPv2 advertisements is enabled`. `show cdp interface` lists every interface with the same two timers; on a 2960 it pauses at `--More--` several times, so press the space bar until the prompt returns.

Allow periodic advertisements to arrive; a row can take up to a minute to appear. `show cdp neighbors` has the columns Device ID, Local Intrfce, Holdtme, Capability, Platform and Port ID. SW1 should identify SW2 on its `Gig 0/1`, remote `Gig 0/2`, with capability `S` and platform `2960`, and R1 on its `Gig 0/2`, remote `Gig 0/0`, with capability `R` and platform `C2900`. SW2 should identify SW1 on its Gi0/2, remote Gi0/1. R1 should identify SW1 on its Gi0/0, remote Gi0/2. PC-A is not expected to advertise CDP. If a row is absent, check both device-wide and interface CDP state before changing addresses.

SW1 may also list a device called `Switch` on Gi0/1. That is SW2 under its factory name, heard before you entered `hostname SW2`. Nothing refreshes that row, so its Holdtme only falls, and it is gone within three minutes. It is your first stale entry: a neighbor table reports what was heard, not what is connected now.
:::

```state
{"status":"Neighbors from both ends","tone":"ok","focus":["S1","S2","R"],"flows":[{"path":["S2","S1"],"label":"SW2 CDP advertisement","tags":{"S1":"SW2 · local Gi0/1 · remote Gi0/2"}},{"path":["R","S1"],"label":"R1 CDP advertisement","tags":{"S1":"R1 · local Gi0/2 · remote Gi0/0"}},{"path":["S1",["S2","R"]],"label":"SW1 CDP advertisements","tags":{"S2":"SW1 · local Gi0/2 · remote Gi0/1","R":"SW1 · local Gi0/0 · remote Gi0/2"}}],"chips":[{"node":"P","text":"No CDP advertised"}],"rows":[["SW1 table","SW2 on Gi0/1 · R1 on Gi0/2","ok"],["SW2 table","SW1 on Gi0/2, remote Gi0/1","ok"],["R1 table","SW1 on Gi0/0, remote Gi0/2","ok"],["PC-A","Not expected to advertise","dim"]]}
```

## Step 3: Correct an inaccurate drawing

Treat this as the inherited record, written before the last recabling: **SW1 Gi0/1 → SW2 Gi0/1**, **SW1 Gi0/2 → R1 Gi0/1**, and **SW1 Fa0/1 → PC-A Fa0**. Create a correction table with the old claim, your observation, the reverse observation, and the proposed connection. Keep the command's device name attached to each local interface. Mark any claim the neighbor tables cannot confirm, and say what other evidence you would use.

:::solution Compare your correction table
The first two claims each have the right local port and the wrong far end. SW1's table shows SW2 on local Gi0/1 with port ID Gi0/2, and SW2's table shows SW1 on local Gi0/2 with port ID Gi0/1, so the correction is **SW1 Gi0/1 → SW2 Gi0/2**. SW1's table shows R1 on local Gi0/2 with port ID Gi0/0, and R1's table confirms local Gi0/0, so the correction is **SW1 Gi0/2 → R1 Gi0/0**. Both are now confirmed from both ends.

The third claim may be right, but CDP cannot confirm it: PC-A runs no discovery protocol, so no table lists it. Use other evidence, such as PC-A's MAC address (from `ipconfig /all`) learned on Fa0/1 in `show mac address-table`, or the cable itself.
:::

```state
{"status":"Inherited record to check","focus":["S1"],"chips":[{"node":"S2","text":"Inherited: SW1 Gi0/1 → SW2 Gi0/1"},{"node":"R","text":"Inherited: SW1 Gi0/2 → R1 Gi0/1"},{"node":"P","text":"Inherited: SW1 Fa0/1 → PC-A"}],"rows":[["Evidence","Neighbor tables from both ends"],["Correction table","Claim · observation · reverse · proposal"]]}
```

## Step 4: Separate advertised addresses from reachability

Before testing, state whether a fresh neighbor entry alone guarantees a successful management ping. Inspect detailed records, then test the management address independently.

```ios SW1
SW1# show cdp neighbors detail
SW1# ping 192.168.12.12
```

From PC-A, ping `192.168.12.11`, `.12`, and `.1` using the full addresses. Record the address each detailed record advertises.

:::expected
The detailed record for SW2 reads `Device ID: SW2`, `IP address : 192.168.12.12`, `Platform: cisco 2960, Capabilities: Switch` and `Interface: GigabitEthernet0/1, Port ID (outgoing port): GigabitEthernet0/2`, followed by the holdtime, the IOS version, `advertisement version: 2` and `Duplex: full`. R1's record shows `IP address : 192.168.12.1` and `Platform: cisco C2900, Capabilities: Router`. The output pauses at `--More--`.

With the given address plan and operational VLAN, repeated pings should receive replies. The first ping to an address can lose an echo or two while ARP resolves: SW1's first attempt can print `..!!!` and `Success rate is 60 percent (3/5)`, and PC-A's can begin with one `Request timed out.` Repeat the ping and every echo is answered. PC-A's replies show `TTL=255`. That is additional IP evidence. The neighbor table is not the reason the ping succeeds, as the next test shows.
:::

Now give SW2 a management address in the wrong subnet, as a typing slip would. Predict three things: whether SW1 still lists SW2, which address SW1's detail record shows, and whether SW1 can ping SW2.

```ios SW2
SW2# configure terminal
SW2(config)# interface vlan 1
SW2(config-if)# ip address 192.168.21.12 255.255.255.0
SW2(config-if)# end
```

Wait one CDP interval, 60 seconds, so SW2's next advertisement reaches SW1; until it arrives, SW1's record still shows the old address. Then on SW1:

```ios SW1
SW1# show cdp neighbors
SW1# show cdp neighbors detail
SW1# ping 192.168.12.12
SW1# ping 192.168.21.12
```

:::expected
SW1 still lists SW2 on local Gi0/1, port ID Gi0/2: the cable and CDP are untouched. The detail record now advertises `192.168.21.12`, the address SW2 actually has. `show cdp entry SW2` prints that one record without R1's. Both pings fail. `ping 192.168.12.12` prints `.....`: nothing owns that address any more. `ping 192.168.21.12` prints `.U.U.`: the address is outside SW1's subnet, so SW1 sends the echoes to its gateway R1, which has no route to that network and answers with an unreachable message, shown as `U`. A fresh neighbor entry proves adjacency, not IP reachability. The detail record is still useful here: it shows the wrong address without a login to SW2.

Restore SW2's address, then repeat SW1's ping to 192.168.12.12; it succeeds again, though the first echo can be lost while ARP resolves.

```ios SW2
SW2# configure terminal
SW2(config)# interface vlan 1
SW2(config-if)# ip address 192.168.12.12 255.255.255.0
SW2(config-if)# end
```
:::

```state
{"status":"Management pings succeed","tone":"ok","focus":["S1","P"],"flows":[{"path":["S1","S2"],"back":true,"label":"SW1 pings 192.168.12.12"},{"path":["P","S1"],"back":true,"label":"PC-A pings 192.168.12.11"},{"path":["P","S1","S2"],"back":true,"label":"PC-A pings 192.168.12.12"},{"path":["P","S1","R"],"back":true,"label":"PC-A pings 192.168.12.1"}],"rows":[["SW1 → 192.168.12.12","Replies","ok"],["PC-A → .11, .12, .1","Replies","ok"],["Why they work","Address plan and VLAN, not CDP"],["SW2 at 192.168.21.12","CDP still lists SW2 · ping fails","bad"],["SW2 restored","192.168.12.12 replies","ok"]]}
```

## Step 5: Inspect the configured timers and cached lifetime

```ios SW1
SW1# show cdp
SW1# show cdp neighbors
```

Repeat the neighbor view after a short interval and record changes. Also inspect `show cdp` on SW2 to identify the timer and holdtime SW2 advertises. Do not change timers merely to make the observed number match the lesson.

:::expected
`show cdp` reports the defaults: advertisements every 60 seconds and a holdtime of 180 seconds. In the neighbor table, Holdtme counts down and jumps back toward 180 each time SW2's next advertisement arrives. The value is set by the sender, SW2, not by SW1.
:::

```state
{"status":"Holdtime refreshes","focus":["S1","S2"],"flows":[{"path":["S2","S1"],"label":"SW2 CDP advertisement","tags":{"S1":"Holdtime reset to SW2's value"}}],"rows":[["Referenced defaults","60 s timer · 180 s holdtime"],["Remaining holdtime","Falls, then refreshes on arrival"],["Lifetime set by","The neighbor, SW2"]]}
```

## Step 6: Enable LLDP explicitly and compare identities

LLDP is off by default, so start it globally on both switches. The timers stay at their defaults of 30 seconds and 120 seconds. The `lldp transmit` and `lldp receive` lines are already the default once LLDP runs; entering them makes the two directions visible before you turn one off in step 7.

```ios SW1
SW1# configure terminal
SW1(config)# lldp run
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# lldp transmit
SW1(config-if)# lldp receive
SW1(config-if)# end
SW1# show lldp
SW1# show lldp neighbors detail
```

```ios SW2
SW2# configure terminal
SW2(config)# lldp run
SW2(config)# interface gigabitethernet0/2
SW2(config-if)# lldp transmit
SW2(config-if)# lldp receive
SW2(config-if)# end
SW2# show lldp
SW2# show lldp neighbors detail
```

:::expected
Before `lldp run`, `show lldp` answers `% LLDP is not enabled`. Afterward it prints `Status: ACTIVE`, `LLDP advertisements are sent every 30 seconds` and `LLDP hold time advertised is 120 seconds`. While only SW1 runs LLDP, its `show lldp neighbors detail` prints just `Total entries displayed: 0`: there is nothing to hear yet.

About 30 seconds after SW2 starts, each switch learns the other. A SW1 observation is **system name SW2, local Gi0/1, remote port Gi0/2, bridge capability B**. The detail record gives `Chassis id:` as a MAC address, then `Port id: Gig0/2`, `Port Description: GigabitEthernet0/2`, `System Name: SW2`, `Time remaining:` in seconds, `System Capabilities: B` and `Management Addresses - not advertised`. CDP shows capability `S` for the same switching function, and CDP did advertise the management address. LLDP IDs can differ in format; use the actual advertised IDs and descriptions.

The shorter `show lldp neighbors` prints one row per neighbor, here SW2, `Gig0/1`, `120`, `B`, `Gig0/2`, and `Total entries displayed: 1`. In Packet Tracer its Hold-time column stays at 120; it does not count down the way CDP's Holdtme does.
:::

```state
{"status":"LLDP learned both ways","tone":"ok","focus":["S1","S2"],"flows":[{"path":["S2","S1"],"label":"SW2 LLDP advertisement","tags":{"S1":"LLDP: SW2 on Gi0/1 · remote Gi0/2"}},{"path":["S1","S2"],"label":"SW1 LLDP advertisement","tags":{"S2":"LLDP: SW1 learned on Gi0/2"}}],"chips":[{"node":"S1","text":"LLDP Gi0/1 tx · rx","tone":"ok"},{"node":"S2","text":"LLDP Gi0/2 tx · rx","tone":"ok"}],"rows":[["LLDP timer / holdtime","Defaults: 30 s / 120 s"],["SW1 sees","SW2, local Gi0/1, remote Gi0/2","ok"],["SW2 capability","B in LLDP · CDP may show S"]]}
```

## Step 7: Create one-way LLDP visibility

Write a two-row prediction first: whether SW1 can refresh SW2, and whether SW2 can refresh SW1. Then stop only SW2's advertisements toward SW1. Leave SW2 receiving and leave all settings on SW1 unchanged.

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/2
SW2(config-if)# no lldp transmit
SW2(config-if)# end
SW2# show running-config
SW2# show lldp neighbors
```

On real IOS, `show lldp interface gigabitethernet0/2` shows the port's transmit and receive state; Packet Tracer does not have it, so read the `no lldp transmit` line under Gi0/2 in `show running-config`. `show running-config | begin Ethernet0/24` jumps straight to the two uplink ports. On SW1, inspect `show lldp neighbors detail` and `show cdp neighbors` over time.

:::expected
Under `interface GigabitEthernet0/2`, SW2's running configuration now shows `no lldp transmit`, and SW2 still lists SW1 in `show lldp neighbors`. SW1 can no longer refresh its LLDP entry for SW2; it disappears after any retained lifetime, or earlier if a shutdown advertisement is processed. In Packet Tracer 9.0.1, SW1 still listed SW2 a minute after the change and printed `Total entries displayed: 0` after two minutes, which is the 120-second hold time running out. All the while, SW1's `show cdp neighbors` kept listing SW2 and R1: CDP remains independently configured. Record the fault and the one setting that caused it before Step 9 restores it.
:::

```state
{"status":"One-way LLDP","tone":"bad","focus":["S2","S1"],"flows":[{"path":["S2","S1"],"label":"SW2 LLDP advertisement","stop":"S2","stopText":"Not sent · no lldp transmit"},{"event":["S1"],"tags":{"S1":"SW2 entry not refreshed · disappears"}},{"path":["S1","S2"],"label":"SW1 LLDP advertisement","tags":{"S2":"Still learns SW1 · receive on"}}],"chips":[{"node":"S2","text":"LLDP Gi0/2 tx off · rx on","tone":"bad"},{"node":"S1","text":"LLDP: SW2 listed","until":1},{"node":"S1","text":"LLDP: SW2 entry gone","tone":"bad","from":1}],"rows":[["SW1 learns SW2","Cannot refresh · entry disappears","bad"],["SW2 learns SW1","Continues","ok"],["One setting","SW2 Gi0/2 no lldp transmit"],["CDP","Configured separately"]]}
```

## Step 8: Limit discovery on the ordinary PC port

This lab PC has no phone or policy dependency. Disable unnecessary discovery on SW1 Fa0/1.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# no cdp enable
SW1(config-if)# no lldp transmit
SW1(config-if)# no lldp receive
SW1(config-if)# end
SW1# show cdp interface
```

:::expected
`show cdp interface` now begins at FastEthernet0/2: Fa0/1 has left the list. The policy affects the PC-facing port, not the interswitch uplink. PC-A can still ping the management addresses; removing discovery does not shut the port or implement a traffic-filtering policy. Record this intentional final difference from the original default configuration.
:::

```state
{"status":"PC port discovery off","tone":"warn","focus":["S1"],"flows":[{"path":["P","S1"],"back":true,"label":"PC-A pings 192.168.12.11"},{"path":["P","S1","S2"],"back":true,"label":"PC-A pings 192.168.12.12","tags":{"S1":"Fa0/1 forwards · discovery off"}}],"chips":[{"node":"S1","text":"Fa0/1: no CDP · no LLDP","tone":"warn"},{"node":"S2","text":"LLDP Gi0/2 tx off · rx on","tone":"bad"}],"rows":[["SW1 Fa0/1","CDP off · LLDP tx and rx off","warn"],["PC-A → management IPs","Still replies","ok"],["Uplinks","Discovery unchanged"],["SW2 LLDP transmit","Still off until Step 9","bad"]]}
```

## Step 9: Restore the uplink and save the verified map

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/2
SW2(config-if)# lldp transmit
SW2(config-if)# end
SW2# show lldp neighbors
```

Inspect both switches and verify fresh two-way learning before saving, and state why reenabling SW2 transmission restores SW1's ability to refresh the entry. Then run `copy running-config startup-config` at SW2's privileged prompt. Complete SW2's save prompt: if `Destination filename [startup-config]?` appears, press Enter and wait for the `SW2#` prompt. Save SW1 and R1 with `copy running-config startup-config`, accepting the destination filename if prompted. Save the project as `12-discovery-complete.pkt` and keep your corrected link table with it.

:::expected
Within about 30 seconds of `lldp transmit`, SW1's `show lldp neighbors` lists SW2 on `Gig0/1` with port ID `Gig0/2` again. Each save prints `Building configuration...` and `[OK]`. Both uplink directions are restored, the PC-port policy remains intentional, and the corrected map identifies both endpoints of each link.
:::

```state
{"status":"Uplink restored · saved","tone":"ok","focus":["S2","S1"],"flows":[{"path":["S2","S1"],"wait":1.6,"label":"SW2 LLDP advertisement","tags":{"S1":"SW2 LLDP entry learned again"}},{"path":["S1","S2"],"label":"SW1 LLDP advertisement","tags":{"S2":"Still learns SW1"}}],"chips":[{"node":"S2","text":"LLDP Gi0/2 tx off · rx on","tone":"bad","until":0},{"node":"S2","text":"LLDP Gi0/2 tx · rx","tone":"ok","from":0},{"node":"S1","text":"Fa0/1: no CDP · no LLDP"}],"rows":[["SW1 ↔ SW2 LLDP","Fresh learning both ways","ok"],["SW1 Fa0/1","Discovery off by policy"],["Saved","SW1, SW2, R1 startup-config","ok"],["Project","12-discovery-complete.pkt"]]}
```

## Evidence to keep

Keep a link table containing both device names, both ports, observation time and the source protocol. Include reverse observations and the separate management pings. For the LLDP fault, explain each learning direction before and after recovery. Preserve the old drawing alongside your justified correction.

## Troubleshooting

- Missing neighbor: check link state, device-wide process, local receive policy, remote transmit policy, and cache lifetime.
- LLDP absent but CDP present: inspect LLDP settings independently; CDP does not enable it.
- Neighbor present but management ping fails: check SVI state, VLAN, address, mask, and source reachability.
- Unexpected port ID: compare from the far device and inspect the cable before changing documentation.
- Unsupported command: use the full-table or `show running-config` alternative the step gives; do not claim the simulator executed it.

## Challenge

In a separate copy, move only SW2's cable end from Gi0/2 to Gi0/1. Configure the new SW2 interface as an enabled VLAN 1 access port with CDP, LLDP transmit, and LLDP receive. Predict which fields change in both switches' neighbor tables. Verify them, revise the link record, and save this variation separately.

:::solution Check your changed topology
The physical connection becomes **SW1 Gi0/1 → SW2 Gi0/1**. In SW1's row for SW2, the local port remains Gi0/1 and the remote port changes to Gi0/1. In SW2's row, the local port changes to Gi0/1 and the remote port remains SW1 Gi0/1. Management IPs do not need to change because both ports still serve VLAN 1.

A 2960 port that has never been configured already runs CDP and, once `lldp run` is set, LLDP in both directions. So the new link is learned as soon as it comes up, before you type the block below; the configuration records your intent, it does not start the discovery.

Stale entries are the part to watch. Straight after the move, SW1's `show cdp neighbors` lists SW2 twice on local `Gig 0/1`: the old row with port ID `Gig 0/2`, its Holdtme only falling, and the new row with port ID `Gig 0/1`. SW1's `show lldp neighbors` shows the same pair and `Total entries displayed: 2`. SW2's CDP table also lists SW1 twice, once on local `Gig 0/2` and once on local `Gig 0/1`, while its LLDP table already shows only the new row. Within about three minutes every stale row has expired and each table holds one row for the link. That is Packet Tracer 9.0.1. A real switch removes a port's entries as soon as its link drops, so there the old rows vanish at the move. Allow that to happen and fresh advertisements to arrive before calling the map verified.

One suitable configuration of the newly connected SW2 port is:

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 1
SW2(config-if)# cdp enable
SW2(config-if)# lldp transmit
SW2(config-if)# lldp receive
SW2(config-if)# no shutdown
SW2(config-if)# end
SW2# show cdp neighbors
SW2# show lldp neighbors
```

Inspect SW1 as well, and repeat PC-A's management pings to confirm the cable move preserved the original IP service; the first echo to 192.168.12.12 can time out. Save the variation after these checks.
:::
