---
title: Separate a network path from an application service
environment: mixed
devices: ["1 × Catalyst 2960 (SW1)", "1 × PC-PT (PC-A)", "1 × Server-PT (Server-A)", "Supplied architecture and power worksheets"]
minutes: 45
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Build an office LAN and prove that its switch and server do different jobs. Then investigate a web-service failure while the same network still carries ping traffic. Finish with design worksheets: choose devices for an expansion, trace and count paths in campus, data-center and WAN plans, place services on premises or in the cloud, and diagnose a PoE switch from its output.

Chapter 01 already followed traffic through a router. Here the practical setup stays on one LAN so you can concentrate on device roles. The design worksheets extend those roles to a campus, WAN and wireless expansion without requiring their later configuration commands. All nine steps are the core and take about 45 minutes: about 20 in Packet Tracer (Steps 1–4 and 9) and 25 on paper (Steps 5–8). There is no extension. The Packet Tracer steps and the Challenge were run in Packet Tracer 9.0.1, and the messages quoted are what it showed.

## Topology

Start a new Packet Tracer file. Use a 2960, PC-PT and Server-PT. The switches in this exercise do not need PoE simulation; the power case uses supplied values.

```diagram
{"type":"topology","title":"Office client and web server","caption":"SW1 forwards local frames; Server-A supplies the requested web page.","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"192.0.2.10/24","x":2,"y":3},{"id":"SW1","kind":"switch","label":"SW1","sub":"2960","x":6,"y":3},{"id":"S","kind":"server","label":"Server-A","sub":"192.0.2.20/24","x":10,"y":3}],"links":[{"from":"A","to":"SW1", "label": "Copper straight-through","fromLabel":"Fa0","toLabel":"Fa0/1"},{"from":"SW1","to":"S", "label": "Copper straight-through","fromLabel":"Fa0/2","toLabel":"Fa0"}]}
```

| Connection | Cable |
|---|---|
| PC-A FastEthernet0 → SW1 FastEthernet0/1 | Copper straight-through |
| Server-A FastEthernet0 → SW1 FastEthernet0/2 | Copper straight-through |

| Device | IPv4 address | Mask | Gateway and DNS |
|---|---|---|---|
| PC-A | 192.0.2.10 | 255.255.255.0 | Leave blank |
| Server-A | 192.0.2.20 | 255.255.255.0 | Leave blank |

Both endpoints share the supplied local subnet. There is no router, Internet path, DNS service or DHCP requirement. Use the numeric server address in each test. Packet Tracer shows `0.0.0.0` in an unused Default Gateway or DNS Server field; leave it.

## Step 1: Build and document the office LAN

Place, label and cable the three devices. On each endpoint, use **Desktop → IP Configuration → Static** and enter its row from the table. Read it back before continuing.

Open SW1's CLI, decline the initial configuration dialog if offered (the 2960 in Packet Tracer 9.0.1 does not offer it), and name the switch. If the prompt already reads `Switch(config)#`, the Config tab entered the first two commands for you when you set the display name; continue from `hostname SW1`. `description` attaches a label to an interface so that anyone reading the configuration can see what should be plugged in there. It changes nothing about how the port forwards. `show interfaces status`, from this chapter's "Reading the output" section, then lists every port with its description and link state.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface fastethernet0/1
SW1(config-if)# description PC-A
SW1(config-if)# exit
SW1(config)# interface fastethernet0/2
SW1(config-if)# description Server-A
SW1(config-if)# end
SW1# show interfaces status
```

:::expected
The two ports reach `connected` after initialization: the row for `Fa0/1` shows Name `PC-A` and the row for `Fa0/2` shows `Server-A`, each with `connected`, VLAN `1`, `a-full` and `a-100`. Every other port reads `notconnect`. The list is longer than one screen: press Space for the rest or `q` to stop. If the compact command is unavailable in your version, use `show interfaces fastethernet0/1` and `show interfaces fastethernet0/2`. Match the real cable endpoints to the descriptions rather than treating a description as proof.
:::

```state
{"status":"LAN built and documented","cabled":true,"addressed":true,"led":true,"focus":["SW1"],"chips":[{"node":"SW1","text":"SW1#"}],"rows":[["Fa0/1 description","PC-A"],["Fa0/2 description","Server-A"],["Port state","connected","ok"]]}
```

## Step 2: Establish two different baseline tests

On Server-A, open **Services → HTTP** and check that **HTTP** is **On**; it is by default. In the file list, click **(edit)** beside **index.html**. Replace the line that begins `<hr>Welcome to Cisco Packet Tracer` with `<hr>Office service baseline`, click **Save**, and answer **Yes** when asked whether to overwrite the file. Seeing your own text in the browser later proves the reply came from this server.

On PC-A's **Desktop → Command Prompt**, run:

```text
ping 192.0.2.20
```

Repeat once if the first attempt loses an initial request while the topology becomes ready. Then use **Desktop → Web Browser** and visit **http://192.0.2.20**. Record the visible page text. Save the project as **02-office-baseline.pkt**.

:::expected
The repeated ping receives four replies with `TTL=128`, and the browser obtains the page: the heading Cisco Packet Tracer with your line, Office service baseline, under it. Ping tests this ICMP exchange; the browser tests the HTTP service. The path for both is PC-A → SW1 → Server-A. Server-A is an endpoint supplying a service, while SW1 forwards the local frames.
:::

```state
{"status":"Baseline works","tone":"ok","cabled":true,"addressed":true,"focus":["A","S"],"flows":[{"path":["A","SW1","S"],"back":true,"label":"ping 192.0.2.20","tags":{"SW1":"Forwards the local frame"},"backTags":{"S":"Answers the ICMP echo"}},{"path":["A","SW1","S"],"back":true,"label":"Browse http://192.0.2.20","tags":{"SW1":"Same path as the ping"},"backTags":{"S":"HTTP service returns the page"}}],"chips":[{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["ping 192.0.2.20","Replies","ok"],["http://192.0.2.20","Page received","ok"],["Path for both","PC-A → SW1 → Server-A"],["Project file","02-office-baseline.pkt"]]}
```

## Step 3: Stop the service and collect evidence

On Server-A, change **Services → HTTP → Off**. Leave **HTTPS**, beside it, as it is. Keep its power, Ethernet connection and address unchanged. On PC-A, repeat the same ping. Close and reopen the Web Browser and request **http://192.0.2.20** again.

Leave HTTP off while you record the results. In Packet Tracer 9.0.1 a browser window left open keeps showing the page it already loaded, and a reopened one starts empty. If the browser still shows the old page, that is a page it kept, not a new response: request the address again, or watch the new request in Simulation mode.

:::expected
New pings still receive replies, while a fresh HTTP request fails: Packet Tracer 9.0.1's browser shows `Server Reset Connection`. Other versions may word the error differently or time out. The network path is the same for both tests, so the path is not the fault. The evidence that identifies the cause is the server's own HTTP setting: Off.

HTTPS is a separate service with its own switch. While it stays On, `https://192.0.2.20` still returns the page although `http://192.0.2.20` fails: one server, one path, two services in different states.

If your version does not show a clear failure, use these supplied observations for the written record: ICMP replies arrive; a new HTTP request gets no response; the server's HTTP setting is Off.
:::

```state
{"status":"Service stopped","tone":"bad","cabled":true,"addressed":true,"focus":["S"],"flows":[{"event":["S"],"wait":1.6,"tone":"warn","tags":{"S":"HTTP set to Off"}},{"path":["A","SW1","S"],"back":true,"label":"ping 192.0.2.20","backTags":{"S":"Still answers the ICMP echo"}},{"path":["A","SW1","S"],"label":"Fresh request for http://192.0.2.20","stop":"S","stopText":"HTTP Off · no service response"}],"chips":[{"node":"S","text":"HTTP On","tone":"ok","until":0},{"node":"S","text":"HTTP Off","tone":"bad","from":0}],"rows":[["ping 192.0.2.20","Replies","ok"],["Fresh HTTP request","No service response","bad"],["Power, cable, address","Unchanged"]]}
```

## Step 4: Restore the application and retest

On Server-A, return HTTP to **On**. Close and reopen PC-A’s browser, request **http://192.0.2.20**, and compare the page with your baseline. Repeat the ping.

:::expected
Both tests work again, and the page shows Office service baseline as before. Your explanation identifies the stopped HTTP service and the evidence for it. Changing the switch's address, replacing the cable or introducing a router would not have restored the service setting.
:::

```state
{"status":"Service restored","tone":"ok","cabled":true,"addressed":true,"focus":["S"],"flows":[{"event":["S"],"wait":1.6,"tags":{"S":"HTTP set back to On"}},{"path":["A","SW1","S"],"back":true,"label":"Fresh request for http://192.0.2.20","backTags":{"S":"HTTP service returns the page"}},{"path":["A","SW1","S"],"back":true,"label":"ping 192.0.2.20","backTags":{"S":"Answers the ICMP echo"}}],"chips":[{"node":"S","text":"HTTP Off","tone":"bad","until":0},{"node":"S","text":"HTTP On","tone":"ok","from":0}],"rows":[["http://192.0.2.20","Page received","ok"],["ping 192.0.2.20","Replies","ok"],["Cause of the failure","Stopped HTTP service"]]}
```

## Step 5: Choose devices and predict the firewall's decisions

Work this step on paper. For each row, give the device or decision and one sentence of reasoning before you open the answer.

| # | Situation | Decide |
|---|---|---|
| 1 | A shop adds two APs for customer Wi-Fi. Nobody on site manages the network. | Autonomous APs or lightweight APs with a WLC? |
| 2 | An office floor gets 30 APs. A new Wi-Fi password must reach every AP at once. | Autonomous APs or lightweight APs with a WLC? |
| 3 | Six department networks in one building must route to each other at full port speed. | Router or Layer 3 switch? |
| 4 | The office must connect to its provider and build a VPN to another site. | Router or Layer 3 switch? |
| 5 | A stateful firewall's policy: inside hosts may open web connections to the Internet; nothing from the Internet may open a connection inward. Inside host 192.0.2.25 sends TCP from port 50123 to 203.0.113.50 port 443. | Forwarded or dropped? What does the firewall record? |
| 6 | The server replies from 203.0.113.50 port 443 to 192.0.2.25 port 50123. No rule permits inbound traffic. | Forwarded or dropped? Would a router filtering with an access list behave the same way? |
| 7 | An Internet host, 198.51.100.9, sends TCP to 192.0.2.25 port 22. | Forwarded or dropped? |
| 8 | An HTTPS request to the DMZ web server is allowed by the firewall policy, but it carries a known exploit. | Which device can drop it: an inline IPS or an IDS? |

:::solution
1. Autonomous APs. With two APs there is little to coordinate, and each is configured on its own.
2. Lightweight APs with a WLC. The controller pushes the new setting to all 30 APs and coordinates their channels and power.
3. A Layer 3 switch. It routes between local networks in hardware at full port speed and has many Ethernet ports.
4. A router. It offers WAN interfaces and edge services such as VPNs that a switch usually lacks.
5. Forwarded: the policy permits inside-to-outside web traffic. The firewall records the connection: both addresses, both ports and TCP.
6. Forwarded, because it matches the connection recorded in row 5. A router's access list keeps no record of earlier packets, so it would need an explicit rule to let this reply in.
7. Dropped. It matches no recorded connection and no permit rule.
8. The inline IPS. It sits in the forwarding path and can drop traffic that matches an attack signature. An IDS watches a copy and can only raise an alert. A firewall answers "is this connection allowed?"; the IPS answers "does this allowed traffic contain an attack?"
:::

```state
{"status":"Devices chosen · firewall predicted","cabled":true,"addressed":true,"chips":[{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["2 APs · 30 APs","Autonomous · WLC"],["Inside routing · WAN edge","Layer 3 switch · router"],["Reply to an inside request","Allowed by connection state","ok"],["New inbound connection","Dropped","bad"],["Exploit in allowed traffic","Inline IPS drops it"]]}
```

## Step 6: Read paths and failure dependencies

Draw these three small plans on paper. Trace the stated exchange, then cross out the failed device and decide whether another listed path remains.

| Plan | Connections and test |
|---|---|
| Campus | Access-A and Access-B each connect to CC1 and CC2. Both CC devices provide combined distribution/core functions. Trace Access-A to Access-B; then remove CC1. |
| Data center | Leaves L1 and L2 each connect to spines S1 and S2. Server-X attaches to L1; Server-Y attaches to L2. Trace X to Y; then remove S1. |
| WAN | Branch-A and Branch-B each connect only to HQ. Trace Branch-A to Branch-B; then remove HQ. |

Nothing here is configured. Assume the design forwards over any listed path that survives.

:::expected
The campus is two-tier despite having two CC switches; a path can remain through CC2. The spine-leaf path is X → L1 → a spine → L2 → Y; S2 remains after S1 fails. The WAN's only interbranch path uses HQ, so that path is lost. Each branch's own LAN keeps working.
:::

Now count links to choose a design. A full mesh of n sites or switches needs n(n − 1) / 2 links.

| Case | Count | Then decide |
|---|---|---|
| A campus of five buildings, each with one distribution switch | Links for a full mesh between the distribution switches, and links to a core of two switches (one link from each distribution switch to each core switch) | Which needs fewer links? |
| The same campus grows to ten buildings | The same two counts | Two-tier or three-tier, and why? |
| HQ and five branches | Links for hub-and-spoke through HQ, and for a full mesh of all six sites | Which survives the loss of HQ for branch-to-branch traffic? |

:::solution
Five buildings: a full mesh needs 5 × 4 / 2 = **10** links, and a two-switch core needs 5 × 2 = **10** links, so they tie. Ten buildings: a full mesh needs 10 × 9 / 2 = **45** links, against 10 × 2 = **20** through a core. Choose three-tier: the core joins the distribution blocks, and each new building adds only two links instead of a link to every existing building.

HQ and five branches: hub-and-spoke needs **5** links, one per branch; a full mesh of six sites needs 6 × 5 / 2 = **15**. Only the mesh keeps branch-to-branch traffic working when HQ fails. A partial mesh adds direct links only between the branches that need them.
:::

```state
{"status":"Paper paths traced and counted","cabled":true,"addressed":true,"chips":[{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["Campus (two-tier), no CC1","Path remains via CC2","ok"],["Spine-leaf, no S1","X → L1 → S2 → L2 → Y","ok"],["WAN, no HQ","Interbranch path lost","bad"],["Ten buildings","Mesh 45 · core 20 → three-tier"],["Six sites","Hub-and-spoke 5 · mesh 15"]]}
```

## Step 7: Diagnose a SOHO box and place services

Work this step on paper. Give each answer with its reason.

| # | Situation | Decide |
|---|---|---|
| 1 | A home office has one appliance that acts as switch, AP, DHCP server, router and NAT device. A laptop joins the Wi-Fi and receives 192.168.1.23/24 with gateway 192.168.1.1. A wired PC prints to the local printer. Neither can open any website. | Which of the five functions are proven to work, and where do you look next? |
| 2 | Machine-control servers must sit next to a production line, with very low delay, and their data must stay on site by company policy. | On-premises or cloud? |
| 3 | A ticket-sales site normally runs on two servers but expects ten times its normal traffic for two days when a concert goes on sale. | On-premises or cloud, and which cloud characteristic matters? |
| 4 | A company rents virtual machines and installs its own operating systems and applications on them. | IaaS, PaaS or SaaS? |
| 5 | Developers upload their application code to a managed platform that runs it. | IaaS, PaaS or SaaS? |
| 6 | Staff use a hosted email application through a web browser. | IaaS, PaaS or SaaS? |
| 7 | An office reaches its cloud-hosted accounting application only across the Internet. The Internet link fails. | What still works, and what does not? |

:::solution
1. The AP works (the laptop associated), DHCP works (it received an address), and the switch works (the wired PC reaches the printer). The fault is on the path off the LAN: the routing and NAT function toward the Internet port, or the provider connection itself.
2. On-premises: the data must stay on site and the servers need very low delay.
3. Cloud. **Rapid elasticity** lets capacity expand for the two days and contract afterwards, without buying hardware that sits idle.
4. IaaS: the provider supplies virtual machines, storage and networks; the customer runs its own operating systems.
5. PaaS: the provider runs the platform; the customer supplies only the application code.
6. SaaS: the provider supplies a ready-to-use application.
7. Everything local still works: wired and wireless clients, local servers and printers. The cloud application is unreachable even though every local device is healthy.
:::

```state
{"status":"SOHO and cloud decided","cabled":true,"addressed":true,"chips":[{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["SOHO fault","Path to the Internet, not AP or DHCP"],["Control servers","On-premises"],["Two-day traffic peak","Cloud · elasticity"],["VMs · code · email app","IaaS · PaaS · SaaS"]]}
```

## Step 8: Diagnose a PoE switch from its output

The lab's 2960-24TT has no PoE, so this step uses supplied output from a PoE switch. Read the budget table first, then each port line. The **Power** column is what the port has allocated and **Class** is what the device announced.

```output SW-POE# show power inline
Module   Available     Used     Remaining
          (Watts)     (Watts)    (Watts)
------   ---------   --------   ---------
1           120.0       90.8        29.2
Interface Admin  Oper       Power   Device              Class Max
                            (Watts)
--------- ------ ---------- ------- ------------------- ----- ----
Gi1/0/1   auto   on         15.4    Ieee PD             3     30.0
Gi1/0/2   auto   on         15.4    Ieee PD             3     30.0
Gi1/0/3   auto   on         30.0    Ieee PD             4     30.0
Gi1/0/4   auto   on         30.0    Ieee PD             4     30.0
Gi1/0/5   auto   power-deny 0.0     Ieee PD             4     30.0
Gi1/0/6   off    off        0.0     n/a                 n/a   30.0
Gi1/0/7   auto   off        0.0     n/a                 n/a   30.0
```

1. Check the budget: do the four powered ports add up to the Used figure?
2. A new AP on Gi1/0/5 stays dark. Why? Would moving it to Gi1/0/8 help?
3. A class 3 IP phone on Gi1/0/6 stays dark. What is the cause, and what command fixes it?
4. Gi1/0/7 has a cable connected, but nothing is powered. Name two possible causes.
5. Another switch has 60 W remaining, but the free port's Max is 15.4 W. Will a class 4 AP get power there?

:::solution
1. Yes: 15.4 + 15.4 + 30.0 + 30.0 = 90.8 W used, and 120.0 − 90.8 = 29.2 W remaining.
2. A class 4 AP needs a 30 W allocation, and only 29.2 W remain, so the switch detected it and denied power (`power-deny`). Moving it to another port on the same switch changes nothing: the budget is shared by the whole switch. The fixes are a larger budget, fewer powered devices on this switch, or moving the AP to another switch.
3. Admin `off` means `power inline never` is configured on the port. Enter `power inline auto` under interface Gi1/0/6. The phone is class 3 and needs 15.4 W, which fits in the 29.2 W remaining, leaving 13.8 W.
4. Admin `auto` with Oper `off` and no class means no powered device was detected. The attached device does not support PoE, such as an ordinary PC, or a damaged cable prevents detection.
5. No. The switch budget is large enough, but the port fails the per-port check: it can supply only 15.4 W and the AP needs a 30 W allocation. Check both the port capability and the total budget.
:::

```state
{"status":"PoE output diagnosed","cabled":true,"addressed":true,"chips":[{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["Remaining budget","120.0 − 90.8 = 29.2 W"],["Gi1/0/5 class 4 AP","power-deny: needs 30 W","bad"],["Gi1/0/6","power inline never","warn"],["15.4 W port, 30 W need","Fails the per-port check","bad"]]}
```

## Step 9: Save and explain the working result

Save the switch's configuration:

```ios SW1
SW1# copy running-config startup-config
```

Accept the destination filename with Enter and wait for `[OK]`. Save **02-components-complete.pkt** with HTTP enabled. Keep your baseline, failure and recovery observations together.

:::expected
The final file contains the restored service, and the notes distinguish three kinds of evidence: port state, an ICMP exchange and an HTTP response. The architecture worksheet names the roles and shows where each remaining or missing path goes.
:::

```state
{"status":"Saved","tone":"ok","cabled":true,"addressed":true,"focus":["SW1"],"chips":[{"node":"SW1","text":"SW1#"},{"node":"S","text":"HTTP On","tone":"ok"}],"rows":[["SW1 configuration","Saved to startup-config","ok"],["Project file","02-components-complete.pkt"],["Evidence","Port state · ICMP · HTTP"]]}
```

## Troubleshooting

| Symptom | Useful check |
|---|---|
| Neither ping nor HTTP works | Inspect endpoint address/mask entries, cable endpoints, power and port states before focusing on HTTP. |
| Ping works but a fresh page request fails | Read the actual HTTP setting and numeric URL; a ping result does not prove application availability. |
| An old page remains after HTTP is off | Close and reopen the Web Browser and request the URL again; a window left open keeps the page it already loaded. |
| A diagram looks redundant | Trace the actual surviving connections and identify shared dependencies. Do not infer redundancy from two lines alone. |
| An AP allocation does not fit | Check per-port capability and remaining total budget separately, using the same source-side units. |

## Challenge

Add **PC-B** to SW1 FastEthernet0/3 with copper straight-through. Assign **192.0.2.30**, mask **255.255.255.0**, and no gateway or DNS. Verify its ping and HTTP request to Server-A.

Without changing the configuration, predict which tests would fail for both clients if HTTP stopped, and which would fail if Server-A were powered off. Explain which evidence would distinguish the two cases.

:::solution
PC-B reaches the server locally through SW1. With HTTP stopped but the host/network otherwise working, both clients can still receive ping replies but cannot obtain new HTTP responses. With Server-A powered off, neither client receives ping replies or new HTTP responses from it.

A complete answer gives the two predictions and checks the server's actual service/power state. An unknown host's failed ping alone would not prove that it was powered off.

In the Packet Tracer run the two cases looked different on every test. With only HTTP stopped, the ping was answered and the browser showed `Server Reset Connection`. With Server-A powered off (the power button is on its **Physical** tab), the link to SW1 turned red, the ping printed `Request timed out.` four times and the browser showed `Request Timeout`. Powered on again, the server kept its address, its HTTP setting and the edited page, and answered within a minute, once the switch port had finished initializing. Leave the server powered on with HTTP On, verify both clients, and save a separate challenge file.
:::
