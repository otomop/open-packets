---
title: "Separate management access from forwarding"
environment: mixed
devices: ["2 × Packet Tracer 2911 routers", "2 × Packet Tracer PCs", "Paper architecture worksheet"]
minutes: 60
---

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

This lab makes the three planes visible on two routers. You build OSPF (control plane), ping across it (data plane), then block one SSH source with a VTY ACL (management plane) and see that forwarding and OSPF carry on untouched. The OSPF and SSH configuration is revision from chapters 21 and 08.

The core lab, Steps 1–7, takes about 60 minutes. Steps 1–6 (about 45 minutes, in Packet Tracer) end with management access restored and verified. Step 7 (about 15 minutes, on paper) covers what the exam asks you to describe: northbound and southbound APIs, the SD-Access, ACI and SD-WAN components, VXLAN overhead and the five management approaches. Packet Tracer has no VXLAN, and this lab does not use a controller, so those parts stay on paper.

The optional extension, Steps 8–10, adds about 20 minutes: you find and fix configuration drift, apply only the difference and save the result.

Steps 1–6, 8–10 and the Challenge were run in Packet Tracer 9.0.1 on two 2911 routers (IOS 15.1(4)M4), and the output quoted is what it printed. Each step says where the simulator differs from a real router.

## Topology

```diagram
{"type":"topology","title":"Three functions on one routed path","nodes":[{"id":"A","kind":"pc","label":"PC-A","sub":"10.1.1.10/24","x":1,"y":3},{"id":"R1","kind":"router","label":"R1","sub":"2911","x":4,"y":3},{"id":"R2","kind":"router","label":"R2","sub":"2911","x":8,"y":3},{"id":"B","kind":"pc","label":"PC-B","sub":"10.2.2.10/24","x":11,"y":3}],"links":[{"from":"A","to":"R1","toLabel":"Gi0/1"},{"from":"R1","to":"R2","fromLabel":"Gi0/0","toLabel":"Gi0/0","label":"10.0.12.0/30","accent":true},{"from":"R2","to":"B","fromLabel":"Gi0/1"}],"caption":"R1 forwards a PC-A management connection to R2 while R2 terminates that connection."}
```

| Device/port | IPv4 address/mask | Gateway |
|---|---|---|
| PC-A FastEthernet0 | 10.1.1.10 / 255.255.255.0 | 10.1.1.1 |
| R1 Gi0/1 | 10.1.1.1 / 255.255.255.0 | — |
| R1 Gi0/0 | 10.0.12.1 / 255.255.255.252 | — |
| R2 Gi0/0 | 10.0.12.2 / 255.255.255.252 | — |
| R2 Gi0/1 | 10.2.2.1 / 255.255.255.0 | — |
| PC-B FastEthernet0 | 10.2.2.10 / 255.255.255.0 | 10.2.2.1 |

Use copper crossover or Packet Tracer auto-connect for all three direct Ethernet links (PC-to-router and router-to-router). No internet, DNS or default route is required. Keep the router console windows open throughout.

## Step 1: Configure addresses and baseline routing

Create a new file and configure the PCs through Desktop → IP Configuration. Enter these blocks on the fresh routers:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.1.1.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.12.1 255.255.255.252
R1(config-if)# ip ospf network point-to-point
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# router ospf 1
R1(config-router)# router-id 1.1.1.1
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface gigabitethernet0/0
R1(config-router)# network 10.0.12.1 0.0.0.0 area 0
R1(config-router)# network 10.1.1.1 0.0.0.0 area 0
R1(config-router)# end
```

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/1
R2(config-if)# ip address 10.2.2.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.0.12.2 255.255.255.252
R2(config-if)# ip ospf network point-to-point
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# router ospf 1
R2(config-router)# router-id 2.2.2.2
R2(config-router)# passive-interface default
R2(config-router)# no passive-interface gigabitethernet0/0
R2(config-router)# network 10.0.12.2 0.0.0.0 area 0
R2(config-router)# network 10.2.2.1 0.0.0.0 area 0
R2(config-router)# end
```

:::expected
Both used physical interfaces are up/up. OSPF becomes FULL over the point-to-point link, and each console logs `%OSPF-5-ADJCHG: Process 1, Nbr … on GigabitEthernet0/0 from LOADING to FULL, Loading Done`. No DR/BDR election is required on that link. The LANs are advertised but do not send OSPF hellos.
:::

```state
{"status":"OSPF FULL · LANs passive","tone":"ok","focus":["R1","R2"],"flows":[{"event":["R1","R2"],"wait":1.2,"tags":{"R1":"FULL with 2.2.2.2 · no DR/BDR","R2":"FULL with 1.1.1.1 · no DR/BDR"}}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R1","text":"RID 1.1.1.1 · area 0"},{"node":"R2","text":"RID 2.2.2.2 · area 0"}],"rows":[["Used interfaces","up/up","ok"],["R1–R2 OSPF","FULL · point-to-point","ok"],["LAN interfaces","Advertised · no hellos"],["PC gateways","10.1.1.1 · 10.2.2.1"]]}
```

## Step 2: Read control and forwarding evidence

Before reading the tables, predict R1's next hop for PC-B and R2's return next hop for PC-A. Name which function learns those routes and which processes an ordinary transit packet.

```ios R1
R1# show ip ospf neighbor
R1# show ip route ospf
R1# show ip route 10.2.2.10
```

```output R1
R1# show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
2.2.2.2           0   FULL/  -        00:00:33    10.0.12.2       GigabitEthernet0/0

R1# show ip route ospf
     10.0.0.0/8 is variably subnetted, 5 subnets, 3 masks
O       10.2.2.0 [110/2] via 10.0.12.2, 00:01:31, GigabitEthernet0/0

R1# show ip route 10.2.2.10
Routing entry for 10.2.2.0/24
Known via "ospf 1", distance 110, metric 2, type intra area
  Last update from 10.0.12.2 on GigabitEthernet0/0, 00:01:32 ago
  Routing Descriptor Blocks:
  * 10.0.12.2, from 2.2.2.2, 00:01:32 ago, via GigabitEthernet0/0
      Route metric is 2, traffic share count is 1
```

On real IOS you would also run `show ip cef 10.2.2.10` to read the forwarding (FIB) entry the data plane uses. Packet Tracer's 2911 rejects `show ip cef` with `% Invalid input detected`, so the route lookup stands in.

```ios R2
R2# show ip ospf neighbor
R2# show ip route ospf
```

:::expected
R1 has a route to 10.2.2.0/24 via 10.0.12.2; R2 has the return route to 10.1.1.0/24 via 10.0.12.1. With the default reference bandwidth and these Gigabit interfaces, the expected OSPF path cost to the remote LAN is 2. The state reads `FULL/  -`: the dash where DR or BDR would appear confirms that the point-to-point link held no election. The FULL adjacency concerns database synchronization, not proof of every application path. `show ip route 10.2.2.10` shows the same next hop that the forwarding table uses.
:::

```state
{"status":"Routes via OSPF · cost 2","tone":"ok","focus":["R1","R2"],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R1","text":"O 10.2.2.0/24 via 10.0.12.2"},{"node":"R2","text":"O 10.1.1.0/24 via 10.0.12.1"}],"rows":[["R1 → 10.2.2.0/24","via 10.0.12.2 · cost 2","ok"],["R2 → 10.1.1.0/24","via 10.0.12.1 · cost 2","ok"],["FULL adjacency","Database sync, not path proof"]]}
```

## Step 3: Observe transit traffic

From PC-A's command window:

```text
ping 10.2.2.10
```

From PC-B also run `ping 10.1.1.10`; record the two directed tests separately. Repeat after ARP learning.

Then follow one echo hop by hop. Click Simulation at the bottom right, click Show All/None to empty the filter list, then Edit Filters and tick ICMP. Run the ping from PC-A again and press the step-forward button: the envelope moves one device per press. Click Realtime when you have seen a full round trip, and let the ping finish before you type anything else in that window.

:::expected
The PCs can communicate in both directions. In the run, the very first ping lost its first two echoes (`Request timed out.` twice, then two replies) while PC-A, R1 and R2 each resolved a next hop with ARP; every later ping returned four replies. Each reply shows `TTL=126`: the PC sent 128 and each router took one off. In Simulation mode the envelope visits PC-A, R1, R2 and PC-B, then R2, R1 and PC-A. Routers forward transit ICMP using installed information; they do not invoke a new OSPF calculation per echo. For R1 and R2 the echoes are data-plane traffic: neither router is the source or the destination.
:::

```state
{"status":"Transit pings both ways","tone":"ok","focus":["R1","R2"],"flows":[{"path":["A","R1","R2","B"],"back":true,"label":"PC-A pings 10.2.2.10","tags":{"R1":"Installed route → 10.0.12.2"}},{"path":["B","R2","R1","A"],"back":true,"label":"PC-B pings 10.1.1.10","tags":{"R2":"Installed route → 10.0.12.1"}}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"rows":[["PC-A → PC-B","Replies","ok"],["PC-B → PC-A","Replies","ok"],["Per echo","No new OSPF calculation"],["Gi0/0 counters","Also count other traffic"]]}
```

## Step 4: Establish an SSH management checkpoint

On R2's console, generate keys only on this new isolated device:

```ios R2
R2# configure terminal
R2(config)# ip domain name ccna.example
R2(config)# username observer privilege 15 secret Lab-Observer-2026!
R2(config)# crypto key generate rsa general-keys modulus 2048
R2(config)# ip ssh version 2
R2(config)# line vty 0 4
R2(config-line)# login local
R2(config-line)# transport input ssh
R2(config-line)# exit
R2(config)# line vty 5 15
R2(config-line)# login local
R2(config-line)# transport input ssh
R2(config-line)# end
R2# show ip ssh
R2# show running-config | section line
```

The 2911 has sixteen VTY lines, 0 to 15, and `show line` lists them. The block sets both ranges, because a range you skip keeps its defaults. `show running-config | section line` prints only the line sections, so you can check both; on another model, read that output to find its ranges.

Current IOS and IOS XE also accept `crypto key generate rsa modulus 2048`. Packet Tracer's 2911 rejects that form at `modulus` and needs the `general-keys` keyword; the resulting keys are the same. When the keys are ready the console logs `%SSH-5-ENABLED: SSH 1.99 has been enabled`, and after `ip ssh version 2`, `show ip ssh` reads `SSH Enabled - version 2.0`.

From PC-A:

```text
ssh -l observer 10.2.2.1
```

Enter the fictional password at the `Password:` prompt; nothing is echoed. The account has privilege 15, so the session lands at `R2#`. Leave it open, and on R2's console run:

```ios R2
R2# show users
R2# show tcp brief
```

```output R2# show users
    Line       User       Host(s)              Idle       Location
*  0 con 0                idle                 00:00:00
 390 vty 0     observer   idle                 00:00:52
```

Then type `exit` in the PC's SSH session. It answers `[Connection to 10.2.2.1 closed by foreign host]`.

:::expected
`show users` lists observer on `vty 0`. A real router prints the client's address in the Location column; Packet Tracer leaves it empty. `show tcp brief` supplies the source instead: local address `10.2.2.1.22` (R2, TCP port 22), foreign address `10.1.1.10` with a client port such as 1025, state `ESTABLISHED`. R2 is the management endpoint; R1 forwards the same packets as transit traffic.
:::

```state
{"status":"SSH to R2 checkpoint","tone":"ok","focus":["R2"],"flows":[{"path":["A","R1","R2"],"back":true,"label":"ssh -l observer 10.2.2.1","tags":{"R1":"Forwards as transit traffic","R2":"Mgmt endpoint · observer 10.1.1.10"}}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"SSHv2 · VTY ssh only","tone":"ok"}],"rows":[["R2 SSH","Version 2 · RSA 2048","ok"],["VTY 0–15","login local · transport input ssh"],["show users","observer on vty 0","ok"],["show tcp brief","10.1.1.10 → 10.2.2.1 port 22","ok"],["Roles","R2 endpoint · R1 transit"]]}
```

## Step 5: Block the management source and observe

Predict new SSH, transit ping and OSPF outcomes before applying the change. Apply this deliberately restrictive VTY ACL from R2's still-open console, on both VTY ranges.

```ios R2
R2# configure terminal
R2(config)# ip access-list standard LAB-MGMT
R2(config-std-nacl)# 10 permit host 10.2.2.10
R2(config-std-nacl)# 20 deny any
R2(config-std-nacl)# exit
R2(config)# line vty 0 4
R2(config-line)# access-class LAB-MGMT in
R2(config-line)# exit
R2(config)# line vty 5 15
R2(config-line)# access-class LAB-MGMT in
R2(config-line)# end
```

Attempt a **new** PC-A SSH session. Separately ping PC-B from PC-A, and on R2 run `show ip ospf neighbor` and `show access-lists LAB-MGMT`.

:::expected
PC-A's source 10.1.1.10 is denied by the VTY ACL: the new attempt prints `% Connection refused by remote host` with no password prompt. Transit pings still return four replies and OSPF remains FULL. This ACL applies to management access, not the routers' transit interfaces. `show access-lists LAB-MGMT` counts the refusal on its `deny any` line; Packet Tracer prints the entries without their sequence numbers.

In the run, a session that was already open when the ACL went on kept answering commands until it was closed. The list is checked when a connection arrives, which is why the test must be a new session. If a new session still works, confirm that both VTY ranges carry the `access-class` line.
:::

```state
{"status":"PC-A SSH denied","tone":"warn","focus":["R2"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"VTY access-class LAB-MGMT in"}},{"path":["A","R1","R2"],"label":"New ssh -l observer 10.2.2.1","tags":{"R1":"Forwards as transit traffic"},"stop":"R2","stopText":"VTY ACL denies source 10.1.1.10"},{"path":["A","R1","R2","B"],"back":true,"label":"PC-A pings PC-B","tags":{"R2":"Transit · VTY ACL doesn't apply"}}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"SSHv2 · VTY ssh only","tone":"ok","until":0},{"node":"R2","text":"VTY ACL permits PC-B only","tone":"warn","from":0}],"rows":[["LAB-MGMT","10 permit 10.2.2.10 · 20 deny any"],["New PC-A SSH","Connection refused","warn"],["Transit ping","Still works","ok"],["OSPF","Still FULL","ok"]]}
```

## Step 6: Restore authorized management access

Add PC-A before the explicit deny:

```ios R2
R2# configure terminal
R2(config)# ip access-list standard LAB-MGMT
R2(config-std-nacl)# 15 permit host 10.1.1.10
R2(config-std-nacl)# end
R2# show access-lists LAB-MGMT
```

```output R2# show access-lists LAB-MGMT
Standard IP access list LAB-MGMT
    permit host 10.2.2.10
    permit host 10.1.1.10
    deny any (16 match(es))
```

Packet Tracer leaves out the sequence numbers, but the order shows that line 15 landed between the PC-B permit and the deny. Open a fresh SSH session and repeat the transit ping. Close the SSH session afterwards.

:::expected
PC-A now matches the permit at sequence 15. Management access and transit forwarding both work. Counter changes can support the test, but cumulative counters alone do not identify the source of every packet. In the run one refused attempt added 16 matches to the deny line and one accepted session added 2 to its permit line, so the numbers do not count sessions either.
:::

```state
{"status":"Management restored","tone":"ok","focus":["R2"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"15 permit host 10.1.1.10"}},{"path":["A","R1","R2"],"back":true,"label":"Fresh ssh -l observer 10.2.2.1","tags":{"R2":"Matches permit 15 · VTY session"}},{"path":["A","R1","R2","B"],"back":true,"label":"PC-A pings PC-B"}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"VTY ACL permits PC-B only","tone":"warn","until":0},{"node":"R2","text":"VTY ACL permits PC-B, PC-A","tone":"ok","from":0}],"rows":[["LAB-MGMT","10 PC-B · 15 PC-A · 20 deny any"],["New PC-A SSH","Matches permit 15","ok"],["Transit ping","Works","ok"]]}
```

## Step 7: Map the architecture on paper

Answer each part in your notebook before you open its solution.

**Part A: northbound or southbound.** Label each exchange by its participants.

1. A Python inventory script asks Catalyst Center for every switch through its REST Intent API.
2. Catalyst Center pushes two `ntp server` lines to a switch over SSH.
3. APIC sends policy to an ACI leaf switch with OpFlex.
4. A ticketing system asks a controller's API to start a VLAN change job.
5. A controller reads a router's interface counters with SNMP.
6. An OpenFlow controller installs a flow entry in a switch.

:::solution
1 and 4 are northbound: an application talks to the controller. 2, 3, 5 and 6 are southbound: the controller talks to a managed device. The protocol does not decide the direction; the participants do.
:::

**Part B: name the component.** For each job, name the Cisco component or protocol.

1. Records which SD-Access edge node each endpoint sits behind.
2. Tunnels an endpoint's frame from one SD-Access edge to another.
3. Carries the group tag that SD-Access policy is written against.
4. Holds ACI policy; application packets never pass through it.
5. In ACI, keeps two endpoint groups from talking until it permits them.
6. Distributes routes and policy to SD-WAN edge routers with OMP.
7. Authenticates a new SD-WAN router and points it to the controllers.
8. Provides the SD-WAN GUI, API and configuration templates.
9. The campus controller with Design, Policy, Provision and Assurance workflows.

Then answer: the SD-WAN Manager is unreachable for an hour. What still works, and what does not?

:::solution
1. LISP, on the fabric control-plane node. 2. VXLAN. 3. The Cisco TrustSec scalable group tag (SGT). 4. APIC. 5. A contract between EPGs. 6. The SD-WAN Controller (formerly vSmart). 7. The Validator (formerly vBond). 8. The Manager (formerly vManage). 9. Catalyst Center (formerly DNA Center).

Without the Manager, the edge routers keep their IPsec tunnels and the routes the Controllers send, so user traffic flows. You cannot change templates or push new configuration until it returns.
:::

**Part C: overlay overhead.** Use inner Ethernet 14, 802.1Q tag 4, VXLAN 8, UDP 8, outer IPv4 20 and outer IPv6 40 bytes.

1. A 1400-byte inner IPv4 packet travels in an untagged inner frame over an IPv4 underlay. What is the outer IP packet size?
2. The same packet travels in a tagged inner frame over an IPv6 underlay. What is the outer IP packet size?
3. An IPv6 underlay link has an IP MTU of 1500 and carries tagged inner frames. What is the largest inner packet that crosses without fragmentation?
4. Which addresses does an intermediate underlay router use to forward these packets?

:::solution
1. 1400 + 14 + 8 + 8 + 20 = 1450 bytes.
2. 1400 + 14 + 4 + 8 + 8 + 40 = 1474 bytes.
3. The overhead is 14 + 4 + 8 + 8 + 40 = 74 bytes, so 1500 − 74 = 1426 bytes.
4. The outer source and destination, the tunnel endpoints. The inner addresses matter only at the egress edge. The underlay and overlay together, managed as one system, are the fabric.
:::

**Part D: management approaches.** Name every approach that applies: device-based, cloud-based, controller-based, automation-based or infrastructure as code.

1. You changed R2's VTY ACL over its console in Step 5.
2. Branch switches and access points are managed from a vendor dashboard hosted on the internet.
3. A campus is provisioned from Catalyst Center templates.
4. A nightly Ansible playbook collects `show version` from 200 routers.
5. VLAN definitions live in reviewed files in Git, and a pipeline applies each approved change through a cloud dashboard's API.

Finally: a management controller becomes unreachable, but one existing user flow still works. What does that working flow prove?

:::solution
1. Device-based. 2. Cloud-based, and controller-based because the dashboard coordinates many devices. 3. Controller-based. 4. Automation-based. 5. Infrastructure as code, and also automation-based and cloud-based: the approaches overlap.

The working flow proves that forwarding on that path works at that moment. It does not prove that new devices can be provisioned, that new endpoints can authenticate or that later changes will reach the devices.
:::

This completes the core. If you stop here, run `copy running-config startup-config` on R1 and R2 and save the Packet Tracer file; Step 10 does the same at the end of the extension.

```state
{"status":"Architecture worksheet","roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"VTY ACL permits PC-B, PC-A"}],"rows":[["Part A","Northbound vs southbound"],["Part B","SD-Access · ACI · SD-WAN components"],["Part C","VXLAN overhead · outer addresses"],["Part D","Five management approaches"]]}
```

## Step 8: Extension: Identify drift before changing anything

On paper, the approved description for R2 Gi0/1 is exactly `Branch-B LAN`. Read:

```ios R2
R2# show running-config | section GigabitEthernet0/1
```

```output R2
interface GigabitEthernet0/1
 ip address 10.2.2.1 255.255.255.0
 duplex auto
 speed auto
```

On real IOS, `show running-config interface gigabitethernet0/1` shows just that section. Packet Tracer's 2911 rejects that form, and the `section` filter does the same job; type the interface name as the configuration prints it. Identify the smallest change needed. This is what an automation tool does on every run: compare desired state with observed state and change only the difference.

:::expected
The fresh interface has no description, so it differs from approved intent. Existing addresses, OSPF and interface state already match the required network; changing them would be unnecessary.
:::

```state
{"status":"Drift: no description","focus":["R2"],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"VTY ACL permits PC-B, PC-A"},{"node":"R2","text":"Gi0/1 · no description","tone":"warn"}],"rows":[["Approved Gi0/1 description","Branch-B LAN"],["Running config","No description","warn"],["Addresses · OSPF · state","Already match","ok"],["Smallest change","Add the description only"]]}
```

## Step 9: Extension: Apply and verify the intended metadata

```ios R2
R2# configure terminal
R2(config)# interface gigabitethernet0/1
R2(config-if)# description Branch-B LAN
R2(config-if)# end
R2# show running-config | section GigabitEthernet0/1
R2# show interfaces gigabitethernet0/1
```

```output R2
interface GigabitEthernet0/1
 description Branch-B LAN
 ip address 10.2.2.1 255.255.255.0
 duplex auto
 speed auto
```

Read the description in the section, then find `Description: Branch-B LAN` on the third line of `show interfaces gigabitethernet0/1`; type `q` at its `--More--` prompt. On real IOS, `show interfaces description` lists every interface's description in one table; Packet Tracer's 2911 rejects it. Explain what a second comparison should report.

:::expected
The description matches, so a second comparison reports no difference. Entering the same description again changes nothing: that is idempotence.
:::

```state
{"status":"Description matches intent","tone":"ok","focus":["R2"],"flows":[{"event":["R2"],"wait":1.2,"tags":{"R2":"Gi0/1 description Branch-B LAN"}}],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"VTY ACL permits PC-B, PC-A"},{"node":"R2","text":"Gi0/1 · no description","tone":"warn","until":0},{"node":"R2","text":"Gi0/1 · Branch-B LAN","tone":"ok","from":0}],"rows":[["Gi0/1 description","Branch-B LAN","ok"],["Second comparison","No further change needed"],["Reapplying it","Same result · idempotent"]]}
```

## Step 10: Extension: Save the verified configuration

```ios R1
R1# copy running-config startup-config
```

Accept R1's destination filename with Enter and wait for completion before switching consoles.

```ios R2
R2# copy running-config startup-config
```

Accept R2's destination filename with Enter and wait for completion. Save `management-planes-baseline.pkt` with a short record of each successful and failed test.

:::expected
Each router asks `Destination filename [startup-config]?`, then prints `Building configuration...` and `[OK]`. The saved design includes both authorized management sources, correct routing and the intended description.
:::

```state
{"status":"Baseline saved","tone":"ok","focus":["R1","R2"],"roles":[{"node":"R1","peer":"R2","text":"P2P"},{"node":"R2","peer":"R1","text":"P2P"},{"node":"R1","peer":"A","text":"passive"},{"node":"R2","peer":"B","text":"passive"}],"chips":[{"node":"R2","text":"VTY ACL permits PC-B, PC-A","tone":"ok"},{"node":"R2","text":"Gi0/1 · Branch-B LAN","tone":"ok"}],"rows":[["Saved","R1 and R2 · startup-config","ok"],["File","management-planes-baseline.pkt","ok"],["Includes","Both mgmt sources · routing · description"],["NETCONF · RESTCONF","Not exposed","dim"]]}
```

## Troubleshooting

- OSPF fails: check the exact transit addresses, interface status, matching network type and area.
- Pings fail: check both PC gateways and both route tables before assuming an ACL fault.
- A new SSH attempt prints `% Connection refused by remote host`: the VTY ACL denied that source. That is the intended result in Step 5 and a fault after Step 6.
- SSH fails after the ACL repair: inspect VTY ranges, sequence order, actual source address, keys and local login.
- A command you typed on a PC did nothing: Packet Tracer drops keys typed while a ping is still printing. Wait for the statistics lines, then type it again.
- A controller is unreachable in a real network: inspect its documented management protocols; a user ping tests a different service.

### Evidence to keep

Submit one observation for each plane, the exact management source and VTY rule, a new failed SSH attempt while transit works, and a separate successful recovery. Keep before/after desired-state comparisons and the architecture worksheet. A successful command or saved file is not an operational acceptance test.

## Challenge

In a separate copy, review this proposed change before applying anything. PC-A (`10.1.1.10`) is now the **only** approved remote administrator of R2. PC-B (`10.2.2.10`) must keep ordinary routed ping connectivity but must no longer open new SSH sessions. R2 Gi0/1's approved description becomes `Branch-B users`. Keep both IP networks and OSPF unchanged.

The recovered configuration currently permits PC-B at sequence 10, PC-A at 15, then denies other sources at 20. A proposed plan removes sequence 15, changes the description and reports “successful deployment” after checking only the description. Identify the two problems, write the smallest correct change and choose acceptance tests. Keep console access, establish PC-B's new SSH baseline first, and close old sessions before testing the new policy.

On paper, a cloud-hosted controller applies the reviewed, versioned desired-state file through an automation pipeline. Classify the overlapping management approaches, label the controller's two API directions and distinguish a successful job status from completion of your acceptance tests. No controller or pipeline is emulated here.

:::solution
The proposed deletion removes approved PC-A rather than disallowed PC-B. Checking only the description omits access and forwarding requirements. At R2's console:

```ios R2
R2# configure terminal
R2(config)# ip access-list standard LAB-MGMT
R2(config-std-nacl)# no 10
R2(config-std-nacl)# exit
R2(config)# interface gigabitethernet0/1
R2(config-if)# description Branch-B users
R2(config-if)# end
R2# show access-lists LAB-MGMT
R2# show running-config | section GigabitEthernet0/1
R2# show running-config | section line
R2# show ip ospf neighbor
```

Preserve sequence 15 permitting PC-A and sequence 20 denying other sources; verify the list remains attached to every usable VTY range. Before the change PC-B can attempt `ssh -l observer 10.2.2.1` with the supplied account, then exit. Afterward a **new** PC-B attempt must be denied, while PC-A's new SSH attempt succeeds. Test PC-A → PC-B and PC-B → PC-A pings, OSPF state and the exact new description. These establish different parts of acceptance; one result cannot replace the others.

In the Packet Tracer run, PC-B's SSH session opened before the change. Afterwards `show access-lists LAB-MGMT` listed `permit host 10.1.1.10` and then `deny any`, both VTY ranges still carried `access-class LAB-MGMT in`, a new PC-B attempt printed `% Connection refused by remote host`, PC-A's new session opened, both pings returned four replies and the neighbor stayed FULL.

The required final list is PC-A permit then deny any; no IP, OSPF or transit-interface policy change is needed.

The management workflow can be cloud-based, controller-based, automation-based and infrastructure as code simultaneously. The pipeline/application talks to the controller northbound; the controller talks to managed devices southbound. The device CLI used in this lab is device-based administration. A job result records the tool's outcome; fresh device state and all intended service tests establish whether the change is complete.

Save a verified challenge copy only after the tests, accepting each device's save prompt separately. The recovered baseline remains available.
:::
