---
title: Compare three NAT modes and repair their forwarding paths
environment: mixed
devices: ["2 × ISR 4331 routers (EDGE, ISP)", "1 × Catalyst 2960 (SW1)", "3 × PC (PC-A, PC-B, PC-C)", "1 × Server-PT (WEB)"]
minutes: 50
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build this in a new Packet Tracer project with unconfigured devices. Both 4331 routers open with the initial configuration dialog: answer no. The 2960 switch does not ask. You will make one LAN reach a server through static NAT, a two-address dynamic pool, interface PAT and pool PAT in turn, and then find a wrong NAT ACL and swapped interface roles.

The core lab, Steps 1–7, takes about 50 minutes: you see why private sources need translation, configure static NAT and its return route, reach the inside host from outside through the static entry, exhaust a two-address dynamic pool, and recover with interface PAT, then save. The optional extension, Steps 8–13, adds about 45 minutes: pool PAT, a wrong NAT ACL and its repair, swapped inside and outside roles, entry aging and clearing, and a final saved configuration.

The inbound tests from WEB in Steps 4 and 7 and the whole of Step 11 were added in December 2026. They have since been run in Packet Tracer 9.0.1, and the output quoted in them is what its devices print.

The 4331 routers use the three-part interface names you will meet on IOS XE: GigabitEthernet0/0/0, 0/0/1 and 0/0/2, all administratively down until you enable them. Only the first two are copper ports, and the lab uses those. Packet Tracer accepts every NAT command in this lab. Where it prints something different from a real router, the step says so.

## Topology

Use the Packet Tracer automatic connection tool for the router–router and router–server links if cable selection is uncertain. It takes the first free port on each device, so cable SW1 to EDGE Gi0/0/0 first; the tool then joins EDGE Gi0/0/1 to ISP Gi0/0/0 and ISP Gi0/0/1 to WEB. All addresses are confined to this lab.

```diagram
{"type":"topology","title":"An inside LAN and a separately routed translation block","caption":"The outside /30 link does not contain the /28 pool. ISP needs a separate return route for that pool.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"10.20.30.10","x":0.5,"y":1},{"id":"B","kind":"pc","label":"PC-B","sub":"10.20.30.11","x":0.5,"y":3},{"id":"C","kind":"pc","label":"PC-C","sub":"10.20.30.12","x":0.5,"y":5},{"id":"SW","kind":"switch","label":"SW1","x":3,"y":3},{"id":"EDGE","kind":"router","label":"EDGE","sub":"inside / outside","x":5.5,"y":3,"highlight":true},{"id":"ISP","kind":"router","label":"ISP","x":8.5,"y":3},{"id":"WEB","kind":"server","label":"WEB","sub":"203.0.113.10","x":11.5,"y":3}],"links":[{"from":"A","to":"SW","toLabel":"Fa0/1"},{"from":"B","to":"SW","toLabel":"Fa0/2"},{"from":"C","to":"SW","toLabel":"Fa0/3"},{"from":"SW","to":"EDGE","fromLabel":"Gi0/1","toLabel":"Gi0/0/0"},{"from":"EDGE","to":"ISP","fromLabel":"Gi0/0/1","toLabel":"Gi0/0/0","accent":true},{"from":"ISP","to":"WEB","fromLabel":"Gi0/0/1"}]}
```

| Connection or device | Address / gateway | Cable |
|---|---|---|
| PC-A/B/C FastEthernet0 to SW1 Fa0/1–3 | `.10`, `.11`, `.12` in `10.20.30.0/24`; gateway `10.20.30.1` | Straight-through |
| SW1 Gi0/1 to EDGE Gi0/0/0 | EDGE `10.20.30.1/24` | Straight-through |
| EDGE Gi0/0/1 to ISP Gi0/0/0 | `198.51.100.1/30` to `198.51.100.2/30` | Crossover or automatic |
| ISP Gi0/0/1 to WEB FastEthernet0 | ISP `203.0.113.1/24`; WEB `203.0.113.10/24`, gateway `.1` | Crossover or automatic |
| Translation block | `198.51.100.16/28`; static `.17`, pool `.20–.21` | Routed toward EDGE |

## Step 1: Establish the interfaces and endpoints

Set each PC and WEB address, mask and gateway under Desktop → IP Configuration. On WEB, open Services → HTTP and check that HTTP is On. Packet Tracer starts it that way, with a default page headed Cisco Packet Tracer. DNS is unnecessary because the tests use literal addresses. Configure the switch and routers:

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface range fastethernet0/1 - 3
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 1
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 1
SW1(config-if)# no shutdown
SW1(config-if)# end
```

```ios EDGE
Router> enable
Router# configure terminal
Router(config)# hostname EDGE
EDGE(config)# interface gigabitethernet0/0/0
EDGE(config-if)# ip address 10.20.30.1 255.255.255.0
EDGE(config-if)# no shutdown
EDGE(config-if)# exit
EDGE(config)# interface gigabitethernet0/0/1
EDGE(config-if)# ip address 198.51.100.1 255.255.255.252
EDGE(config-if)# no shutdown
EDGE(config-if)# exit
EDGE(config)# ip route 0.0.0.0 0.0.0.0 198.51.100.2
EDGE(config)# end
EDGE# show ip interface brief
```

```ios ISP
Router> enable
Router# configure terminal
Router(config)# hostname ISP
ISP(config)# interface gigabitethernet0/0/0
ISP(config-if)# ip address 198.51.100.2 255.255.255.252
ISP(config-if)# no shutdown
ISP(config-if)# exit
ISP(config)# interface gigabitethernet0/0/1
ISP(config-if)# ip address 203.0.113.1 255.255.255.0
ISP(config-if)# no shutdown
ISP(config-if)# end
ISP# show ip interface brief
```

:::expected
Both used interfaces on each router become up/up after links settle; EDGE Gi0/0/1 reads up/down until ISP's end is enabled. Each PC can ping `10.20.30.1`; WEB can ping `203.0.113.1`. If these fail persistently, fix local addressing, VLAN or cabling before introducing NAT.
:::

```state
{"status":"Local links verified","tone":"ok","led":true,"focus":["SW","EDGE","ISP"],"flows":[{"path":["A","SW","EDGE"],"back":true,"label":"PC-A pings 10.20.30.1"},{"path":["WEB","ISP"],"back":true,"with":true,"tone":"alt","label":"WEB pings 203.0.113.1"}],"chips":[{"node":"EDGE","text":"default → 198.51.100.2"}],"rows":[["Used router interfaces","up/up","ok"],["Each PC → 10.20.30.1","Replies","ok"],["WEB → 203.0.113.1","Replies","ok"],["NAT","Not configured yet"]]}
```

## Step 2: Compare router and client reachability

This step shows why the LAN needs NAT at all. Before testing, work out the destination address of the reply to EDGE's own ping and of the reply to PC-A's ping, and decide whether ISP has a route for each.

On EDGE, run the commands below. From PC-A's Command Prompt, ping `203.0.113.10`. On ISP, inspect the route to the PC's source address.

```ios EDGE
EDGE# ping 203.0.113.10
EDGE# show ip route 203.0.113.10
```

```ios ISP
ISP# show ip route 10.20.30.10
```

:::expected
EDGE's own ping succeeds: its source is the outside-link address `198.51.100.1`, which ISP knows as connected. The first attempt may print `..!!!` while ARP resolves on two links. PC-A's ping prints `Request timed out.` four times: ISP has no route to `10.20.30.10` and no default route, so the reply is dropped there. Routers forward private addresses like any others; the return route is simply missing, as it would be on the Internet. In Simulation mode, filter for ICMP and watch where the reply stops.

Both `show ip route` commands answer `% Network not in table`, for different reasons. ISP really has no route for `10.20.30.10`. EDGE does forward to `203.0.113.10`, by its default route, but `show ip route` followed by an address reports only a specific route and never the default. Plain `show ip route` on EDGE shows it: `Gateway of last resort is 198.51.100.2 to network 0.0.0.0` and the line `S*   0.0.0.0/0 [1/0] via 198.51.100.2`.
:::

```state
{"status":"Client reply has no route","tone":"warn","focus":["EDGE","ISP"],"flows":[{"path":["EDGE","ISP","WEB"],"back":true,"label":"EDGE pings 203.0.113.10","tags":{"EDGE":"src 198.51.100.1 · outside link"},"backTags":{"ISP":"dst 198.51.100.1 · connected /30"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"Default route · src 10.20.30.10"},"backStop":"ISP","backStopText":"No route to 10.20.30.10"}],"chips":[{"node":"EDGE","text":"default → 198.51.100.2"}],"rows":[["EDGE → 203.0.113.10","Replies","ok"],["PC-A → 203.0.113.10","No round trip","bad"],["ISP route to 10.20.30.10","None, and no default","bad"]]}
```

## Step 3: Add static NAT and observe the remaining fault

Predict the outside source for PC-A after the mapping below. Decide whether ISP's connected .0/30 includes that translated address before trying the ping.

```ios EDGE
EDGE# configure terminal
EDGE(config)# interface gigabitethernet0/0/0
EDGE(config-if)# ip nat inside
EDGE(config-if)# exit
EDGE(config)# interface gigabitethernet0/0/1
EDGE(config-if)# ip nat outside
EDGE(config-if)# exit
EDGE(config)# ip nat inside source static 10.20.30.10 198.51.100.17
EDGE(config)# end
EDGE# show ip nat translations
EDGE# show ip nat statistics
```

Ping WEB from PC-A again and, while the ping is still running, repeat `show ip nat translations` on EDGE. Then inspect ISP's route with `show ip route 198.51.100.17`.

:::expected
The static mapping is in the table before any traffic, as the row `--- 198.51.100.17 10.20.30.10 --- ---`, and `show ip nat statistics` counts `1 static` and names the inside and outside interfaces. The ping still prints `Request timed out.`: the translated source is `.17`, and ISP has no route toward it, because `.17` lies outside the connected `.0/30` link. ISP answers `% Subnet not in table`.

During the ping the table gains one `icmp` row for each echo, such as `icmp 198.51.100.17:10 10.20.30.10:10 203.0.113.10:10 203.0.113.10:10`. Those rows show that EDGE translated the outgoing packets. They do not show that replies can return.
:::

```state
{"status":"Translated, no return route","tone":"bad","focus":["EDGE","ISP"],"flows":[{"event":["EDGE"],"wait":1.2,"tags":{"EDGE":"Static entry before any traffic"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"src 10.20.30.10 → 198.51.100.17"},"backStop":"ISP","backStopText":"No route to 198.51.100.17"}],"roles":[{"node":"EDGE","peer":"SW","text":"inside","from":0},{"node":"EDGE","peer":"ISP","text":"outside","from":0}],"chips":[{"node":"EDGE","text":"static 10.20.30.10 ↔ .17","from":0}],"rows":[["Static row","--- 198.51.100.17 10.20.30.10"],["ISP route to .17","None · outside the .0/30","bad"],["PC-A → WEB","Reply cannot return","bad"]]}
```

## Step 4: Restore the route to the translation block

Choose the destination prefix and next hop ISP needs before reading the correction. The approved translation block is 198.51.100.16/28 and EDGE's connected outside address is .1.

```ios ISP
ISP# configure terminal
ISP(config)# ip route 198.51.100.16 255.255.255.240 198.51.100.1
ISP(config)# end
ISP# show ip route 198.51.100.17
```

Repeat PC-A's ping and open `http://203.0.113.10` in its browser. Record the four NAT address terms from the resulting entry. If using packet inspection, compare the source before/after EDGE and the destination on the reply.

:::expected
ISP now answers `Routing entry for 198.51.100.16/28`, `Known via "static"`, with `198.51.100.1` as the next hop. PC-A receives replies and loads WEB's page. The browser's row reads like `tcp 198.51.100.17:1025 10.20.30.10:1025 203.0.113.10:80 203.0.113.10:80`, with the columns in the order inside global, inside local, outside local, outside global. Inside local/global are `10.20.30.10` and `198.51.100.17`. Outside local/global are both `203.0.113.10`. PC-B/C do not yet have mappings. A successful HTTP test verifies more than the translation table alone.
:::

Now test the reason to use static NAT: an outside host starting the conversation. Predict whether WEB can reach PC-A, and which address WEB must use. From WEB's Command Prompt, ping `198.51.100.17`, then run `show ip nat translations` on EDGE.

:::expected
WEB's ping to `198.51.100.17` succeeds: each line reads `Reply from 198.51.100.17: bytes=32 time<1ms TTL=126`. The replies carry the inside global address, so WEB never learns `10.20.30.10`. ISP routes `.17` to EDGE through the /28 route. The packet arrives on EDGE's outside interface, EDGE rewrites the destination from the inside global `198.51.100.17` to the inside local `10.20.30.10`, and PC-A answers. The table gains one `icmp` row for each echo, like `icmp 198.51.100.17:2 10.20.30.10:2 203.0.113.10:2 203.0.113.10:2`, beside the permanent static row `--- 198.51.100.17 10.20.30.10 --- ---`. These are the same four terms as PC-A's own traffic, although WEB sent first. Only the static entry makes this possible; Step 7 repeats the test without it.
:::

```state
{"status":"Return route restored","tone":"ok","focus":["ISP","EDGE"],"flows":[{"event":["ISP"],"wait":1.2,"tags":{"ISP":"Route 198.51.100.16/28 via .1"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"src 10.20.30.10 → 198.51.100.17"},"backTags":{"ISP":"dst .17 · /28 via EDGE","EDGE":"dst 198.51.100.17 → 10.20.30.10"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A opens http://203.0.113.10","backTags":{"WEB":"HTTP page returned"},"with":true,"wait":1.5,"tone":"alt"}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"static 10.20.30.10 ↔ .17"},{"node":"ISP","text":"198.51.100.16/28 → .1","from":0}],"rows":[["Inside local / global","10.20.30.10 / 198.51.100.17","ok"],["Outside local / global","203.0.113.10 / 203.0.113.10"],["ISP route to .17","/28 via EDGE","ok"],["PC-A ping and HTTP","Succeed","ok"],["WEB pings 198.51.100.17","Replies · inbound through the static entry","ok"]]}
```

## Step 5: Prepare a two-address dynamic pool

Close the browsers and stop any pings. IOS will not remove a mapping that still has active entries, so clear the table first and then replace the static rule. Packet Tracer removes the rule either way; a real router refuses with a message that the static entry is in use. The ACL here only selects which sources the rule translates. It is not applied to an interface and filters nothing.

```ios EDGE
EDGE# clear ip nat translation *
EDGE# configure terminal
EDGE(config)# no ip nat inside source static 10.20.30.10 198.51.100.17
EDGE(config)# access-list 1 permit 10.20.30.0 0.0.0.255
EDGE(config)# ip nat pool PUBPOOL 198.51.100.20 198.51.100.21 netmask 255.255.255.240
EDGE(config)# ip nat inside source list 1 pool PUBPOOL
EDGE(config)# end
EDGE# show access-lists 1
EDGE# show ip nat statistics
```

:::expected
The static `.17` rule is gone and the active dynamic rule references ACL 1 and PUBPOOL without overload: `show ip nat statistics` lists `access-list 1 pool PUBPOOL` under `Dynamic mappings`, with `total addresses 2 , allocated 0 (0%)`. Both addresses belong to the already-routed `/28`; the inclusive pool size is two.
:::

```state
{"status":"Dynamic pool configured","focus":["EDGE"],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 pool PUBPOOL"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Static .17 rule","Removed"],["ACL 1","permit 10.20.30.0 0.0.0.255"],["PUBPOOL",".20–.21 · 2 addresses in the /28"],["Overload","Not configured"]]}
```

## Step 6: Demonstrate pool capacity

Predict the number of simultaneous inside-address allocations from the inclusive range. Record the free count before PC-A, after PC-B and after PC-C. A count of flow rows is not necessarily a count of allocated pool addresses.

Ping WEB from PC-A, then PC-B. On each of those two PCs, open Web Browser and request http://203.0.113.10; record the returned WEB page. Inspect the table while both address allocations remain present. Only then ping from fresh PC-C, attempt the same HTTP request there, and inspect again:

```ios EDGE
EDGE# show ip nat translations
EDGE# show ip nat statistics
```

:::expected
Two inside hosts can hold two distinct global addresses. A fresh third host cannot get another plain dynamic translation while both remain allocated: PC-C's ping prints `Request timed out.` and its browser shows `Request Timeout`. Look for `total addresses 2 , allocated 2 (100%)` and a `misses` count above zero in `show ip nat statistics`, together with no row for `10.20.30.12`.

Packet Tracer lists only the flow rows, one for each echo or TCP connection. A real router also shows a plain `---` row for each allocated address. Packet Tracer removes an `icmp` row about a minute after its ping, while a browser's `tcp` row stays much longer, which is why this step uses the browser as well. If an allocation expires before PC-C tests, repeat with the two earlier hosts active. Do not require `.20` to belong to a particular PC.
:::

```state
{"status":"Pool full after two hosts","tone":"warn","focus":["EDGE"],"flows":[{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"10.20.30.10 → a PUBPOOL address"}},{"path":["B","SW","EDGE","ISP","WEB"],"back":true,"with":true,"tone":"alt","label":"PC-B pings 203.0.113.10","tags":{"EDGE":"10.20.30.11 → the other address"}},{"path":["C","SW","EDGE","ISP"],"label":"PC-C pings 203.0.113.10","stop":"EDGE","stopText":"Pool 2/2 allocated · no mapping"}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 pool PUBPOOL"},{"node":"EDGE","text":"allocated 2 (100%)","tone":"warn","from":2},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["PC-A, PC-B","Ping and HTTP · two addresses","ok"],["PUBPOOL","total 2 · allocated 2 (100%)","warn"],["PC-C","No mapping · test fails","bad"]]}
```

## Step 7: Recover capacity with interface overload

Before changing the rule, explain why three clients will work after the change below without a third pool address. Identify the global address the interface form selects; it will differ from PUBPOOL.

Stop the test traffic before clearing and changing modes:

```ios EDGE
EDGE# clear ip nat translation *
EDGE# configure terminal
EDGE(config)# no ip nat inside source list 1 pool PUBPOOL
EDGE(config)# ip nat inside source list 1 interface gigabitethernet0/0/1 overload
EDGE(config)# end
```

Have all three PCs ping WEB, then open its HTTP page. Inspect translations promptly while traffic is active.

:::expected
All three clients can use inside global address `198.51.100.1`, with separate flow mappings. TCP/UDP rows identify ports; ICMP rows can show query identifiers. Compare inside local and inside global fields to see any translated port or identifier. In one Packet Tracer run the rows read `tcp 198.51.100.1:1025 10.20.30.11:1025` and `tcp 198.51.100.1:1024 10.20.30.12:1025`: two PCs had chosen source port 1025, so EDGE rewrote one of them. That rewrite is the port translation in PAT.

In Packet Tracer, `show ip nat statistics` lists nothing under `Dynamic mappings` for an interface rule. `show running-config | include nat` shows the rule.
:::

Complete this short packet worksheet independently of the simulator's chosen ports. A mapping associates PC-B `10.20.30.11:51000` with global `198.51.100.1:1025` for TCP to WEB `203.0.113.10:80`. Write source and destination tuples for the outbound packet before/after EDGE and the reply before/after EDGE.

:::solution Packet worksheet
Outbound inside: `10.20.30.11:51000 → 203.0.113.10:80`. Outbound outside: `198.51.100.1:1025 → 203.0.113.10:80`. Returning outside: `203.0.113.10:80 → 198.51.100.1:1025`. Returning inside: `203.0.113.10:80 → 10.20.30.11:51000`. The next-hop ISP address never replaces WEB's application destination. Use these supplied values only for the worksheet; record your simulator's actual mapping separately.
:::

Finally, repeat Step 4's inbound test. From WEB's Command Prompt, ping `198.51.100.17` again, then run `tracert 198.51.100.17`. Predict the result first: the static entry was removed in Step 5.

:::expected
The ping fails: WEB prints `Request timed out.` four times. EDGE holds no static entry for `.17`, and PAT creates entries only when an inside host sends first, so EDGE has nothing to translate `198.51.100.17` to and the packet never reaches PC-A. EDGE routes it back to ISP by its default route, and ISP's /28 route sends it to EDGE again. `tracert` shows the loop: the hops alternate between `203.0.113.1` (ISP) and `198.51.100.1` (EDGE) all the way to hop 30, which takes about a minute, and then it prints `Trace complete.` Each echo circles between the two routers until its TTL runs out. A real host usually reports that as `TTL expired in transit`; Packet Tracer's ping shows only the timeout. This is the contrast the lesson draws: with dynamic NAT or PAT an outside host can only answer; to accept a new inbound connection you need static NAT or static PAT, which the challenge configures.
:::

```state
{"status":"Three clients share .1","tone":"ok","focus":["EDGE"],"flows":[{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"10.20.30.10 → 198.51.100.1"}},{"path":["B","SW","EDGE","ISP","WEB"],"back":true,"with":true,"wait":1.5,"tone":"alt","label":"PC-B pings 203.0.113.10","tags":{"EDGE":"10.20.30.11 → 198.51.100.1"}},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"with":true,"wait":1.5,"label":"PC-C pings 203.0.113.10","tags":{"EDGE":"10.20.30.12 → 198.51.100.1"}}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 Gi0/0/1 overload"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Inside global, all three","198.51.100.1","ok"],["Flow mappings","Separate · ports or ICMP IDs","ok"],["Worksheet mapping","10.20.30.11:51000 ↔ 198.51.100.1:1025"],["Worksheet flow","PC-B TCP to WEB 203.0.113.10:80"],["WEB pings 198.51.100.17","Fails · no entry, loops ISP ↔ EDGE"]]}
```

This completes the core lab: three clients share one address through interface PAT. Save SW1, EDGE and ISP with `copy running-config startup-config` and save the project as `nat-baseline.pkt`. Steps 8–13 are the optional extension; Step 13 returns EDGE to this same interface-overload rule.

## Step 8: Extension: Use overload with the pool

Stop traffic, then replace interface overload with pool overload:

```ios EDGE
EDGE# clear ip nat translation *
EDGE# configure terminal
EDGE(config)# no ip nat inside source list 1 interface gigabitethernet0/0/1 overload
EDGE(config)# ip nat inside source list 1 pool PUBPOOL overload
EDGE(config)# end
```

Repeat the three client requests. Read both the translation table and ISP's route toward the selected global address.

:::expected
The global addresses come from `.20–.21`, and sharing permits three clients to communicate through two addresses. The exact address distribution is not a pass/fail condition: in testing, Packet Tracer put all three clients on one pool address and `show ip nat statistics` reported `allocated 1 (50%)`. A router moves to the next pool address only when it runs short of ports on the first. ISP's `/28` route remains necessary for the pool in this topology. Compare this to Step 6: the address range stayed the same; the overload behavior changed.
:::

```state
{"status":"Two addresses, three clients","tone":"ok","focus":["EDGE","ISP"],"flows":[{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A request to 203.0.113.10","tags":{"EDGE":"10.20.30.10 → .20–.21 · shared"},"backTags":{"ISP":"Pool /28 route → EDGE"}},{"path":["B","SW","EDGE","ISP","WEB"],"back":true,"with":true,"tone":"alt","label":"PC-B request to 203.0.113.10","tags":{"EDGE":"10.20.30.11 → .20–.21 · shared"},"wait":1.5},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-C request to 203.0.113.10","tags":{"EDGE":"10.20.30.12 → .20–.21 · shared"},"with":true,"wait":1.5}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 pool PUBPOOL overload"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Global addresses","From .20–.21","ok"],["Three clients","Share two addresses","ok"],["ISP /28 route","Still required for the pool","ok"],["Against Step 6","Same range · overload added"]]}
```

## Step 9: Extension: Introduce a wrong source selector

Before installing the fault, compare client source 10.20.30.12 with the proposed selector 10.20.3.0/24. Predict translation and return-path results separately. Only ACL 1, used solely by the NAT rule, is changed in this isolated lab. Stop traffic and clear its old dynamic state first so a retained translation cannot hide the new selector.

```ios EDGE
EDGE# clear ip nat translation *
EDGE# configure terminal
EDGE(config)# no access-list 1
EDGE(config)# access-list 1 permit 10.20.3.0 0.0.0.255
EDGE(config)# end
EDGE# show access-lists 1
```

From PC-C, send a fresh ping to WEB and inspect translations. Compare the source with the displayed wildcard match.

:::expected
`10.20.30.12` does not match `10.20.3.0/24`. This NAT rule creates no new translation for it: the ping prints `Request timed out.` and `show ip nat translations` prints nothing. With the given routes and no interface filters, the untranslated source lacks a return path on ISP. The ACL did not drop the packet: it left EDGE untranslated, and the reply had no route back.
:::

```state
{"status":"Selector misses 10.20.30.12","tone":"bad","focus":["EDGE"],"flows":[{"event":["EDGE"],"wait":1.2,"tags":{"EDGE":"ACL 1 now permits 10.20.3.0/24"}},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-C pings 203.0.113.10","tags":{"EDGE":"No ACL match · sent untranslated"},"backStop":"ISP","backStopText":"No route to 10.20.30.12"}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"ACL 1 10.20.30.0/24","until":0},{"node":"EDGE","text":"ACL 1 10.20.3.0/24","tone":"bad","from":0},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["PC-C source","10.20.30.12"],["ACL 1 selector","10.20.3.0/24 · no match","bad"],["New translation","None for PC-C","bad"],["Reply","No return path on ISP","bad"]]}
```

## Step 10: Extension: Restore the selector and verify

Choose the narrow configuration correction using the client source and selector before opening the recovery commands below. The existing pool and ISP route remain valid.

```ios EDGE
EDGE# configure terminal
EDGE(config)# no access-list 1
EDGE(config)# access-list 1 permit 10.20.30.0 0.0.0.255
EDGE(config)# end
EDGE# show access-lists 1
```

Repeat PC-C's same ping and HTTP request, then inspect the newly created translation.

:::expected
The selector matches `10.20.30.12`; its global address is in PUBPOOL, and the test succeeds when the earlier baseline is intact. Confirm all three clients before declaring the repair complete. The translation rule itself did not need to change.
:::

```state
{"status":"Selector repaired","tone":"ok","focus":["EDGE"],"flows":[{"event":["EDGE"],"wait":1.2,"tags":{"EDGE":"ACL 1 back to 10.20.30.0/24"}},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-C pings 203.0.113.10","tags":{"EDGE":"10.20.30.12 → PUBPOOL address"},"backTags":{"ISP":"Pool /28 route → EDGE"}},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-C opens http://203.0.113.10","with":true,"wait":1.5,"tone":"alt","backTags":{"WEB":"HTTP page returned"}}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"ACL 1 10.20.3.0/24","tone":"bad","until":0},{"node":"EDGE","text":"ACL 1 10.20.30.0/24","tone":"ok","from":0},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Selector","Matches 10.20.30.12","ok"],["PC-C inside global","In PUBPOOL","ok"],["All three clients","Confirmed","ok"],["NAT rule","Unchanged"]]}
```

## Step 11: Extension: Swap the inside and outside roles

A change window leaves the two interface roles reversed. Predict what `show ip nat translations` shows while PC-A pings WEB, and which line of `show ip nat statistics` names the fault. Stop traffic, clear the table, then swap the roles:

```ios EDGE
EDGE# clear ip nat translation *
EDGE# configure terminal
EDGE(config)# interface gigabitethernet0/0/0
EDGE(config-if)# no ip nat inside
EDGE(config-if)# ip nat outside
EDGE(config-if)# exit
EDGE(config)# interface gigabitethernet0/0/1
EDGE(config-if)# no ip nat outside
EDGE(config-if)# ip nat inside
EDGE(config-if)# end
EDGE# show ip nat statistics
```

From PC-A, ping `203.0.113.10`, then run `show ip nat translations` on EDGE.

:::expected
The ping fails: PC-A prints `Request timed out.` four times, and `show ip nat translations` prints nothing. PC-A's packets now enter an outside interface and leave an inside one, so the inside-source rule never translates their source. They leave EDGE as `10.20.30.10`, and ISP has no route back to that address. `show ip nat statistics` names the fault directly: it reads `Outside Interfaces: GigabitEthernet0/0/0` and `Inside Interfaces: GigabitEthernet0/0/1`, the reverse of the design, with `Total translations: 0`. ACL 1 and PUBPOOL are correct and need no change.
:::

Repair the roles and retest:

```ios EDGE
EDGE# configure terminal
EDGE(config)# interface gigabitethernet0/0/0
EDGE(config-if)# no ip nat outside
EDGE(config-if)# ip nat inside
EDGE(config-if)# exit
EDGE(config)# interface gigabitethernet0/0/1
EDGE(config-if)# no ip nat inside
EDGE(config-if)# ip nat outside
EDGE(config-if)# end
EDGE# show ip nat statistics
```

:::expected
The output reads `Outside Interfaces: GigabitEthernet0/0/1` and `Inside Interfaces: GigabitEthernet0/0/0` again. PC-A's next ping gets four replies and creates one row for each echo, like `icmp 198.51.100.20:5 10.20.30.10:5 203.0.113.10:5 203.0.113.10:5`: the inside global address is the first one in PUBPOOL. After it, `show ip nat statistics` reads `Total translations: 4 (0 static, 4 dynamic, 4 extended)` and shows the pool with `allocated 1 (50%)`.
:::

```state
{"status":"Roles swapped, then repaired","tone":"ok","focus":["EDGE"],"flows":[{"event":["EDGE"],"wait":1.2,"tags":{"EDGE":"Gi0/0/0 outside · Gi0/0/1 inside"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10","tags":{"EDGE":"Not translated · src 10.20.30.10"},"backStop":"ISP","backStopText":"No route to 10.20.30.10"},{"event":["EDGE"],"wait":1.2,"tags":{"EDGE":"Roles restored"}},{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A pings 203.0.113.10 again","backTags":{"WEB":"Reply to a PUBPOOL address"}}],"roles":[{"node":"EDGE","peer":"SW","text":"outside","tone":"bad","until":2},{"node":"EDGE","peer":"ISP","text":"inside","tone":"bad","until":2},{"node":"EDGE","peer":"SW","text":"inside","from":2},{"node":"EDGE","peer":"ISP","text":"outside","from":2}],"chips":[{"node":"EDGE","text":"list 1 pool PUBPOOL overload"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Swapped roles","No translations · ping fails","bad"],["Evidence","Interface lists in show ip nat statistics"],["ACL and pool","Correct · unchanged"],["After repair","PC-A translated · ping works","ok"]]}
```

## Step 12: Extension: Observe aging and deliberate clearing

Stop test traffic and record the dynamic table at two different times, about a minute apart. On a real router, `show ip nat translations verbose` adds each entry's remaining lifetime. Packet Tracer rejects the `verbose` keyword, so use the ordinary table and the worksheet below. Simulator timing says nothing about IOS XE defaults. Finally clear the dynamic table in this isolated project:

```ios EDGE
EDGE# show ip nat translations
EDGE# clear ip nat translation *
EDGE# show ip nat translations
```

:::expected
Idle dynamic entries age out on their own: in Packet Tracer the `icmp` rows disappear about a minute after the ping, while a browser's `tcp` row is still there. After the clear, the table is empty and the NAT rule is still in the configuration, so the next matching packet creates a new entry. Worksheet: an entry showing 45 seconds left shows about 25 seconds when you look again 20 seconds later, provided no packet has used it. A static mapping would survive the clear command.
:::

```state
{"status":"Dynamic state cleared","focus":["EDGE"],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 pool PUBPOOL overload"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["Idle dynamic entries","Can age out"],["After clear","Dynamic entries gone · config kept"],["Worksheet","45 s left, 20 s later ≈ 25 s"]]}
```

## Step 13: Extension: Save a verified interface-overload baseline

Keep test traffic stopped after Step 12 while replacing the rule. If you restarted it, stop it again and inspect/clear the isolated dynamic state before removing an in-use mapping.

```ios EDGE
EDGE# configure terminal
EDGE(config)# no ip nat inside source list 1 pool PUBPOOL overload
EDGE(config)# ip nat inside source list 1 interface gigabitethernet0/0/1 overload
EDGE(config)# end
EDGE# show ip nat statistics
EDGE# show running-config | include nat
```

Repeat the client HTTP tests. Once all three work, individually save SW1, EDGE and ISP with `copy running-config startup-config` at each privileged EXEC prompt. Complete each offered destination filename prompt with Enter before moving on. Save the project as `nat-complete.pkt`. Retain the unused pool definition and ISP `/28` route for the independent challenge.

:::expected
The active rule uses Gi0/0/1 overload; new client entries use `198.51.100.1`. `show ip nat statistics` names the inside and outside interfaces. Packet Tracer lists no dynamic mapping there for an interface rule, so read the rule from the filtered running configuration: `ip nat inside source list 1 interface GigabitEthernet0/0/1 overload`, with the two interface roles and the unused pool above it. ACL 1 remains correct. Running and saved configurations contain this final mode rather than one of the temporary faults.
:::


To finish, write one line for each mode: the static mapping for PC-A, the two-address pool with the third host failing, interface PAT, and pool PAT. For each, note the inside global address used and whether HTTP worked. Add the wrong-ACL fault, the swapped roles and their repairs.

```state
{"status":"Interface PAT baseline saved","tone":"ok","focus":["EDGE"],"flows":[{"path":["A","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-A HTTP test","tags":{"EDGE":"10.20.30.10 → 198.51.100.1"}},{"path":["B","SW","EDGE","ISP","WEB"],"back":true,"with":true,"tone":"alt","label":"PC-B HTTP test","tags":{"EDGE":"10.20.30.11 → 198.51.100.1"},"wait":1.5},{"path":["C","SW","EDGE","ISP","WEB"],"back":true,"label":"PC-C HTTP test","tags":{"EDGE":"10.20.30.12 → 198.51.100.1"},"with":true,"wait":1.5}],"roles":[{"node":"EDGE","peer":"SW","text":"inside"},{"node":"EDGE","peer":"ISP","text":"outside"}],"chips":[{"node":"EDGE","text":"list 1 Gi0/0/1 overload","tone":"ok"},{"node":"ISP","text":"198.51.100.16/28 → .1"}],"rows":[["New client entries","198.51.100.1","ok"],["Three clients","HTTP works","ok"],["Kept for challenge","PUBPOOL · ISP /28 route"],["Saved","SW1, EDGE, ISP · nat-complete.pkt","ok"]]}
```

## Troubleshooting

- A failed gateway test requires local addressing/VLAN/link checks before NAT.
- For no new dynamic mapping, verify the actual client path, selector, roles and route with fresh traffic.
- For mapping state without success, inspect the reverse route, filtering and endpoint service. Table state is not proof of packet delivery.
- For a full plain pool, distinguish allocated addresses from flow count and test a new eligible host.
- If a mode change is rejected, stop traffic, inspect dependencies and clear only the lab state using supported syntax.
- The first ping of a test can time out while ARP resolves. Repeat it before you treat the loss as a fault.

## Challenge

In a separate saved challenge copy, add INSIDE-WEB (Server-PT) to SW1 Fa0/4 with a straight-through cable. Set `10.20.30.50/24`, gateway `10.20.30.1`, and enable HTTP. Configure Fa0/4 as an enabled access port in VLAN 1. Keep the three PCs' interface PAT and publish INSIDE-WEB's TCP port 80 as `198.51.100.17:80`. First prove the inside server's HTTP service locally from PC-A. Before entering a mapping, write the outside request and inside-delivered destination tuples, and identify the ISP route that includes .17. Test from WEB's browser, then verify all three PCs still reach the original WEB page. Explain why the new mapping is not a complete security policy.

:::solution
On SW1, enter interface Fa0/4, set `switchport mode access`, `switchport access vlan 1`, and `no shutdown`. Add this mapping on EDGE:

```ios EDGE
EDGE# configure terminal
EDGE(config)# ip nat inside source static tcp 10.20.30.50 80 198.51.100.17 80
EDGE(config)# end
EDGE# show ip nat translations
```

The table shows the mapping as `tcp 198.51.100.17:80 10.20.30.50:80 --- ---` before any traffic. WEB can request `http://198.51.100.17` when HTTP, routes and interfaces are correct, and a second row then adds WEB's address and source port. Both servers start with the same default page, so the table is your proof of which server answered; to see it in the browser too, first change a line of `index.html` on INSIDE-WEB under Services → HTTP. For a browser source port P, the outside request is TCP 203.0.113.10:P → 198.51.100.17:80; after translation it is 203.0.113.10:P → 10.20.30.50:80. The reply source changes back from 10.20.30.50:80 to 198.51.100.17:80 on its outside leg. Read the actual source port rather than expecting a fixed value. ISP already routes `.17` within `198.51.100.16/28` to EDGE. Client PAT still uses `.1`; the static PAT entry associates `.17:80` with `.50:80`. The mapping is not a security policy: it delivers TCP port 80 on `.17` to INSIDE-WEB from any outside host. Only an ACL or a firewall decides who may reach it. To return to the saved configuration, stop the challenge traffic and remove the mapping with its `no` form.
:::
