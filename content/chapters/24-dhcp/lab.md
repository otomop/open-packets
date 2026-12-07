---
title: Trace DHCP clients through a relay, then diagnose three allocation failures
environment: packet-tracer
devices: ["3 × Cisco 2911 routers (R1 relay, R2 server, R3 client)", "2 × Catalyst 2960-24TT switches (SW1, SW2)", "3 × PC-PT (PC-A, PC-B, PC-C)", "1 × Server-PT (DNS1)"]
minutes: 45
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

You will build the lesson's design: clients on one subnet, a DHCP server on another, and a relay between them. A PC and a router each obtain a lease. Then you will cause three faults: a helper address on the wrong interface, a server with no route back to the relay, and an exhausted pool. All three look the same from the client and different from the relay and the server.

The core lab, Steps 1–5, takes about 45 minutes: you build both subnets and the server, see a Discover stop at a router with no relay, then lease addresses to a PC and to a router through the relay. The optional extension, Steps 6–11, adds about 50 minutes: the misplaced helper address, the missing return route, pool exhaustion, the repair and a final save.

Every step was run in Packet Tracer 9.0.1, and the output quoted is what its routers and PCs show. That includes the parts added in December 2026: the Simulation-mode recording tasks in Steps 3 and 4, the `ipconfig /all` check in Step 3, Step 7, and the route repair and `ipconfig /renew` in Step 8.

Start with new devices and use each device's CLI tab. Answer `no` if the initial configuration dialog appears. Packet Tracer does not accept the pool command `lease` or `show ip dhcp server statistics`. The steps where real IOS would use them say what to check instead.

## Topology

```diagram
{"type":"topology","title":"Client subnet and remote server subnet","caption":"PC-A, R3, PC-B and PC-C are DHCP clients on SW1 in VLAN 10, with PC-B and PC-C cabled in steps 6 and 9; R1 relays toward R2 in VLAN 20, and R2 needs a return route to the client subnet.","nodes":[{"id":"PC","kind":"pc","label":"PC-A","sub":"DHCP","x":1,"y":2},{"id":"SW1","kind":"switch","label":"SW1","sub":"VLAN 10","x":3,"y":3},{"id":"R1","kind":"router","label":"R1","sub":"Relay","x":6,"y":3},{"id":"SW2","kind":"switch","label":"SW2","sub":"VLAN 20","x":9,"y":3},{"id":"R2","kind":"router","label":"R2","sub":"10.10.20.2","x":11,"y":1},{"id":"DNS","kind":"server","label":"DNS1","sub":"10.10.20.53","x":11,"y":5},{"id":"R3","kind":"router","label":"R3","sub":"DHCP","x":1,"y":4},{"id":"PCB","kind":"pc","label":"PC-B","sub":"DHCP","x":3,"y":0},{"id":"PCC","kind":"pc","label":"PC-C","sub":"DHCP","x":3,"y":5}],"links":[{"from":"PC","to":"SW1","toLabel":"Fa0/1"},{"from":"SW1","to":"R1","fromLabel":"Gi0/1","toLabel":"Gi0/0"},{"from":"R1","to":"SW2","fromLabel":"Gi0/1","toLabel":"Gi0/1"},{"from":"SW2","to":"R2","fromLabel":"Gi0/2","toLabel":"Gi0/0"},{"from":"SW2","to":"DNS","fromLabel":"Fa0/1"},{"from":"R3","to":"SW1","fromLabel":"Gi0/0","toLabel":"Fa0/2"},{"from":"PCB","to":"SW1","toLabel":"Fa0/3"},{"from":"PCC","to":"SW1","toLabel":"Fa0/4"}]}
```

| Local device/port | Peer device/port | Role |
|---|---|---|
| PC-A FastEthernet0 | SW1 Fa0/1 | First DHCP client |
| R3 Gi0/0 | SW1 Fa0/2 | IOS DHCP client, enabled in step 5 |
| PC-B FastEthernet0 | SW1 Fa0/3 | Fresh client for helper fault; connect in step 6 |
| PC-C FastEthernet0 | SW1 Fa0/4 | Fresh fourth client for exhaustion; connect in step 9 |
| SW1 Gi0/1 | R1 Gi0/0 | Client gateway, VLAN 10 |
| R1 Gi0/1 | SW2 Gi0/1 | Server subnet, VLAN 20 |
| R2 Gi0/0 | SW2 Gi0/2 | DHCP server |
| DNS1 FastEthernet0 | SW2 Fa0/1 | Actual DNS service address advertised to clients |

Every cable is copper straight-through, because each joins a PC, server or router to a switch. All switch ports are access ports. Leave PC-B and PC-C uncabled for now, and do not configure R3 until Step 5.

| Interface/device | Address and mask | Gateway/DNS |
|---|---|---|
| R1 Gi0/0 | 10.10.10.1 / 255.255.255.0 | Client gateway |
| R1 Gi0/1 | 10.10.20.1 / 255.255.255.0 | Server-subnet router |
| R2 Gi0/0 | 10.10.20.2 / 255.255.255.0 | Static return route via 10.10.20.1 |
| DNS1 FastEthernet0 | 10.10.20.53 / 255.255.255.0 | Gateway 10.10.20.1; DNS 10.10.20.53 |
| DHCP clients | Initially only 10.10.10.50–10.10.10.52 available | Gateway 10.10.10.1; DNS 10.10.20.53 |

The pool starts with only three addresses so that a fourth client exhausts it in Step 9. Which of the three addresses each client receives does not matter.

## Step 1: Build the two subnets

Cable the devices, then put each switch port in its access VLAN. `service dhcp` on R1 is already the default; entering it makes the starting state explicit.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# name CLIENTS
SW1(config-vlan)# exit
SW1(config)# interface range fastethernet0/1 - 4
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# no shutdown
SW1(config-if)# end
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# vlan 20
SW2(config-vlan)# name SERVICES
SW2(config-vlan)# exit
SW2(config)# interface range gigabitethernet0/1 - 2
SW2(config-if-range)# switchport mode access
SW2(config-if-range)# switchport access vlan 20
SW2(config-if-range)# no shutdown
SW2(config-if-range)# exit
SW2(config)# interface fastethernet0/1
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 20
SW2(config-if)# no shutdown
SW2(config-if)# end
```

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# service dhcp
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.10.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.10.20.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
```

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.10.20.2 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# end
```

On DNS1, use Desktop → IP Configuration to enter the address, mask, gateway, and DNS value in the table. Under Services → DNS, turn the service On and add an A record named `portal.dhcp.example` with address `10.10.20.53`. Under Services → HTTP, turn HTTP On. As in Chapter 6, an A record maps a name to an IPv4 address. The client asks its DNS server for the address, then opens an HTTP connection to it. Here one device provides both services, which gives you a way to test the DNS setting that DHCP hands out. Chapter 25 covers DNS itself.

:::expected
R1's two interfaces and R2 Gi0/0 are up/up. SW1's ports are in VLAN 10 and SW2's in VLAN 20. DNS1 has its static settings. There is no helper address yet, so no client can get a lease.
:::

```state
{"status":"Two subnets built","cabled":true,"focus":["SW1","R1","SW2"],"absent":["PCB","PCC"],"chips":[{"node":"DNS","text":"DNS On · HTTP On"}],"rows":[["SW1 · SW2 ports","Access VLAN 10 · VLAN 20"],["R1 Gi0/0 · Gi0/1","10.10.10.1 · 10.10.20.1"],["DNS1 A record","portal.dhcp.example → 10.10.20.53"],["Helper · leases","None yet","dim"]],"wake":["PC","R1","R2","DNS"]}
```

## Step 2: Configure the server, small pool, and return route

R2 is the server, but it is not attached to the client subnet. Before entering the commands, work out two things: how many addresses the two exclusions leave in `10.10.10.0/24`, and which address R2 must be able to reach to answer a relayed client.

```ios R2
R2# configure terminal
R2(config)# service dhcp
R2(config)# ip dhcp excluded-address 10.10.10.1 10.10.10.49
R2(config)# ip dhcp excluded-address 10.10.10.53 10.10.10.254
R2(config)# ip dhcp pool USERS
R2(dhcp-config)# network 10.10.10.0 255.255.255.0
R2(dhcp-config)# default-router 10.10.10.1
R2(dhcp-config)# dns-server 10.10.20.53
R2(dhcp-config)# domain-name dhcp.example
R2(dhcp-config)# exit
R2(config)# ip route 10.10.10.0 255.255.255.0 10.10.20.1
R2(config)# end
R2# show ip dhcp pool
R2# show ip dhcp binding
R2# show ip route
R2# ping 10.10.10.1
```

On real IOS you would also enter `lease 0 8 0` in the pool for an eight-hour lease. Packet Tracer does not accept `lease`, so the pool keeps its default lease.

On R1 verify server reachability:

```ios R1
R1# ping 10.10.20.2
R1# ping 10.10.20.53
```

:::expected
A /24 has 254 host addresses. The exclusions remove 49 and 202 of them, which leaves three: .50, .51 and .52. R2 must reach `10.10.10.1`, R1's client-facing address, because that is where it sends its replies; the static route provides this and the ping to `10.10.10.1` succeeds. The first ping from each router may print `.!!!!` while ARP resolves. `show ip dhcp binding` is empty, and `show ip dhcp pool` shows pool USERS with no leased addresses. Packet Tracer prints `Total addresses : 254` and `Excluded addresses : 2` there: it counts the `excluded-address` lines on the router, not the 251 addresses they cover.
:::

```state
{"status":"Pool and return route set","tone":"ok","focus":["R2"],"absent":["PCB","PCC"],"flows":[{"path":["R2","SW2","R1"],"back":true,"label":"R2 pings 10.10.10.1","tags":{"R2":"10.10.10.0/24 via 10.10.20.1"}},{"path":["R1","SW2","DNS"],"back":true,"label":"R1 pings 10.10.20.53"}],"chips":[{"node":"R2","text":"USERS · 0 of 3 bound"}],"rows":[["Candidates",".50, .51, .52 · 254 − 49 − 202"],["Return route","10.10.10.0/24 via 10.10.20.1","ok"],["R1 pings","10.10.20.2 · 10.10.20.53","ok"],["Bindings","Empty","dim"]]}
```

## Step 3: Observe acquisition before the relay exists

R1 has no helper address yet. Predict what happens to PC-A's Discover when it reaches R1.

Switch to Simulation mode and set the event filter to DHCP: click Show All/None to clear the list, then Edit Filters and tick DHCP. Then, on PC-A, open Desktop → IP Configuration and select DHCP. An envelope appears on PC-A. Click it, open the Outbound PDU Details tab and scroll down to the DHCP section. Record, in a five-column table, the packet's source IP, destination IP, UDP source and destination ports, and giaddr, which Packet Tracer labels `RELAY AGENT ADDRESS`. Keep the table for Step 4. Close the window, press Capture/Forward until the envelope is on R1, then click it there and read the OSI Model tab. Return to Realtime, and in PC-A's Command Prompt run `ipconfig /all` once the request has failed. The output pauses at `--More--`; press Space to continue. Run the commands below on R1 and R2. On real IOS, `show ip dhcp server statistics` would also show whether R2 received any DHCP messages; Packet Tracer does not have it, so the empty binding table and `show ip dhcp pool` are your evidence.

```ios R1
R1# show ip interface gigabitethernet0/0
R1# show running-config
```

```ios R2
R2# show ip dhcp binding
R2# show ip dhcp pool
```

:::expected
PC-A gets no lease. Its Discover is a broadcast, and R1 does not forward broadcasts, so the message never leaves the client subnet. R1's `show ip interface gigabitethernet0/0` reports `Helper address is not set`, and R2 still has no bindings. After about half a minute PC-A's IP Configuration window shows `DHCP request failed.` with no address, and `ipconfig /all` lists `0.0.0.0` for IPv4 Address, Subnet Mask, Default Gateway, DHCP Servers and DNS Servers. A minute or two later PC-A gives itself a `169.254.x.x` address with mask 255.255.0.0, which `ipconfig` lists as `Autoconfiguration IPv4 Address`.

The Discover you recorded matches the chapter's first table row: `SRC IP:0.0.0.0`, `DST IP:255.255.255.255`, `SOURCE PORT:68`, `DESTINATION PORT:67` and `RELAY AGENT ADDRESS:0.0.0.0`. At R1 the OSI Model tab fills only the In Layers column. The Out Layers column stays empty, because R1 has nowhere to send the packet, and the note beside Layer 7 ends `The DHCP server does not have a pool configured for the received port. It drops the packet.` No copy ever appears on the R1–SW2 link. While PC-A keeps trying, it sends a new Discover about every ten seconds, and each one ends the same way.
:::

```state
{"status":"Discover stops at R1","tone":"bad","focus":["PC","R1"],"absent":["PCB","PCC"],"flows":[{"path":["PC","SW1","R1"],"label":"PC-A's DHCPDISCOVER","tags":{"PC":"0.0.0.0 → 255.255.255.255"},"stop":"R1","stopText":"No helper on Gi0/0 · stays local"}],"chips":[{"node":"PC","text":"No valid lease","tone":"bad"},{"node":"R2","text":"USERS · 0 of 3 bound"}],"rows":[["PC-A","No valid pool lease","bad"],["R1 Gi0/0","No helper-address"],["R2","Receives no relayed attempt"],["Fallback","169.254.x.x after a minute or two","dim"]]}
```

## Step 4: Enable the client-facing helper and obtain the first lease

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip helper-address 10.10.20.2
R1(config-if)# end
R1# show ip interface gigabitethernet0/0
```

Before you retry, predict the second row of your Step 3 table: the same Discover after R1 relays it toward R2. Switch to Simulation mode with the DHCP filter, then retry DHCP on PC-A: select Static, then DHCP again, to start a new request. Packet Tracer sends a Release first, because PC-A left DHCP for a moment. The packet you want is the one whose Layer 7 note says the client `constructs a Discover packet`. Press Capture/Forward until the Discover is on R1, click it, and this time record the same five fields from the Outbound PDU Details tab. Keep stepping until an envelope leaves R2 toward SW2 and click that one too: it is the Offer. Return to Realtime, which lets the exchange finish. Read PC-A's address, mask, gateway and DNS fields. In its Command Prompt, ping `10.10.10.1` and `10.10.20.53`. Then open Web Browser and load `http://10.10.20.53`, which tests the gateway setting, and `http://portal.dhcp.example`, which also tests the DNS setting.

```ios R2
R2# show ip dhcp binding
R2# show ip dhcp pool
```

:::expected
R1 now reports `Helper address is 10.10.20.2`. PC-A's window shows `DHCP request successful.` and an address from .50 to .52 with mask 255.255.255.0, gateway 10.10.10.1 and DNS server 10.10.20.53. Both pings succeed and both pages load. R2 has one binding. Packet Tracer prints PC-A's MAC address in the Client-ID column, `--` under Lease expiration and `Automatic` as the type; real IOS usually puts `01` in front of the MAC address and prints an expiry time.

In Packet Tracer your second row reads `SRC IP:10.10.10.1`, `DST IP:10.10.20.2`, `SOURCE PORT:68`, `DESTINATION PORT:67` and `RELAY AGENT ADDRESS:10.10.10.1`. On the OSI Model tab, the note beside R1's outbound Layer 3 begins `The packet matches the helper criteria. The device forwards the packet to the helper address.` R1 turned a broadcast into a routed unicast and stamped the address of the interface that heard the client. That giaddr is how R2 chose pool USERS, and it is the address R2 must route its Offer back to: the Offer you clicked has `SRC IP:10.10.20.2`, `DST IP:10.10.10.1`, ports 67 → 67 and the offered address in `YOUR CLIENT ADDRESS`.

Three details differ on real equipment. A real relay sends from port 67, not 68, which is the chapter's 67 → 67. A real server copies giaddr into its Offer, where Packet Tracer shows `RELAY AGENT ADDRESS:0.0.0.0`. And the source address of the relayed Discover depends on the platform: some relays use the interface that faces the server instead. giaddr is the field to rely on.
:::

```state
{"status":"First lease via the relay","tone":"ok","focus":["R1"],"absent":["PCB","PCC"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Gi0/0 helper → 10.10.20.2"}},{"path":["PC","SW1","R1","SW2","R2"],"back":true,"label":"DHCPDISCOVER, then OFFER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"backTags":{"R2":"Reply to giaddr · via 10.10.20.1"}},{"path":["PC","SW1","R1","SW2","R2"],"back":true,"label":"DHCPREQUEST, then ACK"},{"event":["PC","R2"],"tags":{"PC":"gw 10.10.10.1 · DNS 10.10.20.53","R2":"Binding for PC-A client ID"}}],"chips":[{"node":"R1","text":"No helper","until":0},{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok","from":0},{"node":"R2","text":"USERS · 0 of 3 bound","until":3},{"node":"R2","text":"USERS · 1 of 3 bound","tone":"ok","from":3},{"node":"PC","text":"Leased from .50–.52","tone":"ok","from":3}],"rows":[["PC-A","One address in .50–.52 · /24","ok"],["Gateway · DNS","10.10.10.1 · 10.10.20.53","ok"],["Relayed giaddr","10.10.10.1"],["R2 binding","Matches PC-A client identity","ok"]]}
```

## Step 5: Obtain the second lease on an IOS client

R3 Gi0/0 is already cabled to SW1 Fa0/2. Make it a DHCP client. First calculate when T1 and T2 fall in an eight-hour lease, the real-IOS setting from Step 2; you do not need to wait for them.

```ios R3
Router> enable
Router# configure terminal
Router(config)# hostname R3
R3(config)# interface gigabitethernet0/0
R3(config-if)# ip address dhcp
R3(config-if)# no shutdown
R3(config-if)# end
R3# show ip interface brief
R3# show ip route
R3# show dhcp lease
R3# ping 10.10.10.1
```

```ios R2
R2# show ip dhcp binding
R2# show ip dhcp pool
```

:::expected
R3 Gi0/0 receives a second address from the range, shown with `DHCP` in the Method column, and the ping to R1 succeeds. Allow about 30 seconds: SW1's port has to finish spanning tree first, and the address reads `unassigned` until R3 logs `%DHCP-6-ADDRESS_ASSIGN`. `show ip route` lists a default route through 10.10.10.1 with distance 254: `S* 0.0.0.0/0 [254/0] via 10.10.10.1`. `show dhcp lease` lists the lease R3 holds, with state `Bound` and lease server 10.10.20.2. Packet Tracer's default lease is one day, printed as `Lease: 86400 secs, Renewal: 43200 secs, Rebind: 75600 secs`. R2 now has two bindings. Save the project.
:::

:::solution Timer check
Eight hours × 0.5 puts T1 at four hours, and eight hours × 0.875 puts T2 at seven hours. At T1 the client renews by unicast to its own server. At T2 it rebinds by broadcast to any server. At eight hours the lease expires. Packet Tracer's one-day default follows the same rule: `Renewal: 43200 secs` is half of 86,400, and `Rebind: 75600 secs` is 87.5% of it.
:::

This completes the core lab. Save each device with `copy running-config startup-config` as well as the project file, so the extension starts from this working baseline.

```state
{"status":"R3 leases a second address","tone":"ok","focus":["R3"],"absent":["PCB","PCC"],"wake":["R3"],"flows":[{"path":["R3","SW1","R1","SW2","R2"],"back":true,"label":"R3's DHCPDISCOVER, then OFFER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"backTags":{"R2":"Offers a second .50–.52 address"}},{"path":["R3","SW1","R1","SW2","R2"],"back":true,"label":"R3's DHCPREQUEST, then ACK"},{"path":["R3","SW1","R1"],"back":true,"label":"R3 pings 10.10.10.1"}],"chips":[{"node":"R3","text":"Gi0/0 · ip address dhcp","until":2},{"node":"R3","text":"Leased from .50–.52","tone":"ok","from":2},{"node":"PC","text":"Leased"},{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"USERS · 1 of 3 bound","until":2},{"node":"R2","text":"USERS · 2 of 3 bound","tone":"ok","from":2}],"rows":[["R3 Gi0/0","Second distinct address in .50–.52","ok"],["R3 ping 10.10.10.1","Reaches R1's gateway","ok"],["Lease","1 day default · renew 12 h · rebind 21 h"],["R2 bindings","PC-A and R3"]]}
```

## Step 6: Extension: Move the helper to the wrong interface and observe a fresh client

Use Save As to work in a copy. A common mistake is to put the helper address on the interface that faces the server. Make that mistake on purpose: move the helper from Gi0/0 to Gi0/1. Before you do, predict two things separately: what happens to PC-A, which already has a lease, and what happens to PC-B, which does not.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no ip helper-address 10.10.20.2
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip helper-address 10.10.20.2
R1(config-if)# end
R1# show ip interface gigabitethernet0/0
R1# show ip interface gigabitethernet0/1
```

Connect PC-B to SW1 Fa0/3 with a straight-through cable and select DHCP. On PC-A, repeat the gateway ping and load `http://10.10.20.53`. Leave the fault in place until you have recorded both PCs' results, which interface holds the helper, and how many bindings R2 has.

:::expected
PC-B gets no lease, although R2 still has one free address: its window shows `DHCP request failed.`, and after a minute or two a `169.254.x.x` address. Its broadcasts arrive on Gi0/0, which no longer has a helper address. PC-A and R3 keep working on the leases they already hold. That is why a working old client tells you nothing about the relay: only a new client has to broadcast.
:::

```state
{"status":"Helper on the wrong side","tone":"bad","focus":["R1"],"absent":["PCC"],"wake":["PCB"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Helper moved Gi0/0 → Gi0/1"}},{"path":["PC","SW1","R1","SW2","DNS"],"back":true,"label":"PC-A HTTP to 10.10.20.53 on its valid lease","tags":{"R1":"Routed · helper not involved"}},{"path":["PCB","SW1","R1"],"label":"PC-B's DHCPDISCOVER","stop":"R1","stopText":"Gi0/0 has no helper"}],"chips":[{"node":"R1","text":"Helper on Gi0/1 only","tone":"bad"},{"node":"R2","text":"USERS · 2 of 3 bound"},{"node":"PC","text":"Unexpired lease"},{"node":"R3","text":"Unexpired lease"},{"node":"PCB","text":"No lease","tone":"bad"}],"rows":[["PC-B","No lease · one candidate remains","bad"],["PC-A · R3","May still use unexpired leases","warn"],["R1 helper","Gi0/1 only · Gi0/0 none","bad"]]}
```

## Step 7: Extension: Restore the helper and remove the server's return route

Put the helper back on the client-facing interface. Then make the chapter's second relay fault: remove R2's route to the client subnet. Before you retry PC-B, predict three things: whether R1 now relays PC-B's Discover, whether R2 receives it, and where R2 sends its Offer.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# no ip helper-address 10.10.20.2
R1(config-if)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip helper-address 10.10.20.2
R1(config-if)# end
R1# show ip interface gigabitethernet0/0
```

```ios R2
R2# configure terminal
R2(config)# no ip route 10.10.10.0 255.255.255.0 10.10.20.1
R2(config)# end
R2# show ip route
R2# ping 10.10.10.1
```

Switch to Simulation mode with the DHCP filter, retry DHCP on PC-B (select Static, then DHCP), and step until no envelope is left. Note the last device that handles the Discover, and click the envelope there. Return to Realtime and wait for PC-B's result. On R2, run `show ip dhcp binding`. On PC-A, load `http://10.10.20.53` again.

:::expected
R1 reports `Helper address is 10.10.20.2` on Gi0/0, so the relay is correct. `show ip route` on R2 lists only the connected `10.10.20.0/24` and its local `10.10.20.2/32`, and the ping to `10.10.10.1` prints `.....` and `Success rate is 0 percent (0/5)`. PC-B still gets no lease: its window shows `DHCP request failed.` again. This time its Discover does reach R2, relayed with giaddr `10.10.10.1`, and R2 still has a free address to offer. At R2 the Layer 7 note reads `The DHCP server constructs a DHCP Offer packet and prepares to send it out.` The Offer is addressed to giaddr, and R2 has no route to `10.10.10.0/24`, so the Offer never leaves R2: no envelope appears on the link, and the next event is PC-B's next Discover about ten seconds later. `show ip dhcp binding` still lists only PC-A and R3, because the server records a binding when the exchange completes.

PC-A's page still loads: DNS1 answers through its own gateway, R1, and never needs R2. The client symptom is the same as in Step 6, but the relay checks pass and the fault is on the server's routing table.
:::

```state
{"status":"Server has no return route","tone":"bad","focus":["R2"],"absent":["PCC"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Helper back on Gi0/0 only"}},{"event":["R2"],"wait":1.2,"tags":{"R2":"Route to 10.10.10.0/24 removed"}},{"path":["PCB","SW1","R1","SW2","R2"],"label":"PC-B's DHCPDISCOVER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"stop":"R2","stopText":"Offer to 10.10.10.1 · no route"}],"chips":[{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"No route to 10.10.10.0/24","tone":"bad"},{"node":"R2","text":"USERS · 2 of 3 bound"},{"node":"PCB","text":"No lease","tone":"bad"}],"rows":[["R1 helper","Gi0/0 · correct","ok"],["R2 route to giaddr","Missing","bad"],["PC-B","No lease · one address still free","bad"],["PC-A web page","Still loads · via R1","ok"]]}
```

## Step 8: Extension: Restore the return route and obtain the third lease

```ios R2
R2# configure terminal
R2(config)# ip route 10.10.10.0 255.255.255.0 10.10.20.1
R2(config)# ip dhcp pool USERS
R2(dhcp-config)# network 10.10.10.0 255.255.255.0
R2(dhcp-config)# end
R2# ping 10.10.10.1
```

On real IOS, restoring the route is the whole repair. Packet Tracer 9.0.1 goes on holding the address that R2 tried to offer during Step 7, and that was the pool's last free one: without the two pool lines, PC-B's requests keep failing although the route is back. Entering the same `network` line again releases the address and keeps the existing bindings. Step 10 uses the same repair.

In PC-B's Command Prompt, run `ipconfig /renew` (or select Static, then DHCP), then ping its gateway and `10.10.20.53`. Then inspect R2:

```ios R2
R2# show ip dhcp binding
R2# show ip dhcp pool
```

:::expected
The ping from R2 prints `!!!!!` again. `ipconfig /renew` prints PC-B's new settings: an IP Address from .50 to .52, Subnet Mask 255.255.255.0, Default Gateway 10.10.10.1 and DNS Server 10.10.20.53. Both pings succeed; the one to `10.10.20.53` may lose its first reply while ARP resolves. R2 has three bindings, one each for PC-A, R3 and PC-B, and they use all three available addresses. Do not continue until all three clients hold a lease.
:::

```state
{"status":"Route restored · third lease","tone":"ok","focus":["R2"],"absent":["PCC"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"10.10.10.0/24 via 10.10.20.1 again"}},{"path":["PCB","SW1","R1","SW2","R2"],"back":true,"label":"PC-B's DHCPDISCOVER, then OFFER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"backTags":{"R2":"Offers the last free candidate"}},{"path":["PCB","SW1","R1","SW2","R2"],"back":true,"label":"PC-B's DHCPREQUEST, then ACK"},{"path":["PCB","SW1","R1","SW2","DNS"],"back":true,"label":"PC-B pings 10.10.20.53"}],"chips":[{"node":"R2","text":"No route to 10.10.10.0/24","tone":"bad","until":0},{"node":"R2","text":"Route to 10.10.10.0/24","tone":"ok","from":0},{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"USERS · 2 of 3 bound","until":3},{"node":"R2","text":"USERS · 3 of 3 bound","from":3},{"node":"PC","text":"Leased"},{"node":"R3","text":"Leased"},{"node":"PCB","text":"No lease","tone":"bad","until":3},{"node":"PCB","text":"Leased","tone":"ok","from":3}],"rows":[["Active allocations","PC-A · R3 · PC-B","ok"],["Eligible addresses",".50–.52 · all three in use"],["R2 return route","10.10.10.0/24 via 10.10.20.1","ok"],["Packet Tracer only","Pool network line entered again","dim"],["PC-B tests","Gateway · 10.10.20.53"]]}
```

## Step 9: Extension: Observe genuine pool exhaustion

The relay now works, but the pool has three addresses and three clients. Predict what a fourth client will see. Connect PC-C to SW1 Fa0/4 with a straight-through cable and select DHCP. Do not clear any bindings or change the exclusions yet.

```ios R2
R2# show ip dhcp pool
R2# show ip dhcp binding
R2# show ip dhcp conflict
```

:::expected
PC-C gets no lease and falls back to a `169.254.x.x` address, exactly as PC-B did in Step 6. The cause is different: the Discover reaches R2 this time, but all three addresses are leased. The evidence is on the server, where `show ip dhcp binding` lists three leases and the exclusions leave only three addresses. `show ip dhcp conflict` is empty, so no address is being withheld. The other three clients keep working.
:::

```state
{"status":"Pool USERS exhausted","tone":"bad","focus":["R2"],"wake":["PCC"],"flows":[{"path":["PCC","SW1","R1","SW2","R2"],"label":"PC-C's DHCPDISCOVER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"stop":"R2","stopText":"No free address in USERS"}],"chips":[{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"USERS · 3 of 3 bound","tone":"bad"},{"node":"PC","text":"Leased"},{"node":"R3","text":"Leased"},{"node":"PCB","text":"Leased"},{"node":"PCC","text":"No lease","tone":"bad"}],"rows":[["Free candidates","None of .50–.52","bad"],["PC-C","No new address","bad"],["Relay","Working · not the cause","ok"],["Existing leases","Need not lose connectivity"]]}
```

## Step 10: Extension: Expand the lab range and recover PC-C

The fix is more addresses, not a cleared binding table. Decide which of the two exclusions you can remove while keeping .1–.49 for fixed devices, and how many addresses the pool will then have.

```ios R2
R2# configure terminal
R2(config)# no ip dhcp excluded-address 10.10.10.53 10.10.10.254
R2(config)# ip dhcp pool USERS
R2(dhcp-config)# network 10.10.10.0 255.255.255.0
R2(dhcp-config)# end
R2# show ip dhcp pool
R2# show running-config
```

On real IOS the `no` command is enough. Packet Tracer 9.0.1 does not return the addresses to the pool until `network` is entered again: without those two lines, PC-C's requests keep failing. Repeating the same `network` line keeps the existing bindings.

Retry DHCP on PC-C, check its settings, and ping 10.10.10.1 and 10.10.20.53. Then look at R2's bindings again.

:::expected
The pool now covers .50–.254, which is 205 addresses. Packet Tracer's `show ip dhcp pool` does not print that range; its `Excluded addresses` line drops from 2 to 1, and `show running-config` lists only the .1–.49 exclusion. PC-C receives an address that no other client holds, and R2 lists four bindings. The first three clients keep their addresses.
:::

```state
{"status":"Range expanded · PC-C leased","tone":"ok","focus":["R2"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"Exclusion .53–.254 removed"}},{"path":["PCC","SW1","R1","SW2","R2"],"back":true,"label":"PC-C's DHCPDISCOVER, then OFFER","tags":{"R1":"Relayed · giaddr 10.10.10.1"},"backTags":{"R2":"Offers a distinct available address"}},{"path":["PCC","SW1","R1","SW2","R2"],"back":true,"label":"PC-C's DHCPREQUEST, then ACK"},{"path":["PCC","SW1","R1","SW2","DNS"],"back":true,"label":"PC-C pings 10.10.20.53"}],"chips":[{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"USERS · 3 of 3 bound","tone":"bad","until":0},{"node":"R2","text":"USERS · .50–.254","tone":"ok","from":0},{"node":"PC","text":"Leased"},{"node":"R3","text":"Leased"},{"node":"PCB","text":"Leased"},{"node":"PCC","text":"No lease","tone":"bad","until":3},{"node":"PCC","text":"Leased","tone":"ok","from":3}],"rows":[["Dynamic range",".50–.254 · 205 addresses","ok"],["PC-C","A distinct available address","ok"],["Existing clients","Keep their current addresses","ok"],["Bindings cleared","None"]]}
```

## Step 11: Extension: Save and document the recovered configuration

On R1, R2, R3, SW1, and SW2, individually enter `copy running-config startup-config` from privileged EXEC. Complete each `Destination filename [startup-config]?` prompt with Enter before moving to the next device. Save the Packet Tracer project as `24-dhcp-complete.pkt`.

In your notes, record each client's leased address, the interface that holds R1's helper address, R2's pool and exclusions, and R2's return route. You should be able to point to five results: a client's settings matching a server binding, a failed request with the helper on the wrong interface while addresses were free, a failed request with the helper correct and no route back to giaddr, a failed request with the helper correct and the pool full, and a successful lease and web page after the fix.

:::expected
The helper address is on R1 Gi0/0 only, R2 routes to 10.10.10.0/24, the pool covers .50–.254, four clients hold leases and DNS1 is reachable. You can explain why Steps 6, 7 and 9 looked the same on the client and had different causes.
:::

```state
{"status":"Recovered config saved","tone":"ok","focus":["R1","R2"],"chips":[{"node":"R1","text":"Gi0/0 helper 10.10.20.2","tone":"ok"},{"node":"R2","text":"USERS .50–.254 · 4 bound","tone":"ok"},{"node":"DNS","text":"DNS On · HTTP On","tone":"ok"}],"rows":[["Helper","R1 Gi0/0 only","ok"],["Allocations","PC-A · R3 · PC-B · PC-C","ok"],["DNS1","Reachable","ok"],["Saved","5 devices · 24-dhcp-complete.pkt","ok"]]}
```

## Troubleshooting

- **A port or interface is down:** check the cable, the port and `no shutdown` before any DHCP setting.
- **A client gets no lease:** check its access VLAN, then the helper address on R1 Gi0/0, then that neither router has `no service dhcp`.
- **The request reaches R2 but no offer comes back:** check that the pool's `network` matches the client subnet, then the exclusions, the bindings and `show ip dhcp conflict`.
- **PC-C still gets no lease after the exclusion is removed (Packet Tracer):** enter `network 10.10.10.0 255.255.255.0` again in pool USERS, as Step 10 shows, then retry DHCP on the PC.
- **R2 offers but the client never completes:** check R2's route to `10.10.10.0/24`. R2 replies to giaddr, `10.10.10.1`.
- **A client still gets no lease after a missing return route is fixed (Packet Tracer):** every Offer that could not leave R2 keeps one address held. Enter the pool's `network` line again, as Step 8 shows, then run `ipconfig /renew` on the PC.
- **The address is right but the gateway or DNS server is wrong:** correct `default-router` or `dns-server` in the pool, then renew the client.

## Challenge

Use Save As for a separate challenge copy. Add a Catalyst 2960-24TT named SW3 and a fresh PC-PT named PC-D behind unused R1 Gi0/2. Connect R1 Gi0/2 to SW3 Gi0/1 and PC-D FastEthernet0 to SW3 Fa0/1 using straight-through copper. Create VLAN 30 on SW3 and put both connected ports in that access VLAN.

Design and implement the remaining configuration. The new gateway is 10.10.30.1/24; only .50–.59 may be allocated in this subnet. Use the existing DNS1 service at 10.10.20.53. Write the eight-hour lease command in your plan even though Packet Tracer does not accept it. Preserve USERS and the original clients.

Before PC-D requests a lease, write down its available range, the giaddr you expect in its relayed request, and the route R2 will need. Afterwards, confirm PC-D's settings and its binding on R2, and load the web page by address and by name. Check that an original client can still load the page.

:::solution
The new subnet needs four things: its access VLAN, a helper address on its gateway interface, a matching pool, and a route from the server back to it. None of these commands changes USERS.

```ios SW3
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW3
SW3(config)# vlan 30
SW3(config-vlan)# name GREEN
SW3(config-vlan)# exit
SW3(config)# interface fastethernet0/1
SW3(config-if)# switchport mode access
SW3(config-if)# switchport access vlan 30
SW3(config-if)# no shutdown
SW3(config-if)# exit
SW3(config)# interface gigabitethernet0/1
SW3(config-if)# switchport mode access
SW3(config-if)# switchport access vlan 30
SW3(config-if)# no shutdown
SW3(config-if)# end
SW3# show vlan brief
```

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/2
R1(config-if)# ip address 10.10.30.1 255.255.255.0
R1(config-if)# ip helper-address 10.10.20.2
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface gigabitethernet0/2
```

```ios R2
R2# configure terminal
R2(config)# ip dhcp excluded-address 10.10.30.1 10.10.30.49
R2(config)# ip dhcp excluded-address 10.10.30.60 10.10.30.254
R2(config)# ip dhcp pool GREEN
R2(dhcp-config)# network 10.10.30.0 255.255.255.0
R2(dhcp-config)# default-router 10.10.30.1
R2(dhcp-config)# dns-server 10.10.20.53
R2(dhcp-config)# exit
R2(config)# ip route 10.10.30.0 255.255.255.0 10.10.20.1
R2(config)# end
R2# show ip dhcp pool
R2# show ip dhcp binding
R2# show ip route 10.10.30.1
```

On real IOS the pool would also hold `lease 0 8 0`; Packet Tracer does not accept it, so GREEN keeps the default lease.

On PC-D choose Desktop → IP Configuration → DHCP. Exclusions remove 49 + 195 = 244 of 254 host addresses, leaving ten candidates .50–.59. The client should receive /24, gateway 10.10.30.1 and DNS 10.10.20.53. The relayed request's expected giaddr is 10.10.30.1.

Find PC-D's binding on R2, ping 10.10.30.1 and 10.10.20.53 from PC-D, then browse to `http://portal.dhcp.example`. PC-A still uses its 10.10.10.x lease and loads the same page. Save the challenge copy.
:::
