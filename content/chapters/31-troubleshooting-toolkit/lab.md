---
title: Diagnose six faults on a two-router path
environment: packet-tracer
devices: ["2 × 2911 routers (R1, R2)", "2 × 2960 switches (SW1, SW2)", "1 × PC-PT (PC-A)", "1 × Server-PT (SRV)"]
minutes: 45
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

You will build a working two-router network, record its baseline, then break it six ways, one at a time: a missing return route, a shut interface, a port in the wrong VLAN, a wrong DNS record, a duplex mismatch and an err-disabled port. Each fault is the kind the lesson's tools are meant to find. For each one, record the symptom, the output that identifies the cause, the repair, and a retest from PC-A. Also note which of the lesson's methods your first test followed: bottom-up, top-down, divide-and-conquer or follow-the-path.

The core lab, Steps 1–6, takes about 45 minutes: you build and record the baseline, then diagnose and repair the two routing-path faults (the missing return route and the shut interface), ending with a verified, saved network. The optional extension, Steps 7–13, adds about 55 minutes: the wrong access VLAN, the wrong DNS answer, a duplex mismatch with interface counters to read, an err-disabled port and the final save.

The configuration blocks are given to you; the work is in the diagnosis. Keep a table with one row per test: source, destination, your prediction, and the result. All 13 steps were run in Packet Tracer 9.0.1, and the output quoted in them is what its 2911 routers, 2960 switches, PC and server print; your MAC addresses, timestamps and timings will differ. The Challenge is a paper exercise. Packet Tracer differs from real equipment in two places that matter here, and the steps say so: it takes a link down on a duplex mismatch, and the far end of a shut link shows and logs less than real IOS does.

## Topology

```diagram
{"type":"topology","title":"Two LANs with a routed transit","caption":"The server and client each need their local gateway; R2 also needs a route back to the client LAN.","nodes":[{"id":"PC","kind":"pc","label":"PC-A","sub":"10.0.10.50/24","x":1,"y":1},{"id":"S1","kind":"switch","label":"SW1","sub":"VLAN 10","x":4,"y":1},{"id":"R1","kind":"router","label":"R1","x":8,"y":1},{"id":"R2","kind":"router","label":"R2","x":8,"y":5},{"id":"S2","kind":"switch","label":"SW2","sub":"VLAN 20","x":4,"y":5},{"id":"SRV","kind":"server","label":"SRV","sub":"10.0.20.10/24","x":1,"y":5}],"links":[{"from":"PC","to":"S1","toLabel":"Fa0/1"},{"from":"S1","to":"R1","fromLabel":"Fa0/24","toLabel":"Gi0/0"},{"from":"R1","to":"R2","fromLabel":"Gi0/1","toLabel":"Gi0/1","label":"10.0.99.0/30","accent":true},{"from":"R2","to":"S2","fromLabel":"Gi0/0","toLabel":"Fa0/24"},{"from":"S2","to":"SRV","fromLabel":"Fa0/1"}]}
```

| Device/interface | Address and mask | Connection/cable |
|---|---|---|
| PC-A FastEthernet0 | 10.0.10.50, 255.255.255.0; gateway 10.0.10.1; DNS 10.0.20.10 | SW1 Fa0/1, straight-through |
| R1 Gi0/0 | 10.0.10.1, 255.255.255.0 | SW1 Fa0/24, straight-through |
| R1 Gi0/1 | 10.0.99.1, 255.255.255.252 | R2 Gi0/1, crossover or Auto-Connect |
| R2 Gi0/1 | 10.0.99.2, 255.255.255.252 | R1 Gi0/1, same transit cable |
| R2 Gi0/0 | 10.0.20.1, 255.255.255.0 | SW2 Fa0/24, straight-through |
| SRV FastEthernet0 | 10.0.20.10, 255.255.255.0; gateway 10.0.20.1; DNS 10.0.20.10 | SW2 Fa0/1, straight-through |

All devices are fresh lab devices. Switch ports are access ports, with no trunks required. Leave 10.0.20.99 unused for a later DNS fault. This is an isolated simulated network; no Internet connection or NAT is required.

## Step 1: Build the complete baseline

Cable the listed ports. Set PC-A and SRV under Desktop → IP Configuration. Open each Cisco CLI, decline the initial setup dialog if offered, and configure the following. The two logging lines on each router timestamp log messages and keep them in a memory buffer, so that `show logging` has something to show after a fault. On current IOS you can add a level after the buffer size, such as `logging buffered 16384 informational`; Packet Tracer accepts only the size.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# interface gigabitethernet0/1
R1(config-if)# ip address 10.0.99.1 255.255.255.252
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# ip route 10.0.20.0 255.255.255.0 10.0.99.2
R1(config)# service timestamps log datetime msec
R1(config)# logging buffered 16384
R1(config)# end
```

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/1
R2(config-if)# ip address 10.0.99.2 255.255.255.252
R2(config-if)# no shutdown
R2(config-if)# interface gigabitethernet0/0
R2(config-if)# ip address 10.0.20.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# ip route 10.0.10.0 255.255.255.0 10.0.99.1
R2(config)# service timestamps log datetime msec
R2(config)# logging buffered 16384
R2(config)# end
```

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# vlan 20
SW1(config-vlan)# name FAULT-TEST
SW1(config-vlan)# exit
SW1(config)# interface range fastethernet0/1, fastethernet0/24
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# vlan 20
SW2(config-vlan)# name SERVERS
SW2(config-vlan)# exit
SW2(config)# interface range fastethernet0/1, fastethernet0/24
SW2(config-if-range)# switchport mode access
SW2(config-if-range)# switchport access vlan 20
SW2(config-if-range)# no shutdown
SW2(config-if-range)# end
```

On SRV → Services, turn HTTP and DNS On. Add A record `app.lab.example` with address `10.0.20.10`, and a second A record `fresh.lab.example` with the same address. Leave DHCP Off on SRV. Wait for switch ports to reach forwarding before testing.

:::expected
The router interfaces become up/up with the table's addresses. SW1 VLAN 10 contains Fa0/1 and Fa0/24; SW2 VLAN 20 contains its two used ports. Both static routes are installed. Both DNS records point to 10.0.20.10.
:::

```state
{"status":"Baseline built","led":true,"focus":["R1","R2","S1","S2"],"chips":[{"node":"R1","text":"S 10.0.20.0/24 via 10.0.99.2"},{"node":"R2","text":"S 10.0.10.0/24 via 10.0.99.1"},{"node":"SRV","text":"HTTP On · DNS On"}],"rows":[["Router interfaces","Up/up · table addresses","ok"],["Static routes","Both installed","ok"],["Access VLANs","SW1 VLAN 10 · SW2 VLAN 20"],["DNS A records","app, fresh.lab.example → .20.10"]]}
```

## Step 2: Record a healthy path and a sourced test

Before testing, fill the prediction column for PC-A to its gateway, PC-A to the server, R1 using its transit source, and R1 using its LAN source. Identify the reply destination in each case. For the browser, record both the intended name and the numeric address separately.

On PC-A run these commands, then open Web Browser to `http://10.0.20.10` and `http://app.lab.example`.

```text
ipconfig /all
ping 10.0.10.1
ping 10.0.20.10
nslookup app.lab.example
tracert 10.0.20.10
```

On R1, compare two source addresses with the extended ping: type `ping` and press Enter, give target `10.0.20.10`, answer `y` at "Extended commands", enter the source at "Source address or interface" and accept the other defaults. Run it once with source `10.0.99.1` and once with `10.0.10.1`. Use the same method for every sourced ping in this lab. On real IOS you can also type `ping 10.0.20.10 source 10.0.99.1` on one line; Packet Tracer does not accept that form.

```ios R1
R1# show ip interface brief
R1# show ip route
R1# show arp
R1# show cdp neighbors
R1# ping
R1# ping
R1# traceroute 10.0.20.10
R1# copy running-config startup-config
```

```ios R2
R2# show ip route
R2# show logging
R2# copy running-config startup-config
```

```ios SW1
SW1# show interfaces status
SW1# show mac address-table
SW1# copy running-config startup-config
```

```ios SW2
SW2# copy running-config startup-config
```

Accept the destination filename prompt with Enter. Save the project as `toolkit-baseline.pkt`, then use Save As `toolkit-work.pkt` before injecting faults. Record PC-A's actual MAC address from its configuration/PC output.

:::expected
Both sourced pings print `!!!!!` and the client tests succeed. PC-A's first ping to SRV can lose its first one or two echoes while ARP resolves at each hop; repeat it for four replies with `TTL=126` (128 less one for each router). The gateway replies with `TTL=255`. `ipconfig /all` stops at `--More--`: press Space before you type the next command, or its first letter is swallowed. `nslookup` prints `Non-authoritative answer:` followed by `Name:   app.lab.example` and `Address:   10.0.20.10`, and both web addresses load the server's page. PC-A's `tracert` lists 10.0.10.1, 10.0.99.2 and 10.0.20.10. R1's own `traceroute` starts one hop later: 10.0.99.2, then 10.0.20.10. IOS sends UDP probes where the PC's `tracert` sends ICMP echoes, but both read the Time Exceeded replies from each router.

`show logging` on R2 stops at `--More--`; press Space to reach the buffered messages. Packet Tracer prints each buffered message twice, and once timestamps are on it drops the leading `%` from the `SYS-5` lines. SW1's MAC table lists PC-A's address on Fa0/1 and R1's on Fa0/24, both in VLAN 10, and `show interfaces status` lists both ports as `connected`, `a-full`, `a-100`. The next-hop ARP entries and PC MAC appear after relevant traffic; a successful test is stronger evidence than assuming an entry must already exist.
:::

```state
{"status":"Healthy baseline","tone":"ok","focus":["R1"],"flows":[{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10","tags":{"R1":"S 10.0.20.0/24 via 10.0.99.2"},"backTags":{"R2":"S 10.0.10.0/24 via 10.0.99.1"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.99.1","tags":{"R1":"Source 10.0.99.1 · transit"},"backTags":{"SRV":"Reply to 10.0.99.1"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.10.1","tags":{"R1":"Source 10.0.10.1 · LAN address"},"backTags":{"SRV":"Reply to 10.0.10.1"}}],"chips":[{"node":"SRV","text":"app.lab.example → 10.0.20.10","tone":"ok"}],"rows":[["PC-A to gateway and SRV","Pings and trace work","ok"],["R1 sourced pings","10.0.99.1 and 10.0.10.1 work","ok"],["app.lab.example","Resolves to .20.10 · HTTP works","ok"],["Saved","toolkit-baseline.pkt"]]}
```

## Step 3: Remove and diagnose the return route

Keep all client settings unchanged. Before removing the route, predict which of your four source/destination pairs should still work and which route each reply would need. Then remove only R2's return route:

```ios R2
R2# configure terminal
R2(config)# no ip route 10.0.10.0 255.255.255.0 10.0.99.1
R2(config)# end
R2# show ip route
```

```ios R1
R1# ping
R1# ping
```

Use the extended ping from Step 2 to `10.0.20.10`, first with source `10.0.99.1`, then with source `10.0.10.1`. Repeat PC-A's server-address ping and trace. The trace keeps going toward 30 hops, so stop it with Ctrl+C once the pattern is clear. Then switch to Simulation mode and set the event filter to ICMP and ARP: click Show All/None, then Edit Filters and tick the two protocols. Ping SRV once from PC-A and step through with Capture/Forward. Click the event in which the reply reaches R2 (Packet Tracer names it Router1 unless you renamed the icon) and read the text under its outbound Layer 3. Return to Realtime when you have read it.

:::expected
R2's table now holds only its connected and local routes. The transit-source ping prints `!!!!!` because R2 knows 10.0.99.0/30. The LAN-source ping prints `.....` and PC-A's ping prints four `Request timed out.` lines, because R2 now lacks a route to 10.0.10.0/24 and has no default. In Simulation the request reaches SRV and the reply comes back as far as R2, where the PDU information reads: "The routing table does not have a route to the destination IP address. The device drops the packet." R2 then sends an ICMP Host Unreachable message back to SRV, the sender of the dropped reply. A trace may lose later responses even while forward probes progress. PC-A's `tracert` lists 10.0.10.1 as hop 1 and then only timeouts: R2 receives each probe, but its Time Exceeded reply to 10.0.10.50 has no route home. The fault is at or beyond the last router that answered, on the forward or the return path. The route table establishes the cause here; source-test failure alone would also be compatible with source-based filtering.
:::

```state
{"status":"Return route removed","tone":"bad","focus":["R2"],"flows":[{"event":["R2"],"wait":1.6,"tags":{"R2":"Return route removed"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.99.1","tags":{"R1":"Source 10.0.99.1 · transit"},"backTags":{"R2":"Knows 10.0.99.0/30"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.10.1","tags":{"R1":"Source 10.0.10.1 · LAN address"},"backStop":"R2","backStopText":"No route to 10.0.10.0/24"},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10","backTags":{"SRV":"Replies to 10.0.10.50"},"backStop":"R2","backStopText":"No route to 10.0.10.0/24"}],"chips":[{"node":"R2","text":"S 10.0.10.0/24 via 10.0.99.1","until":0},{"node":"R2","text":"No route to 10.0.10.0/24","tone":"bad","from":0}],"rows":[["Source 10.0.99.1","Works · R2 knows 10.0.99.0/30","ok"],["Source 10.0.10.1, PC-A","Fail · no return route","bad"],["R2 default route","None"],["Decisive evidence","R2's route table"]]}
```

## Step 4: Restore the return route and verify the client

```ios R2
R2# configure terminal
R2(config)# ip route 10.0.10.0 255.255.255.0 10.0.99.1
R2(config)# end
R2# show ip route 10.0.10.50
```

```ios R1
R1# ping
```

Use the extended ping to `10.0.20.10` with source `10.0.10.1`. Check that Packet Tracer is back in Realtime. Repeat PC-A's ping and HTTP-by-name test. Write the cause and recovery evidence before continuing.

:::expected
`show ip route 10.0.10.50` prints `Routing entry for 10.0.10.0/24`, `Known via "static", distance 1, metric 0` and, under `Routing Descriptor Blocks:`, `* 10.0.99.1`. R2 selects the static return route through 10.0.99.1; the LAN-source ping prints `!!!!!` and client HTTP works. The earlier failure is resolved before another fault is introduced.
:::

```state
{"status":"Return route restored","tone":"ok","focus":["R2"],"flows":[{"event":["R2"],"wait":1.6,"tags":{"R2":"Static 10.0.10.0/24 restored"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.10.1","tags":{"R1":"Source 10.0.10.1 · LAN address"},"backTags":{"R2":"S 10.0.10.0/24 via 10.0.99.1"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10","backTags":{"R2":"S 10.0.10.0/24 via 10.0.99.1"}}],"chips":[{"node":"R2","text":"No route to 10.0.10.0/24","tone":"bad","until":0},{"node":"R2","text":"S 10.0.10.0/24 via 10.0.99.1","tone":"ok","from":0}],"rows":[["R2 lookup 10.0.10.50","Static route via 10.0.99.1","ok"],["LAN-source ping","Works","ok"],["PC-A ping, HTTP by name","Work","ok"]]}
```

## Step 5: Diagnose a shutdown at the far endpoint

Predict the local administrative state, the far-end link state, and whether PC-A's local gateway should remain reachable. Shut only R2's transit interface, then inspect both ends. In both logs, find the messages about Gi0/1, note each one's severity number, and decide which router's log names the cause.

```ios R2
R2# configure terminal
R2(config)# interface gigabitethernet0/1
R2(config-if)# shutdown
R2(config-if)# end
R2# show ip interface brief
R2# show logging
```

```ios R1
R1# show ip interface brief
R1# show ip route
R1# show cdp neighbors
R1# show logging
```

Repeat PC-A's gateway and server pings. Keep current evidence; do not clear logs.

:::expected
R2 reports Gi0/1 as `administratively down` / `down`. R1's end of the transit is no longer up/up, so R1 loses its static route to 10.0.20.0/24 and the connected and local 10.0.99.0 entries with it; only the two 10.0.10.0 entries remain. PC-A can still reach R1's LAN address but not SRV: its ping prints `Reply from 10.0.10.1: Destination host unreachable.`, which is R1 telling the PC that it has no route. `show cdp neighbors` on R1 still lists R2 until the entry's holdtime runs out; a cached CDP entry does not override the current link state. R2's administrative state directly identifies the deliberate shutdown.

R2 logs `%LINK-5-CHANGED: Interface GigabitEthernet0/1, changed state to administratively down`, severity 5 (notification), then `%LINEPROTO-5-UPDOWN` for the line protocol going down. On real IOS, R1's Gi0/1 shows `down` / `down` and R1 logs `%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down`, severity 3 (error), and its own `%LINEPROTO-5-UPDOWN`. Packet Tracer shows less on R1: `show ip interface brief` lists Gi0/1 as `up` / `down`, and the log holds only the `%LINEPROTO-5-UPDOWN` line. Either way, only R2's message says "administratively down", so R2's log names the cause: someone shut the interface. R1's log shows only that it lost the link.
:::

```state
{"status":"R2 Gi0/1 shut","tone":"bad","focus":["R2","R1"],"cut":[["R1","R2"]],"flows":[{"path":["PC","S1","R1"],"back":true,"label":"PC-A pings its gateway 10.0.10.1"},{"path":["PC","S1","R1","R2"],"label":"PC-A pings 10.0.20.10","stop":"R1","stopText":"No usable next hop 10.0.99.2"}],"roles":[{"node":"R2","peer":"R1","text":"admin down","tone":"bad"},{"node":"R1","peer":"R2","text":"protocol down","tone":"bad"}],"rows":[["R2 Gi0/1","Administratively down","bad"],["R1 Gi0/1","Line protocol down","bad"],["PC-A to 10.0.10.1","Still replies","ok"],["PC-A to SRV","Destination host unreachable","bad"]]}
```

## Step 6: Restore the transit interface

```ios R2
R2# configure terminal
R2(config)# interface gigabitethernet0/1
R2(config-if)# no shutdown
R2(config-if)# end
R2# show ip interface brief
```

```ios R1
R1# show ip route
R1# ping
```

Use the extended ping to `10.0.20.10` with source `10.0.10.1`. Repeat the client's server ping and HTTP test after convergence. This ends the core lab. If you stop here, save R1 and R2 with `copy running-config startup-config` and save the project as `toolkit-core.pkt`.

:::expected
R2 logs `%LINK-5-CHANGED: Interface GigabitEthernet0/1, changed state to up` and the line protocol coming up. The transit becomes up/up, R1's static route and its 10.0.99.0 entries return, and both sourced and client tests work. R1's first sourced echo can be lost while ARP resolves the next hop again, which prints `.!!!!`. Record restoration separately from the earlier fault evidence.
:::

```state
{"status":"Transit restored","tone":"ok","focus":["R2","R1"],"flows":[{"event":["R2","R1"],"wait":1.6,"tags":{"R2":"no shutdown · Gi0/1 up/up","R1":"Gi0/1 up/up · routes installed"}},{"path":["R1","R2","S2","SRV"],"back":true,"label":"R1 pings 10.0.20.10 from 10.0.10.1","tags":{"R1":"Source 10.0.10.1 · LAN address"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10","tags":{"R1":"S 10.0.20.0/24 via 10.0.99.2"}}],"rows":[["Transit Gi0/1","Up/up at both ends","ok"],["Routes","Intended routes installed","ok"],["Sourced and client tests","Work","ok"]]}
```

## Step 7: Extension: Move the client into the wrong access VLAN

Predict the physical link state, VLAN used for new source-MAC learning, and gateway reachability before applying this one change. Do not change the PC address or clear tables to make the display match a prediction.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport access vlan 20
SW1(config-if)# end
SW1# show interfaces status
SW1# show vlan brief
```

Keep PC-A's 10.0.10.50/24 settings unchanged. Ping its gateway, then inspect the MAC table. On R1, ping 10.0.10.50 and inspect ARP. Old MAC and ARP entries can stay in the tables for a while; judge by the current VLAN configuration and by entries from new frames.

```ios SW1
SW1# show mac address-table
```

```ios R1
R1# ping 10.0.10.50
R1# show arp
```

:::expected
`show interfaces status` still lists Fa0/1 as `connected`, now with `20` in the Vlan column, and `show vlan brief` lists Fa0/1 under VLAN 20 FAULT-TEST while Fa0/24 stays alone in VLAN 10 USERS. PC-A's gateway ping prints four `Request timed out.` lines despite the link being up. The MAC table now holds PC-A's address in VLAN 20 on Fa0/1 and R1's in VLAN 10 on Fa0/24: the two can no longer exchange frames. R1's ping to 10.0.10.50 prints `.....`, yet `show arp` on R1 still lists 10.0.10.50 with PC-A's MAC address. That entry is stale: it was learned before the change and has not aged out. The mismatched VLAN membership supplies the decisive evidence.
:::

```state
{"status":"PC-A in VLAN 20","tone":"bad","focus":["S1"],"flows":[{"event":["S1"],"wait":1.6,"tags":{"S1":"Fa0/1 → access VLAN 20"}},{"path":["PC","S1","R1"],"label":"PC-A pings its gateway 10.0.10.1","stop":"S1","stopText":"VLAN 20 · Fa0/24 is in VLAN 10"},{"path":["R1","S1","PC"],"label":"R1 pings 10.0.10.50","stop":"S1","stopText":"PC-A's Fa0/1 is now VLAN 20"}],"roles":[{"node":"S1","peer":"PC","text":"VLAN 10","until":0},{"node":"S1","peer":"PC","text":"VLAN 20","tone":"bad","from":0},{"node":"S1","peer":"R1","text":"VLAN 10"}],"chips":[{"node":"S1","text":"PC-A MAC learned in VLAN 20","tone":"bad","from":1}],"rows":[["PC link","Still connected · up"],["PC-A MAC","Learned in VLAN 20","bad"],["PC-A ↔ gateway","Fails despite link up","bad"],["R1 ARP for .50","Stale entry still listed","dim"]]}
```

## Step 8: Extension: Restore the client VLAN

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport access vlan 10
SW1(config-if)# end
SW1# show vlan brief
```

Repeat gateway and server pings from PC-A, then inspect the MAC table again.

:::expected
PC-A's VLAN 20 entry leaves the MAC table as soon as the port leaves VLAN 20. The port then spends about 30 seconds in spanning tree's listening and learning states in VLAN 10 before it forwards, so a gateway ping sent straight after the change loses echoes; repeat it. After that the gateway and server pings work, and PC-A's address appears in VLAN 10 on Fa0/1. Judge current forwarding from the test and the intended configuration.
:::

```state
{"status":"Client VLAN restored","tone":"ok","focus":["S1"],"flows":[{"event":["S1"],"wait":1.6,"tags":{"S1":"Fa0/1 → access VLAN 10"}},{"path":["PC","S1","R1"],"back":true,"label":"PC-A pings its gateway 10.0.10.1"},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10"}],"roles":[{"node":"S1","peer":"PC","text":"VLAN 20","tone":"bad","until":0},{"node":"S1","peer":"PC","text":"VLAN 10","from":0},{"node":"S1","peer":"R1","text":"VLAN 10"}],"chips":[{"node":"S1","text":"PC-A MAC learned in VLAN 20","tone":"bad","until":0},{"node":"S1","text":"PC-A MAC in VLAN 10 · Fa0/1","tone":"ok","from":1}],"rows":[["PC-A MAC","VLAN 10 on Fa0/1","ok"],["Gateway and server pings","Work","ok"],["Old VLAN 20 entry","Removed with the change","dim"]]}
```

## Step 9: Extension: Introduce a valid but wrong DNS answer

Predict whether the direct-IP HTTP test, the new DNS answer, and the name-based HTTP test should agree. Choose a check that distinguishes a wrong received answer from a DNS timeout before changing the record.

On SRV → Services → DNS, click the `app.lab.example` row, change Address to `10.0.20.99`, the unused address, and click Save. Keep `fresh.lab.example` unchanged. On PC-A run the three commands below, then open `http://10.0.20.10` and `http://app.lab.example` in the Web Browser.

```text
nslookup app.lab.example
ping 10.0.20.10
ping app.lab.example
```

To inspect the DNS response itself, switch to Simulation and set the event filter to DNS only (Show All/None, then Edit Filters). Run `nslookup app.lab.example` again and press Capture/Forward until the reply is back at PC-A. Click that last event and open Inbound PDU Details. Return to Realtime afterwards.

:::expected
`nslookup` asks the server each time, so the new answer appears at once: `Non-authoritative answer:`, `Name:   app.lab.example`, `Address:   10.0.20.99`. The service by address remains reachable: `ping 10.0.20.10` gets four replies and `http://10.0.20.10` loads. By name it cannot be reached: `ping app.lab.example` starts with `Pinging 10.0.20.99` and times out, and `http://app.lab.example` ends in `Request Timeout` after about half a minute. In Simulation the reply that reaches PC-A is a UDP segment from source port 53, and its DNS Answer section holds `NAME: app.lab.example` and `IP: 10.0.20.99`, with `ANCOUNT:1` in the header. This is a received positive answer containing wrong design data, distinct from NXDOMAIN or silence. Record what was actually queried and returned.
:::

```state
{"status":"Wrong DNS answer","tone":"bad","focus":["SRV"],"flows":[{"event":["SRV"],"wait":1.6,"tags":{"SRV":"app.lab.example → 10.0.20.99"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"nslookup app.lab.example","backTags":{"SRV":"Answers A 10.0.20.99","PC":"Positive answer · wrong address"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10"}],"chips":[{"node":"SRV","text":"app.lab.example → 10.0.20.10","until":0},{"node":"SRV","text":"app.lab.example → 10.0.20.99","tone":"bad","from":0}],"rows":[["DNS answer","A 10.0.20.99 · not NXDOMAIN","bad"],["Ping 10.0.20.10","Works","ok"],["Connect by name","Cannot reach SRV","bad"],["fresh.lab.example","Unchanged"]]}
```

## Step 10: Extension: Restore DNS and verify the complete service

Restore `app.lab.example` → `10.0.20.10` the same way: click the row, correct the Address and click Save. If the server window reopens on another service, click DNS first. Repeat `nslookup app.lab.example` and the browser test by name. If an application on other equipment retains stale data, close and reopen it, and record the cache limitation instead of changing unrelated routing.

:::expected
`nslookup` returns `Address:   10.0.20.10` again and `http://app.lab.example` loads the server's page. Verify the returned address as well as the page. The four faults so far have all been repaired.
:::

```state
{"status":"DNS restored","tone":"ok","focus":["SRV"],"flows":[{"event":["SRV"],"wait":1.6,"tags":{"SRV":"app.lab.example → 10.0.20.10"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"nslookup app.lab.example","backTags":{"SRV":"Answers A 10.0.20.10"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A browses http://app.lab.example","tags":{"PC":"HTTP to 10.0.20.10"}}],"chips":[{"node":"SRV","text":"app.lab.example → 10.0.20.99","tone":"bad","until":0},{"node":"SRV","text":"app.lab.example → 10.0.20.10","tone":"ok","from":0}],"rows":[["DNS answer","A 10.0.20.10","ok"],["HTTP by name","Works","ok"],["Faults so far","All four repaired","ok"]]}
```

## Step 11: Extension: Find a duplex mismatch and read interface counters

On real equipment a duplex mismatch rarely stops a ping, so it is easy to miss: the link stays up, and frames are damaged only when both ends send at the same moment. Packet Tracer cannot model that. It takes the link down as soon as the two ends are hard-coded differently, so in this step the fault is loud. You will set the mismatch, read the duplex setting at each end, and then read supplied counters from the same mismatch on real equipment. Predict which command shows the duplex setting of each end. Then hard-code the two ends of the R1–SW1 link differently:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# speed 100
SW1(config-if)# duplex half
SW1(config-if)# end
```

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# speed 100
R1(config-if)# duplex full
R1(config-if)# end
```

Ping SRV from PC-A, then read both ends:

```ios SW1
SW1# show interfaces status
SW1# show interfaces fastethernet0/24
SW1# show logging
```

```ios R1
R1# show interfaces gigabitethernet0/0
R1# show logging
```

:::expected
In Packet Tracer the link goes down when R1 is set to full duplex. SW1 logs `%LINK-3-UPDOWN: Interface FastEthernet0/24, changed state to down` and the matching `%LINEPROTO-5-UPDOWN`, R1 logs `%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0, changed state to down`, and PC-A's ping times out. `show interfaces status` on SW1 lists Fa0/24 as `notconnect` with Duplex `half` and Speed `100`. SW1's `show interfaces` reads `FastEthernet0/24 is down, line protocol is down (disabled)` and `Half-duplex, 100Mb/s`; R1's reads `GigabitEthernet0/0 is up, line protocol is down (disabled)` and `Full Duplex, 100Mbps`. The two duplex lines are the evidence. Both `show logging` outputs stop at `--More--`; press Space to reach the newest messages.

Real equipment behaves differently, and that is the behaviour to remember. The link stays up/up, `show interfaces status` lists Fa0/24 as `connected` with `half` and `100`, and light pings usually still work; the mismatch shows itself as errors under load, not as a dead link. CDP compares the two ends and IOS logs a `%CDP-4-DUPLEX_MISMATCH` message on each, naming the local port and the neighbour's duplex. Packet Tracer logs no such message.
:::

Packet Tracer does not generate traffic errors, so read these supplied counters from the same mismatch on real equipment, taken one minute apart while a file copy was running:

| Counter | First reading | One minute later |
|---|---:|---:|
| SW1 Fa0/24 (half duplex): collisions | 1,210 | 1,462 |
| SW1 Fa0/24: late collision | 30 | 37 |
| SW1 Fa0/24: CRC | 0 | 0 |
| R1 Gi0/0 (full duplex): input errors | 120 | 145 |
| R1 Gi0/0: CRC | 120 | 145 |
| R1 Gi0/0: runts | 41 | 52 |
| R1 Gi0/0: collisions | 0 | 0 |

1. Which counters rose on each end during the minute, and by how much?
2. Why does the half-duplex end count late collisions, and the full-duplex end count CRC errors and runts?
3. A colleague wants to replace the cable. What does the pattern say instead?
4. What is the repair?

:::solution
1. SW1: collisions +252, late collisions +7, CRC unchanged. R1: input errors +25, CRC +25, runts +11. Only the change over a known interval matters; the totals include old history.
2. R1, at full duplex, sends whenever it has a frame. SW1, at half duplex, treats R1's frame arriving while it is sending as a collision; when that happens after the first 64 bytes it is a late collision. SW1 then stops sending mid-frame, so R1 receives cut-off frames: short ones count as runts, and all of them fail the checksum, which is the CRC count.
3. Late collisions on one end with CRC errors and runts on the other, on a short link, point to a duplex mismatch. A faulty cable would more typically show CRC errors without collisions, and the duplex lines already show the two ends disagree.
4. Make both ends match. Setting both to auto-negotiate is the usual fix; hard-coding both to the same speed and duplex also works.
:::

Repair the mismatch by returning both ends to auto-negotiation:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/24
SW1(config-if)# speed auto
SW1(config-if)# duplex auto
SW1(config-if)# end
SW1# show interfaces status
```

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# speed auto
R1(config-if)# duplex auto
R1(config-if)# end
R1# show interfaces gigabitethernet0/0
```

:::expected
The link comes back as soon as SW1 returns to auto: SW1 logs `%LINK-5-CHANGED: Interface FastEthernet0/24, changed state to up` and R1 logs its line protocol coming up. With both ends on auto they negotiate 100 Mb/s full duplex, the fastest mode both support: SW1 lists Fa0/24 as `connected`, `a-full` and `a-100`, where `a-` means negotiated, and R1 reads `GigabitEthernet0/0 is up, line protocol is up (connected)` and `Full Duplex, 100Mbps`. Fa0/24 waits about 30 seconds in spanning tree before it forwards, so PC-A's first ping to SRV can lose echoes; repeat it and it works.

On real equipment, do not stop with one end on auto and the other hard-coded. As the lesson explains, the auto end senses the speed but gets no duplex information and falls back to half duplex, which is the usual way a duplex mismatch arises. Packet Tracer does not model that fallback: there the link ran at full duplex with only SW1 back on auto.
:::

```state
{"status":"Duplex mismatch found and repaired","tone":"ok","focus":["S1","R1"],"flows":[{"event":["S1","R1"],"wait":1.6,"tags":{"S1":"Fa0/24 half · 100","R1":"Gi0/0 full · 100"}},{"event":["S1","R1"],"wait":1.6,"tags":{"S1":"auto · a-full a-100","R1":"auto · Full Duplex 100Mbps"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10"}],"roles":[{"node":"S1","peer":"R1","text":"half","tone":"bad","until":1},{"node":"R1","peer":"S1","text":"full","tone":"bad","until":1},{"node":"S1","peer":"R1","text":"a-full","tone":"ok","from":1},{"node":"R1","peer":"S1","text":"full","tone":"ok","from":1}],"rows":[["Half-duplex end","Collisions · late collisions","bad"],["Full-duplex end","CRC errors · runts","bad"],["In Packet Tracer","Link goes down instead","dim"],["Repair","Auto on both ends · 100 full","ok"],["PC-A to SRV","Works","ok"]]}
```

## Step 12: Extension: Recover an err-disabled port

Port security can shut a port by itself. Here it is set to allow only a MAC address that PC-A does not have. Predict what happens to Fa0/1 when PC-A next sends a frame, and what `show interfaces status` will say.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport port-security
SW1(config-if)# switchport port-security mac-address 0000.1111.2222
SW1(config-if)# end
```

Ping PC-A's gateway from PC-A, then on SW1:

```ios SW1
SW1# show interfaces status
SW1# show port-security interface fastethernet0/1
SW1# show logging
```

:::expected
The ping fails with four `Request timed out.` lines. PC-A's frame arrives from a MAC address that is not the one allowed, which is a violation; the default violation mode, shutdown, puts the port into the err-disabled state. `show interfaces status` lists Fa0/1 as `err-disabled`. `show port-security interface` shows `Port Status : Secure-shutdown`, `Violation Mode : Shutdown`, a violation count of 1 and PC-A's MAC address with `:10`, its VLAN, as the last source address. The log carries `%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/1, putting Fa0/1 in err-disable state.` and `%PORT_SECURITY-2-PSECURE_VIOLATION`, which names PC-A's MAC address and the port, beside the messages for the link going down. The cable is fine: the switch shut the port.
:::

Repair the cause first, then reset the port. An err-disabled port stays down until you shut it and enable it again:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# no switchport port-security mac-address 0000.1111.2222
SW1(config-if)# no switchport port-security
SW1(config-if)# shutdown
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces status
```

:::expected
Fa0/1 returns to `connected` in VLAN 10, and PC-A's pings to its gateway and to SRV work once the port has finished its 30-second spanning-tree wait; a ping sent sooner times out, so repeat it. `show port-security interface fastethernet0/1` now reads `Port Security : Disabled`, and its violation count stays at 1 as a record of what happened. If you only enter `shutdown` and `no shutdown` without removing the wrong MAC address, the next frame from PC-A disables the port again.
:::

```state
{"status":"Err-disabled port recovered","tone":"ok","focus":["S1"],"flows":[{"path":["PC","S1"],"label":"PC-A pings its gateway","stop":"S1","stopText":"Wrong MAC · port err-disabled"},{"event":["S1"],"wait":1.6,"tags":{"S1":"Port security removed · port restarted"}},{"path":["PC","S1","R1","R2","S2","SRV"],"back":true,"label":"PC-A pings 10.0.20.10"}],"chips":[{"node":"S1","text":"Fa0/1 err-disabled","tone":"bad","until":1},{"node":"S1","text":"Fa0/1 connected · VLAN 10","tone":"ok","from":1}],"rows":[["Cause","Port security · allowed MAC is not PC-A's","bad"],["Status","err-disabled · Secure-shutdown"],["Recovery","Fix the cause, then shutdown and no shutdown","ok"],["PC-A","Gateway and SRV reachable","ok"]]}
```

## Step 13: Extension: Save the verified final state

PC-A keeps its static baseline address. Check that both duplex settings are back to auto and that port security is off on SW1 Fa0/1: `show running-config | include port-sec|duplex|speed` on SW1 should print nothing. Verify both router interfaces, routes, switch membership, DNS response, and HTTP. Save each Cisco device from privileged EXEC with `copy running-config startup-config`, completing its destination prompt before moving to the next device, then save the project as `toolkit-complete.pkt`. Preserve `toolkit-baseline.pkt` separately.

:::expected
The final network has no outstanding injected fault. Four device startup configurations and the Packet Tracer project are saved; notes contain the original symptoms and the evidence supporting each repair. No debug or experimental capture is left running.
:::

### Evidence to keep

For each of the six faults, keep: your prediction, what you saw before the repair, the one output that showed the cause, the repair command, and the retest from PC-A. For the sourced pings, write down the source address you used. If a log or counter you expected did not appear, write that down too; a missing message is not a pass. Finish with one paragraph on what each of these proves on its own: a router ping, a route entry, a DNS answer and a web page loading.

```state
{"status":"Final state saved","tone":"ok","addressed":false,"focus":["R1","R2","S1","S2"],"chips":[{"node":"R1","text":"startup-config saved","tone":"ok"},{"node":"R2","text":"startup-config saved","tone":"ok"},{"node":"S1","text":"startup-config saved","tone":"ok"},{"node":"S2","text":"startup-config saved","tone":"ok"}],"rows":[["Injected faults","None outstanding","ok"],["Startup configs","All four devices saved","ok"],["Project","toolkit-complete.pkt","ok"],["Baseline copy","toolkit-baseline.pkt kept"]]}
```

## Troubleshooting

- The first baseline fails: check the masks, both host gateways, the switch VLANs and both static routes before you break anything.
- A ping prints periods: that alone does not say where the fault is. Check the source address, the route lookup on each router and the link state.
- Packet Tracer does not accept `show running-config interface …`, which real IOS uses to show one interface. Use `show ip interface brief`, or the complete `show running-config`, and locate the intended interface manually.
- `show logging` is empty: check that `logging buffered` is configured. The simulator may also not log every message; then use `show ip interface brief` and the configuration, and note the missing log.
- No DNS event appears in Simulation mode: the PC may have the answer cached, you may have queried a different name, or the event filter may hide DNS. Check these before blaming the server.
- A port shows `err-disabled`: find the cause in `show logging` or `show port-security`, fix it, then enter `shutdown` and `no shutdown` on the port.

## Challenge

This is a paper diagnosis of a separate network. The topology has the same roles as above but these addresses: client LAN `10.31.10.0/24`, R1 `.10.1`, PC-A `.10.50`, PC-B `.10.60`; transit `10.31.99.0/30`, R1 `.99.1`, R2 `.99.2`; server LAN `10.31.20.0/24`, R2 `.20.1`, SRV `.20.10`. Both clients and the server have their correct local gateways. Both client ports are verified in the intended active VLAN. The two routers' links are up, and there is no policy routing or traffic filter in this supplied case.

SRV has HTTP and DNS enabled, with `app.lab.example A 10.31.20.10`. Both clients use DNS `10.31.20.10`. The original complaint is that PC-A cannot open `http://app.lab.example`, while PC-B can load that page. These service settings and the following ICMP checks are supplied evidence for the paper case.

```output Supplied observations from the same interval
PC-A to its local gateway: success
PC-B to its local gateway and SRV by address: success
R1 LAN-source 10.31.10.1 to SRV: success
PC-A to SRV by address: failure
Server-side capture: PC-A's echo request arrives; matching reply leaves toward R2
R2: 10.31.10.0/24 via 10.31.99.1
R2: 10.31.10.50/32 via Null0 — confirmed obsolete test route
```

Before opening the solution, state the selected reply route for `.50`, `.60` and `.1`; explain why R1's successful sourced test did not certify PC-A; write the smallest justified repair; and choose the original-service and unaffected-service retests. Include the command that would inspect each return destination. Do not remove the working /24 route.

:::solution Check the client-specific diagnosis
The `.50/32` is a longer match than the client `/24`, so R2 discards PC-A's return traffic through Null0. PC-B `.60` and R1 `.1` use the working /24 via `10.31.99.1`. The server capture rules out a claim that this particular request never reached SRV; the supplied exact route and obsolete-test confirmation support a narrow removal rather than a speculative change to the server gateway.

```ios R2
R2# show ip route 10.31.10.50
R2# show ip route 10.31.10.60
R2# show ip route 10.31.10.1
R2# configure terminal
R2(config)# no ip route 10.31.10.50 255.255.255.255 Null0
R2(config)# end
R2# show ip route 10.31.10.50
```

After removal, `.50` should select the intended /24. Verify PC-A's numeric ping, fresh name answer and original application; repeat PC-B's working application and R1's sourced check to preserve evidence of unaffected service. The lesson of this case: a test sourced from the router's LAN address checks the /24 route, but cannot see a more specific route that affects one client.
:::
