---
id: network-models
number: 1
title: Network models
subtitle: Use layers and addresses to follow one packet across a network.
part: foundations
domain: infra
minutes: { lesson: 75, lab: 45 }
summary: Name the OSI and TCP/IP layers and the data unit at each, explain encapsulation, and say what a MAC address, an IP address and a port each identify. Follow one ping from a PC through a switch and a router to another LAN, and say which addresses change at each hop.
sectionIds:
  "Where the layers live": where-the-layers-live-devices-and-commands
objectives:
  v1: ["1.1.a", "1.13.b", "1.13.d"]
  v2: ["2.4"]
prereqs: [start-here]
sources:
  - { title: "RFC 1122: Requirements for Internet Hosts, Communication Layers", url: "https://www.rfc-editor.org/rfc/rfc1122" }
  - { title: "RFC 826: An Ethernet Address Resolution Protocol", url: "https://www.rfc-editor.org/rfc/rfc826" }
  - { title: "RFC 791: Internet Protocol", url: "https://www.rfc-editor.org/rfc/rfc791" }
  - { title: "RFC 1812: Requirements for IP Version 4 Routers", url: "https://www.rfc-editor.org/rfc/rfc1812" }
  - { title: "Cisco: Understand the Ping and Traceroute Commands", url: "https://www.cisco.com/c/en/us/support/docs/ios-nx-os-software/ios-software-releases-121-mainline/12778-ping-traceroute.html" }
---

A user says the server is down. The cable could be unplugged, the PC could have the wrong gateway, or the server's application could have stopped: three different faults, one symptom. Network models divide communication into layers so that you can test one job at a time instead of guessing.

In Chapter 00 you pinged between two PCs on one switch. This chapter explains what happened inside that ping, then adds a router and follows one packet across two LANs. By the end you will be able to name the layers of both models and the data unit each one handles, say what a MAC address, an IP address and a port each identify, and say which addresses change as a router forwards a packet. This is a first map, not the full detail: Chapter 04 teaches IPv4 addressing and ARP, Chapter 07 Ethernet switching, Chapter 08 the IOS command line and Chapter 17 the routing table.

## Why we need a model

A **layer model** splits the job of communicating into smaller jobs stacked on top of each other. Each layer does one job and relies on the layer below it. An application produces the data. A transport protocol delivers it to the right program on the far computer. IP gets it across networks to that computer. A link technology such as Ethernet carries it across each single cable or radio link on the way.

A **protocol** is a set of rules that communicating systems follow. This chapter names a few before you study them: HTTP carries web requests and responses, DNS answers name lookups, and SSH provides a protected remote command line. Later chapters teach how each one works.

Layers let products from different vendors work together. An application does not need to know how Ethernet signals travel, and an Ethernet switch does not need to understand a web page to forward its frames. Real devices can work at several layers, so a layer number describes a job, not everything a device can do.

The models are also a troubleshooting map. Start from the symptom and pick a test that rules a layer in or out. If an interface reports no link, look at the cable and the port first. If a remote address answers a ping but its application does not respond, the lower layers carried that ping, so look next at the application.

## Seven layers, four layers, five PDUs

The **OSI reference model** has seven layers. Read this table from the top down to follow data toward the cable, or from the bottom up to follow received data toward an application.

| OSI layer | Main function | Useful example |
|---|---|---|
| 7 Application | Network services used by applications | HTTP, DNS, and SSH |
| 6 Presentation | Representation and transformation of data | Character encoding, compression, encryption functions |
| 5 Session | Establishing and managing a dialogue | Session establishment and coordination |
| 4 Transport | Communication between application endpoints | TCP and UDP; port numbers |
| 3 Network | Logical addressing and forwarding between networks | IPv4, IPv6, and routing |
| 2 Data link | Delivery across a local link | Ethernet frames and MAC addresses |
| 1 Physical | Transmission of signals | Copper electrical signals, optical signals, and radio |

The **TCP/IP model** groups these functions into four layers: **Application, Transport, Internet, and Link**. Its Application layer covers OSI Layers 5 to 7. Its Transport layer is OSI Layer 4, its Internet layer is OSI Layer 3, and its Link layer covers OSI Layers 1 and 2. Cisco material often calls the Link layer **Network Access**, and some texts split it in two to make a five-layer model.

The TCP/IP model describes the protocols that networks actually run. The OSI layer numbers are the vocabulary engineers speak, which is why a switch is called a Layer 2 device and a router a Layer 3 device.

### What each layer adds

Each layer adds a header that only the same layer on another device reads. TCP on PC-A writes information for TCP on the server; IP on PC-A writes information for IP on every router and on the server; Ethernet on PC-A writes information only for the device at the other end of its cable. This is **same-layer interaction**. Inside one device, each layer hands its result to the layer directly below or above it: **adjacent-layer interaction**.

| TCP/IP layer (OSI number) | What it adds | Key fields | Who reads it |
|---|---|---|---|
| Application (5–7) | The request or reply itself, such as a web page request | Depends on the application | The application on the far host |
| Transport (4) | A TCP header (20 bytes without options) or a UDP header (8 bytes) | Source and destination ports; TCP also adds sequence and acknowledgment numbers | The destination host only |
| Internet (3) | An IPv4 header (20 bytes without options) | Source and destination IP addresses, TTL (a hop counter, explained in the packet walk), protocol number (1 ICMP, 6 TCP, 17 UDP) | Every router on the path and the destination host |
| Link (2) | An Ethernet header (14 bytes) and a 4-byte trailer, the frame check sequence (FCS), used to detect corruption | Destination and source MAC addresses, EtherType (`0x0800` IPv4, `0x0806` ARP, `0x86DD` IPv6) | The devices on this one link |
| Physical (1) | No header: it turns the frame into signals | Ethernet sends a preamble before each frame so the receiver can lock on to the signal | The network interface at the other end of the cable |

Two fields deserve attention because they make de-encapsulation work. The **EtherType** in the Ethernet header tells the receiver what is inside the frame, and the **protocol number** in the IPv4 header tells it what is inside the packet. Without them, a receiver that removed a header would not know which protocol to hand the rest to.

### Where common protocols and devices sit

Most CCNA protocols are applications that ride on TCP or UDP. The port number is how the receiving host finds the right one; Chapter 06 explains TCP, UDP and ports in full.

| Protocol | What it does | Layer | Transport and port |
|---|---|---|---|
| HTTP / HTTPS | Web pages (HTTPS is encrypted) | Application | TCP 80 / TCP 443 |
| SSH / Telnet | Remote command line (only SSH is encrypted) | Application | TCP 22 / TCP 23 |
| FTP / TFTP | File transfer | Application | TCP 20 and 21 / UDP 69 |
| DNS | Names to IP addresses | Application | UDP 53 (TCP 53 for large replies) |
| DHCP | Hands out IP addresses | Application | UDP 67 server, UDP 68 client |
| SNMP, NTP, Syslog | Monitoring, time, logging | Application | UDP 161, UDP 123, UDP 514 |
| TCP, UDP | Delivery to the right application | Transport | Not applicable |
| IPv4, IPv6, ICMP | Addressing, forwarding, control messages | Internet | ICMP is IP protocol 1; no ports |
| Ethernet, Wi-Fi (802.11) | Delivery across one link | Link | Not applicable |

**ARP** sits between the layers: it serves IP, but it travels directly inside an Ethernet frame (EtherType `0x0806`) with no IP header, so it never crosses a router. Most texts, and the exam, file it under Layer 2.

Devices are described by the highest layer they read to make their forwarding decision. A **hub** (Layer 1) repeats bits out of every port and reads nothing. A **switch** (Layer 2) reads MAC addresses. A **router** (Layer 3) reads IP addresses. A **firewall**, a device that permits or denies traffic by policy, reads up to ports and often application data, so it works at Layers 3 to 7. Chapter 02 describes each device and where it goes in a network.

A **bit** is a 0 or 1; a **byte**, also called an **octet**, is eight bits. An IPv4 address such as `192.168.10.10` writes four octets as decimal numbers. An Ethernet **MAC (Media Access Control) address** is six bytes, usually written in hexadecimal (digits `0–9` and letters `a–f`): `00:60:2f:3e:1b:22` and `0060.2f3e.1b22` are the same address. In this chapter you only need to match addresses; Chapter 04 teaches binary.

:::facts
- **PDU** means protocol data unit: the unit of data handled at a particular layer.
- The names are **data** at the upper layers, a TCP **segment** or UDP **datagram** at Layer 4, an IP **packet** at Layer 3, and an Ethernet **frame** at Layer 2.
- At Layer 1 the unit is **bits**, sent as electrical, optical or radio signals.
- Ethernet MAC addresses are 48 bits; IPv4 addresses are 32 bits; IPv6 addresses are 128 bits.
- TCP and UDP use 16-bit port numbers. A port identifies an application on a host; it is not a physical socket on a switch.
:::

**ICMP** carries IP control and test messages. Ping sends an ICMP Echo Request and gets back an Echo Reply. ICMP rides directly inside IP, with no TCP or UDP header, so ping uses no port numbers.

**Try it.** (a) Name the PDU at Layer 4 when TCP is used, at Layer 3 and at Layer 2. (b) Which OSI layers does the TCP/IP Application layer cover? Which does the Link layer cover? (c) Which address does a switch read to forward, and which does a router read? What does a hub read? (d) A frame arrives with EtherType `0x0806`. What is inside it? A packet arrives with protocol number 17. What is inside that? (e) How many bits long are a MAC address, an IPv4 address, an IPv6 address and a port number? (f) Why does an ARP message never cross a router?

:::solution
(a) Segment, packet and frame.

(b) Application covers OSI Layers 5 to 7. Link covers Layers 1 and 2.

(c) A switch reads the destination MAC address, and a router reads the destination IP address. A hub reads nothing and repeats the bits out of every port.

(d) An ARP message. A UDP datagram.

(e) 48, 32, 128 and 16 bits.

(f) It travels directly inside an Ethernet frame and has no IP header. A router forwards IP packets, so there is nothing in it to route.
:::

## Encapsulation and de-encapsulation

**Encapsulation** means each layer wraps the data from the layer above with its own header as the data moves down toward the cable. For a web request using TCP over IPv4 over Ethernet, the host puts the request in a TCP segment, puts the segment in an IPv4 packet, and puts the packet in an Ethernet frame. The frame goes onto the wire as bits. **De-encapsulation** is the reverse at the receiver: each layer reads and removes its own header and passes the rest up, until the application gets the data.

| Header information | What it identifies |
|---|---|
| TCP source and destination ports | The application on each host, such as a web server on port 443 |
| IPv4 source and destination addresses | The sending host and the final destination host, across any number of networks |
| Ethernet source and destination MAC addresses | The sender and the receiver on the current link only |
| Ethernet frame check sequence (FCS) | Nothing: it is a trailer that lets the receiver detect a corrupted frame |

So the three kinds of address answer three questions. A **MAC address** says which interface on this local link. An **IP address** says which host, anywhere across the networks. A **port** says which application on that host. Every header adds bytes that are not user data; Chapter 07 covers the Ethernet frame fields and size limits.

Notice that the table lists two destination addresses. The IP destination names the final host and stays the same for the whole journey. The MAC destination names only the next device on the current link, so each link on the path gets a fresh frame. That is how one IP packet can cross Ethernet, Wi-Fi and a provider's line on the same trip.

### One web request, wrapped and unwrapped

Here is encapsulation with real values. PC-A (192.168.10.10) asks the web server Server-B (192.168.20.20) for its home page over HTTP, which uses TCP port 80. Server-B is on another LAN behind a router, R1; the next two sections explain why that matters and what the router does. Assume the browser already knows the server's IP address (Chapter 25 shows how DNS finds it from a name), and that TCP has already opened its connection with a three-way handshake (Chapter 06). The handshake segments take the same path with the same kinds of headers, only without HTTP data.

1. **Application.** The browser writes the request text, beginning `GET / HTTP/1.1`. This is the data.
2. **Transport.** TCP adds its header. The destination port is **80**, so Server-B will hand the data to its web server. The source port is a temporary number PC-A picks, such as **49200**, so that the reply returns to this browser and not to another program. TCP also numbers the bytes so the server can acknowledge them and PC-A can resend anything lost. The result is a **segment**.
3. **Internet.** IPv4 adds its header: source **192.168.10.10**, destination **192.168.20.20**, TTL **128**, protocol **6** (TCP). The result is a **packet**.
4. **Link.** Ethernet adds its header and trailer. The destination MAC is the router's, because the server is on another LAN; the source MAC is PC-A's; the EtherType is `0x0800` (IPv4). The FCS is calculated over everything from the destination MAC to the end of the data. The result is a **frame**.
5. **Physical.** The network card sends the frame as **bits**.

```text
+-----------------+-----------------+------------------+---------------+-----+
| Ethernet header | IPv4 header     | TCP header       | HTTP data     | FCS |
| 14 bytes        | 20 bytes        | 20 bytes         | GET / ...     | 4 B |
| MACs, 0x0800    | IPs, TTL, 6     | 49200 -> 80      |               |     |
+-----------------+-----------------+------------------+---------------+-----+
|<--------------------------- frame (Layer 2) ------------------------------>|
                  |<------------------- packet (Layer 3) ------------->|
                                    |<------- segment (Layer 4) ------>|
```

At Server-B, de-encapsulation runs upward and every step is a check. The network card recalculates the FCS and drops the frame if it does not match. The destination MAC is its own, and EtherType `0x0800` says the content is IPv4. The destination IP is its own, and protocol 6 says the content is TCP. Destination port 80 belongs to the web server, which receives `GET / HTTP/1.1`. The reply reverses every pair: source port 80, destination port 49200, source IP 192.168.20.20, destination IP 192.168.10.10.

**Try it.** (a) The HTTP request is 300 bytes of data. With the header sizes above and no options, how large is the segment, the packet and the frame? (b) Which field tells Server-B that the frame holds IPv4? That the packet holds TCP? That the data is for the web server? (c) Why does PC-A choose a source port such as 49200? (d) In PC-A's frame the destination MAC address is R1's and the destination IP address is Server-B's. Why are they different devices? (e) The network card's FCS calculation does not match the trailer. What happens to the frame?

:::solution
(a) Segment `300 + 20 = 320` bytes. Packet `320 + 20 = 340` bytes. Frame `340 + 14 + 4 = 358` bytes, counting the header and the FCS.

(b) EtherType `0x0800`. Protocol number 6. Destination port 80.

(c) So that the reply comes back to this browser and not to another program on PC-A. The server answers to that port.

(d) The MAC address names the next device on this link, and Server-B is on another LAN, so the next device is the router. The IP address names the final host and stays the same for the whole journey.

(e) The card drops it. The frame was damaged on the way, and nothing above Ethernet sees it.
:::

## Local or remote: the host's first decision

Before a host sends a packet it asks one question: is the destination on my own network? An IP network, or **subnet**, is a range of addresses whose devices share a LAN and reach each other directly. A **router** connects subnets and forwards packets between them. If the destination is in the host's own subnet, the host sends straight to it. If not, the host sends the packet to its **default gateway**, the router interface on its LAN. The host answers the question with its subnet mask.

Take PC-A, **192.168.10.10/24**. The `/24` is another way of writing the mask **255.255.255.0**: the first three numbers name the subnet, so PC-A's subnet is every address that begins 192.168.10. A destination of **192.168.10.20** is local. A destination of **192.168.20.20** is not, so PC-A sends it to its gateway, **192.168.10.1**. Chapter 04 teaches the calculation for other masks.

| Destination | Next device on the link | MAC address PC-A needs |
|---|---|---|
| 192.168.10.20 (local) | The destination host itself | MAC of 192.168.10.20 |
| 192.168.20.20 (remote) | Gateway 192.168.10.1 | MAC of 192.168.10.1 |

An Ethernet frame needs a destination MAC address, and **ARP** (Address Resolution Protocol) finds it. The host broadcasts an ARP request to **ff:ff:ff:ff:ff:ff**, asking in effect "who has 192.168.10.1?", and the owner of that address sends back a unicast reply with its MAC. The host keeps the answer in its **ARP cache**, so it does not ask again for every packet. For a remote destination, the host asks for the gateway's MAC, but the packet still carries the final destination IP, 192.168.20.20.

**Worked example 1.** PC-A sends to 192.168.10.77. Compare the first three numbers: 192.168.10 matches PC-A's own 192.168.10, so the destination is local. PC-A ARPs for 192.168.10.77 and puts that host's MAC in the frame. R1 is not involved.

**Worked example 2.** PC-A sends to 192.168.100.10. The first three numbers are 192.168.100, not 192.168.10. One differing digit makes it a different subnet, so the destination is remote. PC-A puts the MAC of its gateway, 0001.9641.7a01, in the frame and leaves 192.168.100.10 as the IP destination. Whether R1 can reach 192.168.100.10 is R1's problem, decided by its routing table.

**Try it.** Server-B (192.168.20.20/24, gateway 192.168.20.1) replies to PC-A at 192.168.10.10. Is the destination local or remote to Server-B, and which IP and MAC destination does its frame carry? Use the address table in the next section.

:::solution
The destination is remote: 192.168.10 is not Server-B's 192.168.20. The frame's destination MAC is R1 Gi0/1, 0001.9641.7a02, the gateway on Server-B's LAN, and the packet's destination IP stays 192.168.10.10. Each host uses its own gateway on its own LAN.
:::

A **broadcast** reaches every device on one LAN, and that set of devices is a **broadcast domain**. Switches pass broadcasts on; routers do not. Each router interface starts a new broadcast domain, and an ARP request never leaves its LAN. When the router needs a MAC address on its other LAN, it sends its own ARP request there. Chapter 04 teaches ARP in full.

:::trap
The default gateway is used only for destinations outside the host's subnet. Two hosts in the same subnet talk directly, without the router. So a host with a missing or wrong gateway still reaches its local neighbors and fails only for remote networks.
:::

## The packet walk: PC-A to Server-B and back

Now follow one ping from PC-A to Server-B and back. R1 simply routes between its two LANs; nothing on the path filters or translates the traffic.

```diagram
{ "type": "topology", "title": "One routed IPv4 exchange",
  "caption": "The switches forward within their LANs. R1 routes between 192.168.10.0/24 and 192.168.20.0/24.",
  "nodes": [
    { "id": "PCA", "kind": "pc", "label": "PC-A", "sub": "192.168.10.10/24", "x": 1, "y": 3 },
    { "id": "SW1", "kind": "switch", "label": "SW1", "x": 3.5, "y": 3 },
    { "id": "R1", "kind": "router", "label": "R1", "sub": "Gi0/0: .10.1 · Gi0/1: .20.1", "x": 6, "y": 3, "highlight": true },
    { "id": "SW2", "kind": "switch", "label": "SW2", "x": 8.5, "y": 3 },
    { "id": "B", "kind": "server", "label": "Server-B", "sub": "192.168.20.20/24", "x": 11, "y": 3 }
  ],
  "links": [
    { "from": "PCA", "to": "SW1" },
    { "from": "SW1", "to": "R1", "toLabel": "Gi0/0" },
    { "from": "R1", "to": "SW2", "fromLabel": "Gi0/1" },
    { "from": "SW2", "to": "B" }
  ],
  "trace": { "flows": [
    { "path": ["PCA", "SW1", "R1", "SW2", "B"], "label": "ICMP Echo Request", "back": true,
      "tags": { "PCA": "Off subnet → gateway 192.168.10.1", "SW1": "Forwards by MAC · changes nothing", "R1": "New frame out Gi0/1 · TTL − 1", "SW2": "Forwards within LAN-B" },
      "backTags": { "B": "Reply via gateway 192.168.20.1", "R1": "Routes the reply toward LAN-A" } }
  ] } }
```

| Interface | IPv4 address | Example MAC address |
|---|---|---|
| PC-A | 192.168.10.10/24; gateway 192.168.10.1 | 0060.2f3e.1b22 |
| R1 Gi0/0 | 192.168.10.1/24 | 0001.9641.7a01 |
| R1 Gi0/1 | 192.168.20.1/24 | 0001.9641.7a02 |
| Server-B | 192.168.20.20/24; gateway 192.168.20.1 | 00d0.ba2c.5e01 |

**1. PC-A sends to its gateway.** The destination is outside PC-A's subnet, so PC-A uses ARP to learn the MAC of 192.168.10.1 if it does not already have it. It sends a frame with source MAC **0060.2f3e.1b22** and destination MAC **0001.9641.7a01**. Inside, the IPv4 addresses are **192.168.10.10 → 192.168.20.20**.

**2. SW1 forwards the frame.** A switch reads only the Ethernet header. It looks up the destination MAC in its **MAC address table**, a list of which MAC addresses it has seen on which port, and sends the frame out of the port toward R1. SW1 changes nothing: the MAC addresses, the IP packet and its TTL pass through untouched. Chapter 07 teaches how the switch builds that table.

**3. R1 routes the packet.** The frame is addressed to R1's own MAC, so R1 accepts it, removes the Ethernet header and reads the IP packet. It looks up the destination, 192.168.20.20, in its **routing table**, its list of known subnets and the interface that leads to each, and finds that 192.168.20.0/24 is on Gi0/1. Chapter 17 teaches the routing table. R1 then subtracts one from the packet's **TTL** (Time to Live) and updates the IPv4 header checksum. TTL is a hop counter: a router that would reduce it to zero discards the packet, so a misrouted packet cannot circulate forever.

**4. R1 builds a new frame.** R1 uses ARP on LAN-B to learn Server-B's MAC if needed. The new frame has source MAC **0001.9641.7a02** and destination MAC **00d0.ba2c.5e01**. The IPv4 addresses are still **192.168.10.10 → 192.168.20.20**.

**5. Server-B replies.** SW2 forwards the frame to Server-B, which de-encapsulates it and finds an ICMP Echo Request for itself. Its reply is a new packet from **192.168.20.20** to **192.168.10.10**. That destination is remote to Server-B, so the reply goes to Server-B's own gateway, **192.168.20.1**, and R1 routes it back to LAN-A. A ping succeeds only if this reply returns, so the far host needs a working gateway too.

Here is the request on each side of R1:

| Link | Ethernet source → destination | IPv4 source → destination | TTL |
|---|---|---|---|
| LAN-A (PC-A to R1) | 0060.2f3e.1b22 → 0001.9641.7a01 | 192.168.10.10 → 192.168.20.20 | 128 |
| LAN-B (R1 to Server-B) | 0001.9641.7a02 → 00d0.ba2c.5e01 | 192.168.10.10 → 192.168.20.20 | 127 |

The MAC addresses change at the router; the IP addresses do not; the TTL drops by one. Packet Tracer PCs start the TTL at 128, so in the lab PC-A sees `TTL=127` on replies from the far LAN: one router subtracted one. Other operating systems start at other values.

### The web request on the same path

The web request from the encapsulation section takes exactly this path. The only difference is what sits inside the IP packet: a TCP segment carrying HTTP instead of an ICMP Echo Request. Each device opens the frame only as far as its job needs. SW1 and SW2 check the FCS and read the destination MAC. R1 checks the FCS, removes the Ethernet header and trailer, reads the destination IP, reduces the TTL from 128 to 127 and builds a new frame from 0001.9641.7a02 to 00d0.ba2c.5e01. Neither switch nor router reads port 80 or the HTTP request; only Server-B opens the segment. Header by header:

| Header | Changed by a switch | Changed by a router | Why |
|---|---|---|---|
| Ethernet header and FCS | No | Replaced on every hop | MAC addresses mean something only on one link |
| IPv4 TTL and header checksum | No | TTL minus one; checksum recalculated | TTL stops loops; the checksum covers the TTL, so it must be redone |
| IPv4 source and destination | No | No | They name the two end hosts |
| TCP ports and HTTP data | No | No | Only the end hosts read them |

The exception you will meet later is NAT, which lets a router also rewrite IP addresses and ports (Chapter 26). Nothing on this path does that.

**Try it.** Follow Server-B's Echo Reply back to PC-A, using the address table above. (a) On LAN-B, which source and destination MAC addresses and IP addresses does the frame carry? (b) On LAN-A, which does it carry? (c) Server-B starts the TTL at 128. Which TTL does PC-A see? (d) What does SW2 change in the frame? (e) On another path, two routers sit between a PC and a server. How many different frames carry one packet, and which TTL arrives if it started at 128?

:::solution
(a) MAC `00d0.ba2c.5e01` → `0001.9641.7a02`, from Server-B to its gateway, R1 Gi0/1. IP `192.168.20.20` → `192.168.10.10`.

(b) MAC `0001.9641.7a01` → `0060.2f3e.1b22`, from R1 Gi0/0 to PC-A. The IP addresses are unchanged.

(c) 127. R1 subtracted one.

(d) Nothing. A switch forwards by the destination MAC address and leaves the frame as it is.

(e) Three frames, one for each link. The TTL arrives as 126, because each router subtracts one.
:::

## Where the layers live

The walk shows where each layer does its work.

| Device | Layers it uses to forward | Forwards by | What it changes |
|---|---|---|---|
| PC or server | All layers, 1 to 7 | It is an endpoint: it creates and receives the data | Builds and removes every header |
| Switch | Layers 1 and 2 | Destination MAC address | Nothing in the frame |
| Router | Layers 1 to 3 | Destination IP address | New frame for each link; TTL reduced by one |

Each forwarding decision uses a table, and later chapters teach each one. A switch's **MAC address table** maps MAC addresses to ports (Chapter 07). An **ARP cache** on a host or router maps local IP addresses to MAC addresses (Chapter 04). A router's **routing table** maps destination subnets to outgoing interfaces (Chapter 17). The lab's extension steps let you look at all three.

**Ping** tests the path there and back, because a reply must return. **Traceroute** lists the routers along a path by using TTL; Chapter 31 teaches it.

### Troubleshooting by layer

The layers give you an order of tests. Working bottom-up means proving the link before blaming the router, and the router before blaming the application. Here is how the opening complaint, "the server is down", splits on this chapter's topology:

| Symptom on PC-A | Layer to suspect | First check | Typical cause |
|---|---|---|---|
| No link light on PC-A's port | 1 | Cable seated, right cable type, switch port enabled | Unplugged or damaged cable |
| Link up, but PC-A cannot ping 192.168.10.1 | 2 or 3 | PC-A's IP address and mask; is R1 Gi0/0 up | Wrong address or mask, or a down router interface |
| PC-A pings 192.168.10.1 but not 192.168.20.20 | 3 | PC-A's default gateway; Server-B's default gateway | Missing gateway on either host, so one direction fails |
| PC-A pings 192.168.20.20 but the web page does not load | 4 to 7 | Is the web service running on Server-B, and listening on port 80 | Stopped application or a filter on TCP 80 |

The last row is the important one: a successful ping proves Layers 1 to 3 in both directions and says nothing about the application, because ICMP uses no port.

**Try it.** For each report on this chapter's topology, name the layer to suspect and the first check. (a) The port PC-A is plugged into has no link light. (b) PC-A pings `192.168.10.1` but not `192.168.20.20`. (c) PC-A pings `192.168.20.20`, and the web page still does not load. (d) PC-A pings another PC on its own LAN, but not `192.168.10.1`. Is PC-A's cable the problem? (e) Why test from the bottom layer upward?

:::solution
(a) Layer 1. Check that the cable is seated and of the right type, and that the switch port is enabled.

(b) Layer 3. Check the default gateway on PC-A and on Server-B. If either is missing, one direction fails.

(c) Layers 4 to 7. The ping proved Layers 1 to 3 both ways. Check that the web service is running on Server-B and listening on port 80.

(d) No. The local ping already proved PC-A's cable and port. Check whether R1 Gi0/0 is up and has the address `192.168.10.1`.

(e) Each layer relies on the one below it. Proving the link first, then the router, then the application means the first test that fails marks the fault.
:::

## Exam focus

- Name the seven OSI layers and the four TCP/IP layers, and map one onto the other.
- Use data, segment, datagram, packet, frame and bits for the right layer.
- Explain encapsulation and de-encapsulation.
- Say what a MAC address, an IP address and a port each identify.
- Name the layer at which a switch and a router forward, and what each changes.
- Place common protocols (HTTP, HTTPS, SSH, Telnet, DNS, DHCP, ICMP, ARP) at their layer, with their transport and port.
- For a web request crossing a switch and a router, say which headers each device reads, which it rewrites and which it never touches.
- For a local or remote destination, say which MAC address the frame needs and which IP address the packet keeps.

You are ready for Chapter 02 when you can follow one ping across a router and name the MAC and IP addresses on each link. The next chapter puts these devices into larger network designs.
