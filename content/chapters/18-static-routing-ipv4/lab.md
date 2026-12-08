---
title: Verify primary, backup, host and default IPv4 routes
environment: packet-tracer
devices: ["2 × Cisco 2911 routers (R1, R2)", "2 × Catalyst 2960 switches (SW1, SW2)", "2 × PCs (PC-A, PC-B)"]
minutes: 60
---

The core lab, Steps 1–10, takes about 60 minutes: you build the network, watch a PC ping and an extended ping fail because the return route is missing and fix it, find a mistyped route that is configured but not installed, add a floating backup in each direction, fail the primary link and restore it, then make one host use the backup link with a host route. The optional extension, Steps 11–13, adds about 25 minutes: a default route, with longest prefix match choosing between it and the host route, then removal of the temporary routes. Lab 17's core already practiced a default route, so it is the optional part here.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build a new Packet Tracer project. The output quoted in this lab is what the 2911 and 2960 print in Packet Tracer 9.0.1; other versions may word it differently.

## Topology

```diagram
{"type":"topology","title":"Lab 18 — Two transit links between two routed LANs","caption":"R1 and R2 share two separate /30 transit links, and each PC reaches its router through one switch.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"192.168.10.11/24 · gw 192.168.10.1","x":1,"y":1},{"id":"SW1","kind":"switch","label":"SW1","x":1,"y":4},{"id":"R1","kind":"router","label":"R1","x":4,"y":4},{"id":"R2","kind":"router","label":"R2","x":8,"y":4},{"id":"SW2","kind":"switch","label":"SW2","x":11,"y":4},{"id":"B","kind":"pc","label":"PC-B","sub":"192.168.20.12/24 · gw 192.168.20.1","x":11,"y":1}],"links":[{"from":"A","to":"SW1","toLabel":"Fa0/1"},{"from":"SW1","to":"R1","fromLabel":"Fa0/24","toLabel":"Gi0/2 .1"},{"from":"R1","to":"R2","fromLabel":"Gi0/0 .1","toLabel":"Gi0/0 .2","label":"10.0.12.0/30"},{"from":"R1","to":"R2","fromLabel":"Gi0/1 .1","toLabel":"Gi0/1 .2","label":"10.0.13.0/30"},{"from":"R2","to":"SW2","fromLabel":"Gi0/2 .1","toLabel":"Fa0/24"},{"from":"SW2","to":"B","fromLabel":"Fa0/1"}]}
```

Use two 2911 routers with `GigabitEthernet0/0`, `0/1` and `0/2`. Use two 2960 switches at their default VLAN 1 settings; they need no configuration. Gi0/0 carries the primary transit link, Gi0/1 the backup, and Gi0/2 each router's LAN.

| Connection | Cable |
|---|---|
| PC-A FastEthernet0 — SW1 FastEthernet0/1 | Copper straight-through |
| SW1 FastEthernet0/24 — R1 GigabitEthernet0/2 | Copper straight-through |
| R1 GigabitEthernet0/0 — R2 GigabitEthernet0/0 | Copper cross-over |
| R1 GigabitEthernet0/1 — R2 GigabitEthernet0/1 | Copper cross-over |
| R2 GigabitEthernet0/2 — SW2 FastEthernet0/24 | Copper straight-through |
| SW2 FastEthernet0/1 — PC-B FastEthernet0 | Copper straight-through |

If your router model uses different interface names, write down the substitutions before you continue. Do not connect the two switches to each other.

| Device/interface | IPv4 address | Mask | PC gateway |
|---|---|---|---|
| R1 Gi0/0 | `10.0.12.1` | `255.255.255.252` | — |
| R2 Gi0/0 | `10.0.12.2` | `255.255.255.252` | — |
| R1 Gi0/1 | `10.0.13.1` | `255.255.255.252` | — |
| R2 Gi0/1 | `10.0.13.2` | `255.255.255.252` | — |
| R1 Gi0/2 | `192.168.10.1` | `255.255.255.0` | — |
| PC-A | `192.168.10.11` | `255.255.255.0` | `192.168.10.1` |
| R2 Gi0/2 | `192.168.20.1` | `255.255.255.0` | — |
| PC-B | `192.168.20.12` | `255.255.255.0` | `192.168.20.1` |
| R2 Loopback0, added in Step 11 | `203.0.113.8` | `255.255.255.255` | — |

A loopback is a virtual interface that stays up without a cable. Here it gives R2 an address that no network route covers, so you can test the default route. `203.0.113.8` is a documentation address, not a real Internet host.

## Step 1: Cable the project and configure R1

Place and label the devices. Set each PC's static address, mask and gateway under Desktop → IP Configuration. Leave DNS blank. On a new router, decline the initial configuration dialog if offered, then configure R1.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.12.1 255.255.255.252
R1(config-if)# no shutdown
R1(config-if)# interface gigabitethernet0/1
R1(config-if)# ip address 10.0.13.1 255.255.255.252
R1(config-if)# no shutdown
R1(config-if)# interface gigabitethernet0/2
R1(config-if)# ip address 192.168.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
```

:::expected
Once the switch port finishes its spanning-tree transition, Gi0/2 is up/up. Gi0/0 and Gi0/1 read Status `up` and Protocol `down` until R2 is enabled. From PC-A's Desktop → Command Prompt, run `ping 192.168.10.1`. The first reply may be lost while ARP resolves; ping again. Fix any local failure before adding routes.
:::

```state
{"status":"R1 LAN port up","tone":"ok","led":true,"down":["R2"],"focus":["R1"],"flows":[{"path":["A","SW1","R1"],"back":true,"label":"PC-A pings 192.168.10.1"}],"chips":[{"node":"R1","text":"R1#"},{"node":"R2","text":"Not configured yet"}],"rows":[["R1 Gi0/2","up/up · 192.168.10.1","ok"],["PC-A to 192.168.10.1","Ping replies","ok"],["R1 Gi0/0 and Gi0/1","May stay down until R2 is enabled","dim"]]}
```

## Step 2: Configure R2 and prove the local links

Use R2's console, not R1's.

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.0.12.2 255.255.255.252
R2(config-if)# no shutdown
R2(config-if)# interface gigabitethernet0/1
R2(config-if)# ip address 10.0.13.2 255.255.255.252
R2(config-if)# no shutdown
R2(config-if)# interface gigabitethernet0/2
R2(config-if)# ip address 192.168.20.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# end
R2# show ip interface brief
R2# show ip route
R2# ping 10.0.12.1
R2# ping 10.0.13.1
```

:::expected
Both transit pings succeed, and PC-B can ping `192.168.20.1`. The first ping on each transit link prints `.!!!!`, because one packet is lost while ARP resolves. Each router's table has three connected (`C`) routes, one per interface, and a local (`L`) /32 route for each of its own addresses. Neither router has a route to the other LAN, so PC-A's ping to `192.168.20.12` fails. Each line reads `Reply from 192.168.10.1: Destination host unreachable.`, which is R1 reporting that it has no route. That is the starting point for the lab, not a fault to fix on the PC.
:::

```state
{"status":"Local links proven","tone":"ok","wake":["R2"],"focus":["R2"],"flows":[{"path":["R2","R1"],"via":[2],"back":true,"label":"R2 pings 10.0.12.1"},{"path":["R2","R1"],"via":[3],"back":true,"label":"R2 pings 10.0.13.1"},{"path":["B","SW2","R2"],"back":true,"label":"PC-B pings 192.168.20.1"},{"path":["A","SW1","R1"],"label":"PC-A pings 192.168.20.12","stop":"R1","stopText":"No route to 192.168.20.0/24"}],"chips":[{"node":"R2","text":"R2#"}],"rows":[["Transit pings","10.0.12.1 and 10.0.13.1 reply","ok"],["PC-B to 192.168.20.1","Replies","ok"],["Each router","No route to the other LAN"],["PC-A to 192.168.20.12","Fails at this stage, as planned","dim"]]}
```

## Step 3: Observe the missing return route

Add R1's route to the remote LAN and nothing else. The lab uses the fully specified form, interface plus next hop, so that the primary route is tied to one link; Step 8 depends on that. Before you test, write down the source address of R1's own ping and of PC-A's ping, and the destination R2 must look up to send each reply.

```ios R1
R1# configure terminal
R1(config)# ip route 192.168.20.0 255.255.255.0 gigabitethernet0/0 10.0.12.2
R1(config)# end
R1# show ip route static
R1# ping 192.168.20.12
```

On PC-A, run:

```text
ping 192.168.20.12
```

:::expected
R1 lists the /24 static route through `10.0.12.2` at distance 1: `S 192.168.20.0/24 [1/0] via 10.0.12.2`. The filtered command leaves out the interface; the full `show ip route` ends the same line with `, GigabitEthernet0/0`. R1's own ping succeeds because its source is `10.0.12.1`, which R2 reaches through its connected transit route. PC-A's ping still fails, but its message has changed to `Request timed out.`: R1 now forwards the request, and R2 has no route back to `192.168.10.11` for the reply. Confirm that with `show ip route` on R2. In Simulation mode you can watch the request reach PC-B and the reply stop at R2.
:::

R1 can repeat the user's test itself with an **extended ping** that uses its LAN address as the source. Real IOS accepts the one-line form `ping 192.168.20.12 source 192.168.10.1`. Packet Tracer 9.0.1 rejects the `source` keyword there with `% Invalid input`, so this lab uses the interactive dialog, which the chapter also describes: type `ping` with no address, give target `192.168.20.12`, press Enter to accept each default until `Extended commands [n]:`, answer `y`, give `192.168.10.1` at `Source address or interface:`, and accept the remaining defaults. Predict the result before you press Enter for the last time.

```ios R1
R1# ping
```

:::expected
The dialog asks, in order, for the protocol, target, repeat count, datagram size, timeout, extended commands, source, type of service, DF bit, reply validation, data pattern, header options and sweep. The extended ping then prints `Packet sent with a source address of 192.168.10.1` and fails: five dots and `Success rate is 0 percent (0/5)`. Its source is `192.168.10.1`, so R2 needs the same missing return route as PC-A's ping. An extended ping lets you test the user's return path from the router, without going to the user's PC.
:::

```state
{"status":"Return route missing","tone":"bad","focus":["R1","R2"],"flows":[{"path":["R1","R2","SW2","B"],"via":[2,null,null],"back":true,"label":"R1 pings 192.168.20.12","tags":{"R1":"Source 10.0.12.1 · out Gi0/0"},"backTags":{"R2":"To 10.0.12.1 · connected route"}},{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,2,null,null],"label":"PC-A pings 192.168.20.12","tags":{"R1":"S 192.168.20.0/24 via 10.0.12.2"}},{"path":["B","SW2","R2"],"tone":"reply","label":"PC-B replies to 192.168.10.11","stop":"R2","stopText":"No route back to 192.168.10.11"}],"chips":[{"node":"R1","text":"S 192.168.20.0/24 · AD 1"},{"node":"R2","text":"No route to 192.168.10.0/24","tone":"bad"}],"rows":[["R1 static","192.168.20.0/24 via 10.0.12.2 · AD 1","ok"],["R1 ping, source 10.0.12.1","Succeeds","ok"],["PC-A ping to PC-B","Fails: R2 has no route back","bad"],["R1 extended ping, source 192.168.10.1","Fails the same way","bad"]]}
```

## Step 4: Restore the return path

```ios R2
R2# configure terminal
R2(config)# ip route 192.168.10.0 255.255.255.0 gigabitethernet0/0 10.0.12.1
R2(config)# end
R2# show ip route static
```

:::expected
R2 now has the return /24 at distance 1: `S 192.168.10.0/24 [1/0] via 10.0.12.1`. Repeat PC-A's ping to PC-B, then ping `192.168.10.11` from PC-B. Both succeed; the first ping may lose one reply while ARP resolves. Optionally run `tracert 192.168.20.12` from PC-A: the hops are `192.168.10.1`, then R2's primary address `10.0.12.2`, then PC-B.
:::

Repeat R1's extended ping to `192.168.20.12` with source `192.168.10.1`. It now succeeds with `!!!!!` and `Success rate is 100 percent (5/5)`, because R2 can route the replies back to R1's LAN.

```state
{"status":"Return path restored","tone":"ok","focus":["R2"],"flows":[{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,2,null,null],"back":true,"label":"PC-A pings 192.168.20.12","tags":{"R1":"S 192.168.20.0/24 via 10.0.12.2"},"backTags":{"R2":"S 192.168.10.0/24 via 10.0.12.1"}},{"path":["B","SW2","R2","R1","SW1","A"],"via":[null,null,2,null,null],"back":true,"label":"PC-B pings 192.168.10.11","tags":{"R2":"S 192.168.10.0/24 via 10.0.12.1"}}],"chips":[{"node":"R1","text":"S 192.168.20.0/24 · AD 1"},{"node":"R2","text":"S 192.168.10.0/24 · AD 1"}],"rows":[["R2 static","192.168.10.0/24 via 10.0.12.1 · AD 1","ok"],["PC-A to PC-B","Replies","ok"],["PC-B to PC-A","Replies","ok"]]}
```

## Step 5: Find a route that is configured but not installed

A colleague meant to add a second route to R2's LAN through R2's primary address `10.0.12.2`, but swapped two digits. Type the line exactly as they did:

```ios R1
R1# configure terminal
R1(config)# ip route 192.168.20.0 255.255.255.0 10.0.21.2
R1(config)# end
R1# show running-config | include ip route
R1# show ip route static
```

IOS accepted the command without an error or a warning. Before you read the output, predict whether the new route is in the routing table. Then compare the two commands and explain the difference. Finally, remove the line by repeating it exactly with `no` in front, and check both views again.

```ios R1
R1# configure terminal
R1(config)# no ip route 192.168.20.0 255.255.255.0 10.0.21.2
R1(config)# end
R1# show running-config | include ip route
```

:::expected
`show running-config | include ip route` lists two routes to `192.168.20.0`: your primary through `10.0.12.2` and the mistyped one through `10.0.21.2`. `show ip route static` still lists only `S 192.168.20.0/24 [1/0] via 10.0.12.2`. The mistyped route names only a next hop, so R1 must find a route that covers `10.0.21.2`. None of R1's connected subnets does, and R1 has no default route, so the recursive lookup fails and the route is not installed. Configured does not mean installed.

After the `no` command only the primary line remains. Typing the exact line you want to remove leaves every other route to the same prefix in place.
:::

```state
{"status":"Typo found and removed","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.6,"tone":"warn","tags":{"R1":"via 10.0.21.2 · configured, not installed"}},{"event":["R1"],"tags":{"R1":"Exact line removed"}}],"chips":[{"node":"R1","text":"S 192.168.20.0/24 · AD 1"}],"rows":[["Mistyped next hop","10.0.21.2 · no covering route","bad"],["Running config","Listed the typo","warn"],["Routing table","Primary only","ok"],["After removal","Primary only, both views","ok"]]}
```

## Step 6: Add R1's floating route

Add a second route to the same /24 through the backup link, with distance 5. Before you look, predict which of the two routes appears in the running configuration and which appears in the routing table.

```ios R1
R1# configure terminal
R1(config)# ip route 192.168.20.0 255.255.255.0 10.0.13.2 5
R1(config)# end
R1# show running-config
R1# show ip route static
```

On current IOS and IOS XE you can also write `ip route 192.168.20.0 255.255.255.0 gigabitethernet0/1 10.0.13.2 5`, naming the exit interface as well. Packet Tracer does not accept a distance after an exit interface and next hop: type that line as far as `10.0.13.2 ?` and the help offers only `<cr>`. So the backup names only its next hop, which R1 reaches through connected Gi0/1.

:::expected
The running configuration has two routes to `192.168.20.0/24`. To print only those lines, use `show running-config | include ip route`: it shows `ip route 192.168.20.0 255.255.255.0 GigabitEthernet0/0 10.0.12.2` and `ip route 192.168.20.0 255.255.255.0 10.0.13.2 5`. The routing table still shows only the primary at distance 1, `[1/0] via 10.0.12.2`. Distance 5 makes the other route a backup; it does not mean five hops. Because the primary names its interface, it cannot stay installed by resolving its next hop through the backup link.
:::

```state
{"status":"R1 floating route added","focus":["R1"],"chips":[{"node":"R1","text":"Primary AD 1 · installed"},{"node":"R1","text":"Backup AD 5 · configured"},{"node":"R2","text":"Primary AD 1 · installed"}],"rows":[["R1 configuration","Two routes to 192.168.20.0/24"],["R1 installed","AD 1 via Gi0/0 · 10.0.12.2","ok"],["R1 floating backup","AD 5 via Gi0/1 · 10.0.13.2"],["Distance 5","A preference, not five hops","dim"]]}
```

## Step 7: Add R2's floating return route

```ios R2
R2# configure terminal
R2(config)# ip route 192.168.10.0 255.255.255.0 10.0.13.1 5
R2(config)# end
R2# show running-config
R2# show ip route static
```

:::expected
R2 also keeps the distance-1 primary installed and holds the distance-5 backup in its configuration. Ping between the PCs once more before you fail the link.
:::

```state
{"status":"Both backups configured","tone":"ok","focus":["R2"],"flows":[{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,2,null,null],"back":true,"label":"PC-to-PC ping","tags":{"R1":"Primary AD 1 via Gi0/0"},"backTags":{"R2":"Primary AD 1 via Gi0/0"}}],"chips":[{"node":"R1","text":"Backup AD 5 · configured"},{"node":"R2","text":"Backup AD 5 · configured"}],"rows":[["R2 installed","192.168.10.0/24 · AD 1 via Gi0/0","ok"],["R2 floating backup","AD 5 via Gi0/1 · 10.0.13.1"],["PC to PC","Ping over the primary","ok"]]}
```

## Step 8: Fail the primary and inspect both tables

Predict the installed prefix, distance and next hop on **both** routers after the failure. Shut only R1 Gi0/0, and keep it shut until you have checked both tables.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# shutdown
R1(config-if)# end
R1# show ip interface brief
R1# show ip route static
```

Run `show ip interface brief` and `show ip route static` on R2 as well. Because the routers are cabled directly, R2's Gi0/0 goes down when R1's is shut. Then repeat the PC pings.

:::expected
R1 lists Gi0/0 as `administratively down` and `down`; R2 lists its own Gi0/0 as `up` and `down`. R1 installs the backup shown below, and R2 installs its return /24 through Gi0/1 and `10.0.13.1` at distance 5: `S 192.168.10.0/24 [5/0] via 10.0.13.1`. Both tables change as soon as the interface goes down. A few pings may be lost while the routes change.

```output R1# show ip route static
S    192.168.20.0/24 [5/0] via 10.0.13.2
```

PC-to-PC pings work again over the backup, and `tracert 192.168.20.12` from PC-A now lists `10.0.13.2` as its second hop. If they do not, check the backup route and Gi0/1 on both routers before you restore the primary.
:::

```state
{"status":"Primary shut, backup in use","tone":"warn","focus":["R1","R2"],"cut":[["R1","R2",2]],"roles":[{"node":"R1","peer":"R2","link":2,"text":"shutdown","tone":"bad"}],"flows":[{"event":["R1","R2"],"wait":1.2,"tags":{"R1":"Now S [5/0] via 10.0.13.2","R2":"Now return via 10.0.13.1 · AD 5"}},{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,3,null,null],"back":true,"label":"PC-to-PC ping over the backup","tags":{"R1":"AD 5 via 10.0.13.2 · Gi0/1"},"backTags":{"R2":"AD 5 via 10.0.13.1 · Gi0/1"}}],"chips":[{"node":"R1","text":"Backup AD 5 · configured","until":0},{"node":"R1","text":"Backup AD 5 · installed","tone":"warn","from":0},{"node":"R2","text":"Backup AD 5 · configured","until":0},{"node":"R2","text":"Backup AD 5 · installed","tone":"warn","from":0}],"rows":[["R1 selects","192.168.20.0/24 [5/0] via 10.0.13.2","warn"],["R2 selects","192.168.10.0/24 · AD 5 via 10.0.13.1","warn"],["PC pings","Recover over the backup","ok"],["During the transition","Some probes may fail","dim"]]}
```

## Step 9: Restore the primary link

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip route static
```

:::expected
Wait for the link to come up. Both routers install their distance-1 routes through Gi0/0 again, and the backup lines remain in the configuration. Repeat the PC pings; the first one after the restore may lose a reply or two. Save a copy of the project now if you want a checkpoint before the next step.
:::

```state
{"status":"Primary restored","tone":"ok","focus":["R1","R2"],"roles":[{"node":"R1","peer":"R2","link":2,"text":"no shutdown","until":0},{"node":"R1","peer":"R2","link":2,"text":"up","tone":"ok","from":0}],"flows":[{"event":["R1","R2"],"wait":1.6,"tags":{"R1":"Gi0/0 up · AD 1 route again","R2":"AD 1 via 10.0.12.1 again"}},{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,2,null,null],"back":true,"label":"PC-to-PC ping","tags":{"R1":"AD 1 via 10.0.12.2 · Gi0/0"},"backTags":{"R2":"AD 1 via 10.0.12.1 · Gi0/0"}}],"chips":[{"node":"R1","text":"Backup AD 5 · installed","tone":"warn","until":0},{"node":"R1","text":"Backup AD 5 · configured","from":0},{"node":"R2","text":"Backup AD 5 · installed","tone":"warn","until":0},{"node":"R2","text":"Backup AD 5 · configured","from":0}],"rows":[["Both routers","AD 1 routes via Gi0/0 again","ok"],["Backup lines","Still configured"],["Endpoint pings","Rechecked","ok"]]}
```

## Step 10: Make one host use the alternate path

Add a host route for PC-B through the backup link, with distance 200. Before you enter it, predict which entry R1 uses for PC-B (.12) and for R2’s LAN address (.1), and decide whether distance 200 is ever compared with the /24’s distance 1. `show ip route 192.168.20.12` prints the one entry R1 uses for that address.

```ios R1
R1# configure terminal
R1(config)# ip route 192.168.20.12 255.255.255.255 10.0.13.2 200
R1(config)# end
R1# show ip route
R1# show ip route 192.168.20.12
```

As in Step 6, Packet Tracer does not accept the distance after `gigabitethernet0/1 10.0.13.2`, so the host route names only its next hop; real IOS accepts both forms.

:::expected
The /32 at distance 200 is installed beside the distance-1 /24. They are different prefixes, so their distances are never compared. The full table reads `192.168.20.0/24 is variably subnetted, 2 subnets, 2 masks`, then `S 192.168.20.0/24 [1/0] via 10.0.12.2, GigabitEthernet0/0` and `S 192.168.20.12/32 [200/0] via 10.0.13.2`. `show ip route 192.168.20.12` begins `Routing entry for 192.168.20.12/32` and `Known via "static", distance 200, metric 0`. Traffic for PC-B uses the /32 through Gi0/1; traffic for `192.168.20.1` uses the /24 through Gi0/0. Ping both addresses from PC-A. PC-B's replies return over the primary, because R2 has no host route. The path is asymmetric and the ping still works. `tracert 192.168.20.12` cannot show the difference: in Packet Tracer 9.0.1 it still lists `10.0.12.2` as the second hop, because R2 answers the trace from the interface its reply leaves by. To see the two paths, use Simulation mode, or count packets. On R1 run `show interfaces gigabitethernet0/1 | include packets`, ping PC-B once from PC-A, and run it again: `packets output` on Gi0/1 has risen by four. The same check on Gi0/0 shows `packets output` unchanged and `packets input` up by four, the replies.
:::

This completes the core lab. If you stop here, remove the host route with `no ip route 192.168.20.12 255.255.255.255 10.0.13.2 200`, so that each router holds only its primary route and its floating backup, the baseline the Challenge starts from. On each router run `copy running-config startup-config` and press Enter at the filename prompt, then save the project as `18-ipv4-static-baseline.pkt`. If you continue with Steps 11–13, keep the host route: Step 12 uses it, and Step 13 removes it.

```state
{"status":"Host route for PC-B","tone":"warn","focus":["R1"],"flows":[{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,3,null,null],"label":"PC-A pings 192.168.20.12","tags":{"R1":"Longest match /32 · via Gi0/1"}},{"path":["B","SW2","R2","R1","SW1","A"],"via":[null,null,2,null,null],"tone":"reply","label":"Reply over the primary","tags":{"R2":"/24 · AD 1 via 10.0.12.1"}},{"path":["A","SW1","R1","R2"],"via":[null,null,2],"back":true,"label":"PC-A pings 192.168.20.1","tags":{"R1":"Only the /24 matches · via Gi0/0"}}],"chips":[{"node":"R1","text":"S 192.168.20.12/32 · AD 200"}],"rows":[["To 192.168.20.12","/32 · AD 200 via Gi0/1"],["To 192.168.20.1","/24 · AD 1 via Gi0/0"],["Replies","Can return over the primary","dim"]]}
```

## Step 11: Extension: Create a real destination for the default route

On R2, add a loopback. It needs no cable.

```ios R2
R2# configure terminal
R2(config)# interface loopback0
R2(config-if)# ip address 203.0.113.8 255.255.255.255
R2(config-if)# end
R2# show ip route
```

:::expected
R2 logs the line protocol on Loopback0 changing state to up, and has a connected entry for it: `C 203.0.113.8/32 is directly connected, Loopback0`. From PC-A, `ping 203.0.113.8` fails with `Reply from 192.168.10.1: Destination host unreachable.`, because R1 has no route that matches and no default. Read R1's routing table to confirm it.
:::

```state
{"status":"Loopback not reachable","tone":"bad","focus":["R2"],"flows":[{"path":["A","SW1","R1"],"label":"PC-A pings 203.0.113.8","stop":"R1","stopText":"No route or default for 203.0.113.8"}],"chips":[{"node":"R1","text":"S 192.168.20.12/32 · AD 200"},{"node":"R2","text":"Lo0 203.0.113.8/32","tone":"accent"}],"rows":[["R2 Loopback0","203.0.113.8/32 · connected"],["R1","No matching route or default","bad"],["PC-A to 203.0.113.8","Fails","bad"]]}
```

## Step 12: Extension: Add the default and verify its limits

Add a default route on R1. Predict which entry will forward packets for the loopback, and whether the PC-B host route will still be used for PC-B.

```ios R1
R1# configure terminal
R1(config)# ip route 0.0.0.0 0.0.0.0 gigabitethernet0/0 10.0.12.2
R1(config)# end
R1# show ip route
```

:::expected
R1 lists an `S*` /0 route through R2, `S* 0.0.0.0/0 [1/0] via 10.0.12.2`, and the line above the routes now reads `Gateway of last resort is 10.0.12.2 to network 0.0.0.0`. The table is long enough to pause at `--More--`; press the space bar for the rest, or `q` to stop. PC-A can now ping `203.0.113.8`: only the /0 matches on R1, and R2 replies through its existing route to PC-A's LAN. The /32 still forwards traffic for PC-B, because it is a longer match than the default.
:::

```state
{"status":"Default reaches the loopback","tone":"warn","focus":["R1"],"flows":[{"path":["A","SW1","R1","R2"],"via":[null,null,2],"back":true,"label":"PC-A pings 203.0.113.8","tags":{"R1":"Only /0 matches · via 10.0.12.2"},"backTags":{"R2":"Return /24 via 10.0.12.1"}}],"chips":[{"node":"R1","text":"S* 0.0.0.0/0 via 10.0.12.2"},{"node":"R1","text":"S 192.168.20.12/32 · AD 200"},{"node":"R2","text":"Lo0 203.0.113.8/32","tone":"accent"}],"rows":[["R1 default","S* /0 via 10.0.12.2","ok"],["PC-A to 203.0.113.8","Replies","ok"],["PC-B lookup","/32 still wins over /0"],["Proves","A lab default, not Internet access","dim"]]}
```

## Step 13: Extension: Remove temporary routes and save the baseline

```ios R1
R1# configure terminal
R1(config)# no ip route 192.168.20.12 255.255.255.255 10.0.13.2 200
R1(config)# no ip route 0.0.0.0 0.0.0.0 gigabitethernet0/0 10.0.12.2
R1(config)# end
R1# show running-config
R1# copy running-config startup-config
```

At the destination-filename prompt, press Enter and wait for completion. Then use R2's console:

```ios R2
R2# configure terminal
R2(config)# no interface loopback0
R2(config)# end
R2# copy running-config startup-config
```

:::expected
Press Enter at R2's filename prompt as well. Each router now has exactly two static routes, its primary and its floating backup to the other LAN, and every physical interface is up. Confirm the PC-to-PC ping, then save the project as `18-ipv4-static-baseline.pkt`. Saving the project file and saving each router's startup configuration are separate actions; you need both.

To review, list the eight states you created: missing return route, repaired baseline, route configured but not installed, backup configured, primary failed, primary restored, host route, and default route. For each, write the installed route and its distance, the source and destination you tested, and the result.
:::

```state
{"status":"Baseline saved","tone":"ok","focus":["R1","R2"],"flows":[{"path":["A","SW1","R1","R2","SW2","B"],"via":[null,null,2,null,null],"back":true,"label":"PC-to-PC ping","tags":{"R1":"/24 · AD 1 via 10.0.12.2"},"backTags":{"R2":"/24 · AD 1 via 10.0.12.1"}}],"chips":[{"node":"R1","text":"Primary + AD 5 backup · saved","tone":"ok"},{"node":"R2","text":"Primary + AD 5 backup · saved","tone":"ok"}],"rows":[["Removed","/32, default and Loopback0"],["Each router","Primary /24 + AD 5 backup","ok"],["Saved","Both startup-configs · project file","ok"],["PC to PC","Ping confirmed","ok"]]}
```

## Troubleshooting

- **Local ping fails:** compare the address table, cable endpoints, switch port state and router `no shutdown`. A remote route cannot fix a local addressing problem.
- **A route is configured but absent:** check its distance, its destination mask and the state of its exit interface. A next-hop-only route also needs an installed route that covers the next hop.
- **A route is installed but traffic fails:** compare the next hop with the neighbor's real interface address, then check the other router's route back to the source.
- **Backup does not take over:** check that Gi0/0 really became unusable and Gi0/1 is still up. Compare both backup masks with their primary masks.
- **Two paths have distance 1:** the backup's distance may be omitted. Read the running configuration, remove the incorrect line, and re-enter it with distance 5.
- **A route with a distance is rejected:** Packet Tracer does not accept a distance after an exit interface and next hop. Give the next hop alone before the distance, as in Step 6. For any other rejected command, use `?` to see what Packet Tracer accepts, and read the full `show ip route` table instead.

## Challenge

Start from a copy of the saved baseline from Step 10 or Step 13: both transits are up; each router has its primary remote-LAN /24 and distance-5 backup; R1 has no host exception or default, and R2 has no Loopback0.

Add a new logical destination on R2: Loopback10 at **198.51.100.65/26**. It needs no cable. Build **network routes for the whole new /26** on R1 using Gi0/0 and 10.0.12.2 as primary, next hop 10.0.13.2 (over Gi0/1) as standby with AD 150. Do not add a default or change either existing LAN’s addressing. R2’s existing primary and backup return routes to PC-A remain applicable.

Before opening the answer, write the network identifier and mask, both R1 route commands and the R2 loopback configuration. Predict the installed source/distance and next hop in three states: both transits up, R1 Gi0/0 shut, and Gi0/0 restored. For each state, identify R2’s return route for PC-A’s source.

Implement and test from PC-A to the actual address 198.51.100.65. Keep the failed primary shut while collecting both routers’ interface/table evidence and an endpoint ping, then restore it separately. An ordinary R1 ping alone is insufficient. Explain why the route covering the whole /26 does not create working hosts at its other addresses. Save a separate challenge project with the primary restored.

Finally, on paper, replace only the standby mask with /27 while keeping its written network value 198.51.100.64 and AD 150. Decide which addresses that new prefix would attract while the /26 primary remains installed, and whether it is still a same-prefix floating backup.

:::solution
The new network is 198.51.100.64/26, mask 255.255.255.192, spanning .64–.127. Its loopback address .65 is valid.

```ios R2
R2# configure terminal
R2(config)# interface loopback10
R2(config-if)# ip address 198.51.100.65 255.255.255.192
R2(config-if)# end
R2# show ip interface brief
R2# show ip route
```

```ios R1
R1# configure terminal
R1(config)# ip route 198.51.100.64 255.255.255.192 gigabitethernet0/0 10.0.12.2
R1(config)# ip route 198.51.100.64 255.255.255.192 10.0.13.2 150
R1(config)# end
R1# show running-config
R1# show ip route static
```

With both links up, R1 installs the /26 at AD 1 through 10.0.12.2; the AD-150 candidate remains configured. `show ip route static` on R1 lists `198.51.100.0/26 is subnetted, 1 subnets` and `S 198.51.100.64 [1/0] via 10.0.12.2`, and R2 lists `C 198.51.100.64/26 is directly connected, Loopback10`. R2’s return to 192.168.10.0/24 uses 10.0.12.1 at AD 1. From PC-A run `ping 198.51.100.65` and record the result. The replies come from 198.51.100.65 with `TTL=254`, and the first may be lost.

Introduce the independent failure only after that baseline works:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# shutdown
R1(config-if)# end
R1# show ip interface brief
R1# show ip route static
```

Leave it shut. R1’s new /26 should now use 10.0.13.2 at AD 150: `S 198.51.100.64 [150/0] via 10.0.13.2`, beside `S 192.168.20.0/24 [5/0] via 10.0.13.2`. The direct cable makes R2’s Gi0/0 lose carrier; its existing return /24 should use 10.0.13.1 at AD 5. Inspect R2’s interface state and route table and repeat PC-A’s ping before recovery. R2 lists Gi0/0 as `up` and `down` and `S 192.168.10.0/24 [5/0] via 10.0.13.1`, and the ping succeeds. `tracert 198.51.100.65` lists 192.168.10.1 and then 198.51.100.65 in every state, so use the route tables, not the trace, as your evidence of the path. The two directions do not need equal distances.

Restore the primary in a separate operation:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip route static
```

Verify both routers return to their primary routes and PC-A reaches .65. On each router, save from privileged EXEC with `copy running-config startup-config`, accept the filename with Enter, and wait for completion. Save as `18-ipv4-new-prefix-challenge.pkt`. The original baseline remains available separately.

The /26 route covers possible destinations but does not create hosts. Only .65 was configured as this logical endpoint; another address needs a real responding owner and a usable path.

For the paper mask error, 198.51.100.64/27 spans .64–.95. It is a separate installed prefix, so matching traffic—including .65—can use the supposed standby while the /26 primary works. Addresses .96–.127 use /26. The error cannot be corrected by a higher distance alone; restore the matching /26 mask.
:::
