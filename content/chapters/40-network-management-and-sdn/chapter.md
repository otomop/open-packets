---
id: network-management-and-sdn
number: 40
title: "Network management and SDN"
subtitle: "Separate forwarding, control and management, then compare how networks are operated."
part: automation
domain: aiops
minutes: { lesson: 115, lab: 60 }
summary: "Understand controllers and their APIs, trace traffic through an underlay and overlay, and compare device, cloud, controller, automation and infrastructure-as-code workflows."
objectives:
  v1: ["6.1", "6.2", "6.3", "6.3.a", "6.3.b"]
  v2: ["5.3"]
prereqs: [ios-essentials, ospfv2, virtualization, acls, ntp-syslog-snmp, troubleshooting-toolkit]
sectionIds:
  Make changes repeatable and verifiable: why-forty-switches-need-one-brain
sources:
  - { title: "RFC 9110: HTTP request and response semantics", url: "https://www.rfc-editor.org/rfc/rfc9110.html" }
  - { title: "RFC 8259: JSON object members and values", url: "https://www.rfc-editor.org/rfc/rfc8259" }
  - { title: "Cisco: CCNA v1.1 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: announced CCNA v2.0 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: IOS XE hardening and traffic planes", url: "https://sec.cloudapps.cisco.com/security/center/resources/IOS_XE_hardening" }
  - { title: "Cisco: CEF command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipswitch/command/isw-cr-book/isw-s1.html" }
  - { title: "Cisco: SDN and network automation", url: "https://www.cisco.com/c/en/us/solutions/collateral/enterprise/cisco-on-cisco/cs-en-08022017-sdn-thesis.html" }
  - { title: "Cisco: SD-Access design guide", url: "https://www.cisco.com/c/en/us/td/docs/solutions/CVD/Campus/cisco-sda-design-guide.html" }
  - { title: "Cisco: SD-Access deployment profile", url: "https://www.cisco.com/c/en/us/td/docs/cloud-systems-management/network-automation-and-management/catalyst-center/cisco-validated-solution-profiles/validated-profile-sda-deployment.html" }
  - { title: "Cisco: Catalyst SD-WAN solution overview", url: "https://www.cisco.com/c/en/us/td/docs/routers/sdwan/26x-later/solution/cisco-catalyst-sd-wan-solution-overview/solution.html" }
  - { title: "Cisco: ACI Virtual Edge and OpFlex", url: "https://www.cisco.com/c/en/us/td/docs/switches/datacenter/aci/aci_virtual_edge/configuration/3-x/cisco-aci-virtual-edge-configuration-guide-30x/Cisco-ACI-Virtual-Edge-Configuration-Guide-221_chapter_01.html" }
  - { title: "RFC 7348: VXLAN", url: "https://www.rfc-editor.org/rfc/rfc7348" }
  - { title: "RFC 6241: NETCONF", url: "https://www.rfc-editor.org/rfc/rfc6241" }
  - { title: "RFC 8040: RESTCONF", url: "https://www.rfc-editor.org/rfc/rfc8040" }
  - { title: "HashiCorp: manage resource drift", url: "https://docs.hashicorp.com/terraform/tutorials/state/resource-drift" }
---

Forty switches need the same two NTP servers by Friday. You can open forty SSH sessions and type the same lines forty times, or you can tell one system what you want and let it push the change, check it and report back. This chapter is about that second way of working: controllers, the APIs they expose and the overlay networks they build.

Everything you have configured so far still runs underneath: OSPF from [chapter 21](#/chapter/ospfv2), ACLs from [chapter 34](#/chapter/acls), SSH, SNMP and syslog. What changes is where decisions are made and how they reach the devices. By the end you will be able to sort any device activity into the data, control or management plane, compare traditional and controller-based networks, label northbound and southbound APIs, explain underlay, overlay and fabric, and name the five management approaches.

## Make changes repeatable and verifiable

:::facts
- The **data plane** forwards traffic. The **control plane** establishes forwarding information. The **management plane** configures and monitors the system.
- A controller provides a logically centralized service; it may run on one system or a redundant cluster.
- **Northbound** connects applications with a controller. **Southbound** connects a controller with managed infrastructure.
- An **underlay** provides transport reachability. An **overlay** builds logical connectivity over that transport.
- Device-based, cloud-based, controller-based, automation-based and infrastructure-as-code approaches can coexist.
:::

Take the forty switches. Done by hand, the job is forty logins, forty chances for a typo and no record of what each switch looked like before. The work is more than typing: you have to pick the right devices, record their current settings, apply the new values, check that each clock synchronizes and keep the evidence.

**Automation** hands the repeatable part to software. A tool reads an inventory of devices, applies one reviewed template to all of them and collects the results. The change is faster, identical on every device and leaves a record. The cost is that a wrong address is also applied to forty devices in seconds, so you review the inputs, run against a few devices first and verify the result.

**Desired state** is what you intend the network to be; **observed state** is what the devices report. **Configuration drift** is any difference between the two, such as a server address someone changed by hand. The approved record of desired state is called the **source of truth**. It can be a reviewed inventory file or a controller's policy.

A device accepting a command is not the same as the change working. A switch can accept `ntp server 10.200.0.10` and still fail to reach that server. Check the configuration, then check that the clock is synchronized. The same two-step check applies to a VLAN job or an access-policy deployment.

## The three planes of a network device

Every job a router or switch does belongs to one of three planes. Exam questions give you an activity and ask for its plane, so learn each plane by what it does. The planes are roles, not three separate processors: a physical switch forwards in hardware and a virtual router forwards in software, and both are doing data-plane work.

| Plane | Function | Clear example |
|---|---|---|
| Data | Process a packet/frame according to installed forwarding and policy information | Route a transit packet; apply an ACL; add a VLAN tag |
| Control | Establish reachability and forwarding state | OSPF adjacency, route calculation, STP role selection |
| Management | Configure, inspect and monitor | SSH administration, SNMP counter retrieval, controller configuration |

OSPF exchanges information and computes routes. The routing information base, or **RIB**, holds selected routing information. A **forwarding information base (FIB)** supports forwarding lookups; Cisco Express Forwarding also uses adjacency information for the next-hop rewrite. OSPF does not recalculate the path separately for every application packet.

Views of the same destination:

```output R1 route and forwarding views
O 10.2.2.0/24 [110/2] via 10.0.12.2, GigabitEthernet0/0  ← learned routing information
show ip cef 10.2.2.10
10.2.2.0/24
  nexthop 10.0.12.2 GigabitEthernet0/0                    ← forwarding next hop
```

The `O` line is the control plane's result: OSPF chose the route and placed it in the RIB. The CEF entry is what the data plane uses: when a packet for `10.2.2.10` arrives, R1 matches it in the FIB and rewrites it for `10.0.12.2` without asking OSPF anything.

An SSH connection terminating on R2 is management traffic at R2. The same packets crossing R1 are forwarded by R1's data plane. A packet's plane depends on the device you are asking about.

A quick test sorts most cases. Traffic passing *through* the device is data plane. Traffic addressed *to* the device that builds its tables, such as OSPF hellos, STP BPDUs and ARP, is control plane. Traffic between the device and an administrator or monitoring system, such as SSH, SNMP and syslog, is management plane. The table lists what you will meet in this course:

| Plane | Protocols and functions that live there |
|---|---|
| Data | Switching frames by the MAC table; routing packets by the FIB; adding and removing 802.1Q tags; applying interface ACLs; NAT translation of transit packets; QoS marking and queuing |
| Control | OSPF, EIGRP and BGP; STP; ARP and IPv6 neighbor discovery; LACP and PAgP; DTP |
| Management | Console, SSH and Telnet; SNMP; syslog; NTP; the web GUI; NETCONF and RESTCONF |

Two worked cases show the test in use. First, PC-A in the chapter's topology pings PC-B, and the echo crosses R1. R1 is neither the source nor the destination, so for R1 this is data plane: a FIB lookup and a rewrite. Second, R1 receives an OSPF hello from R2, notices a change and reruns SPF. The hello is addressed to R1 (to the OSPF multicast group) and its purpose is to build R1's tables, so it is control plane. The route SPF installs is control-plane output; the packets that later use it are data-plane work.

**Try it.** Name the plane for each activity on SW1: (a) SW1 adds a VLAN 20 tag to a frame leaving a trunk; (b) SW1 sends BPDUs out of its ports; (c) a controller reads SW1's interface counters with SNMP; (d) SW1's SVI uses ARP to learn its gateway's MAC address.

:::solution
(a) Data plane: tagging is part of forwarding a user's frame.

(b) Control plane: BPDUs build the spanning-tree topology.

(c) Management plane: SNMP is monitoring.

(d) Control plane: ARP builds the table the data plane later uses to rewrite frames.
:::

## Traditional versus controller-based networking

A traditional network has a **distributed control plane**: every router runs its own routing protocol, exchanges information with its neighbors and computes its own forwarding table. You can still automate such a network with scripts and templates, because "traditional" describes where control lives, not how commands are entered.

**Controller-based networking** adds a central service, the controller, that holds a view of the whole network and takes over some or all of the control and management work. In some designs the controller programs forwarding entries directly. In others, including Cisco's, devices keep running routing protocols and the controller centralizes policy, provisioning and monitoring. In every design the devices still forward the traffic.

| Question | Traditional (distributed control) | Controller-based |
|---|---|---|
| Where are routes learned? | On each device, by routing protocols | On the devices in Cisco's designs; by the controller in pure SDN designs such as OpenFlow |
| Where is policy expressed? | Line by line in each device's configuration | Once, as network-wide intent, which the controller translates into device configuration |
| Who has the whole-network view? | Nobody; each device knows its neighbors | The controller |
| How is it automated? | Scripts that talk to each device | Applications that call the controller's API |
| Where is user traffic forwarded? | By the network devices | By the network devices; it does not pass through the controller |

The difference shows most clearly in day-to-day device management:

| Task | CLI, device by device | Through a controller |
|---|---|---|
| Find the devices | Your inventory spreadsheet, CDP and memory | The controller discovers them and keeps the inventory |
| Make a change on 40 switches | 40 SSH sessions, the same lines typed or pasted 40 times | One change to a template or policy, pushed to all 40 |
| Consistency | Depends on the person typing; drift is common | Every device gets the same generated configuration; drift is reported |
| Check the result | `show` commands on each device | Health and compliance views for all devices, then spot checks |
| Record of who changed what | Whatever AAA accounting and syslog record (chapters 27 and 33) | The controller's change log for every job |
| Skills needed | IOS command syntax per platform | The controller's model and its API; IOS for troubleshooting |
| Single point of failure | None for management | The controller, so it is usually deployed as a cluster |

**Logically centralized** means applications see one controller service. It does not require a single physical appliance: a cluster of three controllers is still logically one.

When a controller becomes unavailable, ask what it was providing. If it only manages and provisions, existing forwarding continues and you cannot make changes until it returns. If it also supplies control-plane information, such as endpoint locations, new endpoints or new routes are affected once state the devices already hold runs out. If new wireless or wired clients authenticate through a cloud-hosted service, new clients fail while established traffic carries on.

:::trap Losing the controller is not losing the network
Devices keep forwarding with the tables they already hold, so users may notice nothing at first. What stops is whatever the controller provided: new policy, new provisioning and, in some designs, learning new routes or endpoints. An answer that says all forwarding stops the moment a controller fails is wrong for the designs the CCNA covers.
:::

**Try it.** (a) In a traditional network, where are routes computed, and who sees the whole network? (b) A team runs scripts over SSH against forty routers that each run OSPF. Is that controller-based networking? (c) In Cisco's controller-based designs, does user traffic pass through the controller? (d) A controller that only manages and provisions is offline for an hour. What stops, and what continues? (e) Three controllers run as a cluster for one site. Is that still centralized? (f) Name two things a controller keeps or reports that forty separate SSH sessions do not.

:::solution
(a) On each device, by its routing protocol. Nobody sees the whole network. Each device knows its neighbors.

(b) No. It is a traditional network with automation. "Traditional" describes where control lives, not how commands are entered.

(c) No. The network devices forward it.

(d) Changes, provisioning and monitoring stop. Forwarding continues on the tables the devices already hold.

(e) Yes. Logically centralized means applications see one controller service. The cluster removes the single point of failure.

(f) Any two of these: an inventory it discovers itself, a report of drift and compliance for every device, and a change log for every job.
:::

## SDN architecture: three layers and two APIs

**Software-defined networking (SDN)** separates the control plane from the data plane and lets software program the network through APIs. The standard picture has three layers: applications on top, the controller in the middle and the network devices at the bottom. The two APIs are named from the controller's point of view: north is up toward applications, south is down toward devices.

```diagram
{"type":"layers","title":"Fig 40.1 — Classify an interface by its participants","columns":[{"title":"Architecture","rows":["Applications","Northbound interface","Controller service","Southbound interface","Network devices"]},{"title":"Example","rows":["Inventory script or assurance tool","Controller REST API","Network policy and topology service","NETCONF, RESTCONF, SSH or another supported protocol","Routing, switching and policy enforcement"]}],"highlight":["Northbound interface","Southbound interface"],"caption":"The same protocol can appear in different roles; the participants determine northbound or southbound."}
```

An **application programming interface (API)** defines how software requests operations or data. A script requesting inventory from a controller uses its northbound API. When the controller reads a device's status or updates its configuration, that interaction is southbound.

Northbound APIs are almost always **REST** APIs: HTTPS requests that return data, usually as JSON. Southbound, the controller uses whatever the devices support. **NETCONF** sends XML over SSH (TCP 830). **RESTCONF** uses HTTPS with JSON or XML. Both read and write data described by **YANG**, a modeling language that defines each setting's name, type and allowed values. **XML** marks up data with named tags, as in `<hostname>SW1</hostname>`.

Here is a small northbound exchange:

```output Application to controller
GET /inventory                              ← request to read the inventory resource
HTTP/1.1 200 OK                              ← successful HTTP response
{"device":"SW1","collectedAt":"09:00:00Z"}    ← JSON body with two named values
```

`GET` asks to read data, and status `200` reports a successful request. In this JSON example, braces enclose an object; a colon pairs each double-quoted member name with its value. The `collectedAt` value is the collection time, not automatically the time of this request. A successful reply at 09:10 could still describe SW1 at 09:00. Compare the clocks and freshness evidence from [chapter 27](#/chapter/ntp-syslog-snmp) before inferring current device state.

[Chapter 41](#/chapter/rest-apis-json) covers HTTP methods, status codes and JSON in detail, and [chapter 42](#/chapter/ansible-terraform) puts automation tools to work.

Two more southbound names appear in exam questions. **OpenFlow** lets a controller program a switch's flow table directly and is the classic open SDN protocol. **OpFlex** carries declarative policy from Cisco's APIC to ACI switches. Catalyst Center mostly uses SSH, SNMP and NETCONF. The southbound list to recognize is therefore OpenFlow, OpFlex, NETCONF, RESTCONF, SNMP and SSH.

Now trace the opening job, adding NTP server `10.200.0.11` beside `10.200.0.10`, from intent to device, once each way.

**By CLI.** The intent lives in your head or a change ticket.

1. You open SSH to SW1 (TCP 22, management plane).
2. You type `configure terminal`, `ntp server 10.200.0.11` and `end`. IOS checks the syntax and applies the line to the running configuration at once.
3. You verify on that switch: `show running-config | include ntp` shows the line, and `show ntp associations` shows whether SW1 reached the server.
4. You save with `copy running-config startup-config`, then repeat steps 1–4 on the other 39 switches. The only record is what you noted and what AAA accounting logged.

**Through a controller.** The intent is stored in the controller.

1. You set the site's NTP servers to `10.200.0.10` and `10.200.0.11` once, in the controller's GUI, or a script sends the same values in JSON to the controller's REST API over HTTPS. Either way the request is northbound.
2. The controller saves the new intent, works out which of its 40 switches belong to that site and generates each one's configuration lines.
3. It pushes them southbound, over SSH or NETCONF, to all 40 switches.
4. Each switch applies the lines exactly as if you had typed them. The controller reads the configuration back and records a result per device.
5. The results travel the other way: the controller collects state from the devices (southbound), and you or your script read the job status and compliance report from the controller (northbound).

The device ends up with the same `ntp server 10.200.0.11` line either way. What changed is who typed it, how many times, and where the record of intent and result is kept. Step 5 is still not proof of service: confirm with `show ntp associations` on a sample of switches, as the first section of this chapter required.

**Try it.** (a) A script asks a controller for its device list. Which API is that, and what does it almost always look like? (b) The controller then pushes a line to forty switches. Which direction is that, and which protocols might carry it? (c) Name each: XML over SSH on TCP 830; HTTPS with JSON or XML; the modeling language both of them read. (d) Which southbound protocol programs a switch's flow table directly, and which carries policy from APIC to ACI switches? (e) `GET /inventory` returns `200 OK` at 09:10, with `"collectedAt":"09:00:00Z"` in the body. What does that reply prove about SW1 at 09:10? (f) A controller job reports success for the new NTP server on all forty switches. What is still unproven?

:::solution
(a) Northbound. It is almost always a REST API: HTTPS requests that return data, usually as JSON.

(b) Southbound. SSH or NETCONF here. RESTCONF, SNMP, OpenFlow and OpFlex are the other southbound names.

(c) NETCONF. RESTCONF. YANG.

(d) OpenFlow. OpFlex.

(e) Nothing. The request succeeded, and the data describes SW1 as it was at 09:00.

(f) That the switches reach the server and synchronize. The job proved that the configuration was accepted. Check `show ntp associations` on a sample of switches.
:::

## Underlay, overlay and fabric

Suppose users in two buildings must share one logical segment, but you do not want to stretch a VLAN and its spanning tree across the routed core. An overlay solves this by tunneling. The **underlay** is the physical network of links, addresses and routing that carries packets between tunnel endpoints. The **overlay** is the virtual network built on top of it. At the tunnel ingress the original frame or packet gets outer headers; routers in between forward on the outer destination only; the tunnel egress strips the outer headers and delivers the original.

```diagram
{"type":"topology","title":"Fig 40.2 — Two address views in an overlay","nodes":[{"id":"A","kind":"pc","label":"Client","sub":"10.20.0.10","x":0.5,"y":3},{"id":"E1","kind":"l3switch","label":"Edge 1","sub":"192.0.2.11","x":3,"y":3},{"id":"I","kind":"router","label":"Underlay router","x":6,"y":3},{"id":"E2","kind":"l3switch","label":"Edge 2","sub":"192.0.2.12","x":9,"y":3},{"id":"B","kind":"server","label":"Server","sub":"10.20.0.20","x":11.5,"y":3}],"links":[{"from":"A","to":"E1"},{"from":"E1","to":"I","label":"outer destination .12","accent":true},{"from":"I","to":"E2","accent":true},{"from":"E2","to":"B"}],"caption":"Underlay forwarding uses tunnel-endpoint reachability; overlay state identifies how to deliver the inner traffic.","trace":{"flows":[{"path":["A","E1","I","E2","B"],"label":"Inner 10.20.0.10 → 10.20.0.20","tags":{"E1":"Ingress · outer 192.0.2.11 → .12","I":"Forwards on outer dst 192.0.2.12","E2":"Egress · removes encapsulation"}}]}}
```

In this example the inner conversation is `10.20.0.10 → 10.20.0.20`; the outer transport is `192.0.2.11 → 192.0.2.12`. The intermediate router does not need an endpoint route for every tenant's inner subnet. It still needs correct underlay routing, interfaces and MTU.

**VXLAN** is the usual overlay encapsulation. It wraps an Ethernet frame in UDP (destination port `4789`) so that the frame can cross a routed underlay. Its `24-bit` VXLAN network identifier, or **VNI**, says which virtual segment the frame belongs to, which allows about 16 million segments against 4094 VLANs. VXLAN separates segments; it does not encrypt them.

Encapsulation costs space. A 1500-byte inner IPv4 packet gains an inner Ethernet header (14 bytes), a VXLAN header (8), a UDP header (8) and an outer IPv4 header (20), so the **outer IP packet is 1550 bytes**. This is the "VXLAN adds 50 bytes" rule: the underlay needs an IP MTU of at least 1550, or full-size packets are fragmented or dropped. An inner VLAN tag or an IPv6 outer header adds more.

Work two cases of the same sum. In each, add the headers that the underlay must carry on top of the inner IP packet:

| Case | Inner packet | Inner Ethernet | Inner 802.1Q tag | VXLAN | UDP | Outer IP | Outer IP packet |
|---|---|---|---|---|---|---|---|
| Untagged inner frame, IPv4 underlay | 1500 | 14 | — | 8 | 8 | 20 | 1550 |
| Tagged inner frame, IPv6 underlay | 1500 | 14 | 4 | 8 | 8 | 40 | 1574 |

The outer Ethernet header of each underlay hop is not counted, because IP MTU measures the IP packet only. This is why fabric designs simply raise the underlay MTU to 9100 bytes, which Cisco SD-Access uses, instead of sizing it to the byte.

**Try it.** An underlay link keeps the default IP MTU of 1500 and carries IPv4 VXLAN with untagged inner frames. What is the largest inner IP packet that crosses without fragmentation?

:::solution
The underlay adds 50 bytes to every inner packet, so the inner packet can be at most 1500 − 50 = 1450 bytes. Full-size 1500-byte packets from hosts are fragmented or dropped, while pings at the default small size succeed, which is why this fault hides from a quick test.
:::

A **fabric** is the underlay and overlay operating together as one system, managed as a whole and not switch by switch. For the exam: the underlay is the physical IP network, the overlay is the virtual network tunneled across it, and the fabric is the two together.

## Cisco SD-Access, ACI and SD-WAN

You do not configure these products for the CCNA, but questions use them as the examples of controller-based networking. Know which controller belongs to which network and what each piece does.

| Solution | Where | Controller | How traffic is carried |
|---|---|---|---|
| SD-Access | Campus LAN | Catalyst Center (formerly DNA Center) | VXLAN tunnels; LISP tracks endpoint locations |
| ACI | Data center | APIC | VXLAN across a spine-leaf fabric |
| Catalyst SD-WAN | WAN | Manager, Controller, Validator | IPsec tunnels between WAN edge routers |

**Cisco Catalyst Center**, called DNA Center until 2023, is Cisco's controller for enterprise campus and branch networks. It runs as an appliance or a VM and works through four workflows:

- **Design**: describe sites, buildings and floors, and the network settings each site uses, such as DNS, NTP, AAA servers and IP address pools.
- **Policy**: define who may talk to whom, by group rather than by IP address.
- **Provision**: discover devices, apply configuration templates, upgrade software images and build SD-Access fabrics.
- **Assurance**: collect telemetry, SNMP and syslog from the devices and show health scores per device, client and application, with suggested causes for problems.

Its northbound REST API, which Cisco calls the Intent API, lets scripts do the same things; southbound it uses SSH, SNMP and NETCONF. Catalyst Center manages ordinary IOS XE networks as well as fabrics: an SD-Access fabric needs Catalyst Center, but Catalyst Center does not need a fabric.

In **SD-Access**, Catalyst Center builds and manages a campus fabric. The underlay is a routed network of Layer 3 links between switches, which Catalyst Center can configure automatically; no spanning tree crosses it. The overlay has three parts:

| Fabric plane | Protocol | Job |
|---|---|---|
| Control plane | LISP | Records which edge each endpoint sits behind |
| Data plane | VXLAN | Tunnels the endpoint's frame from edge to edge |
| Policy plane | Cisco TrustSec | Carries a scalable group tag (SGT) that says which group the endpoint belongs to, so policy follows the user, not the IP address |

Edge nodes attach endpoints; border nodes provide external connectivity; control-plane nodes maintain endpoint-location information; intermediate nodes only route underlay traffic. Catalyst Center and the fabric's control-plane nodes have different jobs: the first is the management controller, the second answers LISP lookups inside the fabric.

LISP keeps two facts apart: the endpoint identifier says who an endpoint is, and the routing locator says which fabric edge it sits behind. An endpoint can move between edges and keep its address, because only the locator changes.

**Cisco ACI** runs a data-center fabric built as **spine-leaf**: every leaf switch connects to every spine, and servers attach only to leaves. The APIC controller holds the policy. Endpoints are placed in endpoint groups (EPGs), and by default two EPGs cannot communicate until a **contract** permits it. The switches forward the traffic; application packets do not pass through APIC.

**Catalyst SD-WAN** separates management, control, orchestration and edge forwarding functions, each in its own component:

| Component | Older name | Plane | Job |
|---|---|---|---|
| Manager | vManage | Management | GUI and API: configuration templates, monitoring |
| Controller | vSmart | Control | Distributes routes and policy to the edge routers with the Overlay Management Protocol (OMP) |
| Validator | vBond | Orchestration | Authenticates new routers and points them to the controllers; enables zero-touch provisioning |
| WAN edge router | vEdge or cEdge | Data | Forwards traffic over IPsec tunnels across each available transport |

A branch router typically has two or more transports, such as an MPLS circuit, a broadband internet link and LTE, and builds IPsec tunnels to the other sites over each. **Application-aware routing** then measures loss, latency and jitter on every tunnel and sends each application over a path that meets its policy, for example voice over the tunnel with the lowest jitter. Losing a management component and losing a control component are different events: without Manager you cannot change templates, while tunnels and routing continue; without Controllers, the edges keep forwarding on what they last learned until that information times out.

**Try it.** (a) Name the controller for each: a campus fabric, a data-center fabric, the WAN. (b) In SD-Access, which protocol records where an endpoint is, which tunnels its frames, and what carries its group? (c) In which Catalyst Center workflow do you set a site's NTP servers? Push a template to new switches? Read a client's health score? (d) In ACI, two servers sit in different EPGs with no contract between them. Can they communicate? And where do servers attach in a spine-leaf fabric? (e) Which SD-WAN component authenticates a new router, which distributes routes with OMP, and which holds the templates? (f) The SD-WAN Manager is unreachable for an hour. Do the tunnels drop?

:::solution
(a) Catalyst Center for SD-Access. APIC for ACI. For Catalyst SD-WAN, the Manager, the Controller and the Validator.

(b) LISP records the location. VXLAN tunnels the frames. A scalable group tag from Cisco TrustSec carries the group.

(c) Design. Provision. Assurance.

(d) No, not until a contract permits it. Servers attach to leaf switches only, and every leaf connects to every spine.

(e) The Validator, formerly vBond. The Controller, formerly vSmart. The Manager, formerly vManage.

(f) No. Tunnels and routing continue. You cannot change templates until the Manager returns.
:::

## Five ways to manage a network

The v2.0 objective names approaches, not exclusive product categories:

| Approach | Defining characteristic | Example |
|---|---|---|
| Device-based | Interact with an individual device's management interface | Inspect R1 through SSH |
| Cloud-based | Management service is hosted in a cloud | Operate through a vendor dashboard |
| Controller-based | A controller coordinates multiple devices or network policy | Provision a campus through Catalyst Center |
| Automation-based | Software performs operational tasks | Ansible collects commands from an inventory |
| Infrastructure as code | Reviewed code/data represents managed infrastructure intent | Version files, review a plan and apply through a tool |

The approaches overlap. A cloud-hosted controller is both cloud-based and controller-based, and an automation tool can call its API. User traffic normally does not pass through the cloud management service.

**Infrastructure as code (IaC)** treats infrastructure definitions with practices such as versioning, review and repeatable execution. Declarative definitions describe a desired result; imperative instructions describe operations. IaC often uses declarative tools, but the discipline is not limited to one syntax or tool.

An **idempotent** operation gives the same end state however many times you run it. "Ensure VLAN 20 exists" is idempotent: the first run creates the VLAN and later runs change nothing. A script that blindly sends commands is not, because it acts again on every run. Idempotent tools make drift easy to fix: run the definition again and only the differences change.

A backup records observed configuration. It may become input to a reviewed desired-state definition, but copying yesterday's mistakes does not establish today's intent. **Git** is a version-control tool that records changes to project files; a **commit** records a version in that history. Reverting a Git commit changes repository history/state; it does not by itself undo a deployed network change. Review and apply a recovery plan, then verify the network.

**Try it.** (a) Name the approach for each: an engineer opens SSH to R1 and reads its routing table; a team runs its access points from a vendor's hosted dashboard; a tool runs the same `show` commands against an inventory of forty switches; reviewed files in Git describe the VLANs, and a tool applies them. (b) Can one product be both cloud-based and controller-based? (c) The approved NTP servers are `10.200.0.10` and `10.200.0.11`, and SW7 has `.10` and `.19`. What is the difference called, and what do you change on SW7? (d) Which is idempotent: "ensure VLAN 20 exists", or a script that creates the next free VLAN number each time it runs? (e) A change applied from Git broke a site, and you revert the commit. Is the network repaired? (f) Is last night's configuration backup the source of truth?

:::solution
(a) Device-based. Cloud-based. Automation-based. Infrastructure as code.

(b) Yes. A cloud-hosted controller is both, and an automation tool can call its API. The approaches overlap.

(c) Configuration drift. Keep `.10`, remove `.19` and add `.11`. Then check the configuration and the synchronization separately.

(d) "Ensure VLAN 20 exists". Its first run creates the VLAN and later runs change nothing. The other script adds a VLAN on every run.

(e) No. The revert changes the repository only. Apply a reviewed recovery plan, then verify the network.

(f) No. A backup records observed state, mistakes included. The source of truth is the approved record of desired state.
:::

## Verify and troubleshoot

Separate the question being tested. A controller marked “unreachable” may indicate a blocked management protocol, bad credentials, stale collection or loss of IP transport. Users continuing to work narrows the impact but does not identify the cause.

For example, a VTY access-class can block the controller's SSH source while user traffic through the switch is unaffected. Inspect the ACL and test from the controller's exact source address.

For overlay trouble, check the underlay first: tunnel-endpoint addresses, routes in both directions and MTU. Small pings can succeed while full-size packets fail, so test with a 1550-byte packet and the don't-fragment bit set.

For drift, compare approved intent with the actual relevant state. If the desired NTP set is `10.200.0.10` and `10.200.0.11` but the device has `.10` and `.19`, retain `.10`, remove the unintended `.19` and add `.11`. Afterward check configuration and synchronization separately.

| Symptom | Check | Cause |
|---|---|---|
| Controller marks a switch unreachable; its users are fine | From the controller's source address, test SSH and SNMP to the switch; read the VTY `access-class` | Management path blocked or credentials changed; the data plane is unaffected |
| A controller job reports success but the service does not work | `show ntp associations` (or the relevant `show`) on the device | The job proved the configuration was accepted, not that the service works |
| Overlay pings succeed; file transfers stall | `ping` the far tunnel endpoint with `size 1550` and `df-bit` | Underlay MTU too small for the 50-byte VXLAN overhead |
| Overlay endpoints unreachable from one edge only | The underlay route to the far tunnel endpoint's address | Underlay routing, not the overlay |
| A setting you changed by CLI reverts after the next controller job | The controller's intended configuration for that device | The job re-applied the controller's intent; your manual change was drift. Change the intent instead |
| Nobody can provision anything; traffic flows | Controller cluster health | Management-controller outage; forwarding never depended on it |

The last row is the idea to carry into the exam: separate which plane failed from which plane the symptom appears in.

**Try it.** (a) A controller marks a switch "unreachable". Name four things that can cause this. (b) The users on that switch work normally. What does that tell you, and which test do you run? (c) Pings across the overlay succeed, and file transfers stall. Name the likely cause and the check. (d) Overlay endpoints are unreachable from one edge only. Where do you look? (e) You correct a setting by CLI, and it reverts after the next controller job. Why, and what do you do? (f) A controller that only manages and provisions is down. Does user traffic stop?

:::solution
(a) A blocked management protocol, bad credentials, stale collection, or loss of IP transport.

(b) It narrows the impact: the data plane is unaffected. It does not identify the cause. From the controller's exact source address, test SSH and SNMP to the switch, and read the VTY `access-class`.

(c) The underlay MTU is too small for the 50-byte VXLAN overhead. Ping the far tunnel endpoint with `size 1550` and `df-bit`.

(d) At the underlay, not the overlay. Check the underlay route to the far tunnel endpoint's address.

(e) Your manual change was drift, and the job applied the controller's intent again. Change the intent on the controller.

(f) No. Nobody can provision anything, but forwarding never depended on that controller.
:::

## Exam focus

- Sort activities into planes: forwarding, ACL filtering and VLAN tagging are data; OSPF, STP and ARP are control; SSH, SNMP and syslog are management.
- Traditional networks distribute the control plane across devices; controller-based networks centralize it. Either can be automated.
- Northbound is controller to applications (REST). Southbound is controller to devices (NETCONF, RESTCONF, OpenFlow, OpFlex, SNMP, SSH).
- The underlay carries the tunnels, the overlay is the virtual network and the fabric is both together. VXLAN uses UDP 4789 and a 24-bit VNI, adds 50 bytes and does not encrypt.
- Name the five management approaches and know that one deployment can be several at once. A successful job is not a verified result.
- Catalyst Center (formerly DNA Center) is the campus controller: Design, Policy, Provision, Assurance; REST Intent API northbound. SD-Access uses LISP (control), VXLAN (data) and TrustSec SGTs (policy). SD-WAN uses Manager, Controller (OMP), Validator and WAN edge routers with IPsec tunnels.
