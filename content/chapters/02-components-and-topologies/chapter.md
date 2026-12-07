---
id: components-and-topologies
number: 2
title: "Components & topologies"
subtitle: Understand the equipment in a network and follow traffic through a small office, a campus, and a data center.
part: foundations
domain: infra
minutes: { lesson: 90, lab: 45 }
summary: Learn what switches, routers, firewalls, access points, controllers, endpoints, and servers do. Compare common network designs and check the power and connectivity a device needs.
objectives:
  v1: ["1.1", "1.1.a", "1.1.b", "1.1.c", "1.1.d", "1.1.e", "1.1.f", "1.1.g", "1.1.h", "1.2", "1.2.a", "1.2.b", "1.2.c", "1.2.d", "1.2.e", "1.2.f"]
  v2: []
prereqs: [network-models]
sources:
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: Announced CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Network switching and routing roles", url: "https://www.cisco.com/site/us/en/learn/topics/networking/what-is-network-switching.html" }
  - { title: "Cisco: Next-generation firewalls", url: "https://www.cisco.com/site/us/en/learn/topics/security/what-is-a-next-generation-firewall.html" }
  - { title: "Cisco: Wireless access points", url: "https://www.cisco.com/site/us/en/learn/topics/small-business/what-is-an-access-point.html" }
  - { title: "Cisco: Wireless controller and FlexConnect forwarding", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-7/config-guide/b_cg87/m_flexconnect_overview.html" }
  - { title: "Cisco: Catalyst Center, formerly Cisco DNA Center", url: "https://www.cisco.com/c/en/us/products/collateral/cloud-systems-management/dna-center/nb-06-dna-center-data-sheet-cte-en.html" }
  - { title: "Cisco: Campus LAN and wireless LAN design guide", url: "https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-campus-lan-wlan-design-guide.html" }
  - { title: "Cisco: Spine-leaf fabric design fundamentals", url: "https://www.cisco.com/c/en/us/td/docs/dcn/whitepapers/cisco-vxlan-bgp-evpn-design-and-implementation-guide.html" }
  - { title: "Cisco: PoE types and power limits", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/infra/poe/poe-configuration-guide/g-poe/c-poe.html" }
  - { title: "Cisco: Catalyst 9300 PoE operation and verification", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/int_hw/b_1718_int_and_hw_9300_cg/configuring_poe.pdf" }
  - { title: "Cisco: Catalyst interface configuration and monitoring", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/configuration/guide/scg2960/swint.html" }
  - { title: "NIST SP 800-145: Cloud computing definition", url: "https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-145.pdf" }
  - { title: "RFC 9110: HTTP request and response semantics", url: "https://www.rfc-editor.org/rfc/rfc9110.html" }
---

In Chapter 01 a frame crossed a switch and a packet crossed a router. Real networks hold more kinds of device than those two: firewalls, access points, controllers and servers, each doing a different job to the traffic that reaches it. When something breaks, or when you must choose equipment for a new site, the first question is always which job is missing.

This chapter names those jobs and then shows how they are arranged in a small office, a campus, a data center and across a WAN. By the end you will be able to say what each device contributes to one client-to-server exchange, check whether a switch can power a phone or an access point, and recognize two-tier, three-tier and spine-leaf designs from a diagram. The lab keeps one office LAN and uses it to separate a working network path from a stopped application.

## Why roles matter more than boxes

Suppose a desktop opens a web page hosted on a server in the same office. The desktop is the client, the server provides the page, and an Ethernet switch connects them. If the two are in the same IP network, the traffic passes through the switch without being routed. If the server is in another network, the desktop sends the traffic to its **default gateway**, the local router interface used to reach other networks.

Every device on that path does one of a small number of jobs. The rest of the chapter expands these one-line summaries:

:::facts
- A Layer 2 switch forwards Ethernet frames within a local network using MAC addresses.
- A router, including the routing function of a Layer 3 switch, forwards IP packets between networks.
- An access point connects wireless clients; a controller coordinates the devices it manages.
- A firewall enforces traffic policy. An inline IPS can detect and block suspicious traffic.
- PoE provides electrical power over a suitable copper Ethernet connection.
- A topology describes how devices are connected and which paths traffic can take.
:::

A **physical topology** shows equipment, ports, and cables. A **logical topology** shows how traffic is organized, including IP networks and paths through routing or security devices. Both are useful. A cable may be installed correctly while an interface is disabled; two devices may connect to the same switch but belong to different logical networks.

Read a drawing by tracing one specific exchange. Identify the source and destination, their local connections, and any device that must move traffic between networks. Then ask what would happen if one link failed. A device's shape, position or product name tells you much less than the path does.

:::note
This chapter directly covers the v1.1 component and architecture objectives. For v2.0, it provides the background needed for later interface, edge-port, wireless, and management configuration.
:::

## Routers, switches, endpoints and servers

An **endpoint** sends or receives the traffic that the network exists to carry. Desktops, printers, phones, cameras, and sensors are endpoints. A **server** is an endpoint that provides a service to other devices: a web page, a shared file, a name lookup, or an address assignment. “Client” and “server” describe the roles in an exchange; the same computer can perform both roles in different exchanges.

An **interface** is a device's connection to a network. On a PC it may be an Ethernet adapter or a Wi-Fi adapter. A switch has many interfaces because it connects many devices. Interface names such as `FastEthernet0/1` and `GigabitEthernet0/0` identify the particular connection you are inspecting, so record both ends of a cable when building or troubleshooting a network.

A **Layer 2 switch** learns which source MAC addresses are reachable through its ports. For a known unicast destination, it can forward the frame toward the correct port instead of copying it to every device. An unknown destination may need to be flooded within the relevant **VLAN**, a logical Layer 2 network. Broadcast traffic is also confined to that VLAN; the Ethernet switching chapter explains the forwarding rules in detail.

A switch does not need a management IP address merely to switch Ethernet frames. A management address lets an administrator reach the switch itself. This distinction matters in the lab: the PCs can communicate through an otherwise unconfigured switch even though the switch has no address you can ping.

A **router** uses a routing table to choose where an IP packet should go next. It connects networks, such as an office LAN and a provider connection. As it forwards a packet, it removes the incoming link-layer framing and places the packet in framing suitable for the outgoing connection. A router does not simply extend an Ethernet broadcast domain into the next network.

A **Layer 3 switch**, also called a multilayer switch, can perform both Ethernet switching and IP routing. It is often used to route between local networks in a campus. A router is often selected for a branch or WAN edge because of the interfaces and services it supports. The two overlap in what they can do; the difference is the job each is usually bought for.

| Device or role | Main task in this chapter | Example |
|---|---|---|
| Layer 2 switch | Connect devices in a local Layer 2 network | Desktop and printer on the same LAN |
| Router | Forward packets between IP networks | Office LAN reaching another site |
| Layer 3 switch | Switch locally and route between local networks | Several department networks in a campus |
| Client endpoint | Request or use a service | Browser requesting a web page |
| Server endpoint | Provide a service | Server returning that page |

Here is the difference on real addresses. PC-A is 192.0.2.10/24 and Server-A is 192.0.2.20/24: same network, so PC-A's frame goes to SW1, SW1 looks up Server-A's MAC and sends the frame out of one port. No router takes part. If Server-A moved to 198.51.100.20/24, PC-A would send the frame to its gateway, 192.0.2.1, and the router would forward the packet onto the 198.51.100.0/24 LAN in a new frame, exactly as R1 did in Chapter 01.

**Which to choose.** The three overlap, so choose by the job and the interfaces you need:

| Need | Choose | Why |
|---|---|---|
| Connect desks, phones, printers and APs in one area | Layer 2 access switch | Many Ethernet ports at low cost per port, often with PoE |
| Route between department networks inside a building or campus | Layer 3 switch | Routes between local networks in hardware at full port speed, with many Ethernet ports |
| Connect a site to a provider, the Internet or another site | Router | Offers WAN interface types and edge services such as NAT and VPNs (Chapters 26 and 35) that a switch usually lacks |

The lab keeps PC-A and Server-A on one network, where SW1 carries their exchange without a router. Chapter 01's routed example showed what a router adds for a remote destination.

**Try it.** (a) PC-A `192.0.2.10/24` sends to Server-A `192.0.2.20/24` through SW1. Which devices forward the frame, and does a router take part? (b) Server-A moves to `198.51.100.20/24`. What must now be on the path? (c) Forty desks, six phones and two access points on one floor need connecting. Which device? (d) Eight department networks in one building need to reach each other at full port speed. Which device? (e) A branch needs a provider connection with NAT and a VPN. Which device?

:::solution
(a) Only SW1, which looks up Server-A's MAC address and sends the frame out of one port. No router takes part, because both hosts are in `192.0.2.0/24`.

(b) A router, or the routing function of a Layer 3 switch. PC-A now sends the frame to its default gateway, which forwards the packet to the other network.

(c) A Layer 2 access switch with PoE for the phones and access points.

(d) A Layer 3 switch, which routes between local networks in hardware and has many Ethernet ports.

(e) A router, for the WAN interface types and the edge services.
:::

## Firewalls, IPS, access points and controllers

A **firewall** allows or blocks traffic according to a security policy. A stateful firewall also tracks connection state, helping it distinguish traffic belonging to an allowed exchange from unrelated traffic. Allowing a connection is a policy decision; the presence of a route does not mean that the connection is permitted.

Follow one connection through a stateful firewall at an office's Internet edge. The policy says inside hosts may open web connections to the Internet, and nothing from the Internet may open connections inward.

1. PC-A (192.0.2.10) sends a TCP segment from port 49200 to port 443 on a web server at 203.0.113.80. The policy permits it, so the firewall forwards it and records the connection: both addresses, both ports, TCP.
2. The server replies from 203.0.113.80 port 443 to 192.0.2.10 port 49200. No rule permits inbound traffic, but the reply matches the recorded connection, so the firewall lets it in.
3. A host on the Internet tries to open a new connection to 192.0.2.10 port 3389. It matches no recorded connection and no permit rule, so the firewall drops it.

A router filtering with access lists (Chapter 34) checks each packet against its rules with no memory of earlier packets, so it would need an explicit rule to let step 2's replies in. Firewalls group interfaces into **zones**, usually *inside* (trusted users), *outside* (the Internet) and a **DMZ** for servers the public must reach, such as a web server. The policy is written between zones: inside to outside allowed, outside to DMZ only on port 443, outside to inside denied.

A **next-generation firewall (NGFW)** adds capabilities such as application identification and integrated intrusion prevention. A traditional firewall sees only addresses and port numbers, so it cannot tell two applications apart when both use the same port. An NGFW can, and it can also inspect the traffic for threats. It can inspect only what it can read: encrypted traffic must be decrypted first.

An **intrusion prevention system (IPS)** examines traffic for signs of attacks. When deployed inline, it is in the forwarding path and can drop traffic according to its policy. An **intrusion detection system (IDS)** typically examines a copy and raises alerts. The distinction to remember: an IPS sits in the path and can block; an IDS watches a copy and can only alert.

A firewall and an IPS answer different questions. The firewall asks "is this connection allowed?" An IPS asks "does this allowed traffic contain an attack?" A connection to the DMZ web server on port 443 passes the firewall's policy; an IPS can still drop it if the request matches a known exploit **signature**, a pattern that identifies a particular attack. That is why the IPS function sits inline behind the firewall or inside an NGFW.

An **access point (AP)** provides a wireless connection for clients and connects that wireless network to the rest of the network. A standalone AP is administered individually. A controller-based AP is managed as part of a larger wireless system. A wireless LAN controller can coordinate settings such as network names, security policy, and radio behavior across multiple APs.

A **controller** provides a central place to coordinate or manage network devices. It may distribute configuration, collect operational information, and help apply consistent policy. A controller manages devices; user traffic does not necessarily flow through it. Some wireless designs tunnel client traffic to the controller, while others switch it locally at the AP's site. The later wireless chapters examine those options.

The v1.1 topic list includes **controllers**. Two useful examples are **Cisco Catalyst Center**, formerly Cisco DNA Center, and a **wireless LAN controller (WLC)**. Catalyst Center provides network management, automation and operational-health information across supported campus devices. A WLC coordinates its wireless APs and their operation.

**Which to choose.** A shop with one or two APs uses **autonomous** APs, each configured on its own; there is little to coordinate. An office floor with 30 APs uses **lightweight** APs managed by a WLC, because a new network name or password must reach every AP at once, and neighboring APs must pick channels and power levels that do not interfere. A lightweight AP finds its WLC and builds a CAPWAP tunnel to it; Chapter 37 explains the tunnel and the cloud-managed alternative.

:::trap One enclosure can perform several roles
A home wireless router often combines a router, a small Ethernet switch, an AP, and **DHCP (Dynamic Host Configuration Protocol)**, a service that supplies host address settings automatically. Its AP function gives a laptop wireless access; its routing function reaches another network. Identify the function involved in the problem rather than treating all failures as “the router is down.”
:::

For example, if wired devices can reach an office server but wireless devices cannot associate with the wireless network at all, begin with wireless settings and the AP. If both wired and wireless devices can reach the local server but cannot reach another network, investigate their gateway and the path beyond it.

**Try it.** An office has a stateful firewall at its Internet edge, with the policy from the walk above. (a) A web server's reply arrives for a connection that PC-A opened. Is it allowed, and why? (b) An Internet host tries to open a new connection to PC-A. What happens? (c) An allowed HTTPS request to the DMZ web server carries a known exploit. Which device can stop it? (d) Of an IDS and an inline IPS, which can drop the traffic? (e) A floor has 30 access points. Autonomous, or lightweight with a controller?

:::solution
(a) Yes. No inbound rule permits it, but it matches the connection the firewall recorded when PC-A opened it.

(b) It is dropped: it matches no recorded connection and no permit rule.

(c) An IPS, or the intrusion prevention built into a next-generation firewall. The firewall rule only asks whether the connection is allowed.

(d) The inline IPS, because the traffic passes through it. An IDS examines a copy and raises an alert.

(e) Lightweight with a controller, so that one change reaches every AP and neighboring APs are coordinated.
:::

## Power over Ethernet

**Power over Ethernet (PoE)** carries electrical power and Ethernet data over the same suitable copper cable. A PoE-capable switch or injector is the **power sourcing equipment (PSE)**. The phone, AP, camera, or other device receiving power is the **powered device (PD)**. This is useful when the endpoint is mounted somewhere without a nearby electrical outlet.

Standards-based PoE detects a compatible powered device before supplying its operating power. You can connect an ordinary non-PoE Ethernet endpoint to a compatible standards-based PoE switch port without requiring it to consume PoE. Passive injectors, which supply power without detection, are the exception.

| IEEE standard | Type | Maximum power supplied at the PSE port | Guaranteed at the PD | Pairs used | Typical device |
|---|---|---|---|---|---|
| 802.3af | Type 1, commonly PoE | 15.4 W | 12.95 W | 2 | Basic IP phone, simple camera |
| 802.3at | Type 2, commonly PoE+ | 30 W | 25.5 W | 2 | Recent AP, pan-tilt camera |
| 802.3bt | Type 3 | 60 W | 51 W | 4 | High-end AP |
| 802.3bt | Type 4 | 90 W | 71.3 W | 4 | Display, lighting |

The PSE column gives the power at the switch port. Less arrives at the device because the cable loses some as heat. Types 1 and 2 send power over two of the cable's four wire pairs; Type 3 and 4 use all four, which is how they carry more. Cisco's own UPOE (60 W) and UPOE+ (90 W) are four-pair equivalents. For the exam, know the two roles, the four port limits, and the two checks below.

During detection the PD also announces a **power class**, which tells the PSE how much to reserve: classes 0 to 3 are 802.3af, class 4 is 802.3at, and classes 5 to 8 are 802.3bt. The switch allocates budget by the power requested, not by what the device draws at the moment, so a class 4 AP takes 30 W of the budget even while it draws 18 W.

First, check the **per-port capability**: does this port support the standard and power allocation the endpoint requires? Second, check the switch's **total PoE budget**: how much power remains available across all powered ports? A port might support 30 W while the entire switch has only 15 W left to allocate.

For a simple budget example, a switch has 120 W available for PoE and three connected devices are each allocated 30 W. That leaves 30 W. A fourth 30 W allocation fits; a fifth does not.

A harder example mixes classes. The same 120 W switch powers six IP phones at 15.4 W each (92.4 W) and then one AP that requests 30 W. Only 27.6 W remains, so the AP is denied power although its port supports PoE+. The phones keep working, the AP stays dark, and the fix is a bigger budget, fewer powered devices on this switch, or moving the AP to another switch. Plugging the AP into a different port on the same switch changes nothing.

**Try it.** (a) A switch has a 240 W PoE budget. It powers eight phones at 15.4 W each. How many cameras allocated 30 W each can be added? (b) A camera needs 20 W at its own input. Which is the lowest standard that supplies it? (c) A display needs 65 W at its input. Which type?

:::solution
(a) The phones reserve `8 × 15.4 = 123.2 W`, leaving `116.8 W`. `116.8 ÷ 30 = 3.9`, so three cameras fit and a fourth is denied.

(b) 802.3at (PoE+), which guarantees 25.5 W at the device. 802.3af guarantees only 12.95 W.

(c) 802.3bt Type 4, which guarantees 71.3 W at the device. Type 3 stops at 51 W.
:::

On a supported Cisco PoE switch, `show power inline` is a useful first check. It reports the budget and per-port power information. An administratively disabled PoE port is different from a port denied power because the budget is exhausted. `power inline auto` enables normal detection and allocation; `power inline never` disables PoE on the selected port. Chapter 09 configures PoE ports; the 2960 in this chapter's lab does not need these commands.

## Campus designs: two-tier, three-tier and spine-leaf

A **campus network** connects users and services within a site, which might be one building or several nearby buildings. A hierarchical design gives each layer one responsibility so that the network stays understandable as it grows. The **access** layer connects endpoints: PCs, phones, printers and APs plug in here, and this is where PoE is supplied. The **distribution** layer aggregates the access switches and is usually where routing between their networks and traffic policy are applied. The **core** does one thing: it moves traffic quickly between distribution blocks.

In a **two-tier** design, the distribution and core responsibilities are combined in a **collapsed core**. In a **three-tier** design, the core is a separate layer. Count functional layers, not switches: two collapsed-core switches providing redundancy still belong to one layer. A single building usually needs only two tiers. A separate core earns its cost when a site has several distribution blocks, such as one per building, that would otherwise each need links to all the others.

Count the links to see why. Four buildings each have one distribution switch. Without a core, connecting every distribution switch to every other takes n(n − 1) / 2 = 4 × 3 / 2 = **6** links, and a fifth building adds 4 more. With a core of two switches, each distribution switch has one link to each core switch: 4 × 2 = **8** links, and a fifth building adds only 2. At four buildings the mesh is still smaller; at eight it needs 28 links against 16 through a core, and every new building means touching every existing one. With a core, adding a building touches only the core.

```diagram
{"type":"topology","title":"Fig 2.1 — A two-tier campus example","caption":"Access switches connect endpoints; the upper pair provides the combined distribution and core role. The drawing shows physical paths, not a particular forwarding configuration.","nodes":[{"id":"c1","kind":"l3switch","label":"Collapsed core 1","x":4,"y":1},{"id":"c2","kind":"l3switch","label":"Collapsed core 2","x":8,"y":1},{"id":"a1","kind":"switch","label":"Access 1","x":2,"y":3.5},{"id":"a2","kind":"switch","label":"Access 2","x":6,"y":3.5},{"id":"a3","kind":"switch","label":"Access 3","x":10,"y":3.5},{"id":"pc","kind":"pc","label":"Desktop","x":2,"y":5.5},{"id":"ap","kind":"ap","label":"AP","x":10,"y":5.5}],"links":[{"from":"a1","to":"c1"},{"from":"a1","to":"c2"},{"from":"a2","to":"c1"},{"from":"a2","to":"c2"},{"from":"a3","to":"c1"},{"from":"a3","to":"c2"},{"from":"c1","to":"c2"},{"from":"pc","to":"a1"},{"from":"ap","to":"a3"}]}
```

Each access switch in the figure has two uplinks, so traffic has another path if one link or one collapsed-core switch fails. Check where redundant links end: two cables into the same switch do not protect against the failure of that switch. Redundant Ethernet links also form loops, which is why Chapter 14 teaches spanning tree before you build a design like this one.

**Spine-leaf** is a common data-center topology. In the basic design, every leaf connects to every spine, and servers attach only to leaves. Leaves do not connect to other leaves, and spines do not connect to other spines. Traffic between servers on different leaves therefore always follows leaf → spine → leaf, so every server is the same number of hops from every other. That predictability suits **east-west traffic**, meaning traffic between systems inside the data center.

```diagram
{"type":"topology","title":"Fig 2.2 — Basic spine-leaf design","caption":"Each leaf has a connection to each spine. Server A reaches Server B through a leaf, a spine, and the other leaf.","nodes":[{"id":"s1","kind":"switch","label":"Spine 1","x":4,"y":1},{"id":"s2","kind":"switch","label":"Spine 2","x":8,"y":1},{"id":"l1","kind":"switch","label":"Leaf 1","x":2,"y":3.5},{"id":"l2","kind":"switch","label":"Leaf 2","x":6,"y":3.5},{"id":"l3","kind":"switch","label":"Leaf 3","x":10,"y":3.5},{"id":"a","kind":"server","label":"Server A","x":2,"y":5.5},{"id":"b","kind":"server","label":"Server B","x":10,"y":5.5}],"links":[{"from":"l1","to":"s1"},{"from":"l1","to":"s2"},{"from":"l2","to":"s1"},{"from":"l2","to":"s2"},{"from":"l3","to":"s1"},{"from":"l3","to":"s2"},{"from":"a","to":"l1"},{"from":"b","to":"l3"}],"trace":{"flows":[{"path":["a","l1","s1","l3","b"],"label":"One possible server-to-server path","tags":{"l1":"Leaf → one of the spines","s1":"Spine → the other leaf","l3":"Leaf → its attached server"}}]}}
```

The design grows in two directions: add a leaf for more server ports, or add a spine for more capacity and more paths between leaves. In Fig 2.2, a fourth leaf needs exactly two new links, one to each spine; a third spine needs one new link to each leaf.

**Which design to choose:**

| Situation | Design | Reason |
|---|---|---|
| One building, a few hundred users | Two-tier (collapsed core) | Distribution and core in one redundant pair; a separate core would add cost without solving anything |
| Several buildings, each with its own distribution pair | Three-tier | A core joins the distribution blocks, so a new building adds links only to the core |
| Data center where servers talk mostly to each other | Spine-leaf | Servers on different leaves are always leaf → spine → leaf, so latency is equal and capacity grows by adding spines |

**Try it.** (a) Six buildings each have one distribution switch. How many links join them in a full mesh, and how many through a core of two switches? (b) A spine-leaf fabric has three spines and six leaves. How many leaf-to-spine links does it have, and how many does a seventh leaf add? (c) How many switches does traffic cross between two servers on different leaves? (d) One building with 300 users: two-tier or three-tier?

:::solution
(a) Full mesh: `6 × 5 ÷ 2 = 15` links. Through the core: `6 × 2 = 12`, and each further building adds two.

(b) Every leaf connects to every spine, so `6 × 3 = 18` links. A seventh leaf adds three, one to each spine.

(c) Three: its own leaf, one spine and the destination's leaf. That is true for any pair of leaves, which is why delay is predictable.

(d) Two-tier. A collapsed core does the distribution and core jobs in one redundant pair, and a separate core would add cost without solving anything.
:::

## WAN, SOHO and cloud

A **wide-area network (WAN)** connects networks across a wider geographic area, often through a service provider. A company might connect branch offices to a main office using provider Ethernet, a private WAN service, or an encrypted connection across the Internet. A line drawn through a provider cloud represents a service or logical path; it does not necessarily mean one dedicated physical cable between the offices.

In a **point-to-point** arrangement, a connection joins two sites. In **hub-and-spoke**, branches connect through a central site. A **mesh** provides multiple inter-site connections. Hub-and-spoke needs the fewest links, but the hub is a single point of failure for traffic between branches. A mesh survives more failures and needs many more links. A private WAN service keeps your traffic separate from other customers' traffic; it does not encrypt it.

Choose by where the traffic goes. Ten branches that mostly reach servers at headquarters suit hub-and-spoke: ten links, one per branch. If the branches also call each other directly, for example voice between branches, a full mesh avoids the detour through the hub but needs 11 × 10 / 2 = 55 links for the eleven sites. A **partial mesh** adds direct links only between the sites that need them. Two sites with one dedicated connection are simply point-to-point.

The transport is a separate choice. A private WAN from a provider gives predictable performance under a contract. A VPN across the Internet (Chapter 35) costs less and reaches anywhere with Internet access, but performance depends on the Internet path, and the VPN's encryption is what protects the traffic.

**Small office/home office (SOHO)** networks serve relatively few users and often combine several functions in one appliance. The LAN ports, Wi-Fi radio, and Internet-facing connection have different jobs. A failed Internet connection does not stop a desktop from reaching a local printer. Conversely, a working wireless association does not prove that the user can reach the Internet.

A typical SOHO appliance does five jobs in one box. Its built-in switch joins the wired LAN ports; its AP joins wireless clients to the same LAN; its DHCP server hands each client an address such as 192.168.1.23/24 with gateway 192.168.1.1; its router forwards anything off that subnet out of the Internet port; and NAT (Chapter 26) lets the whole office share the one public address the provider assigns. You choose SOHO equipment when a handful of users needs one Internet connection and no one is on site to manage separate devices. The cost is one point of failure and fewer features.

**On-premises** describes equipment operated at the organization's own site. A cloud service makes computing resources available through a service model rather than requiring the customer to install and operate every underlying component. Moving a server to a provider changes who manages parts of the service and how users reach it; it does not remove the need for addressing, connectivity, and security.

| Choose | When | Example |
|---|---|---|
| On-premises | Data must stay on site by law or policy, devices on site need very low delay, or the load is steady and the hardware is already paid for | A factory's machine-control servers next to the production line |
| Cloud | Demand rises and falls, a service must start quickly without buying hardware, or users are spread across many locations | A web shop that needs ten times its usual capacity for a sales week |

Reaching the cloud is itself a network design question. Users can reach a public cloud across the Internet, through a VPN from the office, or through a private WAN connection to the provider. If the Internet link fails, a cloud-hosted application is unreachable even though every local device works.

NIST defines cloud computing by five characteristics: on-demand self-service, broad network access, resource pooling, rapid elasticity and measured service. **Elasticity** means capacity expands and contracts with demand. There are three service models. **IaaS** (infrastructure as a service) supplies virtual machines, storage and networks on which the customer runs its own operating systems and applications. **PaaS** (platform as a service) supplies a managed platform for the customer's own application code. **SaaS** (software as a service) supplies a ready-to-use application. A private cloud serves one organization, a public cloud offers services to customers generally, and a hybrid cloud connects distinct cloud environments.

**Try it.** (a) A company has six sites. How many links does a full mesh need, and how many does hub-and-spoke need? (b) In the hub-and-spoke design the hub site loses power. What can the branches still reach? (c) A home office's Internet connection fails. Can the desktop still print to the printer on the same appliance? (d) A web shop needs ten times its usual capacity for one week a year. On-premises or cloud, and which cloud characteristic is doing the work? (e) A company rents virtual machines and installs its own operating systems on them. Which service model is that?

:::solution
(a) Full mesh: `6 × 5 ÷ 2 = 15` links. Hub-and-spoke: five, one from each branch to the hub.

(b) Only what is at their own site. Traffic between branches, and to the servers at the hub, passed through the hub.

(c) Yes. The appliance's built-in switch and access point carry local traffic without the Internet link.

(d) Cloud, because of elasticity: capacity expands for the sales week and contracts afterwards, without buying hardware that sits idle for the rest of the year.

(e) IaaS. The provider supplies the virtual machines, storage and networks, and the customer runs everything above them.
:::

## Reading the output

Start with the question you need to answer. To identify a router's interface addresses and operational states, use `show ip interface brief`. To inspect a switch's physical port status, use `show interfaces status`. Neither command, by itself, proves that a server application works.

This excerpt comes from a router that joins two LANs. The lab itself needs no router; it uses only the 192.0.2.0/24 LAN.

```output R1# show ip interface brief — excerpt
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     192.0.2.1       YES manual up                    up   ← LAN containing PC-A and Server-A
GigabitEthernet0/1     198.51.100.1    YES manual up                    up   ← LAN containing PC-B
```

The address column identifies the local router interface on each LAN. The two state columns show that the interfaces are operational. These are not PC addresses, and an interface address is not a list of every destination the router knows. `show ip route` is the separate view of its forwarding information.

For a PoE fault, first establish whether the device has power. This excerpt comes from a PoE switch; the lab's 2960 does not produce it. The first part is the budget, the second one line per port.

```output SW-POE# show power inline — excerpt
Module   Available     Used     Remaining
          (Watts)     (Watts)    (Watts)
------   ---------   --------   ---------
1           120.0       92.4        27.6   ← Budget left for new devices
Interface Admin  Oper       Power   Device              Class Max
                            (Watts)
--------- ------ ---------- ------- ------------------- ----- ----
Gi1/0/1   auto   on         15.4    Ieee PD             3     30.0   ← Phone powered; class 3 reserves 15.4 W
Gi1/0/7   auto   power-deny 0.0     Ieee PD             4     30.0   ← AP detected but the budget cannot cover 30 W
Gi1/0/8   auto   off        0.0     n/a                 n/a   30.0   ← Nothing detected: no PD, or a non-PoE device
Gi1/0/9   off    off        0.0     n/a                 n/a   30.0   ← power inline never: PoE disabled by configuration
```

Read the port lines column by column. **Admin** is the configuration: `auto` means detect and power, `off` means `power inline never`. **Oper** is what is happening now. **Power** is what the port has allocated, **Class** is what the device announced, and **Max** is the most this port can supply. This is the harder budget example from the PoE section: six phones use 92.4 W, so the AP on Gi1/0/7 is detected but denied.

| Symptom | Check | Likely cause |
|---|---|---|
| AP or phone dark, Oper `power-deny` | Remaining budget in the first table | Budget exhausted; free power or move the device |
| Device dark, Admin `off` | Port configuration | `power inline never` on the port; set `power inline auto` |
| Device dark, Oper `off`, Admin `auto` | The cable and the device's PoE support | Device is not a PD, or a damaged cable prevents detection |
| Device powers up but runs with features disabled | The device's stated power requirement against the port's Max | Device needs more than the port type supplies, such as an 802.3bt AP on a PoE+ port |

Work from the symptom to the relevant function. A dark AP needs a power check before wireless troubleshooting. A local server that works while remote destinations fail suggests checking the gateway path. A topology with two links still needs inspection of where those links terminate and whether a usable alternative exists. Write down the observation before changing configuration; it becomes your baseline for deciding whether the change helped.

**Try it.** Use the section above. (a) Which command shows a router's interface addresses and states, and which shows the physical status of a switch's ports? (b) In R1's output, is `192.0.2.1` PC-A's address? (c) Does `show ip interface brief` list every destination that R1 can reach? Which command does? (d) On SW-POE, how many watts are left for new devices, and why was the AP on Gi1/0/7 denied? (e) Gi1/0/8 and Gi1/0/9 both show Oper `off`. What is the difference between them? (f) In the port lines, what do the Admin, Oper, Class and Max columns tell you? (g) A phone is dark on a port that shows Admin `auto` and Oper `off`. Name two likely causes. (h) An access point is dark. Which do you check first, its wireless settings or its power?

:::solution
(a) `show ip interface brief` for the router, and `show interfaces status` for the switch.

(b) No. It is R1's own interface address on the LAN that contains PC-A.

(c) No. It lists R1's interfaces. `show ip route` shows the destinations R1 knows.

(d) 27.6 W. The AP announced class 4, so the switch must reserve 30 W for it, which is more than the budget has left.

(e) Gi1/0/8 has Admin `auto`: PoE is enabled, but the port detected no powered device. Gi1/0/9 has Admin `off`: PoE is disabled there with `power inline never`.

(f) Admin is the configuration, Oper is what is happening now, Class is what the device announced, and Max is the most the port can supply.

(g) The device is not a PoE powered device, or a damaged cable prevents detection.

(h) Its power. A dark AP needs a power check before any wireless troubleshooting.
:::

## Exam focus

- Identify endpoints and servers by their role in an exchange.
- Distinguish MAC-based Layer 2 switching from IP routing; a Layer 3 switch supports both.
- Explain a firewall's policy role and the blocking capability of an inline IPS.
- Distinguish the AP's client connection role from a controller's coordination role.
- Identify the PSE, PD, per-port PoE limit, and total power budget; give the four IEEE port limits (15.4, 30, 60 and 90 W).
- Explain how a stateful firewall lets replies in, and why an IPS still inspects permitted traffic.
- Recognize access, distribution, core, and the combined role in a two-tier campus, and say when a separate core is worth it.
- Trace a path through a basic spine-leaf design and identify its endpoint connections.
- Compare WAN, SOHO, on-premises and cloud arrangements, say when you would choose each, and name the three cloud service models.

Before moving on, trace a client-to-server exchange and identify which device supplies each required function. Keep the distinction between an operational link, a successful ping and a working application. Chapter 03 examines that first link check in detail: the cable, the two interfaces and their operational evidence.
