---
title: Follow an IPv4 exchange across two LANs
environment: packet-tracer
devices: ["1 × 2911 router (R1)", "2 × Catalyst 2960 (SW1, SW2)", "2 × PC-PT (PC-A, PC-B)", "1 × Server-PT (Server-B)"]
minutes: 45
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build two Ethernet LANs connected by one router, ping across them, and watch one packet in Simulation mode to see the layers and the addresses that change at R1. Then add the lesson's web server, Server-B, and follow a web request to see the Layer 4 header that a ping does not have.

**Steps 1–5 are the core lab, about 45 minutes.** Steps 6–9 are optional extensions: they compare local and remote delivery, give you a first look at the three tables the lesson named, and break and repair a gateway. Chapters 04, 07 and 17 teach those tables properly.

The router commands in Step 2 are supplied setup, not a memory test. Read what each line does, then use the network. Chapter 04 teaches IPv4 addressing and Chapter 08 the IOS command line.

Use a new project with the listed device models. The commands assume their interface names. Your simulator assigns its own MAC addresses, so they will differ from the lesson's examples; record the real ones. Event order and timing can also vary. All nine steps and the Challenge were run in Packet Tracer 9.0.1, and the output and Simulation-mode text quoted are what it showed.

## Topology

```diagram
{ "type": "topology", "title": "Two LANs joined by R1",
  "caption": "SW1 and SW2 provide separate Layer 2 LANs. R1 has one interface in each subnet.",
  "nodes": [
    { "id": "PCA", "kind": "pc", "label": "PC-A", "sub": "192.168.10.10/24", "x": 1, "y": 3 },
    { "id": "SW1", "kind": "switch", "label": "SW1", "x": 3.5, "y": 3 },
    { "id": "R1", "kind": "router", "label": "R1", "sub": "2911", "x": 6, "y": 3, "highlight": true },
    { "id": "SW2", "kind": "switch", "label": "SW2", "x": 8.5, "y": 3 },
    { "id": "PCB", "kind": "pc", "label": "PC-B", "sub": "192.168.20.20/24", "x": 11, "y": 2 },
    { "id": "SRV", "kind": "server", "label": "Server-B", "sub": "192.168.20.30/24 · Step 5", "x": 11, "y": 4.5 }
  ],
  "links": [
    { "from": "PCA", "to": "SW1", "label": "Copper straight-through", "fromLabel": "Fa0", "toLabel": "Fa0/1" },
    { "from": "SW1", "to": "R1", "label": "Copper straight-through", "fromLabel": "Fa0/24", "toLabel": "Gi0/0" },
    { "from": "R1", "to": "SW2", "label": "Copper straight-through", "fromLabel": "Gi0/1", "toLabel": "Fa0/24" },
    { "from": "SW2", "to": "PCB", "label": "Copper straight-through", "fromLabel": "Fa0/1", "toLabel": "Fa0" },
    { "from": "SW2", "to": "SRV", "label": "Copper straight-through", "fromLabel": "Fa0/2", "toLabel": "Fa0" }
  ] }
```

Use copper straight-through cables for all links shown. Select the ports explicitly. Server-B is added in Step 5; build the rest first.

| Device | Interface | IPv4 address | Mask | Gateway |
|---|---|---|---|---|
| PC-A | FastEthernet0 | 192.168.10.10 | 255.255.255.0 | 192.168.10.1 |
| R1 | GigabitEthernet0/0 | 192.168.10.1 | 255.255.255.0 | — |
| R1 | GigabitEthernet0/1 | 192.168.20.1 | 255.255.255.0 | — |
| PC-B | FastEthernet0 | 192.168.20.20 | 255.255.255.0 | 192.168.20.1 |
| Server-B | FastEthernet0 | 192.168.20.30 | 255.255.255.0 | 192.168.20.1 |

The switches need no configuration beyond a hostname: every port starts in the same default LAN. R1 needs no routing configuration to reach its two directly connected subnets.

## Step 1: Build and label the topology

Place and cable the devices as shown. Set their workspace display names. Open each network device's CLI. The 2911 asks `Would you like to enter the initial configuration dialog? [yes/no]:`; answer **no** and press Enter to reach `Router>`. The 2960s in Packet Tracer 9.0.1 start without that question. Configure the hostnames:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# end
```

On SW1 and SW2, use the same sequence with `hostname SW1` and `hostname SW2`. If a prompt already ends in `(config)#`, the Config tab entered `enable` and `configure terminal` for you when you set the display name: type the `hostname` line and `end` from there. A router's interfaces are shut down until you enable them, so the links to R1 stay red until Step 2.

:::expected
There are two separate switch LANs with R1 between them. The CLI hostnames match the labels.
:::

```state
{"status":"Built · named","cabled":true,"addressed":false,"down":["R1"],"focus":["SW1","R1","SW2"],"chips":[{"node":"SW1","text":"SW1#"},{"node":"R1","text":"R1#"},{"node":"SW2","text":"SW2#"}],"rows":[["LANs","Two, with R1 between them"],["CLI hostnames","R1, SW1, SW2"],["R1 interfaces","Still shut down","dim"]]}
```

## Step 2: Apply the supplied router setup

The `interface` command selects a port; `ip address` gives it an address and mask; `no shutdown` enables it. `description` is a label. Once both interfaces are up, R1 knows both LANs without any routing protocol.

```ios R1
R1# configure terminal
R1(config)# interface GigabitEthernet0/0
R1(config-if)# description LAN-A
R1(config-if)# ip address 192.168.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface GigabitEthernet0/1
R1(config-if)# description LAN-B
R1(config-if)# ip address 192.168.20.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
R1# copy running-config startup-config
```

Accept the save command's default destination. In the `show ip interface brief` output, check that both interfaces show their addresses and report **up** in both status columns.

:::expected
Each `no shutdown` logs `%LINK-5-CHANGED: Interface GigabitEthernet0/0, changed state to up` (or `0/1`) and a matching `%LINEPROTO-5-UPDOWN` line. Gi0/0 shows 192.168.10.1 and Gi0/1 shows 192.168.20.1, both up/up. Gi0/2 and Vlan1 stay `administratively down`; this lab does not use them. The save prints `Building configuration...` and `[OK]`. The link lights to R1 turn green.
:::

```state
{"status":"R1 interfaces up","tone":"ok","cabled":true,"addressed":false,"wake":["R1"],"focus":["R1"],"chips":[{"node":"R1","text":"R1#","tone":"ok"}],"rows":[["Gi0/0 · LAN-A","192.168.10.1 · up/up","ok"],["Gi0/1 · LAN-B","192.168.20.1 · up/up","ok"],["R1 configuration","Saved to startup-config"]]}
```

## Step 3: Configure the hosts and predict

On each PC, use **Desktop → IP Configuration** to enter the table's address, mask, and gateway. Read the settings back to catch typing errors. Save the project as **01-models-ready.pkt**. Do not ping yet: Step 4 captures the first exchange.

Before you ping, predict:

- Which IPv4 address PC-A will ask for with ARP when it sends to PC-B.
- The source and destination IPv4 addresses of the request.
- Which device will build a new Ethernet frame and reduce the TTL.

:::expected
PC-A asks for its gateway, 192.168.10.1. The request goes from 192.168.10.10 to 192.168.20.20. R1 builds the new frame and reduces the TTL.
:::

```state
{"status":"Hosts ready","cabled":true,"addressed":true,"focus":["PCA","PCB"],"chips":[{"node":"PCA","text":"gateway 192.168.10.1"},{"node":"PCB","text":"gateway 192.168.20.1"}],"rows":[["PC-A resolves (predict)","192.168.10.1, its gateway"],["Request IPs (predict)","192.168.10.10 → 192.168.20.20"],["New frame, TTL − 1 (predict)","R1"],["Project file","01-models-ready.pkt"]]}
```

## Step 4: Ping across and watch one packet

Switch to **Simulation** mode. Click **Show All/None** to clear the event filters, then **Edit Filters** and tick **ARP** and **ICMP** on the IPv4 tab. The filter line under the event list then reads `ARP, ICMP`. From PC-A's Command Prompt, run:

```text
ping 192.168.20.20
```

Click **Capture/Forward** (or the step-forward control in your version) to move the packets one device at a time. An envelope rests on the device that holds the packet. Click the ICMP envelope when it rests on SW1 and compare its **Inbound PDU Details** and **Outbound PDU Details** tabs, which show the Ethernet and IP headers as the frame arrived and as it leaves: SW1 should have changed nothing.

Step on until the envelope rests on R1. On a first ping this request goes no further. R1 has a route to 192.168.20.0/24 but does not yet know PC-B's MAC address, so its OSI Model tab shows an empty outbound Layer 2 and the text `The next-hop IP address is not in the ARP table. The ARP process tries to send an ARP request for that IP address and drops this packet.` Keep stepping: R1's own ARP request crosses SW2 to PC-B, the reply returns, and about six seconds of simulation time later PC-A sends its second echo request. Follow that one to R1 and compare the same two tabs. There the inbound side is the frame on LAN-A and the outbound side is the frame on LAN-B. The **OSI Model** tab shows which layers each device used: for a ping, PC-A and R1 work up to Layer 3, and the switches stop at Layer 2.

Record the source MAC, destination MAC, source IP, destination IP and TTL on both sides of R1. If an ARP request appears first, note which IP address it asks for. If a device already has the MAC in its ARP cache, no ARP request appears.

:::expected
On LAN-A, the frame goes from PC-A's MAC to R1's Gi0/0 MAC, and it is identical before and after SW1: a switch forwards a frame without rewriting it. On LAN-B, it goes from R1's Gi0/1 MAC to PC-B's MAC. The IP addresses are 192.168.10.10 → 192.168.20.20 on both sides, and the TTL is one lower after R1. The first request never reaches LAN-B, because R1 drops it while it resolves PC-B's MAC; the second request is the one you compared.

The unit you inspected at Layer 3 is a **packet**; the Ethernet header and FCS around it make a **frame** at Layer 2, sent as **bits** at Layer 1. ICMP has no transport header, so there is no segment in this exchange. Step 5 adds one.
:::

If your version does not show every field, compare with this worksheet. It is not a capture; the device names stand for interface MAC addresses.

| Location of the same request | Ethernet source → destination | IPv4 source → destination | TTL |
|---|---|---|---|
| LAN-A, before R1 | PC-A → R1 Gi0/0 | 192.168.10.10 → 192.168.20.20 | 128 |
| LAN-B, after R1 | R1 Gi0/1 → PC-B | 192.168.10.10 → 192.168.20.20 | 127 |

Switch back to **Realtime** mode. The ping you started finishes there: its first line is `Request timed out.`, the request R1 dropped, and the other three are replies with `TTL=127`, for 25% loss. Run the ping again and all four replies arrive.

```state
{"status":"Routed through R1","tone":"ok","cabled":true,"addressed":true,"focus":["R1"],"flows":[{"path":["PCA","SW1","R1","SW2","PCB"],"back":true,"label":"PC-A pings 192.168.20.20","tags":{"PCA":"Frame to R1's LAN-A MAC","R1":"New frame to PC-B's MAC · TTL − 1"}}],"rows":[["Ethernet, before R1","PC-A → R1 Gi0/0"],["Ethernet, after R1","R1 Gi0/1 → PC-B"],["IPv4, both sides","192.168.10.10 → 192.168.20.20"],["TTL (worksheet)","128 → 127"]]}
```

## Step 5: Follow a web request through R1

Add a **Server-PT** named Server-B and connect its FastEthernet0 to SW2 Fa0/2 with a copper straight-through cable. In **Desktop → IP Configuration**, give it 192.168.20.30, mask 255.255.255.0 and gateway 192.168.20.1. Under **Services → HTTP**, check that HTTP is **On**; it is by default.

Before you browse, predict for the request from PC-A: the TCP destination port, which device chooses the source port, and which of these R1 will change: MAC addresses, IP addresses, TTL, TCP ports.

In **Simulation** mode, set the event filters to **ARP**, **TCP** and **HTTP**: in **Edit Filters**, ARP is on the IPv4 tab, where you also untick ICMP, and TCP and HTTP are on the Misc tab. The filter line then reads `ARP, HTTP, TCP`. On PC-A, open **Desktop → Web Browser** and go to `http://192.168.20.30`. Step through the events. Click the first TCP envelope (the SYN) while it rests on PC-A and open the **OSI Model** tab to note the layers used now. Step on to R1. R1 has not sent to Server-B before, so, as in Step 4, it drops this first SYN and sends an ARP request for 192.168.20.30. PC-A sends the SYN again about 0.3 seconds later. When that second SYN rests on R1, compare **Inbound PDU Details** (LAN-A) with **Outbound PDU Details** (LAN-B). Record on each side the source and destination MAC, IP and TCP port.

| Location of the same TCP segment | Ethernet source → destination | IPv4 source → destination | TCP source → destination port |
|---|---|---|---|
| LAN-A, before R1 | Record | Record | Record |
| LAN-B, after R1 | Record | Record | Record |

:::expected
The destination port is **80** on both sides of R1, and the source port is the same temporary number that PC-A chose: 1025 in the Packet Tracer run. The IP addresses are 192.168.10.10 → 192.168.20.30 on both sides. The MAC addresses change at R1, exactly as for the ping, and the TTL drops by one. R1 reads the IP header to route the packet but never changes the TCP ports: only the end hosts use them. PC-A's OSI Model tab now shows `Layer 4: TCP Src Port: 1025, Dst Port: 80`, because the request is a **segment** inside the packet, with Layer 7 above it because the browser's HTTP client asked for the connection. R1's OSI Model tab still stops at Layer 3: it carries the segment without opening it.

In Step 4 the dropped echo request was simply lost. Here TCP sent its SYN again without being asked; Chapter 06 explains why.

Switch back to **Realtime** mode. The browser displays Server-B's default page, titled Cisco Packet Tracer. Save the project as **01-models-complete.pkt**. This ends the core lab.
:::

```state
{"status":"Web request through R1","tone":"ok","cabled":true,"addressed":true,"focus":["PCA","R1","SRV"],"flows":[{"path":["PCA","SW1","R1","SW2","SRV"],"back":true,"label":"http://192.168.20.30","tags":{"PCA":"TCP to port 80 · own source port","R1":"New frame · TTL − 1 · ports untouched"},"backTags":{"SRV":"Reply from port 80"}}],"rows":[["TCP ports","Same on both sides of R1","ok"],["MAC addresses","Change at R1"],["IPv4 addresses","Unchanged end to end"],["Highest layer at PC-A","Layer 4 TCP and above"]]}
```

## Step 6: Extension: Compare local and remote delivery

From PC-A, ping **192.168.10.1**, R1's own address on LAN-A. Use Simulation mode, with the filters set back to ARP and ICMP, to inspect the request and compare it with the request to PC-B.

Both frames go to the same destination MAC, R1's Gi0/0, but the destination IP addresses differ. A packet addressed to 192.168.10.1 is for R1 itself; a packet addressed to 192.168.20.20 is one R1 forwards toward PC-B.

:::expected
Both pings get replies. The replies from R1 itself show `TTL=255`: a Cisco router starts its packets at 255 and no router was crossed. PC-B's replies show `TTL=127`.

At PC-A, the OSI Model text for the local request reads `The destination IP address is in the same subnet. The device sets the next-hop to destination.` For the request to PC-B it reads `The default gateway is set. The device sets the next-hop to default gateway.` Both frames carry R1's Gi0/0 MAC as their destination. At R1, the local request is answered instead of forwarded: the outbound side is an echo reply from 192.168.10.1 to 192.168.10.10, back out Gi0/0.

A frame sent to the gateway's MAC does not mean the packet is for the gateway: the destination IP decides that.
:::

```state
{"status":"Local and remote","tone":"ok","cabled":true,"addressed":true,"focus":["PCA","R1"],"flows":[{"path":["PCA","SW1","R1","SW2","PCB"],"back":true,"label":"Repeat ping 192.168.20.20","tags":{"PCA":"R1 LAN-A MAC · to 192.168.20.20","R1":"Forwards toward PC-B"}},{"path":["PCA","SW1","R1"],"back":true,"label":"Ping 192.168.10.1","tags":{"PCA":"R1 LAN-A MAC · to 192.168.10.1"},"backTags":{"R1":"Request was for R1 itself"}}],"rows":[["To 192.168.20.20","Forwarded toward PC-B","ok"],["To 192.168.10.1","For R1 itself","ok"],["Frame destination, both","R1's LAN-A MAC"]]}
```

## Step 7: Extension: Look at the three tables

This step previews tables that Chapters 04, 07 and 17 teach. Run:

```ios R1
R1# show ip route
R1# show arp
```

```ios SW1
SW1# show mac address-table
```

```ios SW2
SW2# show mac address-table
```

On each PC, run `arp -a`. Do not try to read every column. For each table, find one row you recognize and say which question it answers: which interface leads to a subnet (routing table), which MAC belongs to a local IP (ARP), or which switch port leads to a MAC (MAC address table).

:::expected
R1's routing table lists 192.168.10.0/24 and 192.168.20.0/24 as connected: each has a `C` row naming its interface, and under it an `L` row for R1's own address in that subnet, 192.168.10.1/32 or 192.168.20.1/32. R1's ARP table holds the MACs of the hosts it has forwarded to or from, such as PC-A, PC-B and Server-B, plus one row for each of its own two interfaces, shown with age `-`. A dynamic MAC table entry is removed after five minutes without traffic from that host, so ping again just before `show mac address-table` if a row is missing. SW1 lists PC-A's MAC on Fa0/1 and R1's LAN-A MAC on Fa0/24. PC-A's ARP cache holds the gateway's MAC, not PC-B's.
:::

```state
{"status":"Three tables","cabled":true,"addressed":true,"focus":["R1","SW1","SW2"],"chips":[{"node":"PCA","text":"arp -a"},{"node":"SW1","text":"show mac address-table"},{"node":"R1","text":"show ip route · show arp"},{"node":"SW2","text":"show mac address-table"},{"node":"PCB","text":"arp -a"}],"rows":[["Routing table","Subnet → interface"],["ARP table","IP → MAC"],["MAC address table","MAC → switch port"],["SW1 learns","PC-A on Fa0/1 · R1 LAN-A on Fa0/24"]]}
```

## Step 8: Extension: Break the return path

In PC-B's IP Configuration, change only the gateway from **192.168.20.1** to the unused address **192.168.20.254**. Keep its address and mask.

From PC-B, ping its local router interface, **192.168.20.1**. Then, from PC-A, ping PC-B again.

:::expected
PC-B still reaches 192.168.20.1, because that address is in its own subnet and needs no gateway. PC-A's ping to PC-B fails with `Request timed out.` four times: the request arrives, but PC-B sends its reply to a gateway that does not exist.
:::

```state
{"status":"Return-path fault","tone":"bad","cabled":true,"addressed":true,"focus":["PCB"],"flows":[{"event":["PCB"],"wait":1.6,"tags":{"PCB":"Gateway set to 192.168.20.254"}},{"path":["PCB","SW2","R1"],"back":true,"label":"PC-B pings 192.168.20.1","tags":{"PCB":"Local destination · direct"}},{"path":["PCA","SW1","R1","SW2","PCB"],"back":true,"label":"PC-A pings PC-B","backStop":"PCB","backStopText":"Reply off subnet · gateway unavailable"}],"chips":[{"node":"PCB","text":"gateway 192.168.20.1","until":0},{"node":"PCB","text":"gateway 192.168.20.254","tone":"bad","from":0}],"rows":[["PC-B to 192.168.20.1","Replies: local destination","ok"],["PC-A to PC-B","No reply: gateway unavailable","bad"],["Changed","PC-B gateway only"]]}
```

## Step 9: Extension: Restore and verify

Restore PC-B's gateway to **192.168.20.1**. Ping PC-A to PC-B and PC-B to PC-A. Save the project as **01-models-extension.pkt**, so the core lab's file stays as you left it.

:::expected
Both pings get four replies with `TTL=127`, and the settings match the plan.
:::

```state
{"status":"Restored","tone":"ok","cabled":true,"addressed":true,"focus":["PCB"],"flows":[{"event":["PCB"],"wait":1.6,"tags":{"PCB":"Gateway back to 192.168.20.1"}},{"path":["PCA","SW1","R1","SW2","PCB"],"back":true,"label":"PC-A pings PC-B","backTags":{"PCB":"Reply via gateway 192.168.20.1"}},{"path":["PCB","SW2","R1","SW1","PCA"],"back":true,"label":"PC-B pings PC-A"}],"chips":[{"node":"PCB","text":"gateway 192.168.20.254","tone":"bad","until":0},{"node":"PCB","text":"gateway 192.168.20.1","tone":"ok","from":0}],"rows":[["PC-A ↔ PC-B","Replies both ways","ok"],["PC-B gateway","192.168.20.1, as planned","ok"],["Project file","01-models-extension.pkt"]]}
```

## Troubleshooting

| Symptom | Useful checks |
|---|---|
| Router link stays red | Cable endpoints, the port you chose, and `no shutdown`; check `show ip interface brief`. |
| R1 interface is up but shows the wrong address | Re-enter `ip address` under the right interface. |
| PC-A reaches 192.168.10.1 but not PC-B | Check both PCs' address, mask and gateway against the table, and that R1's Gi0/1 is up. |
| No ARP request appears in Simulation mode | The MAC is already cached from an earlier ping; that is normal. |
| Packet details differ from the lesson | Your MACs come from your simulator; compare what changes at R1, not the exact values. |
| The first ping loses one reply | R1 dropped the first request while it resolved the destination's MAC (Step 4); repeat the ping before treating it as a fault. |

## Challenge

Add PC-C on SW1 Fa0/2 with **192.168.10.30/24** and gateway **192.168.10.1**. Predict the ARP target and frame destination for PC-A sending to PC-C, then compare them with PC-A sending to PC-B.

Before changing a setting, predict whether each test should work if PC-A has no default gateway. Temporarily remove PC-A's gateway, repeat the PC-C and PC-B tests, and record the results. Restore PC-A's gateway to 192.168.10.1, verify both tests again, and save only the restored state. Make your predictions before opening the answer below.

:::solution
For PC-C, PC-A asks ARP for 192.168.10.30 and sends straight to PC-C's MAC. For PC-B, it uses the gateway's MAC. PC-C's replies show `TTL=128`, because no router was crossed, and `arp -a` on PC-A then lists two entries: 192.168.10.1 and 192.168.10.30.

With PC-A's gateway removed, PC-A still reaches PC-C but cannot reach PC-B: that ping prints `Request timed out.` four times. IP Configuration shows the empty gateway as `0.0.0.0` when you reopen it. Restoring 192.168.10.1 restores the remote test.
:::
