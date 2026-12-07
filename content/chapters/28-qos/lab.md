---
title: Trace a QoS policy and verify a marking
environment: mixed
devices: ["Core: paper policy worksheet", "Optional: 1 × Cisco 2911 router", "Optional: 2 × Catalyst 2960 switches", "Optional: 2 × PC-PT endpoints"]
minutes: 55
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

The exam asks you to explain QoS, not to configure it, so the core lab is on paper: Steps 1–7 take about 55 minutes and cover the voice rate, DSCP conversion, the trust boundary, policing and shaping, drop counters, the schedulers and WRED. The challenge at the end of this page is optional and takes about 20 minutes more. The optional extension, Steps 8–16, adds about 50 minutes: a router experiment that marks packets, shows why a policy's interface and direction matter, then queues the marked packets with an LLQ policy and reads a shaper's Bc and Tc from the router. The experiment's commands are given to you and you do not need to memorize them. Steps 2, 3 and 6 and the shaping calculation in Step 4 were added in December 2026; they are paper steps with worked answers. Steps 14 and 15 were added in the same month, written from a Packet Tracer run.

## Topology

```diagram
{"type":"topology","title":"Lab 28 — Optional marking experiment","caption":"PC-A and PC-B are on separate /24 subnets and use R1 at 10.28.1.1 and 10.28.2.1 as their gateways.","nodes":[{"id":"PCA","kind":"pc","label":"PC-A","sub":"10.28.1.10/24 · gw 10.28.1.1","x":1,"y":3},{"id":"SWA","kind":"switch","label":"SW-A","x":3,"y":3},{"id":"R1","kind":"router","label":"R1","sub":"Gi0/0 10.28.1.1/24 · Gi0/1 10.28.2.1/24","x":6,"y":3},{"id":"SWB","kind":"switch","label":"SW-B","x":9,"y":3},{"id":"PCB","kind":"pc","label":"PC-B","sub":"10.28.2.10/24 · gw 10.28.2.1","x":11,"y":3}],"links":[{"from":"PCA","to":"SWA","fromLabel":"Fa0","toLabel":"Fa0/1"},{"from":"SWA","to":"R1","fromLabel":"Fa0/2","toLabel":"Gi0/0"},{"from":"R1","to":"SWB","fromLabel":"Gi0/1","toLabel":"Fa0/2"},{"from":"SWB","to":"PCB","fromLabel":"Fa0/1","toLabel":"Fa0"}]}
```

The paper steps need only a notebook. The optional experiment uses Packet Tracer or another IOS lab. Packet Tracer supports only part of IOS QoS, so the experiment uses the command forms it accepts. If a counter or packet field is missing, note it and continue on paper. Steps 8–16 were run in Packet Tracer 9.0.1, which showed the policy counters, the DSCP field, the queueing classes and the shaper's values; the output quoted in those steps is what its 2911 prints. Packet Tracer has no `police` command and does not nest one policy inside another, so those two stay on paper.

For the optional experiment, create one ISR 2911 named R1, two 2960 switches named SW-A and SW-B, and two PC-PT endpoints. Use copper straight-through cables for every listed link. Default switch VLAN 1 is sufficient; neither switch needs an IP address or QoS commands.

| Connection | Address |
|---|---|
| PC-A Fa0 — SW-A Fa0/1 | PC-A 10.28.1.10/24, gateway 10.28.1.1 |
| SW-A Fa0/2 — R1 Gi0/0 | R1 10.28.1.1/24 |
| R1 Gi0/1 — SW-B Fa0/2 | R1 10.28.2.1/24 |
| SW-B Fa0/1 — PC-B Fa0 | PC-B 10.28.2.10/24, gateway 10.28.2.1 |

No DNS, Internet connection, server, static route or traffic generator is needed. In CML, use an authorized IOS image, an unmanaged switch node on each side and Linux endpoints with these addresses; translate interface names from `show ip interface brief`.

## Step 1: Calculate the offered voice rate

Use these supplied assumptions: 160 payload bytes, 40 header bytes, one packet every 20 ms, in one direction. Calculate packets per second, bytes per second and bits per second. Then calculate the Layer 3 rate for two calls and compare it with a classic IOS congestion-time priority allowance of 128 kb/s.

:::solution
One call sends 50 packets/s, 10,000 bytes/s and 80,000 bits/s. Two calls require 160 kb/s before Layer 2 overhead. A 128 kb/s priority allowance is smaller than their sustained Layer 3 rate. This calculation predicts pressure on a congestion-time priority policer; it does not predict an exact drop count because burst allowances and actual packet sizes matter.
:::

```state
{"status":"Paper: offered voice rate","cabled":false,"addressed":false,"rows":[["Per packet","160 payload + 40 header bytes"],["Interval","One packet every 20 ms · one way"],["Compare","Two calls with a 128 kb/s allowance"]]}
```

## Step 2: Convert DSCP names and numbers

Work these out without the lesson open. For each name, give the decimal value and the six DSCP bits. For each number, give the name. Then say which IP precedence a router that reads only the top three bits sees for AF43, EF, CS2 and AF12.

| Name to number | Number to name |
|---|---|
| AF12 | 10 |
| AF22 | 14 |
| AF43 | 32 |
| CS2 | 56 |
| EF | |

:::solution
Use AFxy = 8x + 2y and CSn = 8n.

| Name | Decimal | Bits |
|---|---:|---|
| AF12 | 8 + 4 = 12 | 001100 |
| AF22 | 16 + 4 = 20 | 010100 |
| AF43 | 32 + 6 = 38 | 100110 |
| CS2 | 16 | 010000 |
| EF | 46 | 101110 |

Number to name: 10 = 8 × 1 + 2, so x = 1 and y = 1: AF11. 14 = 8 × 1 + 6, so y = 3: AF13, dropped before AF11 and AF12 when class 1 is congested. 32 = 8 × 4 with remainder 0: CS4. 56 = 8 × 7: CS7.

Precedence is the top three bits: AF43 `100` = 4, EF `101` = 5, CS2 `010` = 2, AF12 `001` = 1.
:::

```state
{"status":"Paper: DSCP conversions","cabled":false,"addressed":false,"rows":[["Name to number","AF12, AF22, AF43, CS2, EF"],["Number to name","10, 14, 32, 56"],["Rules","AFxy = 8x + 2y · CSn = 8n · EF = 46"]]}
```

## Step 3: Trace CoS and DSCP across the trust boundary

A desk has an IP phone on SW1 Fa0/5, with a PC plugged into the phone's PC port. SW1 trusts the port only while it detects a Cisco phone through CDP, and tells the phone not to trust its PC port. SW1's trunk carries both VLANs to R1, and R1 routes onto the WAN. The phone sends voice marked CoS 5 and DSCP EF. The PC's user has marked a game's traffic DSCP EF.

For each packet, fill in the CoS and the DSCP at four points: (a) leaving the phone toward SW1, (b) after SW1 has applied its trust decision, (c) on the trunk from SW1 to R1, (d) leaving R1 on the WAN. Then answer: which field does R1 classify on, and why? What happens to the PC's marking if someone unplugs the phone and plugs a laptop into Fa0/5?

:::solution
| Point | Voice packet | PC's game packet |
|---|---|---|
| (a) Phone to SW1 | Tagged in the voice VLAN, CoS 5, DSCP 46 | Untagged in the data VLAN; the phone reset any CoS to 0; DSCP still 46 |
| (b) After SW1's trust decision | Trusted: CoS 5, DSCP 46 kept | Untrusted: DSCP rewritten to 0 |
| (c) Trunk SW1 to R1 | Tagged, CoS 5, DSCP 46 | Tagged in the data VLAN, CoS 0, DSCP 0 |
| (d) R1 onto the WAN | No CoS, DSCP 46 | No CoS, DSCP 0 |

R1 classifies on DSCP. Routing strips the Ethernet header and the 802.1Q tag with it, so CoS does not survive the routed hop; DSCP is in the IP header and does. With the phone unplugged, SW1 no longer detects a phone, so conditional trust ends and the laptop's self-marked EF is rewritten to 0 like the PC's.
:::

```state
{"status":"Paper: trust boundary","cabled":false,"addressed":false,"rows":[["Voice","CoS 5 · EF to R1 · EF only on the WAN"],["PC game","EF reset to 0 at SW1"],["Routed hop","CoS lost · DSCP kept"],["Laptop without phone","Untrusted · DSCP 0"]]}
```

## Step 4: Distinguish the two rate actions and work out a shaper's interval

On paper, compare these policies for a 20 Mb/s service: A transmits conforming packets and drops excess packets; B queues packets until allowed to transmit. A burst arrives after each rate meter's token allowance has been used. State what happens immediately and what happens if the offered rate stays above 20 Mb/s indefinitely.

Then work out a shaper. A branch has a 100 Mb/s Ethernet handoff and a 30 Mb/s contract. The shaper uses a time interval (Tc) of 10 ms. Calculate the committed burst (Bc) in bits and bytes, how long the interface takes to send Bc at 100 Mb/s, and how long it then waits before the next interval starts. Finally, say what the average rate is over one second.

:::solution
A is policing and drops the excess described by its action. B is shaping and initially buffers traffic. Persistent overload eventually fills a finite shaping queue unless the sender slows; shaping can also drop. Neither policy lowers the Ethernet physical link speed.

Bc = CIR × Tc = 30,000,000 b/s × 0.010 s = 300,000 bits, which is 37,500 bytes. At 100 Mb/s, 300,000 bits take 300,000 ÷ 100,000,000 = 0.003 s, so the interface sends for 3 ms and then holds traffic for the remaining 7 ms of the interval. There are 100 intervals in a second, so the average is 100 × 300,000 = 30,000,000 b/s: 30 Mb/s, even though each bit still leaves at 100 Mb/s.
:::

```state
{"status":"Paper: police vs shape","cabled":false,"addressed":false,"rows":[["Service","20 Mb/s"],["Policy A","Sends conforming · drops excess"],["Policy B","Queues until allowed to transmit"],["Shaper","30 Mb/s on 100 Mb/s · Tc 10 ms"],["Bc","300,000 bits · 3 ms sending, 7 ms waiting"]]}
```

## Step 5: Read evidence before changing a policy

Study this worksheet excerpt from R1.

```output R1# show policy-map interface GigabitEthernet0/1
Service-policy output: WAN-OUT
  Class-map: VOICE
    Match: dscp ef (46)
    Priority: 128 (kbps), burst bytes 3200
    b/w exceed drops: 400
  Class-map: DATA
    bandwidth 512 (kbps)
```

A second sample after a busy minute shows `b/w exceed drops: 900`. Explain the difference and whether DATA is capped at 512 kb/s.

:::solution
There were 500 additional priority bandwidth-exceed drops during the interval. In this classic IOS LLQ example, the configured priority allowance is limiting traffic under congestion. DATA's bandwidth command is a minimum share during congestion, not a 512 kb/s ceiling. Investigate actual classification and demand before increasing the priority rate. The displayed 3,200-byte burst allowance belongs to this example, not every platform.
:::

```state
{"status":"Paper: read the drop counter","cabled":false,"addressed":false,"rows":[["VOICE","priority 128 kb/s · dscp ef"],["b/w exceed drops","400, then 900 after a busy minute"],["DATA","bandwidth 512 kb/s"]]}
```

## Step 6: Place the schedulers and the order of operations

Match each scheduler to the description that fits it best, then answer the two questions below.

| Scheduler | Description |
|---|---|
| FIFO | (1) One strict-priority queue plus guaranteed shares for the other classes; the priority queue is policed during congestion |
| PQ | (2) Classes you define each get a guaranteed share of the bandwidth, with no strict-priority queue |
| WFQ | (3) One queue; packets leave in arrival order |
| CBWFQ | (4) Flows are detected automatically and share the link fairly; you cannot assign classes |
| LLQ | (5) Strict priority queues; a busy high queue can starve the lower queues |

(a) Which scheduler suits a branch that carries voice and three data classes, and why are the other two class-based choices worse? (b) Put these actions in the order a packet meets them on the way out of an edge router: queuing and scheduling, classification, transmission, marking, policing or shaping.

:::solution
FIFO = 3, PQ = 5, WFQ = 4, CBWFQ = 2, LLQ = 1.

(a) LLQ. Voice needs low delay, which only a strict-priority queue gives, and the data classes need guaranteed shares. CBWFQ alone gives shares but no strict priority, so voice waits behind data. PQ alone gives priority but can starve the data classes; LLQ prevents that by policing its priority queue during congestion.

(b) Classification, marking, policing or shaping, queuing and scheduling, transmission. A packet must be classified before anything can act on its class, and it must be marked before later devices can classify on that mark.
:::

```state
{"status":"Paper: scheduler ladder","cabled":false,"addressed":false,"rows":[["Ladder","FIFO · PQ · WFQ · CBWFQ · LLQ"],["Voice plus data","Pick a scheduler"],["Order","Classify → mark → police or shape → queue → send"]]}
```

## Step 7: Predict a congestion-avoidance result

Given two traffic aggregates in the **same AF class**, one marked AF11 and one AF13, the downstream router is explicitly configured to give AF13 a higher WRED drop probability at the current average queue depth. Predict the relative treatment over many packets. Then state whether that determines which particular packet is dropped next.

:::solution
AF13 has greater discard probability under the stated policy. It does not mean every AF13 packet must disappear before any AF11 packet is dropped, and it says nothing about the scheduler's next packet without a scheduling policy. Probability and transmission priority answer different questions.
:::

```state
{"status":"Paper: WRED prediction","cabled":false,"addressed":false,"rows":[["Same AF class","One aggregate AF11 · one AF13"],["Downstream WRED","AF13 higher drop probability"],["Predict","Treatment over many packets"]]}
```

This completes the core lab. The Challenge at the end of this page is optional paper practice that pulls Steps 3–7 together; Steps 8–16 are the optional device extension.

## Step 8: Extension: Build and verify the optional IP baseline

Configure both PC addresses in Desktop → IP Configuration → Static using the topology table. Leave DNS blank. On a new R1, decline the initial setup dialog if presented, then enter:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# description SW-A_PC-A
R1(config-if)# ip address 10.28.1.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# description SW-B_PC-B
R1(config-if)# ip address 10.28.2.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
```

Wait for the switch ports to forward. From PC-A's command prompt, run:

```text
ping 10.28.1.1
ping 10.28.2.10
```

:::expected
Both router interfaces should be up/up. After initial ARP resolution, PC-A should receive replies from its gateway and PC-B. In Packet Tracer the gateway ping gets four replies marked `TTL=255`. The first ping to PC-B prints `Request timed out.` once and then three replies marked `TTL=127`. If not, repair addressing or cabling before adding QoS. Save the project as `qos-baseline.pkt`, then use Save As `qos-marking.pkt` for the experiment.
:::

```state
{"status":"IP baseline works","tone":"ok","cabled":true,"addressed":true,"led":true,"focus":["R1"],"flows":[{"path":["PCA","SWA","R1"],"back":true,"label":"ping 10.28.1.1","tags":{"PCA":"ping 10.28.1.1 · own gateway"}},{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"ping 10.28.2.10","tags":{"PCA":"Off subnet → gateway 10.28.1.1","R1":"10.28.2.0/24 connected · Gi0/1"}}],"rows":[["R1 Gi0/0 and Gi0/1","up/up","ok"],["PC-A to 10.28.1.1","Replies","ok"],["PC-A to 10.28.2.10","Replies","ok"],["Project","qos-baseline.pkt, then qos-marking.pkt"]]}
```

## Step 9: Extension: Create a simple marking policy

The policy below uses the three MQC parts from the lesson. A class map named DEFAULT-IP matches packets whose DSCP is 0, and a policy map named MARK-IN sets those packets to AF21. Step 10 attaches it to an interface with a service policy. Leave the switches alone: enabling `mls qos` on a 2960 would reset the markings.

```ios R1
R1# configure terminal
R1(config)# class-map match-all DEFAULT-IP
R1(config-cmap)# match ip dscp default
R1(config-cmap)# exit
R1(config)# policy-map MARK-IN
R1(config-pmap)# class DEFAULT-IP
R1(config-pmap-c)# set ip dscp af21
R1(config-pmap-c)# end
R1# show class-map
R1# show policy-map
```

Current IOS and IOS XE write these as `match dscp default` and `set dscp af21`, which also cover IPv6. Packet Tracer accepts only the older `match ip dscp` and `set ip dscp` forms, which match and mark IPv4 packets.

:::expected
DEFAULT-IP matches DSCP 0. MARK-IN contains the AF21 marking action. `show class-map` prints `Class Map match-all DEFAULT-IP (id 1)` with `Match ip dscp default (0)` under it, and also lists the built-in `class-default`, which matches anything. `show policy-map` prints `Policy Map MARK-IN`, `Class DEFAULT-IP` and `set ip dscp af21`. The policy is defined but not attached, so this configuration alone does not change traffic.
:::

```state
{"status":"MARK-IN defined","focus":["R1"],"chips":[{"node":"R1","text":"MARK-IN · not attached"}],"rows":[["DEFAULT-IP","match ip dscp default · DSCP 0"],["MARK-IN","DEFAULT-IP → set ip dscp af21"],["Traffic","Unchanged until attached","dim"]]}
```

## Step 10: Extension: Attach the policy where requests enter

PC-A's requests enter R1 on Gi0/0. Attach MARK-IN there in the input direction.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# service-policy input MARK-IN
R1(config-if)# end
R1# show policy-map interface gigabitethernet0/0
```

:::expected
The output identifies MARK-IN as an input policy on Gi0/0: under `GigabitEthernet0/0` it prints `Service-policy input: MARK-IN`. Record current DEFAULT-IP counters before generating test traffic. In Packet Tracer the class starts at `0 packets, 0 bytes` and `Packets marked 0`. The `class-default` class below it may already count a few packets; that is traffic that did not match DEFAULT-IP. A definition in `show policy-map` without an interface attachment is not enough.
:::

```state
{"status":"MARK-IN input on Gi0/0","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"service-policy input MARK-IN"}}],"chips":[{"node":"R1","text":"MARK-IN · not attached","until":0}],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok","from":0}],"rows":[["Gi0/0","Input policy MARK-IN","ok"],["DEFAULT-IP counters","Recorded before testing"],["show policy-map alone","Not proof of attachment","dim"]]}
```

## Step 11: Extension: Generate and inspect a known packet

Before sending a packet, draw its request and reply paths. Predict which packet crosses the input policy and whether observing replies in the wrong direction would prove the request was marked.

From PC-A, ping `10.28.2.10` again. Read R1's interface policy counters after the test. In Packet Tracer Simulation mode, filter for ICMP, create a simple PDU from PC-A to PC-B, and step through R1. Open the packet details and compare the incoming and outgoing IPv4 service fields if your version exposes them. On CML, capture the two lab links and inspect the same echo request in Wireshark; start capture before sending it and stop afterward.

:::expected
Requests from PC-A match DEFAULT-IP and leave toward PC-B marked AF21, decimal 18. With ECN at 0, the whole eight-bit field reads `18 × 4 = 72`, or `0x48`; that byte value is not DSCP 72. The class counters show that packets matched, and the packet's header shows that it was marked. Echo replies enter Gi0/1 and are not touched by this input policy. If your version shows neither counters nor header fields, record that the observation was unavailable.

Packet Tracer 9.0.1 shows both. One four-echo ping raised DEFAULT-IP from `0 packets` to `4 packets, 512 bytes` and `Packets marked 4`. In Simulation mode, a `ping` typed at PC-A's command prompt works as the test packet. Step forward until the envelope sits on R1, click it, and compare the two detail tabs: Inbound PDU Details shows `DSCP:0x00` and `TTL:128`, and Outbound PDU Details shows `DSCP:0x12` and `TTL:127`. Packet Tracer displays the six-bit DSCP value on its own, so you read `0x12`, decimal 18, not the whole-byte value `0x48`.
:::

```state
{"status":"Request leaves as AF21","tone":"ok","focus":["R1"],"flows":[{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"PC-A pings 10.28.2.10","tags":{"R1":"In Gi0/0 · DSCP 0 → AF21 (18)"},"backTags":{"R1":"Reply in Gi0/1 · no MARK-IN"}}],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok"}],"rows":[["Request toward PC-B","AF21 · decimal 18 where modeled","ok"],["Service byte, ECN 0","72 · 0x48, not DSCP 72"],["Echo reply","Enters Gi0/1 · not covered"],["Counters · packet fields","Support matching · marking"]]}
```

## Step 12: Extension: Introduce a direction fault

Remove the correct attachment and attach the same policy to Gi0/1 in the input direction.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# no service-policy input MARK-IN
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# service-policy input MARK-IN
R1(config-if)# end
R1# show policy-map interface
```

Repeat the same PC-A-to-PC-B echo test and inspect the request, not just a total policy counter.

:::expected
The request enters Gi0/0, so it no longer encounters MARK-IN and should retain its original DSCP. Replies may now match on Gi0/1. Nonzero counters on the wrong interface therefore do not prove the intended direction works. Connectivity itself should remain available because this policy marks rather than drops.

In the Packet Tracer run, `show policy-map interface` listed only `GigabitEthernet0/1`. The request's Outbound PDU Details on R1 showed `DSCP:0x00`. The echo reply, stepped on until it reached R1, came in with `DSCP:0x00` and left toward PC-A with `DSCP:0x12`. The policy was marking the replies, which are the wrong packets.
:::

```state
{"status":"MARK-IN on Gi0/1 input","tone":"bad","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"MARK-IN moved to Gi0/1 input"}},{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"PC-A pings 10.28.2.10","tags":{"R1":"In Gi0/0 · no MARK-IN · DSCP kept"},"backTags":{"R1":"Reply in Gi0/1 · may match"}}],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok","until":0},{"node":"R1","peer":"SWB","text":"input MARK-IN","tone":"bad","from":0}],"rows":[["Request","Keeps its original DSCP","bad"],["Replies","May match on Gi0/1"],["Gi0/1 counters","Do not prove the intended direction"],["Connectivity","Still works · marks, not drops","ok"]]}
```

## Step 13: Extension: Restore the intended direction

Only after recording Step 12's observation, restore the attachments:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# no service-policy input MARK-IN
R1(config-if)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# service-policy input MARK-IN
R1(config-if)# end
R1# show policy-map interface
```

Repeat the request inspection.

:::expected
MARK-IN is input on Gi0/0 only: `show policy-map interface` lists `GigabitEthernet0/0` and nothing else. Attaching a policy again restarts its counters, so DEFAULT-IP reads `0 packets, 0 bytes` until the next ping and `4 packets, 512 bytes` with `Packets marked 4` after it. In Simulation mode the request at R1 again shows `DSCP:0x00` on the Inbound PDU Details tab and `DSCP:0x12` on the Outbound tab. The repair addresses attachment and direction, not the rate or DSCP value.
:::

```state
{"status":"Gi0/0 input restored","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"MARK-IN back on Gi0/0 input"}},{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"Repeat the request","tags":{"R1":"In Gi0/0 · DSCP 0 → AF21 (18)"},"backTags":{"R1":"Reply in Gi0/1 · no MARK-IN"}}],"roles":[{"node":"R1","peer":"SWB","text":"input MARK-IN","tone":"bad","until":0},{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok","from":0}],"rows":[["MARK-IN","Input on Gi0/0 only","ok"],["Requests","AF21 again · DSCP 0x12 leaving R1","ok"],["Repair","Attachment and direction only"]]}
```

## Step 14: Extension: Queue the marked packets with an LLQ policy

MARK-IN only writes a value into the header. A queueing policy where the packet leaves is what acts on that value. The policy below is the lesson's LLQ in miniature: voice marked EF gets a strict-priority queue of 128 kb/s, data marked AF21 is guaranteed 256 kb/s, and everything else shares what is left, flow by flow. Requests leave R1 toward PC-B on Gi0/1, so the policy is attached there in the output direction. Before you ping, predict which class will count PC-A's requests; remember what MARK-IN did to them on the way in.

```ios R1
R1# configure terminal
R1(config)# class-map match-all VOICE
R1(config-cmap)# match ip dscp ef
R1(config-cmap)# exit
R1(config)# class-map match-all DATA
R1(config-cmap)# match ip dscp af21
R1(config-cmap)# exit
R1(config)# policy-map WAN-OUT
R1(config-pmap)# class VOICE
R1(config-pmap-c)# priority 128
R1(config-pmap-c)# class DATA
R1(config-pmap-c)# bandwidth 256
R1(config-pmap-c)# class class-default
R1(config-pmap-c)# fair-queue
R1(config-pmap-c)# exit
R1(config-pmap)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# service-policy output WAN-OUT
R1(config-if)# end
R1# show policy-map interface gigabitethernet0/1
```

The output stops at `--More--`; press Space to see the last class. Then ping `10.28.2.10` from PC-A and run the `show` command again.

:::expected
Under `GigabitEthernet0/1` the output names `Service-policy output: WAN-OUT` and lists three classes, each starting at `0 packets, 0 bytes`. VOICE shows `Match: ip dscp ef (46)`, `Strict Priority` and `Bandwidth 128 (kbps) Burst 3200 (Bytes)`. DATA shows `Match: ip dscp af21 (18)` and `Bandwidth 256 (kbps)`. `class-default` shows `Flow Based Fair Queueing`. The burst belongs to the priority class's built-in policer: 3200 bytes is 200 ms of traffic at 128 kb/s.

After one four-echo ping, DATA reads `4 packets, 512 bytes` and the other two classes stay at 0. The requests entered Gi0/0 with DSCP 0, MARK-IN set them to AF21, and WAN-OUT classified them by that mark on the way out: mark where traffic enters, queue where it leaves. Nothing in this lab is marked EF, so VOICE stays empty. The replies leave on Gi0/0, where no output policy is attached. The `(pkts matched/bytes matched)` and drop counters under `Queueing` stay at 0, because four pings never make a gigabit interface wait: queueing acts only during congestion.

Queueing is an output action. If you try `service-policy input WAN-OUT` on an interface, Packet Tracer refuses it with `CBWFQ : Can be enabled as an output feature only`.
:::

```state
{"status":"LLQ on Gi0/1 output","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"WAN-OUT attached · Gi0/1 output"}},{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"PC-A pings 10.28.2.10","tags":{"R1":"In: marked AF21 · Out: class DATA"},"backTags":{"R1":"Reply out Gi0/0 · no output policy"}}],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok"},{"node":"R1","peer":"SWB","text":"output WAN-OUT","tone":"ok","from":0}],"rows":[["VOICE · EF","Strict priority 128 kb/s · 0 packets"],["DATA · AF21","Bandwidth 256 kb/s · 4 packets","ok"],["class-default","Fair queue · 0 packets"],["Queue and drop counters","0 · no congestion","dim"]]}
```

## Step 15: Extension: Shape to a contract rate and read Bc

Step 4 worked out a shaper on paper. Now build one and read the same quantities from the router. Replace WAN-OUT on Gi0/1 with a policy that shapes everything to 30 Mb/s. Before you look at the output, use Bc = CIR × Tc to predict Bc for an interval of 125 ms.

```ios R1
R1# configure terminal
R1(config)# policy-map SHAPE-30M
R1(config-pmap)# class class-default
R1(config-pmap-c)# shape average 30000000
R1(config-pmap-c)# exit
R1(config-pmap)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# no service-policy output WAN-OUT
R1(config-if)# service-policy output SHAPE-30M
R1(config-if)# end
R1# show policy-map interface gigabitethernet0/1
```

`shape average` takes the rate in bits per second; Packet Tracer accepts only a multiple of 8000. Ping `10.28.2.10` from PC-A and run the `show` command again. Then put the LLQ policy back:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# no service-policy output SHAPE-30M
R1(config-if)# service-policy output WAN-OUT
R1(config-if)# end
R1# show running-config | include service-policy|interface G
```

:::expected
Under `Traffic Shaping` the table reads Target/Average Rate `30000000/30000000`, Sustain bits/int `3750000`, Interval (ms) `125` and Increment (bytes) `468750`. Sustain bits per interval is Bc and Interval is Tc: 30,000,000 b/s × 0.125 s = 3,750,000 bits, which is 468,750 bytes. Excess bits/int, also `3750000`, is the excess burst (Be), an extra allowance the shaper may send after an idle period, and Byte Limit, `937500`, is Bc plus Be in bytes.

Packet Tracer's interval is 125 ms; Step 4 used 10 ms and got 300,000 bits. Both average 30 Mb/s over a second. The longer interval sends bigger bursts with longer pauses between them, which is why a shaper in front of voice is given a short Tc.

After the ping the class has counted its packets (five in the run for this lab: the four echo requests and one other packet R1 sent), `Packets Delayed` is 0 and `Shaping Active` reads `no`. Four pings are nowhere near 30 Mb/s, so the shaper never had to hold anything back.

The last command lists `service-policy input MARK-IN` under `interface GigabitEthernet0/0` and `service-policy output WAN-OUT` under `interface GigabitEthernet0/1`. On real IOS you would keep the shaper and the LLQ together by nesting them: `service-policy WAN-OUT` inside the shaper's `class class-default`, so that the queues act on the shaped rate, as the lesson describes for the 20 Mb/s contract. Packet Tracer refuses a nested policy with the same `CBWFQ` message as in Step 14.
:::

```state
{"status":"Shaper read · LLQ restored","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"SHAPE-30M on Gi0/1 output"}},{"path":["PCA","SWA","R1","SWB","PCB"],"back":true,"label":"PC-A pings 10.28.2.10","tags":{"R1":"Counted · not delayed"}},{"event":["R1"],"wait":1.2,"tags":{"R1":"WAN-OUT back on Gi0/1 output"}}],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok"},{"node":"R1","peer":"SWB","text":"output WAN-OUT","tone":"ok","until":0},{"node":"R1","peer":"SWB","text":"output SHAPE-30M","from":0,"until":2},{"node":"R1","peer":"SWB","text":"output WAN-OUT","tone":"ok","from":2}],"rows":[["CIR","30,000,000 b/s"],["Tc","125 ms in Packet Tracer"],["Bc","3,750,000 bits · 468,750 bytes"],["Shaping active","No · four pings are far below the rate","dim"],["Final output policy","WAN-OUT on Gi0/1","ok"]]}
```

## Step 16: Extension: Save the evidence and finish cleanly

For the paper steps, keep the voice-rate calculation, the DSCP conversions, the trust-boundary trace, the policing and shaping comparison with the Bc calculation, the drop-counter difference, the scheduler answers and the WRED prediction. For each, note what evidence on a real device would confirm it.

If you performed the optional device experiment, add a three-state table for correct attachment, wrong-direction attachment and recovery. Record ingress/egress interface, request DSCP, relevant counter changes and an actual packet observation when available. Add the class that counted your pings in Step 14 and the Bc, Tc and rate you read in Step 15. Save that project as `qos-complete.pkt`. In an actual isolated router lab, save the intended configuration separately:

```ios R1
R1# copy running-config startup-config
```

Accept the displayed destination filename with Enter before issuing another command.

:::expected
Your notes distinguish predicted behavior, worked examples and observations you actually made. The final experiment has MARK-IN attached to Gi0/0 input and WAN-OUT attached to Gi0/1 output; if you stopped after Step 13 it has only the Gi0/0 input attachment. `copy running-config startup-config` answers `[OK]`. The original baseline project remains available.
:::

```state
{"status":"Evidence recorded","tone":"ok","focus":["R1"],"roles":[{"node":"R1","peer":"SWA","text":"input MARK-IN","tone":"ok"},{"node":"R1","peer":"SWB","text":"output WAN-OUT","tone":"ok"}],"rows":[["Final attachments","Gi0/0 input MARK-IN · Gi0/1 output WAN-OUT","ok"],["Experiment saved","qos-complete.pkt"],["Baseline project","Still available"],["IOS router lab","copy running-config startup-config"]]}
```

## Troubleshooting

- No ping baseline: check each PC's mask and gateway, both router interface states and switch forwarding. QoS cannot repair an incorrect IP path.
- No matches: inspect the actual ingress interface, direction and incoming DSCP. ICMP requests and replies are different packets.
- Matches but no visible marking: confirm the action and inspect the egress header; document simulator limitations if it does not expose or implement the field.
- Low average interface utilization with drops: identify whether the counter belongs to a policer or a queue, and consider bursts or a slower downstream service.
- A command rejected by the simulator: use `?` to find the supported form. If there is none, finish that step on paper.
- `service-policy` answers `CBWFQ : Can be enabled as an output feature only`: a policy that queues or shapes can only be attached with `output`, and Packet Tracer does not nest one policy inside another.

## Challenge

Evaluate a new branch policy on paper. This does not require adding devices to the optional experiment.

| Supplied condition | Requirement or observation |
|---|---|
| Physical handoff / provider service | 100 Mb/s physical; 12 Mb/s contracted service |
| Provider evidence | Policer drops coincide with short 18 Mb/s bursts; long-term local average is 7 Mb/s |
| Managed-phone stream | Same packets are EF before a boundary switch and DSCP 0 after it |
| Approved treatment | Preserve verified phone marking; ordinary PCs may not grant themselves preferred service |
| Data application | Short buffering delay is acceptable; indefinite overload is not |

1. Name two independent problems and the evidence that distinguishes them.
2. Describe a marking/trust correction and a rate treatment that meet the requirements without granting preferred service to every PC.
3. Compare these candidate actions on a short burst after token allowance is exhausted: drop excess, remark-and-transmit excess, or queue excess. State which addresses smoothing and what sustained demand above 12 Mb/s would cause.
4. Specify a service-level retest for both corrections. Explain why a successful ping or a larger queue alone is insufficient.

:::solution
1. Problem one: the boundary switch does not trust the phone, so it rewrites the phone's EF to 0. The evidence is the same packet seen with EF before the switch and DSCP 0 after it. Problem two: the branch sends 18 Mb/s bursts into a 12 Mb/s policer. The evidence is provider policer drops that line up with the bursts. A 7 Mb/s average does not rule this out, because the policer acts on short bursts, not on the average. The two problems are independent: fixing either one leaves the other.

2. Marking: configure conditional trust on the phone ports, so the switch keeps the phone's EF while it detects the phone through CDP and rewrites everything else, including EF set by a PC, to 0. Rate: shape outbound on the branch router to 12 Mb/s, and put an LLQ policy inside the shaper so EF voice goes first in each interval.

3. Dropping the excess loses those packets, and TCP backs off in a sawtooth. Re-marking and sending the excess keeps the packets but does not smooth them; the provider's policer still sees 18 Mb/s bursts. Queuing the excess (shaping) is the only one that smooths departures to 12 Mb/s. If demand stays above 12 Mb/s, the shaper's queue fills and starts dropping too: shaping smooths bursts but does not add capacity.

4. Retest under the same busy load. For marking: capture the phone's packets on both sides of the switch and confirm EF on both, then confirm the router's VOICE class counter rises during a call. For rate: confirm the provider's policer drops stay at zero while the router's shaper queue absorbs the bursts, and measure the call's delay, jitter and loss. A ping proves only that one ICMP exchange got through, and a larger queue only stores more packets and can add delay; neither proves the marking or the rate fix.
:::
