---
id: troubleshooting-toolkit
number: 31
title: Troubleshooting toolkit
subtitle: Use tests, tables, logs, and captures to distinguish evidence from a diagnosis.
part: services
domain: switching
minutes: { lesson: 85, lab: 45 }
summary: Investigate a two-way network path, compare ordinary and sourced tests, interpret interface and capture evidence, and verify a repair from the affected client.
objectives:
  v1: ["1.4", "4.5"]
  v2: ["2.4"]
prereqs: [static-routing-ipv4, cdp-lldp, tcp-udp-ports, dhcp, dns, ntp-syslog-snmp, client-os-troubleshooting, qos]
sectionIds:
  "Define the problem and preserve evidence": why-you-need-a-method
  "Choose the next test": layer-by-layer
  "Interpret traceroute": traceroute-on-ios-windows-and-linux
  "Work through a complete diagnosis": verify-and-troubleshoot-a-fault-walk
sources:
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Extended ping and extended traceroute", url: "https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13730-ext-ping-trace.html" }
  - { title: "Cisco: Catalyst interface troubleshooting", url: "https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/17053-46.html" }
  - { title: "Cisco: IOS XE system message logging", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-15/configuration_guide/sys_mgmt/b_1715_sys_mgmt_9300_cg/configuring_system_message_logs.html" }
  - { title: "RFC 792: ICMP", url: "https://www.rfc-editor.org/rfc/rfc792.html" }
  - { title: "RFC 9110: HTTP response semantics", url: "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.6.4" }
  - { title: "RFC 9293: TCP", url: "https://www.rfc-editor.org/rfc/rfc9293.html" }
  - { title: "Microsoft: tracert", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/tracert" }
  - { title: "Microsoft: ping", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ping" }
  - { title: "Wireshark: TCP analysis", url: "https://www.wireshark.org/docs/wsug_html_chunked/ChAdvTCPAnalysis.html" }
  - { title: "RFC 2131: DHCP", url: "https://www.rfc-editor.org/rfc/rfc2131.html" }
  - { title: "RFC 2308: DNS negative caching", url: "https://www.rfc-editor.org/rfc/rfc2308.html" }
---

A user in one building cannot open an application on a server in another. You checked the client's own settings in Chapter 30 and they are correct, so the fault is somewhere along the path: a switch port in the wrong VLAN, an interface that is down or taking errors, a router with no route back, or a service giving the wrong answer. You cannot watch a packet being dropped. You can only run tests and read tables, and each tool shows one small part of the path.

This chapter is about choosing the tool that answers the question in front of you and reading its output correctly. You will use ping and traceroute, interface status and error counters, the MAC and ARP tables, syslog messages and packet captures, building on the switching, routing and logging chapters. By the end you will be able to take a vague report, narrow it to one device and one cause, fix it, and prove the fix from the client that complained.

## Define the problem and preserve evidence

:::facts
- A successful ping proves ICMP reachability between those two addresses, not that an application works.
- IOS ping prints `!` for a reply, `.` for a timeout and `U` for an ICMP destination unreachable from a router.
- A ping from a router uses the router's own source address, so it tests a different return path from a client's traffic.
- A traceroute `*` means no reply came back for that probe; a router that does not answer ICMP still forwards traffic.
- Save counters, configuration, logs and timestamps before you clear or change anything.
:::

**Troubleshooting** is the process of testing explanations against evidence until you can restore and verify the intended service. Start by defining the symptom precisely. “The network is down” might mean one name fails, one application port is closed, a client has no address, or an entire building has lost power. Ask which users, addresses, protocols, and times are affected, what still works, and what changed. An observed change is a useful lead, not proof of responsibility.

Write down a baseline and a **hypothesis**: a proposed cause that a test could support or disprove. For example, “PC-A is in the wrong access VLAN” predicts that its learned MAC will appear in an unexpected VLAN and that the gateway will not receive its local broadcasts. “R2 lacks a return route” predicts different results when R1 uses its transit address versus its LAN address as the source.

Use a repeatable sequence: define the problem, gather evidence, choose a hypothesis, make a focused test, apply a justified correction, verify service, and document the outcome. Make one change at a time: if you change an address, a route, and a VLAN together, a successful retest will not tell you which was wrong.

Save the evidence before you change anything: the device, the command, its output and the time. A reload erases the counters and the log buffer, and with them the record of what went wrong.

## Choose the next test

You rarely have time to check every layer on every device, so pick a starting point that rules out the most with one test. A **bottom-up** approach starts with power, media, and interface state. **Top-down** starts with the application. **Divide-and-conquer** chooses a useful middle test, such as an IP-address ping, and uses the result to narrow the next investigation. **Follow-the-path** checks forwarding and return delivery across the actual topology. Comparing an affected host with a working peer is useful when their intended policies match.

| Evidence wanted | Useful check | What it does not establish |
|---|---|---|
| Client configuration | Windows `ipconfig /all`; the appropriate macOS/Linux address and route displays | Whether an assigned gateway is reachable |
| Physical and link state | `show ip interface brief`, `show interfaces`, switch `show interfaces status` | Correct VLAN, subnet, or application policy |
| Layer 2 membership | VLAN, trunk, STP, and MAC-table displays | Correct host IP configuration |
| Forwarding decision | Route lookup for the destination, then the return destination | Whether every forwarding policy permits the flow |
| Application dependency | Exact-name DNS query, then the intended service test | Health of unrelated names or services |

A useful test answers a specific question. If an IP ping works but a browser fails, inspect the name, returned address, transport connection, and service. If a gateway ping fails, also check whether that gateway permits ICMP: a router can forward client traffic while declining to answer its own echo requests. Keep packet forwarding and responses generated by the device separate.

```diagram
{"type":"sequence","title":"Request and reply need separate paths","caption":"These are logical endpoints; each direction must have usable forwarding and permitted traffic.","actors":["PC-A 10.0.10.50","R1","R2","SRV 10.0.20.10"],"steps":[{"from":0,"to":1,"label":"Request to remote server","accent":true},{"from":1,"to":2,"label":"Route toward 10.0.20.0/24"},{"from":2,"to":3,"label":"Deliver on server LAN"},{"from":3,"to":2,"label":"Reply to 10.0.10.50","accent":true},{"from":2,"to":1,"label":"Need route toward 10.0.10.0/24"},{"from":1,"to":0,"label":"Deliver reply to client"}]}
```

The examples in the rest of the chapter use this path: PC-A `10.0.10.50` behind R1, server SRV `10.0.20.10` behind R2, and the R1–R2 transit link `10.0.99.0/30`. The tools follow in the order you usually reach for them: ping, traceroute, interface and table displays, logs, then captures.

## Ping and extended ping

Ping answers one question: can an ICMP echo request reach this address, and can the reply get back? In IPv4 the echo request is ICMP type **8** and the echo reply is type **0**. IOS `ping` sends **five 100-byte packets** by default and waits **two seconds** for each reply. Windows `ping` sends four requests with 32 bytes of data. The two sizes are counted differently: the IOS figure is the whole IP packet, while the Windows figure is only the ICMP data, before the 8-byte ICMP header and 20-byte IP header are added.

Typical output:

```output R1# ping 10.0.20.10
Sending 5, 100-byte ICMP Echos to 10.0.20.10, timeout is 2 seconds:
.!!!!  ← one reply was not received within its wait; four were
Success rate is 80 percent (4/5)
```

IOS prints one character per probe: `!` for a reply, `.` for no reply within the timeout, and `U` for an ICMP destination unreachable message sent back by a router. A single period at the start, as here, is common: the first packet was dropped while a device on the path used ARP to learn a next-hop MAC address. Run the ping again. `!!!!!` confirms it was ARP; loss on the second run is a real problem. A `U` means some router could not forward the packet, usually because it has no route to the destination or a filter forbids it. The ICMP code inside the message says which.

Read the five characters as one pattern. Each common pattern has a usual cause:

| Pattern | Usual cause | Next step |
|---|---|---|
| `!!!!!` | Requests and replies both got through | Test the application; ping proves only ICMP |
| `.!!!!` | The first packet was dropped while a device used ARP | Repeat once and expect `!!!!!` |
| `.....` | Nothing came back: a missing return route, a filter that drops silently, or a destination that is off or does not answer echo | Use a sourced ping, then traceroute, to find the last router that answers |
| `U.U.U` | A router on the path has no route to the destination, or a filter rejected the packet, and it said so | Read that router's routing table for the destination |
| Scattered periods, such as `!!.!!` | Intermittent loss on the path | Compare interface error and drop counters hop by hop |

`U.U.U` alternates because a router limits how often it sends unreachable messages, by default one every 500 milliseconds. The probe after each `U` arrives inside that interval and gets no message, so it times out. The pattern means the same as five `U` characters.

**Extended ping** lets you choose a source address owned by the router. Suppose R1's transit address is `10.0.99.1`, its client LAN address is `10.0.10.1`, and the remote server is `10.0.20.10`. The ordinary IOS test normally uses the outgoing interface address. A sourced test makes the reply destination different:

```ios
R1# ping 10.0.20.10 source 10.0.99.1
R1# ping 10.0.20.10 source 10.0.10.1
```

Both pings take the same forward path. What differs is where the reply has to go. The server answers the first ping to 10.0.99.1, on a subnet R2 is directly connected to. It answers the second to 10.0.10.1, which R2 can reach only with a route to 10.0.10.0/24. If the first works and the second fails, check R2's route back to the client LAN. This is how a router can ping a server that its own clients cannot reach. A sourced ping still starts at the router and skips the PC's switch port, so finish with a test from the PC.

If an image lacks the one-line form, enter `ping` alone at privileged EXEC, answer `y` to “Extended commands” and type the source address when asked. Accept the defaults for the other prompts.

Ping also finds **MTU** problems, where small packets get through and large ones do not. The **MTU** (maximum transmission unit) is the largest IP packet a link carries, 1500 bytes on Ethernet. Set the **DF** (Don't Fragment) bit so that no router may split the packet, then vary the size. A router whose next link is too small drops the packet and returns ICMP destination unreachable, type 3 code 4, *fragmentation needed*; IOS shows it as `M`. On IOS, `ping 10.0.20.10 size 1500 df-bit` sends 1500-byte IP packets. On Windows, `ping -f -l 1472 10.0.20.10` sends 1472 bytes of data, which the 8-byte ICMP header and 20-byte IP header bring to 1500. If 1500 fails and 1400 works, a link on the path has a smaller MTU, often a tunnel.

**Try it.** R1 pings server `10.0.20.10`. Say what each result means and what you would do next. (a) `.!!!!`, and `!!!!!` when repeated. (b) `U.U.U`. (c) `!!!!!` when sourced from `10.0.99.1`, and `.....` when sourced from `10.0.10.1`. (d) `!!!!!` from PC-A itself, yet the server's web page does not open. (e) `ping 10.0.20.10 size 1500 df-bit` fails and size 1400 succeeds.

:::solution
(a) Nothing is wrong. The first probe was lost while a device on the path used ARP.

(b) A router on the path answered "destination unreachable": it has no route, or a filter rejected the packet and said so. Read the routing table on the routers toward the server.

(c) The forward path works, because both pings use it. The replies to `10.0.10.1` are lost, so R2 has no route back to `10.0.10.0/24`.

(d) The IP path is proved in both directions. Move up: the name the browser used, the TCP port and the web service itself.

(e) A link on the path has an MTU below 1500 bytes, often a tunnel. Small packets pass and full-size ones do not.
:::

## Interpret traceroute

Ping tells you whether the far end answers; traceroute tells you which routers are on the way. It sends probes with **TTL** 1, then 2, then 3, and so on. Each router subtracts one from the TTL, and the router that brings it to zero discards the packet and returns ICMP **time exceeded**, type **11**, code **0**, which reveals that router's address. Conventional IOS traceroute uses UDP probes toward high destination ports beginning at **33434**; reaching a closed destination port normally yields ICMP destination unreachable, type **3**, code **3**. Windows `tracert` uses ICMP echo requests and stops when the destination sends an echo reply. Linux `traceroute` uses UDP by default, like IOS.

Each line shows the address the router replied from, which is usually the interface that received the probe, and three round-trip times, one per probe. A round-trip time includes the reply's journey back, so a slow hop can be slow on the return path.

```output Trace toward 203.0.113.10
1  10.0.99.2      1 ms  1 ms  2 ms
2  * * *  ← no usable replies for these probes
3  203.0.113.10   4 ms  4 ms  5 ms  ← later probes received destination replies
```

The stars at hop 2 do not mean a broken link, because hop 3 answered. That router forwards packets but does not send ICMP replies, or limits how many it sends. If every hop after a certain point is silent, the fault lies at or beyond the last router that answered, on either the forward or the return path.

On IOS the same test prints one line per hop, with three probes on each:

```output R1# traceroute 10.0.20.10
Type escape sequence to abort.
Tracing the route to 10.0.20.10
  1 10.0.99.2 1 msec 0 msec 1 msec  ← R2 answered all three probes
  2 10.0.20.10 1 msec 1 msec 0 msec  ← the destination answered, so the trace is complete
```

A trace that cannot reach its destination does not stop by itself. It carries on to its limit of **30 hops** and prints `* * *` for each one. IOS waits three seconds for every probe, so a dead trace takes several minutes. Stop it with the escape sequence that the first line of the output refers to, **Ctrl+Shift+6**. The same keys stop a ping. On Windows, Ctrl+C stops `tracert`.

In place of a time, IOS prints a code when a router answers a probe with an ICMP unreachable message. `!H` (host unreachable) and `!N` (network unreachable) mean the router that answered has no route onward. `!A` (administratively prohibited) means a filter on that router, usually an ACL, rejected the probe. In each case the address at the start of the line is the router to examine.

Like ping, a traceroute started on a router tests the path from the router's own address, not from the client's. When the complaint comes from a client, run `tracert` on that client as well.

:::trap A received TTL is not a hop count
A ping reply showing TTL 126 means two routers only if the sender started at 128. Windows starts at 128, Linux at 64 and IOS at 255, so you need to know the sender's operating system before you count hops, and the count describes the reply's path, not the request's.
:::

**Try it.** (a) A trace shows hop 1, then `* * *` at hop 2, then the destination at hop 3. Is hop 2 broken? (b) A trace shows hop 1 and then `* * *` on every line. Where is the fault, and when does the trace stop? (c) One hop prints `!A` in place of a time. What happened there? (d) A ping reply from a Linux server arrives with TTL 61. How many routers did the reply cross?

:::solution
(a) No. Hop 3 answered, so hop 2 forwarded the probes. That router does not send ICMP time exceeded, or limits how often it does.

(b) At the hop 1 router or beyond it, on the forward or the return path; the trace alone cannot say which. It runs on to 30 hops unless you stop it with Ctrl+Shift+6 on IOS or Ctrl+C on Windows.

(c) A filter on that router, usually an ACL, rejected the probe and reported it as administratively prohibited.

(d) Three. Linux starts at 64, and `64 − 61 = 3`. That describes the reply's path only.
:::

## Interfaces, counters, MAC and ARP tables

Start with the two status words that `show ip interface brief` and `show interfaces` print for every interface. The first is the line status (Layer 1) and the second is the line protocol (Layer 2).

| Status / protocol | Meaning | Check |
|---|---|---|
| administratively down / down | `shutdown` is configured on this interface | Enter `no shutdown` |
| down / down | No signal from the other end | Cable, peer powered off or shut down, speed mismatch |
| up / down | Signal present, Layer 2 not working | Rare on Ethernet; encapsulation mismatch on serial links |
| up / up | The link works | Counters, VLAN, addressing |

On a switch, `show interfaces status` adds two more states. `err-disabled` means a protection feature such as port security shut the port; find and fix the cause before you re-enable it. `inactive` means the port's access VLAN does not exist on the switch.

An interface that is up/up can still lose traffic, and the counters in `show interfaces` show how. Counters accumulate from the last reboot or `clear counters`, so read them twice and compare. If CRC goes from 120 to 145 in one minute, **25 new errors** occurred; a total of 145 that has not moved in months is history. [Chapter 03](#/chapter/cabling-and-interfaces?section=reading-the-output) reads the whole `show interfaces` display line by line.

**CRC** errors count received frames whose checksum failed because the frame was damaged on the way: a bad cable or connector, interference, or a duplex mismatch. **Collisions** are normal on a half-duplex link. **Late collisions**, detected after the first 64 bytes of a frame, should not happen on a healthy link and are the classic sign of a duplex mismatch. **Runts** are frames shorter than the 64-byte Ethernet minimum, often the pieces left by collisions; **giants** are longer than the interface accepts. **Output drops** count packets discarded because the output queue was full, which points to congestion, not to a cable.

A **duplex mismatch** usually arises when one end is hard-set to full duplex with autonegotiation off and the other end is left on auto. The auto end can sense the speed but receives no duplex information, so at 10 or 100 Mb/s it falls back to half duplex. The link stays up/up and performs badly: the half-duplex end counts collisions and late collisions, and the full-duplex end counts CRC errors and runts. A **speed mismatch** usually takes the link down/down instead. Fix either by configuring both ends the same way: both auto, or both the same fixed `speed` and `duplex`. Then check that the counters have stopped rising.

The **MAC address table** on a switch maps a MAC address and VLAN to the port where the switch saw that address as a source. The **ARP table** on a router or host maps an IPv4 address to a MAC address. Use them together to find where a host is attached: read its MAC address from the router's `show arp`, then look that address up in `show mac address-table` on the switch. An entry in the wrong VLAN or on an unexpected port is your finding. Dynamic MAC entries age out after 300 seconds without traffic by default, so a missing entry may only mean the host has been quiet; ping it and look again. An ARP entry shown as `Incomplete` means the router sent a request and has had no reply.

**Try it.** Name the likely cause and the next step. (a) Gi0/1 is `administratively down/down`. (b) Gi0/1 is `down/down`. (c) Gi0/1 is `up/up`, its CRC count rose from 120 to 145 in one minute, and the switch at the other end counts late collisions. (d) A switch port is `err-disabled`. (e) You know only that a misbehaving host has the address `10.0.10.50`. Which two commands find its switch port?

:::solution
(a) `shutdown` is configured. Enter `no shutdown`.

(b) No signal from the other end: the cable, a peer that is off or shut down, or a speed mismatch.

(c) A duplex mismatch. This end runs full duplex and receives damaged frames; the other end fell back to half duplex and sees late collisions. Set both ends to autonegotiate, or both to the same fixed values.

(d) A protection feature such as port security shut the port. Find and remove the cause first, then re-enable the port.

(e) `show arp` on the router gives the MAC address for `10.0.10.50`, and `show mac address-table` on the switch gives the port where that address was learned.
:::

## Logs and device operations

Counters tell you what is happening now; logs tell you when something changed. `show logging` shows where the device sends log messages, the severity threshold for each destination, and the messages held in its buffer. To find one kind of event, filter the output: `show logging | include LINK` prints only the lines containing `LINK`. Each message has the form `%FACILITY-SEVERITY-MNEMONIC: text`. Lower severity numbers are more severe: **0 emergency, 1 alert, 2 critical, 3 error, 4 warning, 5 notification, 6 informational, 7 debugging**. A threshold includes its own level and every more severe one, so `warnings` selects levels 0–4.

```output Log lines after a link failure
Sep 20 10:15:01: %LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down  ← link event, severity 3
Sep 20 10:15:02: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to down  ← separate severity-5 event
```

These two messages arrive as a pair when a link drops: the interface went down (severity 3), then its line protocol (severity 5). They tell you when, not why, so check both ends of the link. A `*` before a timestamp means the device's clock is not synchronized, so do not compare its times with another device's. `show version` adds the uptime and the reason for the last reload, which tells you whether the device restarted during the outage.

`logging buffered 16384 informational` keeps messages of severity 0–6 in a 16,384-byte memory buffer. Log messages appear on the console by default but not in an SSH or Telnet session; `terminal monitor` turns them on for your session. `debug` output is severity 7 and can overload a busy router, so debug one thing at a time and stop with `undebug all`.

## Reading packet captures

A **packet capture** records the packets that passed one point in the network, so it shows what was actually sent rather than what should have been. Note where you captured and with what filter, because a capture sees only the traffic at that point. On real equipment you capture from a switch port mirrored with SPAN or with the router's own capture feature; in Packet Tracer, Simulation mode shows each packet the same way.

Read a capture by pairing each request with its reply, and look for the first request that has none:

- **ARP:** a host sending to another subnet asks for its gateway's MAC address. If it asks for the remote server's address instead, its mask is wrong.
- **DHCP:** the exchange is Discover, Offer, Request, Acknowledge. A Discover with no Offer points at the server, its pool or the relay (`ip helper-address`).
- **DNS:** a response with NXDOMAIN means the name does not exist; SERVFAIL means the server could not complete the lookup; a query with no response at all means the client is asking an unreachable or wrong server.

For TCP, the handshake tells you how far the connection got. SYN, SYN-ACK, ACK means the connection opened and the server is listening on that port; if the application still fails, the problem is in the application. A SYN answered by **RST** means the server, or a firewall acting for it, refused the port: the path works and nothing is listening, or a filter rejects it. A SYN repeated with no answer at all means the SYN or its reply is being dropped, so check routing in both directions and any ACL.

Wireshark marks *retransmission* and *duplicate ACK* when segments go missing. That points at packet loss on the path, so compare with the interface error and drop counters.

**Try it.** A capture on PC-A's port shows each of these. Say what it tells you. (a) PC-A sends ARP requests for `10.0.20.10`, the remote server, and never for its gateway. (b) A DHCP Discover is repeated and no Offer follows. (c) A DNS response carries NXDOMAIN. (d) A TCP SYN to port 443 is answered at once by RST. (e) A TCP SYN to port 443 is repeated three times with no answer.

:::solution
(a) PC-A believes the server is on its own subnet, so its mask is wrong. A correct host would ask for the gateway's MAC address.

(b) The request reaches nothing that can answer: check the DHCP server, its pool, and the relay (`ip helper-address`) on the gateway.

(c) The DNS server answered, and the name does not exist. Check the spelling and the domain before blaming the network.

(d) The path works in both directions. Nothing is listening on that port, or a firewall refused it.

(e) The SYN or its reply is being dropped silently. Check routing in both directions, then any ACL on the path.
:::

## Work through a complete diagnosis

PC-A can ping its gateway `10.0.10.1` but cannot reach server `10.0.20.10`. On R1, the ping sourced from the transit address `10.0.99.1` succeeds and the ping sourced from `10.0.10.1` fails. The forward path is the same for both, so the difference is the reply: look at how R2 reaches `10.0.10.0/24`.

A trace from PC-A shows the same fault from the client's side, with less detail:

```output Windows: tracert 10.0.20.10
  1  <1 ms  <1 ms  <1 ms  10.0.10.1  ← R1 answers
  2    *      *      *    Request timed out.  ← nothing from R2
  3    *      *      *    Request timed out.  ← nothing beyond it
```

Hop 1 proves the client LAN and the gateway. Once the pattern is clear, stop the trace with Ctrl+C. The last router that answered is R1, so the fault is at R1 or beyond it. The trace cannot say whether the probes or their replies are being lost. The two sourced pings can, which is why they come first on a router.

`show ip route 10.0.10.50` on R2 answers `% Subnet not in table`. R2 has only its connected `10.0.99.0/30` and `10.0.20.0/24` routes and no default route. It can answer R1's transit address because that subnet is connected, but it has nowhere to send replies to the client LAN. Add the missing route on R2:

```ios
R2# configure terminal
R2(config)# ip route 10.0.10.0 255.255.255.0 10.0.99.1
R2(config)# end
R2# show ip route 10.0.10.50
```

Repeat the sourced ping, then test from PC-A by address, by name and with the application itself. If the name now resolves to the wrong address, that is a second fault to fix separately. Record the missing route, the evidence, the command and the client test, then save the configuration.

### A second diagnosis: the fault is at Layer 2

On another day, PC-A cannot ping even its own gateway, `10.0.10.1`. Its address, mask and gateway are correct and its link light is on. A failed gateway ping over a working link puts the fault between PC-A and R1's LAN interface, so the tests move to SW1.

Start with the hypothesis that is cheapest to test: PC-A and R1 are not in the same VLAN. It predicts that SW1 learns their two MAC addresses in different VLANs. Ping from PC-A first, so that the switch has a fresh frame to learn from, then read the table:

```output SW1# show mac address-table
          Mac Address Table
-------------------------------------------
Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  10    0001.c7aa.1001    DYNAMIC     Fa0/24  ← R1's LAN interface, in VLAN 10
  20    000c.cf2d.4edd    DYNAMIC     Fa0/1  ← PC-A, learned in VLAN 20
```

The prediction holds. A switch forwards a frame only to ports in the VLAN the frame arrived in, so PC-A's ARP request for its gateway never reaches Fa0/24. `show interfaces status` confirms it from the configuration side: Fa0/1 is `connected` with `20` in the Vlan column, where the design says 10.

Do not rely on R1's ARP table here. `show arp` can still list `10.0.10.50` with PC-A's MAC address, because IOS keeps an ARP entry for four hours by default and this one was learned before the port was moved. An old entry shows that the two devices once talked, not that they can talk now.

Correct the port, then verify in the same order as before:

```ios
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport access vlan 10
SW1(config-if)# end
SW1# show mac address-table
```

PC-A's address now appears in VLAN 10 beside R1's. Ping the gateway from PC-A, then the server, then open the application. Both diagnoses followed the same steps: narrow the symptom to one segment, state a hypothesis that predicts a table entry, make one change, and test from the client.

The exam tests these tools one at a time rather than as a full diagnosis: reading ping and traceroute symbols, interface states and counters, and syslog severities. The list below collects what you must know exactly.

**Try it.** (a) In the first diagnosis, R1's ping from `10.0.99.1` succeeds and its ping from `10.0.10.1` fails. Both take the same forward path. What does the difference tell you? (b) The trace from PC-A shows no answer after hop 1. Does it show whether the probes or their replies are being lost? (c) R2 answers a ping from `10.0.99.1` but cannot reply to `10.0.10.50`. Why? (d) After the route is added on R2, which tests do you run, and in which order? (e) In the second diagnosis, which hypothesis is tested first, and what does it predict in `show mac address-table`? (f) Why ping from PC-A before you read the MAC address table? (g) R1's `show arp` still lists `10.0.10.50` with PC-A's MAC address. Does that prove that the two can talk now? (h) Which four steps did both diagnoses share?

:::solution
(a) The fault is on the return path. R2 can reach the transit subnet but not `10.0.10.0/24`.

(b) No. It shows only that R1 is the last router that answered, so the fault is at R1 or beyond it. The two sourced pings separate the forward path from the return path.

(c) `10.0.99.0/30` is connected to R2. R2 has no route to `10.0.10.0/24` and no default route, so it has nowhere to send the reply.

(d) Repeat the sourced ping on R1. Then test from PC-A by address, by name and with the application itself.

(e) That PC-A and R1 are not in the same VLAN. It predicts that SW1 learns their two MAC addresses in different VLANs.

(f) So that the switch has a fresh frame from PC-A to learn from.

(g) No. IOS keeps an ARP entry for four hours by default, and this one was learned before the port was moved. It shows that the two devices once talked.

(h) Narrow the symptom to one segment, state a hypothesis that predicts a table entry, make one change, and test from the client.
:::

## Exam focus

- IOS ping symbols: `!` reply, `.` timeout, `U` destination unreachable. Defaults: five 100-byte packets, two-second timeout.
- `U.U.U` means a router answered with destination unreachable. The periods come from the limit on how often it sends that message.
- Traceroute raises the TTL one hop at a time and routers answer with ICMP time exceeded. IOS probes with UDP; Windows `tracert` probes with ICMP echo. A row of `* * *` followed by later replies is not a break.
- A trace that cannot finish runs to 30 hops; stop a ping or traceroute on IOS with Ctrl+Shift+6. `!H` and `!N` mean the router that answered has no route onward, and `!A` means a filter there rejected the probe.
- When a router can ping a server but its clients cannot, use `ping … source` and check the return route.
- Interface status pairs: administratively down/down, down/down, up/down, up/up. Switch ports add `err-disabled` and `inactive`.
- Duplex mismatch: link up, late collisions on the half-duplex end, CRC errors and runts on the full-duplex end. Speed mismatch: link down.
- Syslog severities 0–7 by name and number; a threshold includes that level and all more severe ones.
- A ping that works proves ICMP reachability only. After any fix, retest the original application from the affected client.
