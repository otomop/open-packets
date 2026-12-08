---
id: wireless-architecture
number: 37
title: Wireless architectures
subtitle: Follow AP management, client data and VLANs through each deployment model.
part: wireless
domain: switching
minutes: { lesson: 85, lab: 60 }
summary: Compare autonomous, controller-based and cloud-managed WLANs, follow CAPWAP discovery and forwarding, and choose AP and controller switchport settings from the traffic they actually carry.
objectives:
  v1: ["2.6", "2.7"]
  v2: ["2.2.b"]
prereqs: [wireless-principles, trunks-dtp, inter-vlan-routing, etherchannel, dhcp, dns, aaa-tacacs-radius]
sectionIds:
  Separate management from client forwarding: why-one-ap-is-easy-and-fifty-are-not
  Compare the three architectures: autonomous-lightweight-and-cloud-managed
  Place the controller: where-the-controller-lives-deployment-models
  Follow CAPWAP discovery and forwarding: capwap-the-tunnel-between-ap-and-wlc
  Choose the AP operating mode: ap-modes-what-job-the-radio-does
  Recognize controller interfaces and profiles: wlc-ports-and-interfaces
  Configure the AP and controller links: access-or-trunk-and-lag-cabling-the-pieces
  Verify the design one layer at a time: verify-and-troubleshoot
  Exam focus: exam-focus
sources:
  - { title: "Cisco Unified Wireless Network Solution Guide — architecture and split MAC", url: "https://www.cisco.com/c/en/us/products/collateral/wireless/unified-wireless-network-sg.html" }
  - { title: "RFC 5415 — CAPWAP protocol", url: "https://www.rfc-editor.org/rfc/rfc5415" }
  - { title: "Cisco — DHCP option 43 for lightweight access points", url: "https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wireless-lan-wlan/97066-dhcp-option-43-00.html" }
  - { title: "Cisco AireOS 8.10 — ports and interfaces", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/ports_and_interfaces.html" }
  - { title: "Cisco Catalyst 9800 17.15 — AP operating modes", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m-sniffer-cg.html" }
  - { title: "Cisco Catalyst 9800 — configuration model and tags", url: "https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/213911-understand-catalyst-9800-wireless-contro.html" }
  - { title: "Cisco Catalyst 9800 17.15 — link aggregation", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/17-15/config-guide/b_wl_17_15_cg/m_lacp_pagp.html" }
  - { title: "Cisco Meraki — SSID modes for client IP assignment", url: "https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/SSID_Modes_for_Client_IP_Assignment" }
  - { title: "Cisco Meraki — AP link aggregation configuration", url: "https://documentation.meraki.com/Wireless/Design_and_Configure/Configuration_Guides/Client_Addressing_and_Bridging/MR_Link_Aggregation_Configuration_Guide" }
  - { title: "Cisco Meraki — MR52/53 installation and power", url: "https://documentation.meraki.com/Wireless/Install_and_Get_Started/Installation_Guides/MR52%2F%2F53_Installation_Guide" }
  - { title: "Cisco — Embedded Wireless Controller on AP end-of-sale notice", url: "https://www.cisco.com/c/en/us/products/collateral/wireless/embedded-wireless-controller-catalyst-access-points/wireless-ewc-access-point-eol.html" }
---

You have fifty access points to install, and for every one of them the switch team asks the same question: is this port an access port or a trunk, and which VLANs does it carry? You cannot answer from the AP's model name. The answer depends on where a wireless client's traffic leaves the wireless system and enters a wired VLAN, and that depends on the wireless architecture.

[Chapter 36](#/chapter/wireless-principles) followed a client's frame over the radio to the AP. This chapter follows it from the AP onto the wire, using the access, trunk and native-VLAN rules from [chapter 10](#/chapter/trunks-dtp). By the end you will be able to compare autonomous, controller-based and cloud-managed designs, follow an AP as it finds and joins its controller, name the job of each AP mode, and choose the switchport configuration for an AP or a controller.

## Separate management from client forwarding

:::facts
- CAPWAP uses controller UDP port `5246` for control and `5247` for data.
- In a centrally switched WLAN, client traffic reaches its wired VLAN at the controller. With local switching, it reaches that VLAN at the AP.
- Use an access port for one untagged VLAN; use an 802.1Q trunk when the device must carry tagged VLANs. The frames on the cable decide the port mode, not the name of the architecture.
- CAPWAP control traffic is encrypted with DTLS once the AP starts to join; discovery comes first, unencrypted. CAPWAP data encryption is a separate, optional setting that is off by default.
- An AireOS controller LAG does not negotiate: the switch side uses `channel-group` mode `on`. Catalyst 9800 uses a different configuration model and supports LACP.
:::

Every AP handles three kinds of traffic, and they do not have to share a VLAN or a path:

- The **management plane** is how you configure and monitor the AP: SSH, a web page or a dashboard connection.
- The **control plane** keeps the wireless system running, such as an AP reporting its clients and receiving its channel and power settings.
- The **data plane** is the users' own traffic.

These are functions, not three cables. One Ethernet cable normally carries all of them; the design question is which VLAN each one uses on it.

One earlier idea does much of the work here. A **tunnel** carries one packet inside another, and devices in the path read only the outer addresses, as with VPNs in [chapter 35](#/chapter/vpns-ipsec).

Take an AP with management address `192.168.10.21` and a wireless client in `192.168.20.0/24`. The AP reaches its controller through VLAN 10 and sends the client's traffic to the controller inside a tunnel. The switch sees only the outer packets, which belong to VLAN 10, so the AP needs only an access port in VLAN 10. A trunk would add configuration that carries nothing.

Now change the WLAN to local switching. The AP must put the client's frames directly into VLAN 20. If management stays untagged in VLAN 10, the link needs a trunk with native VLAN 10 and tagged VLAN 20. No IP address changed. The place where client traffic leaves the wireless system did.

**Try it.** (a) Name the three kinds of traffic that every AP handles, and give an example of each. (b) Do the three planes need three cables? (c) Which UDP ports does CAPWAP use for control and for data? (d) An AP with the management address `192.168.10.21` tunnels its clients, in `192.168.20.0/24`, to the controller. Which VLAN do the packets on the AP's cable belong to, and why would a trunk add nothing here? (e) The WLAN changes to local switching, and management stays untagged in VLAN 10. What must the switch port become? Did an IP address change? (f) Is CAPWAP control traffic encrypted? Is CAPWAP data traffic encrypted by default? (g) What decides whether a port is an access port or a trunk: the name of the architecture, or the frames on the cable?

:::solution
(a) The management plane, such as SSH or a dashboard connection to the AP. The control plane, such as the AP reporting its clients and receiving its channel and power settings. The data plane, the users' own traffic.

(b) No. They are functions, not cables. One Ethernet cable normally carries all three, and the design question is which VLAN each one uses.

(c) UDP 5246 for control and UDP 5247 for data.

(d) VLAN 10, because the switch sees only the outer packets of the tunnel. No VLAN 20 frame ever appears on the cable, so an access port in VLAN 10 is enough, and a trunk would add configuration that carries nothing.

(e) A trunk with native VLAN 10 and tagged VLAN 20. No IP address changed. The place where client traffic leaves the wireless system did.

(f) Control traffic is encrypted with DTLS once the AP starts to join; discovery comes first and is unencrypted. Data encryption is optional and off by default.

(g) The frames on the cable. Use an access port for one untagged VLAN, and a trunk when the device must carry tagged VLANs.
:::

## Compare the three architectures

One AP is easy to run by hand. Fifty are not: every SSID, security setting and channel choice must be repeated on each AP, and nothing coordinates the clients that roam between them. The three architectures differ in where that configuration and coordination live.

An **autonomous AP** is self-contained. It holds its own configuration, authenticates its own clients and bridges each SSID straight into a wired VLAN. You manage each one through its own IP address. One SSID in one VLAN needs only an access port; several SSIDs in different VLANs need a trunk, and those VLANs must reach every AP.

A **controller-based AP**, usually called a **lightweight AP**, depends on a **wireless LAN controller (WLC)**. It gets its configuration from the WLC and builds a tunnel to it. Cisco's **split-MAC** design divides the 802.11 work between the two:

| Stays in the lightweight AP | Moves to the WLC |
|---|---|
| Sending beacons and probe responses | Client authentication and security policy |
| Acknowledging and retransmitting frames | Association and roaming between APs |
| Buffering frames for power-saving clients | RF management: each AP's channel and transmit power |
| Encrypting and decrypting each wireless frame | Mapping WLANs to wired VLANs; QoS policy |

The split follows timing. An 802.11 acknowledgement is due within microseconds, too soon for a round trip to a controller several hops away, so the AP sends it. Choosing each AP's channel works best on a device that sees all the APs, so the WLC does it.

A **cloud-managed AP** gets its configuration from a cloud service; Cisco's example is the Meraki dashboard. The AP keeps a management connection to the cloud, but user traffic does not pass through it. In Meraki **bridge mode** the AP bridges client traffic into the local wired VLAN, much as an autonomous AP does. Meraki SSIDs can also use NAT mode or a tunnel to a concentrator, so read the SSID mode before you draw the data path.

| Design | Main configuration location | Example data path | Port implication |
|---|---|---|---|
| Autonomous | Individual AP | Client → AP → local VLAN | Access or trunk, according to tagging |
| Controller, central switching | WLC | Client → AP → CAPWAP → WLC → client VLAN | AP can use access; WLC often needs trunk |
| Controller, local switching | WLC; AP applies local policy | Client → AP → branch VLAN | AP often needs trunk |
| Meraki bridge mode | Cloud dashboard | Client → AP → local VLAN | Access or trunk, according to tagging |

Because management and forwarding are separate, they fail separately. If a bridge-mode AP loses its dashboard connection, its clients keep reaching the local network; you only lose the ability to change and monitor it.

**Try it.** For each AP, say where client traffic enters the wired network and what the AP's switch port must be. (a) A lightweight AP in local mode with one WLAN. (b) An autonomous AP with three SSIDs in three VLANs. (c) A Meraki AP in bridge mode with SSIDs in VLANs 20 and 30 and untagged management in VLAN 10.

:::solution
(a) At the controller, so the AP's cable carries only CAPWAP in the AP management VLAN: an access port.

(b) At the AP, which tags each SSID into its own VLAN: a trunk that carries the management VLAN and the three client VLANs.

(c) At the AP again: a trunk with native VLAN 10 that allows 10, 20 and 30. The dashboard manages the AP but carries none of this traffic.
:::

```diagram
{"type":"topology","title":"Fig 37.1 — The same client VLAN can leave at different devices","caption":"The central WLAN reaches VLAN 20 at WLC1; the locally switched WLAN reaches VLAN 20 at AP2.","nodes":[{"id":"C1","kind":"laptop","label":"Central client","x":1,"y":1},{"id":"AP1","kind":"ap","label":"AP1","sub":"untagged management","x":4,"y":1},{"id":"SW","kind":"switch","label":"SW1","x":7,"y":3},{"id":"WLC","kind":"wlc","label":"WLC1","sub":"client VLAN 20","x":11,"y":1},{"id":"AP2","kind":"ap","label":"AP2","sub":"local VLAN 20","x":4,"y":5},{"id":"C2","kind":"laptop","label":"Local client","x":1,"y":5}],"links":[{"from":"C1","to":"AP1","style":"wireless"},{"from":"AP1","to":"SW","label":"access VLAN 10"},{"from":"SW","to":"WLC","label":"trunk 10,20","accent":true},{"from":"C2","to":"AP2","style":"wireless"},{"from":"AP2","to":"SW","label":"native 10; tagged 20","accent":true}],"trace":{"flows":[{"path":["C1","AP1","SW","WLC"],"label":"Centrally switched client traffic","tags":{"AP1":"Into CAPWAP · UDP 5247 to WLC1","SW":"Outer packet in VLAN 10","WLC":"Leaves the tunnel into VLAN 20"}},{"path":["C2","AP2","SW"],"tone":"alt","label":"Locally switched client traffic","tags":{"AP2":"Local switching · tagged VLAN 20","SW":"Received tagged in VLAN 20"}}]}}
```

## Place the controller

A controller is a function that can run in several places. Its position decides how many APs it serves and how far client traffic travels to reach it. The exam names four deployment models:

| Deployment model | Where the WLC runs | Typical scale | Typical use |
|---|---|---|---|
| Unified (centralized) | Dedicated appliance at a central site | Up to about 6,000 APs | Large campus |
| Cloud-based | Virtual machine in a data center or cloud | Up to about 3,000 APs | Organizations that already run a private cloud |
| Embedded | Inside an access-layer switch | Up to about 200 APs | Small campus or remote site |
| Mobility Express | Inside one of the APs | Up to about 100 APs | Small branch |

The AP counts are the round figures used in Cisco Press CCNA material; real limits depend on the product. Remember the order: the closer the controller sits to the edge, the fewer APs it serves.

A **virtual machine (VM)** is a software-defined computer running on a physical host; [chapter 39](#/chapter/virtualization) covers it. Catalyst 9800-CL is Cisco's controller in VM form.

**Cloud-based controller** and **cloud-managed AP** are different things. A cloud-based controller is still a WLC: its APs discover it, join it with CAPWAP and can tunnel client data to it. A cloud-managed AP has no WLC; the Meraki dashboard manages it and never carries its client data.

Mobility Express is the AireOS-era name for a controller inside an AP. Its Catalyst successor, the Embedded Wireless Controller (EWC) on an AP, has reached end of sale; IOS XE 17.15.x is its final software train.

Placement has a forwarding cost. With a central controller and central switching, a branch laptop printing to a printer in the same room sends every packet across the WAN to the controller and back. FlexConnect, later in this chapter, removes that detour.

**Try it.** (a) Put the four deployment models in order of scale, with the round AP count for each. (b) Where does the controller run in each? (c) One company runs Catalyst 9800-CL in its data center. Another manages its APs from the Meraki dashboard. Which of them has a WLC, and where can client data go in each? (d) With a central controller and central switching, a branch laptop prints to a printer in the same room. Which path do the packets take? (e) Which feature removes that detour? (f) A branch has 40 APs, wants its controller on site, and has no room for an appliance. Which two models fit?

:::solution
(a) Unified, about 6,000. Cloud-based, about 3,000. Embedded, about 200. Mobility Express, about 100. The closer the controller sits to the edge, the fewer APs it serves.

(b) In a dedicated appliance at a central site. In a virtual machine in a data center or cloud. Inside an access-layer switch. Inside one of the APs.

(c) The first. The 9800-CL is a cloud-based controller: its APs join it with CAPWAP and can tunnel client data to it. Cloud-managed APs have no WLC, and the dashboard never carries their client data: in bridge mode the AP puts it into the local wired VLAN.

(d) Across the WAN to the controller and back again.

(e) FlexConnect with local switching.

(f) Embedded, in an access-layer switch, or Mobility Express, in one of the APs.
:::

## Follow CAPWAP discovery and forwarding

A new lightweight AP knows nothing about your WLANs. Before it serves a client it must get an IP address, find a controller, prove its identity and download its configuration. All of that, and later the clients' data, travels in **CAPWAP**, Control and Provisioning of Wireless Access Points.

CAPWAP builds two tunnels between the AP's IP address and the controller's:

| Tunnel | Controller UDP port | Carries | Protection |
|---|---|---|---|
| Control | `5246` | Join, configuration and AP management messages | Encrypted with DTLS |
| Data | `5247` | Client traffic to and from the WLC | Unencrypted by default; DTLS optional |

**DTLS**, Datagram Transport Layer Security, is TLS adapted to UDP. The AP and controller authenticate each other with certificates, then encrypt the session. It is separate from the WPA exchange between a client and the AP.

The outer packet is ordinary IP and UDP between the AP and controller addresses, so routers forward it like any other packet. The AP and its controller can be in different subnets, and a centrally switched client's VLAN does not have to exist at the AP.

An AP joins in a fixed order:

1. It powers up and gets an IP address, mask and gateway, normally from DHCP ([chapter 24](#/chapter/dhcp)).
2. It sends unencrypted CAPWAP discovery requests to UDP `5246` on every controller address it can find, and collects the responses.
3. It chooses a controller and sets up DTLS; each side checks the other's certificate.
4. It joins, first downloading the controller's software image if its own differs.
5. It downloads its configuration and starts serving clients.

Step 2 needs controller addresses. A Cisco AP collects them in four ways:

- a broadcast on its own subnet, which routers do not forward;
- addresses stored from an earlier join or configured on the AP, such as a primary and secondary controller;
- DHCP option 43 in its lease;
- a DNS lookup ([chapter 25](#/chapter/dns)) of `CISCO-CAPWAP-CONTROLLER` in the domain its lease supplied.

An AP that gets discovery responses from several controllers chooses in this order: the primary, secondary or tertiary controller configured on the AP, if one answered; otherwise a controller configured as the master controller; otherwise the controller with the most spare AP capacity. That is why a production AP is given a primary and secondary controller: without them it joins whichever controller is least loaded.

A new AP in a different subnet from its controller has no stored address and its broadcast stays local, so it depends on option 43 or DNS. Option 43 is vendor-specific. For Cisco APs, `f104.c0a8.0a05` means type `f1` (suboption 241), length `04` (one IPv4 address) and the address `c0a8.0a05`, which is `192.168.10.5`.

Building the value is a conversion you should be able to do by hand: each octet of an address becomes two hex digits, and the length is 4 bytes per controller.

- **One controller, `192.168.10.5`.** 192 = `c0`, 168 = `a8`, 10 = `0a`, 5 = `05`. Length 4 = `04`. Value: `f104.c0a8.0a05`.
- **Two controllers, `192.168.10.5` and `10.10.10.10`.** The second address is `0a0a0a0a`. Two addresses are 8 bytes, so the length is `08`. Value: `f108.c0a8.0a05.0a0a.0a0a`. The dots only group digits for readability; IOS ignores them.

**Try it.** Write the option 43 value for a single controller at `172.16.1.10`.

:::solution
172 = `ac`, 16 = `10`, 1 = `01`, 10 = `0a`, and one address is length `04`. The value is `f104.ac10.010a`, entered as `option 43 hex f104.ac10.010a`. A common mistake is writing 10 as `10`: that is decimal 16.
:::

```ios R1 — example inside the AP DHCP pool
R1(config)# ip dhcp pool AP-MGMT
R1(dhcp-config)# network 192.168.10.0 255.255.255.0
R1(dhcp-config)# default-router 192.168.10.1
R1(dhcp-config)# option 43 hex f104.c0a8.0a05
R1(dhcp-config)# exit
```

Option 43 supplies only an address. The AP still needs a route to the controller, UDP `5246` and `5247` permitted along the path, and a valid certificate.

Packet Tracer 9.0.1 does not accept the `hex` form. Its router offers only `option 43 ip 192.168.10.5`, and the simulator's lightweight AP joins a controller in another subnet with it; the lab's optional Step 12 runs it. On real Cisco equipment, use the hex value built above.

```diagram
{"type":"sequence","title":"Fig 37.2 — From an IP address to a registered AP","actors":["AP","DHCP server","WLC"],"steps":[{"from":0,"to":1,"label":"Obtain IP settings","note":"lease, gateway and optional discovery information"},{"from":0,"to":2,"label":"CAPWAP discovery","note":"UDP 5246; before the DTLS session"},{"from":2,"to":0,"label":"Discovery response"},{"from":0,"to":2,"label":"Establish DTLS and join","note":"certificate and compatibility checks","accent":true},{"from":2,"to":0,"label":"Configuration and operational state"},{"from":0,"to":2,"label":"Centrally switched client data","note":"UDP 5247; separate data-encryption policy"}],"caption":"A lease proves address allocation; a registered AP record proves that discovery and the subsequent join completed."}
```

Once the AP is running, centrally switched client traffic uses the data tunnel. The AP removes the wireless encryption from the client's frame, wraps the frame in a CAPWAP packet and sends it to the controller on UDP `5247`. The controller unwraps it and forwards it into the client's VLAN. Return traffic takes the reverse path.

Follow one frame to see every header. A client on WLAN `STAFF`, `192.168.20.50`, sends to a server at `192.168.30.10`. The AP is `192.168.10.21`, the controller is `192.168.10.5`, and the controller maps `STAFF` to VLAN 20.

```output One client frame, centrally switched
1. Radio, client to AP, encrypted by WPA2 or WPA3:
   [802.11] [IP 192.168.20.50 → 192.168.30.10] [data]

2. AP to its switch port, untagged in VLAN 10:
   [IP 192.168.10.21 → 192.168.10.5] [UDP 5247] [CAPWAP]
   [802.11] [IP 192.168.20.50 → 192.168.30.10] [data]

3. Switches and routers read the outer addresses only.

4. Controller removes the outer headers and sends the
   frame out of its trunk, tagged VLAN 20:
   [tag 20] [IP 192.168.20.50 → 192.168.30.10] [data]

5. The VLAN 20 gateway routes it to 192.168.30.10.
```

Two things follow from the walk. The switch port facing the AP carries no client VLAN. Client data crosses it only as CAPWAP between `192.168.10.21` and `192.168.10.5`, and that, like the AP's own DHCP and ARP, is untagged in VLAN 10, which is why it is an access port in VLAN 10. And the client's subnet, `192.168.20.0/24`, has to exist in only one place, on the controller's trunk and its gateway, however many APs serve it.

:::trap Radio encryption is not tunnel encryption
WPA2 and WPA3 protect the radio link, and that protection ends at the AP. On the wired path to the controller, client data is encrypted only if CAPWAP data DTLS is enabled or the application encrypts it, as HTTPS does. Only the control tunnel is always encrypted.
:::

## Choose the AP operating mode

A lightweight AP's mode sets its job. **Local** is the default. The other modes turn the AP into a branch AP, a sensor or a wireless link.

| Mode | Main job | Ordinary wireless clients? |
|---|---|---|
| Local | Default. Serve clients and tunnel their data to the WLC; scan other channels between transmissions | Yes |
| FlexConnect | Serve a branch: switch client traffic locally and keep working if the WLC is unreachable | Yes |
| Monitor | Dedicated sensor for rogue devices, intrusion detection and location | No |
| Sniffer | Capture 802.11 frames on one channel and send them to a PC running an analyzer such as Wireshark | No |
| Rogue detector, legacy AireOS | Radios off; watch the wired network for MAC addresses of rogue devices that other APs heard | No |
| SE-Connect | Spectrum analysis: feed a PC running spectrum-analysis software to find interference | No |
| Bridge/mesh | Link networks or mesh APs over a wireless backhaul | Depends on model/design |
| Flex+Bridge | FlexConnect operation on a mesh AP | Yes |

To sort them: local and FlexConnect serve clients, bridge modes carry traffic between APs, and the rest observe. A sniffer captures Wi-Fi frames on one channel; SE-Connect analyzes raw radio energy, including interference that is not Wi-Fi.

Take **FlexConnect** at a branch whose controller sits at headquarters across a WAN. For each WLAN you choose central switching, where data is tunneled to the WLC, or **local switching**, where the AP puts data straight into a branch VLAN and the printing detour disappears.

If the WAN fails, the AP loses its controller and enters standalone mode. Locally switched WLANs keep forwarding for connected clients. Whether a new client can join depends on authentication, a separate setting from switching. The AP can check a pre-shared key itself, so a PSK WLAN keeps accepting clients. An 802.1X WLAN needs a RADIUS server; if the only one is at headquarters, new clients fail until the WAN returns. New clients also need DHCP that is reachable at the branch.

**Try it.** (a) Which mode is the default, and what does an AP in it do? (b) Name the mode for each job: a dedicated sensor for rogue devices; capturing 802.11 frames for Wireshark; finding interference that is not Wi-Fi. (c) Which of those three modes serve ordinary clients? (d) A branch FlexConnect AP has WLAN `STAFF` with local switching and a pre-shared key. The WAN fails. Do connected clients keep working? Can a new client join? (e) The same AP has WLAN `CORP` with 802.1X, and the only RADIUS server is at headquarters. What happens to new clients during the outage? (f) What else must be reachable at the branch before a new client can work?

:::solution
(a) Local. The AP serves clients, tunnels their data to the WLC and scans other channels between transmissions.

(b) Monitor. Sniffer. SE-Connect.

(c) None of them.

(d) Yes. The AP enters standalone mode, and a locally switched WLAN keeps forwarding. A new client can join too, because the AP checks the pre-shared key itself.

(e) They fail until the WAN returns. 802.1X needs a RADIUS server.

(f) DHCP.
:::

## Recognize controller interfaces and profiles

On an AireOS controller, a **port** is a physical connector and an **interface** is a logical item with an IP address and, where relevant, a VLAN.

| AireOS port | Purpose | Connects to |
|---|---|---|
| Distribution system port | Carries AP and client traffic in normal operation | A switch trunk; several ports can form a LAG |
| Service port | Out-of-band management, for example initial setup or recovery | A switch access port |
| Console port | Out-of-band serial management | A terminal, not the network |
| Redundancy port, where present | High-availability link to a peer controller | The peer controller |

| AireOS interface | Purpose |
|---|---|
| Management interface | In-band management such as the web GUI, SSH and RADIUS; on current AireOS it is also the address APs discover and join (the AP-manager function) |
| Dynamic interface | Maps a WLAN to a wired VLAN; has an address in that VLAN plus its gateway and DHCP server. One per client VLAN |
| Virtual interface | An address the controller presents to clients for jobs such as DHCP relay and web authentication; not the clients' default gateway |
| Service-port interface | The address of the service port, for out-of-band management; it must be in a different subnet from the management interface |
| Redundancy management interface | Used with high availability to monitor the peer controller; in the same subnet as the management interface |
| AP-manager interface | On older AireOS releases, a separate address that APs joined; current releases use the management interface for this by default |

A dynamic interface links a WLAN to a VLAN. Suppose WLAN `STAFF` is mapped to a dynamic interface named `users` in VLAN 20. A client that joins `STAFF` gets a VLAN 20 address, and its traffic leaves the controller's distribution port tagged with VLAN 20. That is why the controller's switch port is a trunk.

Give the virtual interface an unused, non-routed address such as `192.0.2.1`; older deployments often used `1.1.1.1`.

Catalyst 9800 replaces this model with IOS XE interfaces plus **profiles** and **tags**. APs join its wireless management interface. A WLAN profile holds the SSID and security settings; a policy profile holds client policy such as the VLAN and central or local switching. A policy tag pairs the two and is assigned to APs. The VLAN in a policy profile does the job of an AireOS dynamic interface. Chapter 38 applies the WLAN settings through the GUI.

**Try it.** (a) On an AireOS controller, what is the difference between a port and an interface? (b) Which port carries AP and client traffic in normal operation, and what does it connect to? (c) The in-band path through a controller's distribution system ports is broken. Which two ports still give you out-of-band access? (d) A site has client VLANs 20, 30 and 40. How many dynamic interfaces does the controller need, and what does each one hold? (e) Is the virtual interface the clients' default gateway? What is it for? (f) The management interface is in `10.10.10.0/24`. May the service-port interface be `10.10.10.50`? (g) On a Catalyst 9800, which profile holds the SSID and security settings, which holds the VLAN, and what pairs the two? (h) Which Catalyst 9800 setting does the job of an AireOS dynamic interface?

:::solution
(a) A port is a physical connector. An interface is a logical item with an IP address and, where relevant, a VLAN.

(b) The distribution system port. It connects to a switch trunk, and several ports can form a LAG.

(c) The service port and the console port.

(d) Three, one for each client VLAN. Each holds an address in its VLAN, plus that VLAN's gateway and DHCP server.

(e) No. It is an address the controller presents to clients for jobs such as DHCP relay and web authentication.

(f) No. The service-port interface must be in a different subnet from the management interface.

(g) The WLAN profile holds the SSID and security settings. The policy profile holds the VLAN. A policy tag pairs them and is assigned to APs.

(h) The VLAN in a policy profile.
:::

## Configure the AP and controller links

Choose each switchport from the frames on its cable: which arrive untagged and which arrive tagged. Applied to the devices in this chapter:

| Device and design | Frames on the cable | Switch port |
|---|---|---|
| Lightweight AP, central switching | Untagged CAPWAP in the AP management VLAN | Access |
| FlexConnect AP, local switching | Untagged management plus tagged client VLANs | Trunk |
| Autonomous AP, several SSIDs | Management plus one VLAN per SSID | Trunk |
| WLC distribution port | Management plus every centrally switched client VLAN | Trunk |

Cisco documents the AireOS distribution port as an 802.1Q trunk even when it carries a single VLAN.

For a centrally switched AP sending only untagged management traffic into VLAN 10:

```ios SW1
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# spanning-tree portfast
SW1(config-if)# no shutdown
```

For an AP that sends untagged management in VLAN 10 and tagged, locally switched users in VLAN 20:

```ios SW1
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 10
SW1(config-if)# switchport trunk allowed vlan 10,20
SW1(config-if)# spanning-tree portfast trunk
SW1(config-if)# no shutdown
```

An AP is an end device, so PortFast from [chapter 15](#/chapter/stp-protection) is appropriate; on a trunk it needs the `trunk` keyword. Both VLANs must exist on the switch, and the native VLAN must match the VLAN the AP leaves untagged.

**Power over Ethernet (PoE)** is part of the same decision, because most APs take their power from the switch. The port must support the PoE standard the AP needs and the switch must have enough power budget left. An underpowered AP can still link up and join but run with reduced radio capability. `power inline auto`, the default on Cisco PoE ports, lets the port detect and power the device; `show power inline` reports what each port was given.

**Link aggregation** gives a controller more capacity and survives a cable failure. An AireOS **LAG** bundles the distribution ports but runs neither LACP nor PAgP, so the switch uses the static mode from [chapter 13](#/chapter/etherchannel), and the port channel is a trunk:

```ios SW1 — two links to an AireOS controller LAG
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# switchport mode trunk
SW1(config-if-range)# switchport trunk native vlan 10
SW1(config-if-range)# switchport trunk allowed vlan 10,20
SW1(config-if-range)# channel-group 1 mode on
```

Three AireOS LAG rules complete the picture. A controller supports one LAG, and enabling it places every distribution port in it. Enabling or disabling LAG takes effect only after the controller reboots. And because all the ports act as one, the management and dynamic interfaces no longer name a physical port: they use the LAG, and if one cable fails, its traffic moves automatically to the remaining links.

Catalyst 9800 appliances also support LACP and PAgP. A few two-port APs bundle too: the Meraki MR52 and MR53 run LACP in passive mode, so the switch uses mode `active`. Check the AP's guide first; a second AP port often has another purpose.

**Try it.** (a) Choose access or trunk for each: a lightweight AP with central switching; a FlexConnect AP with two locally switched WLANs; an autonomous AP with three SSIDs; a WLC distribution port. (b) WLAN `STAFF` maps to a dynamic interface in VLAN 20. Where does a `STAFF` client's traffic enter the wired network, and with which tag? (c) Which AireOS interface do APs discover and join on current releases? Which kind of address does the virtual interface get? (d) Two links run from SW1 to an AireOS controller LAG. Which channel-group mode does SW1 use, and why? (e) An AP sends its management untagged in VLAN 10 and its users tagged in VLAN 20. Give the native VLAN, the allowed list and the PortFast command for its port. (f) An AP joins the controller, and its radios run with reduced capability. What do you check on the switch?

:::solution
(a) Access. Trunk. Trunk. Trunk.

(b) At the controller's distribution port, tagged with VLAN 20. That is why the controller's switch port is a trunk.

(c) The management interface. The virtual interface gets an unused, non-routed address such as `192.0.2.1`.

(d) `channel-group 1 mode on`. An AireOS LAG runs neither LACP nor PAgP.

(e) Native VLAN 10, allowed list `10,20`, and `spanning-tree portfast trunk`.

(f) Its power. `show power inline` reports what the port was given. The port must support the PoE standard the AP needs, and the switch must have budget left.
:::

## Verify the design one layer at a time

When a wireless client cannot connect, start at the cable and work upward:

1. Power and link: `show power inline` and the port's status.
2. Port mode and VLANs: `show interfaces trunk` or `show interfaces fastethernet0/1 switchport`.
3. The AP's address: `show ip dhcp binding` on the DHCP server.
4. The AP's join: `show ap summary` on the WLC.
5. Client service: the client's IP settings and a test to a known destination.

The records below are abbreviated; column layout varies by software.

```output AireOS — show interface summary
Interface Name  Port  Vlan Id   IP Address      Type     Ap Mgr
management      1     untagged  192.168.10.5    Static   Yes     ← untagged here; switch native VLAN 10; AP-manager function
users           1     20        192.168.20.5    Dynamic  No      ← client VLAN mapping, not an AP address
virtual         N/A   N/A       192.0.2.1       Static   No
```

```output SW1 — show interfaces trunk (abbreviated)
Port    Mode  Encapsulation  Status    Native vlan
Fa0/24  on    802.1q         trunking  10             ← untagged management design in this example
Port    Vlans allowed on trunk
Fa0/24  10,20                                       ← both required VLANs admitted
```

Read the two together. The controller sends management untagged, and the switch places untagged frames on Fa0/24 into native VLAN 10. The controller tags `users` with VLAN 20, and the trunk allows VLAN 20. If the trunk allowed only VLAN 10, APs would still join, but no client would get a VLAN 20 address.

Each check proves only its own layer. `show cdp neighbors detail` identifies the AP on a port, not that it joined a controller. An AP listed in `show ap summary`, a command on both AireOS and Catalyst 9800, has joined, but no client has been tested.

Each layer has its own typical fault, and the check for it:

| Symptom | Check | Likely cause |
|---|---|---|
| AP has no power or no link | `show power inline` and the port's status | PoE standard or budget, the cable, or a port that is shut down |
| AP has no IP address | `show ip dhcp binding`; the port's access or native VLAN | Wrong VLAN on the port, or no DHCP pool or relay for the AP's subnet |
| AP has an address but is missing from `show ap summary` | Whether the lease carries option 43 or the DNS name resolves; a route to the controller | A new AP in another subnet with no way to learn the controller's address, or UDP 5246 and 5247 blocked on the path |
| APs joined; centrally switched clients get no address | `show interfaces trunk` on the controller's switch port | The client VLAN is missing from the trunk to the controller, or there is no DHCP for it |
| AP joined; clients of a locally switched WLAN get no address | The mode of the AP's own switch port | The AP is on an access port, so its tagged client frames are dropped |
| During a WAN outage connected branch clients keep working but new 802.1X users cannot join | Where the RADIUS server is | FlexConnect standalone mode with authentication that depends on headquarters |
| AP joined, radios at reduced capability | `show power inline` | The port grants less power than the AP needs |

**Worked diagnosis 1.** A new AP is installed at a branch in `192.168.50.0/24`; the controller is `192.168.10.5` at headquarters. The port is up and delivering power, and `show ip dhcp binding` lists a lease for the AP, yet `show ap summary` never shows it. The first three layers pass, so the fault is discovery. The AP's broadcast stays in the branch subnet, it has no stored controller address, and the branch pool has no option 43. Add `option 43 hex f104.c0a8.0a05` to that pool, or create the `CISCO-CAPWAP-CONTROLLER` record in the domain the lease supplies. The AP joins after it renews its lease.

**Worked diagnosis 2.** After a change window every AP is still listed in `show ap summary`, but `STAFF` clients get `169.254.x.x` addresses. The APs joined, so the management VLAN works end to end. `STAFF` is centrally switched into VLAN 20, so look where VLAN 20 leaves the controller: `show interfaces trunk` on Fa0/24 lists only VLAN 10 as allowed. Someone entered `switchport trunk allowed vlan 10` without `add`. Restore the list with `switchport trunk allowed vlan add 20`, then renew a client's lease to prove it.

**Try it.** A FlexConnect AP at a branch serves WLAN `GUEST` with local switching into VLAN 30 and sends its management untagged in VLAN 10. Its switch port has `switchport mode access` and `switchport access vlan 10`. Predict what works and what fails, then write the port configuration that fixes it.

:::solution
The AP gets its address and joins the controller, because CAPWAP travels untagged in VLAN 10. Clients associate and authenticate, but the AP sends their frames tagged with VLAN 30 and an access port drops tagged frames, so they never get a DHCP address. The port must be a trunk: `switchport mode trunk`, `switchport trunk native vlan 10`, `switchport trunk allowed vlan 10,30` and `spanning-tree portfast trunk`. VLAN 30 must also exist on the switch and have a gateway and DHCP at the branch.
:::

## Exam focus

- Compare autonomous, lightweight and cloud-managed APs: where each is configured and where client traffic enters the wired network.
- Split-MAC: real-time 802.11 work stays in the AP; authentication, roaming, RF management and VLAN mapping move to the WLC.
- Rank the WLC deployment models: unified, cloud-based, embedded, Mobility Express.
- CAPWAP control uses UDP `5246` and is DTLS-encrypted; data uses UDP `5247` with optional encryption. Know the four discovery sources.
- Match each AP mode to its job, and say what a FlexConnect AP still does when its WLC is unreachable.
- Separate AireOS ports (distribution system, service, console, redundancy) from interfaces (management, dynamic, virtual).
- Derive access or trunk, native and allowed VLANs, and PoE from the frames on the cable.
- An AireOS LAG needs `channel-group` mode `on` on the switch.
