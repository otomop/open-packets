---
title: Build and troubleshoot a single-area IPv4 network
environment: packet-tracer
devices: ["3 x 2911 routers", "1 x 2960 switch", "2 x PC"]
minutes: 55
---

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

You will build the lesson's three-router network from blank devices and watch OSPF do what the lesson described: elect a DR and BDR on the shared segment, form a point-to-point adjacency on the direct link, prefer the cost-11 path over the cost-26 path, and fail over when the shared link goes down. The addressing and OSPF settings are supplied. Your work is to predict each election and route, then check the prediction against what the routers show.

The core lab, Steps 1–6, takes about 55 minutes: you build the network, with R3 enabling OSPF through `network` statements and wildcard masks, watch the DR/BDR election and the point-to-point adjacency form, prove both client routes and their costs, test that a higher priority does not preempt, find a wildcard that leaves an interface out of OSPF, and save. The optional extension, Steps 7–11, adds about 35 minutes: you shut R1's shared link to force a failover and a new election, restore it, mismatch the timers on the direct link so that you can see what a rejected Hello looks like, and watch how a router chooses its router ID. The challenge adds a LAN that you plan yourself.

Use a new Packet Tracer file with **three 2911 routers**, **one 2960 switch**, and **two PCs**. The 2911 provides Gi0/0, Gi0/1, and Gi0/2. Use straight-through copper for router–switch links, and crossover or the auto-connect tool for router–router and PC–router links. On other platforms, map the interface names before typing. The output quoted in this lab is what the 2911 and 2960 print in Packet Tracer 9.0.1; other versions may word it differently.

## Topology

```diagram
{"type": "topology", "title": "Lab 21 — Shared transit and a separate direct link", "caption": "R1 and R3 have client LANs, a shared transit through SW1, and an independent direct link.", "nodes": [{"id": "A", "kind": "pc", "label": "PC-A", "x": 0.5, "y": 1}, {"id": "R1", "kind": "router", "label": "R1", "x": 3.5, "y": 1}, {"id": "SW", "kind": "switch", "label": "SW1", "sub": "10.0.123.0/24", "x": 7, "y": 1}, {"id": "R2", "kind": "router", "label": "R2", "x": 11, "y": 1}, {"id": "R3", "kind": "router", "label": "R3", "x": 7, "y": 5}, {"id": "B", "kind": "pc", "label": "PC-B", "x": 11, "y": 5}], "links": [{"from": "A", "to": "R1", "toLabel": "Gi0/2"}, {"from": "R1", "to": "SW", "fromLabel": "Gi0/0", "toLabel": "Fa0/1"}, {"from": "R2", "to": "SW", "fromLabel": "Gi0/0", "toLabel": "Fa0/2"}, {"from": "R3", "to": "SW", "fromLabel": "Gi0/0", "toLabel": "Fa0/3"}, {"from": "R1", "to": "R3", "label": "Gi0/1 to Gi0/1"}, {"from": "R3", "to": "B", "fromLabel": "Gi0/2"}]}
```

| Device/interface | IPv4 address/prefix | Connection or gateway |
|---|---|---|
| R1 Gi0/0 | 10.0.123.1/24 | SW1 Fa0/1 |
| R2 Gi0/0 | 10.0.123.2/24 | SW1 Fa0/2 |
| R3 Gi0/0 | 10.0.123.3/24 | SW1 Fa0/3 |
| R1 Gi0/1 | 10.0.13.1/30 | R3 Gi0/1 |
| R3 Gi0/1 | 10.0.13.2/30 | R1 Gi0/1 |
| R1 Gi0/2 | 192.168.10.1/24 | PC-A FastEthernet0 |
| R3 Gi0/2 | 192.168.30.1/24 | PC-B FastEthernet0 |
| PC-A | 192.168.10.10/24 | Gateway 192.168.10.1 |
| PC-B | 192.168.30.10/24 | Gateway 192.168.30.1 |

The switch needs no IP address, and no default route is needed because OSPF carries both client prefixes. You will set the cost to 10 on the shared segment, 25 on the direct link and 1 on each client LAN, on every router, so the totals match the lesson's worked example.

### Prediction and observation sheet

Fill in the prediction column before each step. Record the actual result once the routers have settled, and keep your prediction even if it was wrong.

| Checkpoint | Predict | Record actual evidence |
|---|---|---|
| Sequential shared startup | DR, BDR and DROTHER; reason | Each shared interface role and neighbor RID |
| Both paths healthy | R1-to-LAN-30 and R3-to-LAN-10 next hop, interface and cost | Both route entries and PC pings |
| R3 priority raised | Whether existing roles change | Priority and operational role separately |
| R3 wildcard 0.0.0.0 | Which interface leaves OSPF; whether client pings fail | Neighbors on Gi0/1 and R3's Routing for Networks |
| R1 shared link shut | Successor DR/BDR and both route costs | Roles, route entries and client result before restoration |
| R1 restored | Existing election versus preferred path | Roles and both route costs |
| Direct timers mismatched | Direct adjacency and client reachability | Both effective timer pairs, neighbors and selected route |
| R1 without router-id | Router ID before and after the restart | `show ip protocols` both times |

Calculate each path from the router whose routing table you are predicting. Add the outgoing interface costs along the path, including the destination LAN's. Do not add the cost of an interface the packet arrives on.

## Step 1: Cable and address the devices

Cable exactly as shown. Set each PC under Desktop > IP Configuration to the static address, mask 255.255.255.0, and gateway in the table; DNS is not needed. Decline the initial router setup dialog if it appears. Configure SW1 and all router addresses below. The routers' shared interfaces stay shut for now, so that you control the order in which they join the election.

SW1's router-facing ports use PortFast (Chapter 15) so that they forward as soon as they come up. Without it, the 30-second spanning-tree delay would use up most of OSPF's 40-second wait time, and a router could elect itself before it hears the others.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface range fastethernet0/1 - 3
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 1
SW1(config-if-range)# spanning-tree portfast
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.123.1 255.255.255.0
R1(config-if)# shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.0.13.1 255.255.255.252
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/2
R1(config-if)# ip address 192.168.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# end
R1# show ip interface brief
```

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.0.123.2 255.255.255.0
R2(config-if)# shutdown
R2(config-if)# exit
R2(config)# end
R2# show ip interface brief
```

```ios R3
Router> enable
Router# configure terminal
Router(config)# hostname R3
R3(config)# interface gigabitethernet0/0
R3(config-if)# ip address 10.0.123.3 255.255.255.0
R3(config-if)# shutdown
R3(config-if)# exit
R3(config)# interface gigabitethernet0/1
R3(config-if)# ip address 10.0.13.2 255.255.255.252
R3(config-if)# no shutdown
R3(config-if)# exit
R3(config)# interface gigabitethernet0/2
R3(config-if)# ip address 192.168.30.1 255.255.255.0
R3(config-if)# no shutdown
R3(config-if)# exit
R3(config)# end
R3# show ip interface brief
```


:::expected
Each PC can ping its own gateway. R1 and R3 can ping each other on 10.0.13.1/30 and 10.0.13.2/30; the first ping across the new link may print `.!!!!` while ARP resolves. `show ip interface brief` lists Gi0/0 as `administratively down` on all three routers. On R1, Gi0/1 reads `up` and `down` until R3's end of the link is enabled. A PC-to-remote-PC ping is not expected to work yet.
:::

```state
{"status":"Cabled · shared links shut","focus":["R1","R3"],"cut":[["R1","SW"],["R2","SW"],["R3","SW"]],"flows":[{"path":["A","R1"],"back":true,"label":"PC-A pings 192.168.10.1"},{"path":["B","R3"],"back":true,"with":true,"tone":"alt","label":"PC-B pings 192.168.30.1"},{"path":["R1","R3"],"back":true,"label":"R1 pings 10.0.13.2"}],"chips":[{"node":"R1","text":"Gi0/0 shut"},{"node":"R2","text":"Gi0/0 shut"},{"node":"R3","text":"Gi0/0 shut"}],"rows":[["PCs → own gateway","Replies","ok"],["R1 ↔ R3 direct /30","10.0.13.1 ↔ 10.0.13.2","ok"],["Gi0/0, all routers","Administratively down","dim"],["PC-A → PC-B","Not expected yet","dim"]]}
```

## Step 2: Start R1 first and establish its DR role

Configure only R1 now. `ip ospf priority 100` sets R1's election priority on the shared interface, and the `ip ospf cost` commands set the costs listed under the topology. With no other router on the segment, R1 listens for the wait time (40 seconds, the same as the dead interval) and then elects itself DR. Repeat `show ip ospf interface gigabitethernet0/0` until it reports State DR before you start R2 or R3.

```ios R1
R1# configure terminal
R1(config)# router ospf 10
R1(config-router)# router-id 1.1.1.1
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface gigabitethernet0/0
R1(config-router)# no passive-interface gigabitethernet0/1
R1(config-router)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip ospf 10 area 0
R1(config-if)# ip ospf cost 10
R1(config-if)# ip ospf priority 100
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip ospf 10 area 0
R1(config-if)# ip ospf network point-to-point
R1(config-if)# ip ospf cost 25
R1(config-if)# exit
R1(config)# interface gigabitethernet0/2
R1(config-if)# ip ospf 10 area 0
R1(config-if)# ip ospf cost 1
R1(config-if)# exit
R1(config)# end
R1# show ip ospf interface gigabitethernet0/0
R1# show ip ospf neighbor
```


:::expected
R1 has RID 1.1.1.1 and process 10. Gi0/0 is broadcast, cost 10, priority 100, and DR after the wait: the output reads `Network Type BROADCAST, Cost: 10`, then `State DR, Priority 100` and `No backup designated router on this network`. During the wait the state reads `WAITING`. There is no neighbor yet, so `show ip ospf neighbor` prints nothing. Gi0/1 is point-to-point; Gi0/2 is OSPF-enabled but passive.
:::

```state
{"status":"R1 alone becomes DR","tone":"ok","focus":["R1"],"wake":["R1"],"cut":[["R2","SW"],["R3","SW"]],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Gi0/0 up · State DR after the wait"}}],"roles":[{"node":"R1","peer":"SW","text":"DR","tone":"accent","from":0},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R1","peer":"A","text":"passive"}],"chips":[{"node":"R1","text":"RID 1.1.1.1 · process 10"},{"node":"R2","text":"Gi0/0 shut"},{"node":"R3","text":"Gi0/0 shut"}],"rows":[["Gi0/0","Broadcast · cost 10 · priority 100"],["Gi0/0 state","DR after the wait interval","ok"],["Neighbors","None yet","dim"],["Gi0/1 · Gi0/2","Point-to-point · passive"]]}
```

## Step 3: Add R2 and R3

Predict the roles before you run the next blocks. R1 is already DR, so this is not a new election among three routers. Think about which role is still vacant when R2 arrives, and what priority 0 does to R3.

Configure R2 first and wait until it is Full with R1 and its interface shows BDR. Then configure R3. The routers use process IDs 10, 20 and 30 on purpose, to show that the process ID is local.

```ios R2
R2# configure terminal
R2(config)# router ospf 20
R2(config-router)# router-id 2.2.2.2
R2(config-router)# passive-interface default
R2(config-router)# no passive-interface gigabitethernet0/0
R2(config-router)# exit
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip ospf 20 area 0
R2(config-if)# ip ospf cost 10
R2(config-if)# ip ospf priority 50
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# end
R2# show ip ospf interface gigabitethernet0/0
R2# show ip ospf neighbor
```

R3 uses the other way of enabling OSPF: `network` statements under the process, each with a wildcard mask. A `0` bit in the wildcard means "must match" and a `1` bit means "any value", so `10.0.123.0 0.0.0.255` matches every address in 10.0.123.0/24 and `10.0.13.0 0.0.0.3` matches the four addresses of the /30. OSPF runs on each interface whose address falls inside a statement. R3 sets its interface options first, so that each interface already has the right network type, cost and priority when OSPF starts on it. Before you type the block, write which interface each `network` line will select.

```ios R3
R3# configure terminal
R3(config)# interface gigabitethernet0/0
R3(config-if)# ip ospf cost 10
R3(config-if)# ip ospf priority 0
R3(config-if)# exit
R3(config)# interface gigabitethernet0/1
R3(config-if)# ip ospf network point-to-point
R3(config-if)# ip ospf cost 25
R3(config-if)# exit
R3(config)# interface gigabitethernet0/2
R3(config-if)# ip ospf cost 1
R3(config-if)# exit
R3(config)# router ospf 30
R3(config-router)# router-id 3.3.3.3
R3(config-router)# passive-interface default
R3(config-router)# no passive-interface gigabitethernet0/0
R3(config-router)# no passive-interface gigabitethernet0/1
R3(config-router)# network 10.0.123.0 0.0.0.255 area 0
R3(config-router)# network 10.0.13.0 0.0.0.3 area 0
R3(config-router)# network 192.168.30.0 0.0.0.255 area 0
R3(config-router)# exit
R3(config)# interface gigabitethernet0/0
R3(config-if)# no shutdown
R3(config-if)# end
R3# show ip protocols
R3# show ip ospf interface gigabitethernet0/0
R3# show ip ospf neighbor
```

R2 has no interface up when you start, so `router ospf 20` prints `OSPF process 20 cannot start. There must be at least one "up" IP interface`. Carry on. The `router-id` line gives the process its ID, and it starts when Gi0/0 comes up.

:::expected
R1 remains DR, R2 becomes BDR, and R3 is DROTHER on Gi0/0. R1 sees R2 as FULL/BDR and R3 as FULL/DROTHER on Gi0/0, plus R3 as FULL/ - on Gi0/1. R3 sees R1 as FULL/DR and R2 as FULL/BDR on the shared link. Each new adjacency is logged within a few seconds, for example `%OSPF-5-ADJCHG: Process 20, Nbr 1.1.1.1 on GigabitEthernet0/0 from LOADING to FULL, Loading Done`. The neighbor on Gi0/1 is listed with priority 0, because a point-to-point link holds no election. The different process IDs make no difference.

On R3, `show ip protocols` lists the three statements under `Routing for Networks`, each with its wildcard and area. R1 and R2 have no `network` statements, because they enabled OSPF on each interface instead. The two methods produce the same adjacencies and routes, so R1 cannot tell which one R3 used.
:::

Step 3 was first run in Packet Tracer with R3 using `ip ospf 30 area 0` on each interface. R3 was then changed to the three `network` statements shown above: its three adjacencies were Full again within 20 seconds, `show ip protocols` listed the three statements, and R1 still learned 192.168.30.0/24 at cost 11.

```state
{"status":"R1 DR · R2 BDR · R3 DROTHER","tone":"ok","focus":["R2","R3"],"wake":["R2","R3"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"Full with R1 · Gi0/0 BDR"}},{"event":["R1","R3"],"tags":{"R3":"Priority 0 · DROTHER","R1":"Stays DR · R3 FULL/ - on Gi0/1"}}],"roles":[{"node":"R1","peer":"SW","text":"DR","tone":"accent"},{"node":"R2","peer":"SW","text":"BDR","tone":"ok","from":0},{"node":"R3","peer":"SW","text":"DROTHER","from":1},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P","from":1},{"node":"R1","peer":"A","text":"passive"},{"node":"R3","peer":"B","text":"passive","from":1}],"chips":[{"node":"R1","text":"RID 1.1.1.1 · pri 100"},{"node":"R2","text":"RID 2.2.2.2 · pri 50"},{"node":"R3","text":"RID 3.3.3.3 · pri 0"}],"rows":[["R1 sees on Gi0/0","R2 FULL/BDR · R3 FULL/DROTHER","ok"],["R1 sees on Gi0/1","R3 FULL/ -","ok"],["R3 sees on Gi0/0","R1 FULL/DR · R2 FULL/BDR","ok"],["Process IDs","10 · 20 · 30 need not match"]]}
```

## Step 4: Prove the client routes and their metrics

Before you run the commands, calculate the total cost of both candidate paths in each direction. The solution after the checks shows the arithmetic.

On R1 and R3, inspect the routes and the database. `show ip ospf database` lists the LSAs in the LSDB; you only need to confirm that router IDs 1.1.1.1, 2.2.2.2 and 3.3.3.3 all appear under Router Link States. Then open Desktop > Command Prompt on each PC and ping the remote PC. Repeat the ping once if ARP costs you the first echo.

```ios R1
R1# show ip route ospf
R1# show ip ospf database
R1# ping
```

```ios R3
R3# show ip route ospf
R3# ping
```

`ping` with no address starts the extended ping dialog. On R1, give target `192.168.30.1`, press Enter to accept each default until `Extended commands [n]:`, answer `y`, and give `192.168.10.1` at `Source address or interface:`. On R3, use target `192.168.10.1` and source `192.168.30.1`. The router then pings from its client-LAN address, so the reply needs the OSPF route back to that LAN. On real IOS you can type `ping 192.168.30.1 source 192.168.10.1` in one line; Packet Tracer does not accept it. The PC pings below test the same paths from a client-LAN source.
```text
ping 192.168.30.10
```
Run that command on PC-A. On PC-B run:
```text
ping 192.168.10.10
```


:::solution
R1 learns 192.168.30.0/24 [110/11] via 10.0.123.3, Gi0/0. R3 learns 192.168.10.0/24 [110/11] via 10.0.123.1, Gi0/0. Each metric is outgoing shared cost 10 plus remote LAN cost 1. The database lists three Router Link States and one Net Link State, `10.0.123.1`, advertised by the DR, 1.1.1.1. The extended ping prints `Packet sent with a source address of` and the source you gave, then `!!!!!`. Both PC pings succeed after convergence, and `tracert 192.168.30.10` on PC-A lists 192.168.10.1, 10.0.123.3 and 192.168.30.10. Connected local LANs appear as C, not O.
:::

```state
{"status":"Two candidate paths each way","focus":["R1","R3"],"roles":[{"node":"R1","peer":"SW","text":"DR","tone":"accent"},{"node":"R2","peer":"SW","text":"BDR","tone":"ok"},{"node":"R3","peer":"SW","text":"DROTHER"},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"rows":[["Outgoing costs","Shared 10 · direct 25 · client LAN 1"],["Candidates","Via SW1 shared segment · via direct Gi0/1"],["Add","Outgoing costs, incl. destination LAN"],["Predict","R1 → LAN 30 · R3 → LAN 10"]]}
```

## Step 5: Test a higher priority without restarting anything

Raise R3's priority on the shared interface from 0 to 200 while R1 and R2 are healthy. Do not clear the OSPF process or shut any link. Predict whether R3's role changes.

```ios R3
R3# configure terminal
R3(config)# interface gigabitethernet0/0
R3(config-if)# ip ospf priority 200
R3(config-if)# end
R3# show ip ospf interface gigabitethernet0/0
```


:::expected
R3 now has priority 200 but is still a DROTHER: the output reads `State DROTHER, Priority 200`. R1 is still DR and R2 still BDR. The election is non-preemptive: a higher priority matters only at the next election.
:::

```state
{"status":"R3 priority 200 · no preempt","tone":"warn","focus":["R3"],"flows":[{"event":["R3"],"wait":1.2,"tags":{"R3":"Priority 0 → 200 · still DROTHER"}}],"roles":[{"node":"R1","peer":"SW","text":"DR","tone":"accent"},{"node":"R2","peer":"SW","text":"BDR","tone":"ok"},{"node":"R3","peer":"SW","text":"DROTHER"},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"chips":[{"node":"R1","text":"pri 100"},{"node":"R2","text":"pri 50"},{"node":"R3","text":"pri 0","until":0},{"node":"R3","text":"pri 200","tone":"warn","from":0}],"rows":[["R3 configured priority","200","warn"],["R3 role","Still DROTHER"],["R1 · R2","Still DR · BDR","ok"],["Proves","Election is non-preemptive"]]}
```

## Step 6: Find a wildcard that misses an interface

A colleague tidying R3's configuration replaced the /30 statement with one they thought was more exact. Make their change on R3:

```ios R3
R3# configure terminal
R3(config)# router ospf 30
R3(config-router)# no network 10.0.13.0 0.0.0.3 area 0
R3(config-router)# network 10.0.13.0 0.0.0.0 area 0
R3(config-router)# end
```

Wait about a minute, then work from the symptoms. On R1, run `show ip ospf neighbor`. From PC-A, ping PC-B. On R3, collect the evidence:

```ios R3
R3# show ip protocols
R3# show ip ospf neighbor
```

Write down the fault and its fix before you open the answer.

:::solution
R3 logs `Nbr 1.1.1.1 on GigabitEthernet0/1 from FULL to DOWN, Neighbor Down: Interface down or detached` as soon as you remove the /30 statement, and it no longer lists R1 on Gi0/1. R1 loses its point-to-point neighbor 3.3.3.3 on Gi0/1 once its 40-second dead interval runs out, and logs `Neighbor Down: Dead timer expired` about 35 to 40 seconds after R3's message. The shared-segment adjacencies stay Full, so PC-A still reaches PC-B over the cost-11 path, and the client ping hides the fault: R1's `show ip route ospf` still reads `192.168.30.0 [110/11] via 10.0.123.3`, and `tracert 192.168.30.10` on PC-A lists the same three hops as in Step 3. `show ip protocols` on R3 now lists `10.0.13.0 0.0.0.0 area 0` under `Routing for Networks`. A wildcard of `0.0.0.0` matches one address exactly, here `10.0.13.0`, the subnet number, which no interface owns. R3's Gi0/1 is `10.0.13.2`, so OSPF no longer runs on it and R3 stops sending Hellos there. The `no passive-interface gigabitethernet0/1` line does not help: it only matters on an interface OSPF is running on.

Repair it with either of two correct statements: the /30 wildcard, or the interface's own address with `0.0.0.0`.

```ios R3
R3# configure terminal
R3(config)# router ospf 30
R3(config-router)# no network 10.0.13.0 0.0.0.0 area 0
R3(config-router)# network 10.0.13.0 0.0.0.3 area 0
R3(config-router)# end
R3# show ip ospf neighbor
```

Within a few seconds R1 is `FULL/ -` on Gi0/1 again, and R3 logs `from LOADING to FULL, Loading Done`. In the Packet Tracer run each of the two repairs brought the neighbor back within about a second. The same mistake on the shared segment would be worse: the chapter's example `network 10.0.0.0 0.0.15.255` covers 10.0.0.0 to 10.0.15.255 and misses `10.0.123.3`, so R3 would lose both shared neighbors and its only route to LAN 10 would be the direct link.
:::

This ends the core lab. Save each device with `copy running-config startup-config`, accepting the default filename, and save the Packet Tracer project file. The extension starts from this saved network.

```state
{"status":"Wildcard fault found and fixed","tone":"ok","focus":["R3"],"flows":[{"event":["R3"],"wait":1.6,"tone":"warn","tags":{"R3":"network 10.0.13.0 0.0.0.0 · misses 10.0.13.2"}},{"event":["R1","R3"],"wait":1.2,"tone":"warn","tags":{"R1":"No neighbor on Gi0/1","R3":"OSPF off on Gi0/1"}},{"path":["A","R1","SW","R3","B"],"back":true,"label":"Client ping still works","tags":{"R1":"LAN 30 via 10.0.123.3 · cost 11"}},{"event":["R1","R3"],"tags":{"R1":"R3 FULL/ - on Gi0/1 again","R3":"network 10.0.13.0 0.0.0.3"}}],"roles":[{"node":"R1","peer":"SW","text":"DR","tone":"accent"},{"node":"R2","peer":"SW","text":"BDR","tone":"ok"},{"node":"R3","peer":"SW","text":"DROTHER"},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"rows":[["Wrong statement","10.0.13.0 0.0.0.0 · matches no interface","bad"],["Symptom","Direct adjacency gone · pings still work","warn"],["Evidence","show ip protocols · Routing for Networks"],["Repair","10.0.13.0 0.0.0.3 · direct link Full","ok"]]}
```

## Step 7: Extension: Remove the preferred transit and observe failover

Predict the new roles on the shared segment and both route costs before you shut anything.

On R1 only, shut the shared interface. Keep the direct link and both client LANs up. SW1 keeps R2's and R3's own links up, so those two routers drop R1 as a neighbor only when their 40-second dead interval for it runs out. Record all three routers before you move on; Step 8 restores the link.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# shutdown
R1(config-if)# end
R1# show ip ospf neighbor
R1# show ip route ospf
```

```ios R2
R2# show ip ospf interface gigabitethernet0/0
```

```ios R3
R3# show ip ospf interface gigabitethernet0/0
R3# show ip route ospf
```


:::expected
R1 logs both shared neighbors `from FULL to DOWN, Neighbor Down: Interface down or detached` at once. R2 and R3 log `Neighbor Down: Dead timer expired` for 1.1.1.1 about 30 to 40 seconds later. Once the dead interval expires, R2 is promoted from BDR to DR (`State DR, Priority 50`) and R3, now the only other eligible router, becomes BDR (`State BDR, Priority 200`). R1 still has a Full point-to-point adjacency with R3. R1 reaches LAN 30 via 10.0.13.2, Gi0/1, at cost 25 + 1 = 26, and R3 reaches LAN 10 via 10.0.13.1 at cost 26. R1 also lists 10.0.123.0/24 as an OSPF route at cost 25 + 10 = 35, because it is no longer connected to that subnet. That route appears only after R2 and R3 have finished the new election, so repeat `show ip route ospf` after a minute. PC pings may drop for a few seconds while the routes change, then recover.
:::

```state
{"status":"Shared transit lost at R1","tone":"warn","focus":["R1","R2","R3"],"cut":[["R1","SW"]],"flows":[{"event":["R1","R2","R3"],"wait":1.2,"tags":{"R1":"Gi0/0 down · R3 still FULL/ - on Gi0/1","R2":"BDR → DR","R3":"DROTHER → BDR"}},{"path":["A","R1","R3","B"],"back":true,"label":"PC traffic after convergence","tags":{"R1":"LAN 30 via 10.0.13.2 · cost 26"},"backTags":{"R3":"LAN 10 via 10.0.13.1 · cost 26"}}],"roles":[{"node":"R2","peer":"SW","text":"BDR","tone":"ok","until":0},{"node":"R2","peer":"SW","text":"DR","tone":"accent","from":0},{"node":"R3","peer":"SW","text":"DROTHER","until":0},{"node":"R3","peer":"SW","text":"BDR","tone":"ok","from":0},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"chips":[{"node":"R1","text":"Gi0/0 shutdown","tone":"warn"}],"rows":[["Shared segment","R2 DR · R3 BDR"],["R1 → LAN 30","via 10.0.13.2, Gi0/1 · 25 + 1 = 26","warn"],["R3 → LAN 10","via 10.0.13.1 · 26","warn"],["PC traffic","May drop in convergence, then recovers","warn"]]}
```

## Step 8: Extension: Restore transit and inspect the surviving election

Restore R1 Gi0/0. Check both shared interface roles and client routes.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip ospf interface gigabitethernet0/0
R1# show ip route ospf
```

```ios R3
R3# show ip ospf interface gigabitethernet0/0
```


:::expected
R2 is still DR and R3 still BDR. R1 returns as a DROTHER despite its priority of 100, because both roles were taken: its interface reads `State DROTHER, Priority 100`, with 2.2.2.2 as Designated Router and 3.3.3.3 as Backup Designated Router. R1 and R3 go back to the cost-11 shared path. These roles are not permanent: after a restart of all three routers the result depends on which routers are present when the election runs.
:::

```state
{"status":"R1 returns as DROTHER","tone":"ok","focus":["R1"],"wake":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Gi0/0 up · rejoins as DROTHER"}},{"event":["R1","R3"],"tags":{"R1":"LAN 30 via 10.0.123.3 · cost 11","R3":"LAN 10 via 10.0.123.1 · cost 11"}}],"roles":[{"node":"R1","peer":"SW","text":"DROTHER","from":0},{"node":"R2","peer":"SW","text":"DR","tone":"accent"},{"node":"R3","peer":"SW","text":"BDR","tone":"ok"},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"rows":[["Shared roles","R2 DR · R3 BDR · R1 DROTHER"],["R1 → LAN 30","Cost 11 shared path again","ok"],["R3 → LAN 10","Cost 11 shared path again","ok"],["Returning R1","Does not reclaim DR"]]}
```

## Step 9: Extension: Introduce a timer mismatch on the direct link

`ip ospf hello-interval` and `ip ospf dead-interval` set the timers on one interface. Change both on R1 Gi0/1 only and leave R3 at its defaults. Wait for the adjacency to disappear, then compare both ends. The shared segment stays up.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip ospf hello-interval 5
R1(config-if)# ip ospf dead-interval 20
R1(config-if)# end
R1# show ip ospf interface gigabitethernet0/1
R1# show ip ospf neighbor
```

```ios R3
R3# show ip ospf interface gigabitethernet0/1
R3# show ip ospf neighbor
```


:::expected
Each router now ignores the other's Hellos, because the timers inside them do not match its own. R1 Gi0/1 reads `Hello 5, Dead 20, Wait 20` and R3 Gi0/1 still reads `Hello 10, Dead 40, Wait 40`. On real IOS R1 drops R3 within 20 seconds and R3 drops R1 within 40. In Packet Tracer 9.0.1 both routers log `Neighbor Down: Dead timer expired` within a second of each other, less than a minute after the change. Afterwards neither router lists the other on Gi0/1. R1 and R3 still exchange routes over the shared segment, so the client pings keep working and hide the failed backup adjacency. Only matching timers will bring it back.
:::

```state
{"status":"Direct timers mismatched","tone":"bad","focus":["R1","R3"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Gi0/1 Hello 5 · dead 20"}},{"event":["R1","R3"],"tags":{"R1":"Direct adjacency disappears","R3":"Gi0/1 still Hello 10 · dead 40"}},{"path":["A","R1","SW","R3","B"],"back":true,"label":"Client ping can still succeed","tags":{"R1":"LAN 30 via 10.0.123.3 · cost 11"}}],"roles":[{"node":"R1","peer":"SW","text":"DROTHER"},{"node":"R2","peer":"SW","text":"DR","tone":"accent"},{"node":"R3","peer":"SW","text":"BDR","tone":"ok"},{"node":"R1","peer":"R3","text":"P2P","until":0},{"node":"R1","peer":"R3","text":"P2P · 5/20","tone":"bad","from":0},{"node":"R3","peer":"R1","text":"P2P","until":0},{"node":"R3","peer":"R1","text":"P2P · 10/40","from":0}],"rows":[["R1 Gi0/1","Hello 5 · dead 20","bad"],["R3 Gi0/1","Hello 10 · dead 40"],["Direct adjacency","Disappears","bad"],["Client pings","Can still succeed via shared","warn"]]}
```

## Step 10: Extension: Restore the timers and save the working network

Remove the two timer overrides. Check that the direct neighbor returns and both client pings work, then save each device.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# no ip ospf hello-interval
R1(config-if)# no ip ospf dead-interval
R1(config-if)# end
R1# show ip ospf interface gigabitethernet0/1
R1# show ip ospf neighbor
R1# copy running-config startup-config
```

```ios R2
R2# copy running-config startup-config
```

```ios R3
R3# copy running-config startup-config
```

```ios SW1
SW1# copy running-config startup-config
```

Accept the default destination filename when asked, then save the Packet Tracer project file.

:::expected
Both direct interfaces use 10/40 and the point-to-point adjacency is Full again within a few seconds: R1 logs `Nbr 3.3.3.3 on GigabitEthernet0/1 from LOADING to FULL`. R2 and R3 keep DR and BDR on the shared segment. The saved priorities are R1 100, R2 50 and R3 200; they take effect only at the next election.
:::

```state
{"status":"Timers restored · saved","tone":"ok","focus":["R1","R3"],"flows":[{"event":["R1","R3"],"wait":1.2,"tags":{"R1":"Gi0/1 back to 10/40 · R3 FULL/ -"}},{"path":["A","R1","SW","R3","B"],"back":true,"label":"Client pings work"}],"roles":[{"node":"R1","peer":"SW","text":"DROTHER"},{"node":"R2","peer":"SW","text":"DR","tone":"accent"},{"node":"R3","peer":"SW","text":"BDR","tone":"ok"},{"node":"R1","peer":"R3","text":"P2P · 5/20","tone":"bad","until":0},{"node":"R1","peer":"R3","text":"P2P","from":0},{"node":"R3","peer":"R1","text":"P2P · 10/40","until":0},{"node":"R3","peer":"R1","text":"P2P","from":0}],"rows":[["Direct link","10/40 both ends · Full","ok"],["Client pings","Both work","ok"],["Saved priorities","R1 100 · R2 50 · R3 200"],["Saved","All four devices · project file","ok"]]}
```

## Step 11: Extension: Watch how R1 chooses its router ID

Every router so far has had its router ID typed by hand. Without `router-id`, IOS takes the highest IPv4 address on an up loopback interface; if there is no loopback, it takes the highest IPv4 address on an up physical interface. It chooses only when the process starts, so a change takes effect after the process restarts. R1 is a DROTHER and the DR and BDR roles are taken, so restarting its process, or reloading R1, does not change the election.

Give R1 a loopback and remove its manual ID. Before you run the commands, predict the router ID `show ip protocols` reports straight after `no router-id`, and the one it reports after the restart. R1's physical addresses are 10.0.123.1, 10.0.13.1 and 192.168.10.1.

```ios R1
R1# configure terminal
R1(config)# interface loopback0
R1(config-if)# ip address 10.1.1.1 255.255.255.255
R1(config-if)# exit
R1(config)# router ospf 10
R1(config-router)# no router-id
R1(config-router)# end
R1# show ip protocols
R1# clear ip ospf process
R1# show ip protocols
```

`clear ip ospf process` asks `Reset ALL OSPF processes? [no]:`. Answer `yes`. It drops R1's adjacencies, each logged with `Neighbor Down: Adjacency forced to reset`, and they re-form within about ten seconds.

On a real router the restarted process chooses its ID again. Packet Tracer 9.0.1 restarts the adjacencies but keeps the old ID, so there you also save and reload R1. Accept the default filename, confirm the reload, and press Enter once R1 has started:

```ios R1
R1# copy running-config startup-config
R1# reload
```

```ios R1
R1> enable
R1# show ip protocols
R1# show ip ospf neighbor
R1# show ip ospf interface gigabitethernet0/0
```

:::expected
Straight after `no router-id` the ID is still 1.1.1.1: the process keeps its ID until it restarts. After `clear ip ospf process` a real router reports 10.1.1.1; Packet Tracer 9.0.1 still reports `Router ID 1.1.1.1`. After the reload Packet Tracer reports `Router ID 10.1.1.1` too. The ID is the loopback's address, even though 192.168.10.1 is a higher address, because an up loopback comes before any physical interface. The loopback does not need to run OSPF to supply the ID. R1 forms its adjacencies again as 10.1.1.1, a DROTHER on Gi0/0 (`Router ID 10.1.1.1` and `State DROTHER, Priority 100`) and Full on Gi0/1, and the DR and BDR are the same routers as before. Without the loopback, R1 would have chosen 192.168.10.1, its highest physical address.

Put the manual ID back, restart again, and remove the loopback. A configured `router-id` overrides both rules.
:::

```ios R1
R1# configure terminal
R1(config)# router ospf 10
R1(config-router)# router-id 1.1.1.1
R1(config-router)# exit
R1(config)# no interface loopback0
R1(config)# end
R1# clear ip ospf process
R1# show ip protocols
R1# copy running-config startup-config
```

Answer `yes` again. R1 reports router ID 1.1.1.1 and forms its adjacencies as before. A real router with neighbors answers `router-id` with `Reload or use "clear ip ospf process" command, for this to take effect` and changes its ID at the restart. Packet Tracer 9.0.1 prints nothing and reports 1.1.1.1 as soon as you type the command. Save at the end, because the reload step stored the loopback and the missing `router-id` line in the startup configuration. The saved configuration now matches Step 10 again.

```state
{"status":"Router ID selection seen","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.6,"tone":"warn","tags":{"R1":"no router-id · still 1.1.1.1 until restart"}},{"event":["R1"],"wait":1.2,"tone":"warn","tags":{"R1":"After restart · RID 10.1.1.1 from Loopback0"}},{"event":["R1"],"tags":{"R1":"router-id 1.1.1.1 restored"}}],"roles":[{"node":"R1","peer":"SW","text":"DROTHER"},{"node":"R2","peer":"SW","text":"DR","tone":"accent"},{"node":"R3","peer":"SW","text":"BDR","tone":"ok"},{"node":"R1","peer":"R3","text":"P2P"},{"node":"R3","peer":"R1","text":"P2P"}],"rows":[["Manual router-id","Always wins"],["No router-id","Highest up loopback, then highest up physical"],["Change takes effect","Process restart · reload in Packet Tracer","warn"],["R1 now","RID 1.1.1.1 · loopback removed","ok"]]}
```

## Troubleshooting

- No shared neighbor: check SW1 access VLAN 1, the three /24 addresses, shutdown state, area 0, and passive exceptions.
- Roles differ from the guide: the election depends on arrival order. Check that SW1 Fa0/1–3 have PortFast, shut Gi0/0 on all three routers, then bring them up in the order R1, R2, R3, waiting for each role before the next.
- `OSPF process 20 cannot start`: the router had no interface up when you entered `router ospf`. Set the router ID as shown; the process starts when an addressed interface comes up.
- Direct neighbor absent: compare /30 addresses, point-to-point settings, timers, and interface activation on both ends.
- Full neighbors but no remote LAN: verify Gi0/2 is up, has its correct /24 address, and is activated in the local OSPF process. Passive is intended there.
- A wrong metric: check the `ip ospf cost` on each interface and calculate from the router whose table you are reading. Incoming interface costs are not added.
- A ping fails: check the source PC's mask and gateway, then the return route. One lost echo while ARP resolves is normal; repeated failure is not.

## Challenge

Work in a copy of the restored lab. Add PC-C using its FastEthernet0 directly to **R2 Gi0/2**, which was unused. Use a copper crossover cable or Packet Tracer's auto-connect. The new LAN must use the **third /26, counting from 1**, inside `192.168.20.0/24`. Assign the router the first usable address and the PC the tenth usable address. Keep this client interface passive, advertise it in R2's existing area-0 process, and set its outgoing OSPF cost to **5**. Do not change any existing interface address, area, or router ID.

Before commands, write the subnet/mask, host/gateway addresses, chosen activation command, and R1/R3 route cost and next hop to the new LAN. Also write the `network` statement, with its wildcard, that would enable OSPF on exactly this /26 if R2 used R3's method. Implement your plan and verify PC-C can reach PC-A and PC-B, with replies returning to PC-C. Record routes on all three routers and confirm the client-facing interface is passive.

Then, as an independent directional-cost test, change only R1's shared outgoing cost to **40**. Predict R1's route to LAN 30 and R3's reverse route to LAN 10 before applying the change. Collect both route entries and PC tests while the change is present. Restore R1 shared cost **10** in a separate recovery action and verify again. Save the extended lab as a new file so the original baseline remains available.

:::solution
The /26s begin at .0, .64, .128 and .192. The third is `192.168.20.128/26`, mask `255.255.255.192`; R2 is `.129`, PC-C is `.138`, and PC-C's gateway is `.129`. All are usable in .129 through .190.

```ios R2
R2# configure terminal
R2(config)# interface gigabitethernet0/2
R2(config-if)# ip address 192.168.20.129 255.255.255.192
R2(config-if)# ip ospf 20 area 0
R2(config-if)# ip ospf cost 5
R2(config-if)# no shutdown
R2(config-if)# end
R2# show ip ospf interface gigabitethernet0/2
R2# show ip route ospf
```

With R3's method the statement would be `network 192.168.20.128 0.0.0.63 area 0`: a /26 mask of `255.255.255.192` gives a wildcard of `255 - 192 = 63` in the last octet. Use one method or the other on this interface, not both.

The process already has `passive-interface default` and only Gi0/0 is an exception, so the new client interface is passive: `show ip ospf interface gigabitethernet0/2` prints `Cost: 5` and `No Hellos (Passive interface)`, and `show ip protocols` lists the interface under `Passive Interface(s)`. Both R1 and R3 should learn `192.168.20.128/26` at cost `10 + 5 = 15` through `10.0.123.2`, Gi0/0. The entry reads `O 192.168.20.128 [110/15] via 10.0.123.2` under the heading `192.168.20.0/26 is subnetted, 1 subnets`. R2 reaches LAN 10 and LAN 30 at cost `10 + 1 = 11` through their respective shared neighbors. The new PC must have the planned address and gateway; a router-originated test alone would not verify those fields.

On PC-C:

```text
ping 192.168.20.129
ping 192.168.10.10
ping 192.168.30.10
```

On PC-A and PC-B, separately:

```text
ping 192.168.20.138
```

For the directional test:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip ospf cost 40
R1(config-if)# end
R1# show ip route ospf
```

R1 chooses direct cost `25 + 1 = 26` to LAN 30 instead of shared cost `40 + 1 = 41`. R3 still chooses shared cost `10 + 1 = 11` to LAN 10. R1 can also reach the new R2 LAN through R3 at `25 + 10 + 5 = 40`, which is cheaper than the shared-segment path at `40 + 5 = 45`, so read the whole table, not one route. Real IOS installs that route through R3, `via 10.0.13.2, GigabitEthernet0/1`. Packet Tracer 9.0.1 prints the right metric with the wrong next hop, `[110/40] via 10.0.123.2, GigabitEthernet0/0`, and `traceroute 192.168.20.138` on R1 confirms that it sends the packets straight to R2. Treat that as a simulator fault; the LAN 30 route does move to `[110/26] via 10.0.13.2, GigabitEthernet0/1`. R3's path to the new LAN remains 15. Changing one outgoing cost can affect several prefixes, but does not change the reverse direction's configured cost.

Collect both R1 and R3 route displays and endpoint tests before recovery. Then restore only the changed cost:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip ospf cost 10
R1(config-if)# end
R1# show ip route ospf
```

R1/R3 client routes return to 11 and their new-LAN routes to 15. Verify all three PCs, save each router's configuration, and retain the extended project separately. Election roles may remain those established by the earlier failure; path costs do not reset DR/BDR.
:::
