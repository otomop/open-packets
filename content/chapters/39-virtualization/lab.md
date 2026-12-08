---
title: "Trace a host uplink and compare routing contexts"
environment: mixed
devices: ["2 × Packet Tracer 2960 switches", "4 × Packet Tracer PCs", "Optional: one Cisco CML IOSv router"]
minutes: 55
---

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Packet Tracer has no hypervisor, so in Steps 1 to 5 a second 2960 stands in for a host's virtual switch. Its access ports are the virtual ports, the two PCs behind it are the VMs, and its Gi0/1 is the host's physical uplink. The tagging and MAC learning you see on SW1 are what a real virtualized host produces.

The core lab, Steps 1–6, takes about 55 minutes. Steps 1–5 (about 40 minutes, in Packet Tracer) build the host uplink, break one VLAN, restore it and save a baseline. Step 6 (about 15 minutes, on paper) classifies hypervisors, counts kernels, names cloud models and reads VRF routing tables.

The optional extension, Steps 7–10, adds about 30 minutes: it builds two VRFs on one router. Packet Tracer cannot run these steps, because its routers have no VRF commands; they need a full IOS image, such as IOSv in Cisco Modeling Labs (CML). Without one, read those steps as a worked example and work from the outputs shown.

Steps 1–5 and the Challenge's switch work were run in Packet Tracer 9.0.1 on two 2960-24TT switches, and the messages quoted are what it printed; your MAC addresses will differ. The same run typed the VRF commands into a 2911 and an ISR4331, and both rejected every one of them.

## Topology

```diagram
{"type":"topology","title":"Host-uplink model","nodes":[{"id":"A","kind":"pc","label":"VM-A model","sub":"10.39.10.10/24","x":1,"y":1},{"id":"B","kind":"pc","label":"VM-B model","sub":"10.39.20.10/24","x":1,"y":5},{"id":"V","kind":"switch","label":"VSW model","sub":"2960; not a hypervisor","x":4,"y":3},{"id":"S","kind":"switch","label":"SW1","sub":"physical access switch","x":8,"y":3},{"id":"C","kind":"pc","label":"PEER-A","sub":"10.39.10.20/24","x":11,"y":1},{"id":"D","kind":"pc","label":"PEER-B","sub":"10.39.20.20/24","x":11,"y":5}],"links":[{"from":"A","to":"V","toLabel":"Fa0/1"},{"from":"B","to":"V","toLabel":"Fa0/2"},{"from":"V","to":"S","fromLabel":"Gi0/1","toLabel":"Gi0/1","label":"802.1Q trunk","accent":true},{"from":"S","to":"C","fromLabel":"Fa0/1"},{"from":"S","to":"D","fromLabel":"Fa0/2"}],"caption":"Two VLANs share one trunk but remain separate broadcast domains."}
```

| Endpoint | Switch port | Address/mask | Gateway |
|---|---|---|---|
| VM-A model | VSW Fa0/1, VLAN 10 | 10.39.10.10 / 255.255.255.0 | Leave blank |
| VM-B model | VSW Fa0/2, VLAN 20 | 10.39.20.10 / 255.255.255.0 | Leave blank |
| PEER-A | SW1 Fa0/1, VLAN 10 | 10.39.10.20 / 255.255.255.0 | Leave blank |
| PEER-B | SW1 Fa0/2, VLAN 20 | 10.39.20.20 / 255.255.255.0 | Leave blank |

Use straight-through cables from the PCs to the switches, and a crossover cable or auto-connect between the two Gi0/1 ports. When you click a switch with a cable, Packet Tracer lists only its free ports, so the list shifts after each cable: read the port name before you click it. There is no router, so nothing routes between VLAN 10 and VLAN 20.

## Step 1: Build and label the model

Create a new Packet Tracer file, cable the listed ports and enter the four static addresses through Desktop → IP Configuration. Rename the devices as in the topology so that the model stays clear.

:::expected
VM-A and VM-B stand for two guests' vNICs. VSW stands for the virtual switch, and its Gi0/1 for the host's physical uplink to SW1.
:::

```state
{"status":"Model cabled and labeled","cabled":true,"addressed":true,"focus":["A","B","V"],"chips":[{"node":"A","text":"Guest vNIC model"},{"node":"B","text":"Guest vNIC model"},{"node":"V","text":"Gi0/1 = physical uplink"}],"rows":[["VM-A, VM-B","Guest vNIC attachments"],["VSW Gi0/1","The virtual switch's physical uplink"],["Addresses","4 static · gateway blank"],["The PCs","Simulated clients, not guest OSes","dim"]]}
```

## Step 2: Configure both ends of the trunk

Before you configure anything, predict two things: which VLAN tag each guest's frames carry over Gi0/1, and whether sharing that cable lets VLAN 10 talk to VLAN 20.

Both switches get the lesson's configuration: access ports for the endpoints, and a trunk with native VLAN 999 that allows VLANs 10, 20 and 999. PortFast goes on the access ports only. VSW is a real switch running spanning tree, so Gi0/1 is not an edge port in this model; on a real host uplink you could use `spanning-tree portfast trunk`.

```ios VSW
Switch> enable
Switch# configure terminal
Switch(config)# hostname VSW
VSW(config)# vlan 10
VSW(config-vlan)# exit
VSW(config)# vlan 20
VSW(config-vlan)# exit
VSW(config)# vlan 999
VSW(config-vlan)# exit
VSW(config)# interface fastethernet0/1
VSW(config-if)# switchport mode access
VSW(config-if)# switchport access vlan 10
VSW(config-if)# spanning-tree portfast
VSW(config-if)# exit
VSW(config)# interface fastethernet0/2
VSW(config-if)# switchport mode access
VSW(config-if)# switchport access vlan 20
VSW(config-if)# spanning-tree portfast
VSW(config-if)# exit
VSW(config)# interface gigabitethernet0/1
VSW(config-if)# switchport mode trunk
VSW(config-if)# switchport trunk native vlan 999
VSW(config-if)# switchport trunk allowed vlan 10,20,999
VSW(config-if)# no shutdown
VSW(config-if)# end
```

Each `spanning-tree portfast` line prints a warning that PortFast belongs only on a port with a single host, which is the case here. Once VSW's Gi0/1 is a trunk and SW1's is not yet, both consoles also print mismatch warnings, for example:

```output VSW console, before SW1 is configured
%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (999), with Switch GigabitEthernet0/1 (1).
%SPANTREE-2-BLOCK_PVID_LOCAL: Blocking GigabitEthernet0/1 on VLAN0999. Inconsistent local vlan.
```

They are accurate: one end is a trunk with native VLAN 999, and the other is still an access port in VLAN 1. They stop when SW1's Gi0/1 matches, and SW1 then prints `%SPANTREE-2-UNBLOCK_CONSIST_PORT: Unblocking GigabitEthernet0/1 on VLAN0999. Port consistency restored.`

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# exit
SW1(config)# vlan 20
SW1(config-vlan)# exit
SW1(config)# vlan 999
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# spanning-tree portfast
SW1(config-if)# exit
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 20
SW1(config-if)# spanning-tree portfast
SW1(config-if)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 999
SW1(config-if)# switchport trunk allowed vlan 10,20,999
SW1(config-if)# no shutdown
SW1(config-if)# end
```

On both switches run `show vlan brief` and `show interfaces trunk`.

```output SW1# show interfaces trunk
Port        Mode         Encapsulation  Status        Native vlan
Gig0/1      on           802.1q         trunking      999

Port        Vlans allowed on trunk
Gig0/1      10,20,999

Port        Vlans allowed and active in management domain
Gig0/1      10,20,999

Port        Vlans in spanning tree forwarding state and not pruned
Gig0/1      10,20,999
```

:::expected
Fa0/1 is in VLAN 10 and Fa0/2 in VLAN 20. Gi0/1 is trunking with native VLAN 999 and VLANs 10,20,999 allowed at both ends. For about 30 seconds after you configure the port, the last section reads `none` while spanning tree moves Gi0/1 to forwarding. No ping crosses the trunk until that section lists the VLANs. VLAN 999 has no endpoints.
:::

```state
{"status":"Trunk at both ends","focus":["V","S"],"chips":[{"node":"V","text":"Gi0/1 trunk · native 999"},{"node":"S","text":"Gi0/1 trunk · native 999"}],"rows":[["Fa0/1 · Fa0/2","VLAN 10 · VLAN 20 on both switches"],["Allowed, both ends","10,20,999"],["VLAN 999","Native · no endpoint","dim"],["PortFast","Access ports only, not Gi0/1"]]}
```

## Step 3: Observe successful forwarding

Write down the VLAN and port where you expect SW1 to learn each guest's MAC address. Then from VM-A run `ping 10.39.10.20`, and from VM-B run `ping 10.39.20.20`. The first ping can lose a packet while ARP resolves, so run each one twice.

```ios SW1
SW1# show mac address-table
SW1# show interfaces trunk
```

Run `show mac address-table` straight after the pings: in the run, a guest's entry had gone from the table a couple of minutes after its last ping.

To see the tag itself, click Simulation at the bottom right. In the Simulation Panel click Show All/None to clear the filters, then Edit Filters, and tick ARP and ICMP. Start `ping 10.39.10.20` on VM-A and click the step-forward button under Play Controls until the envelope sits on SW1. Click the envelope. On the OSI Model tab, In Layers reads `Layer 2: Dot1q Header` and Out Layers reads `Layer 2: Ethernet II Header`: the frame arrived tagged on Gi0/1, and SW1 removes the tag before it sends the frame out access port Fa0/1. The Inbound PDU Details tab is headed `Ethernet 802.1q`. Its TCI field holds the VLAN number in hexadecimal, `0x000a` for VLAN 10; a frame from VM-B would carry `0x0014`. The field is narrow, so use its small arrows to read the whole value. Click Realtime when you have finished.

:::expected
Each same-VLAN pair replies. SW1 learns VM-A's MAC on Gi0/1 in VLAN 10 and VM-B's MAC on Gi0/1 in VLAN 20; the MAC values depend on your file, and `ipconfig /all` on each PC shows its own. Packet Tracer's table also lists one more address on Gig0/1 in every VLAN on the trunk. That one is VSW's own Gi0/1 port, not a guest. A ping from VM-A to 10.39.20.20 prints `Request timed out.` four times, because the PCs have no gateway and nothing routes between the VLANs. A shared uplink is not inter-VLAN routing.
:::

```state
{"status":"Same-VLAN pairs reply","tone":"ok","focus":["S"],"flows":[{"path":["A","V","S","C"],"back":true,"label":"VM-A pings 10.39.10.20","tags":{"V":"Tagged VLAN 10 onto Gi0/1","S":"Learns VM-A on Gi0/1 · VLAN 10"}},{"path":["B","V","S","D"],"back":true,"with":true,"tone":"alt","label":"VM-B pings 10.39.20.20","tags":{"V":"Tagged VLAN 20 onto Gi0/1","S":"Learns VM-B on Gi0/1 · VLAN 20"}},{"path":["A","V"],"label":"VM-A pings 10.39.20.20","stop":"A","stopText":"Off subnet · no gateway"}],"rows":[["VM-A ↔ PEER-A","Replies · VLAN 10","ok"],["VM-B ↔ PEER-B","Replies · VLAN 20","ok"],["SW1 MAC table","Both guests on Gi0/1, own VLAN"],["VM-A to 10.39.20.20","No routed path","dim"]]}
```

## Step 4: Remove one allowed VLAN and observe

A guest VLAN missing from the physical trunk is the most common fault on a virtualized host's port. Predict which pair will fail and which will keep working. Then replace the allowed list on SW1 only. Without the `add` keyword, this command overwrites the whole list:

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 10,999
SW1(config-if)# end
SW1# show interfaces trunk
```

Read the last section of that output before you ping. Straight after the change it reads `none`: Packet Tracer runs spanning tree on the port again, and for about 30 seconds neither VLAN crosses the trunk. Repeat the command until the section reads `10,999`. If you ping sooner, VLAN 10 fails as well and the test tells you nothing.

Then repeat both same-VLAN pings and note the difference before you repair anything.

:::expected
VLAN 10 still passes. VLAN 20 is no longer allowed on SW1's end of the trunk, so VM-B's pings print `Request timed out.` even though VSW still tags and sends them. VSW's own `show interfaces trunk` still lists 10,20,999, so the fault shows only when you compare both ends. In the run SW1 still listed VM-B's MAC on Gig0/1 in VLAN 20 two minutes later, and `arp -a` on VM-B still held PEER-B's address. Both are old entries: these tables record what was learned, not what is reachable now.
:::

```state
{"status":"VLAN 20 removed on SW1","tone":"bad","focus":["S"],"flows":[{"event":["S"],"wait":1.6,"tags":{"S":"allowed 10,20,999 → 10,999"}},{"path":["A","V","S","C"],"back":true,"label":"VM-A pings 10.39.10.20"},{"path":["B","V","S"],"with":true,"tone":"alt","label":"VM-B pings 10.39.20.20","tags":{"V":"Tagged VLAN 20 onto Gi0/1"},"stop":"S","stopText":"VLAN 20 not allowed on Gi0/1"}],"chips":[{"node":"V","text":"allowed 10,20,999"},{"node":"S","text":"allowed 10,20,999","until":0},{"node":"S","text":"allowed 10,999","tone":"bad","from":0}],"rows":[["VM-A ↔ PEER-A","Still replies · VLAN 10","ok"],["VM-B ↔ PEER-B","Fails at SW1's trunk end","bad"],["Old MAC and ARP entries","Remain · not reachability","dim"],["First 30 seconds","Forwarding reads none · wait","dim"]]}
```

## Step 5: Restore and save

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 10,20,999
SW1(config-if)# end
SW1# show interfaces trunk
SW1# copy running-config startup-config
```

Press Enter at the `Destination filename` prompt. Then save VSW as well:

```ios VSW
VSW# copy running-config startup-config
```

Press Enter at the prompt. Wait until SW1's `show interfaces trunk` lists 10,20,999 in its last section again, repeat both pings and save the file as `host-uplink-baseline.pkt`.

To check the save, type `reload` on SW1 and press Enter at `Proceed with reload? [confirm]`. When it has started again, run `show vlan brief` and `show interfaces trunk` once more.

:::expected
Both VLANs pass again. Each switch's startup-config now holds the trunk and access settings, so they survive a reload: in the run SW1 came back with its name, VLANs 10, 20 and 999, both access ports and the same trunk.
:::

```state
{"status":"Restored and saved","tone":"ok","focus":["S","V"],"flows":[{"event":["S"],"wait":1.6,"tags":{"S":"allowed 10,999 → 10,20,999"}},{"path":["A","V","S","C"],"back":true,"label":"VM-A pings 10.39.10.20"},{"path":["B","V","S","D"],"back":true,"with":true,"tone":"alt","label":"VM-B pings 10.39.20.20","tags":{"S":"VLAN 20 allowed on Gi0/1"}}],"chips":[{"node":"V","text":"allowed 10,20,999"},{"node":"S","text":"allowed 10,999","tone":"bad","until":0},{"node":"S","text":"allowed 10,20,999","tone":"ok","from":0}],"rows":[["Both VLANs","Pass again","ok"],["SW1, VSW","Saved to startup-config","ok"],["Project","host-uplink-baseline.pkt","ok"],["Evidence","Baseline, failure and recovery"]]}
```

## Step 6: Classify the boundaries on paper

The exam tests hypervisors, containers, cloud models and VRFs by explanation. Answer each part in your notebook before you open its solution.

**Part A: hypervisor type.** Classify each as Type 1 or Type 2 and name the layer directly above the hardware.

1. Oracle VirtualBox started on a macOS laptop to run a Linux lab VM.
2. VMware ESXi installed on a new blade server, with no other operating system on the blade.
3. VMware Workstation started on an Ubuntu desktop.
4. Microsoft Hyper-V enabled as a role on Windows Server, then managed from Hyper-V Manager.

:::solution
1. Type 2: macOS owns the hardware and VirtualBox runs as an application on it.
2. Type 1: ESXi runs directly on the blade hardware.
3. Type 2: Ubuntu owns the hardware and Workstation runs as an application on it.
4. Type 1: enabling the role puts the hypervisor under Windows Server, which then runs in the parent partition. The Windows management screen does not change the architecture.
:::

**Part B: kernels and failure scope.** An ESXi host runs three VMs. VM1 runs Linux with eight containers. VM2 runs Linux with three containers. VM3 runs Windows Server with no containers.

1. How many guest operating-system kernels are running?
2. VM1's kernel crashes. Which workloads stop?
3. A developer wants to run a Windows-only application as a fourth container inside VM2. Can it run there?
4. The ESXi host loses power. Which workloads stop?

:::solution
1. Three: one in each VM. The eleven containers bring no kernel of their own.
2. VM1 and its eight containers. VM2, its three containers and VM3 keep running, because each VM has its own kernel.
3. No. Containers share the kernel of the system they run on, and VM2 runs a Linux kernel. The application needs a Windows VM or a Windows container host.
4. All three VMs and all eleven containers, because the physical host is the layer they all share.
:::

**Part C: cloud models.** Give the service model (IaaS, PaaS or SaaS) for cases 1–3 and the deployment model (public, private, community or hybrid) for cases 4–6. Then answer case 7.

1. Your team rents VMs from a public provider, picks their size and installs Linux patches every month.
2. Your developers upload application code to a managed platform. The provider patches and scales the operating system underneath.
3. Staff sign in to hosted email through a browser. You manage only user accounts and mailbox settings.
4. A university runs its own virtualization cluster with a self-service portal used only by its departments.
5. Several hospitals that must meet the same health-data regulation share one cloud built for them.
6. A retailer keeps its order database in its own private cloud and starts extra web servers in a public cloud during sales, over a VPN between the two.
7. An administrator builds VMs by hand on one host each time a ticket arrives. Is that a cloud?

:::solution
1. IaaS: you manage the guest OS, so the provider runs only hardware, network and hypervisor.
2. PaaS: you supply code; the provider runs everything up to the runtime.
3. SaaS: you supply users and data only.
4. Private: one organization uses it, on its own premises.
5. Community: organizations with a shared concern use it.
6. Hybrid: a private and a public cloud are joined so that workloads move between them.
7. No. It is virtualized, but it lacks on-demand self-service and rapid elasticity, two of the NIST characteristics.
:::

**Part D: VRF lookups.** R1 has two VRFs and no interface in the global table. Read the exhibit, then answer.

```output R1# show vrf
  Name                             Default RD            Protocols   Interfaces
  CORP                             <not set>             ipv4        Gi0/1
                                                                     Gi0/4
  GUEST                            <not set>             ipv4        Gi0/2
                                                                     Gi0/3
```

```output R1# show ip route vrf CORP (abbreviated)
Routing Table: CORP
Gateway of last resort is not set
S        10.0.0.0/8 [1/0] via 10.255.0.2
C        10.255.0.0/30 is directly connected, GigabitEthernet0/4
C        172.16.10.0/24 is directly connected, GigabitEthernet0/1
```

```output R1# show ip route vrf GUEST (abbreviated)
Routing Table: GUEST
Gateway of last resort is 192.0.2.1 to network 0.0.0.0
S*       0.0.0.0/0 [1/0] via 192.0.2.1
C        172.16.50.0/24 is directly connected, GigabitEthernet0/2
C        192.0.2.0/29 is directly connected, GigabitEthernet0/3
```

1. Guest host `172.16.50.20` sends a packet to `203.0.113.80`. Which table does R1 use, and where does the packet go?
2. The same guest host sends a packet to `10.20.0.5`. Where does it go?
3. Corporate host `172.16.10.30` sends a packet to `203.0.113.80`. What happens?
4. What does a plain `show ip route` list for these interfaces?

:::solution
1. The packet arrives on Gi0/2, which is in GUEST, so R1 looks only in GUEST. The default route matches: next hop `192.0.2.1` out Gi0/3.
2. GUEST has no `10.0.0.0/8` route, so the default matches and the packet goes to `192.0.2.1` out Gi0/3. It never reaches the corporate network, because CORP's `10.0.0.0/8` route is in another table.
3. The packet arrives on Gi0/1, in CORP. CORP has no route for `203.0.113.80` and no default, so R1 drops it. GUEST's default is never consulted.
4. Nothing from these interfaces. All four are in VRFs, and plain `show ip route` shows only the global table.
:::

```state
{"status":"Boundaries classified on paper","rows":[["Part A","Hypervisor type by layer above hardware"],["Part B","Three guest kernels · failure scope"],["Part C","Service and deployment models"],["Part D","VRF lookup uses the ingress interface's table"]]}
```

## Step 7: Extension: Set up two VRFs on a supported image

Packet Tracer cannot run Steps 7 to 10. In Packet Tracer 9.0.1 the 2911 and the ISR4331 both answer `% Invalid input detected` to `vrf definition`, to the older `ip vrf` form, and to `show vrf` and `show ip vrf`. Run them on an IOSv router in CML, or read them and their expected output as a worked example. The exam asks you to explain VRFs, and these steps let you see the behavior for yourself. Start a new CML lab with one IOSv router and open its console. It needs no cables, PCs or external connector. If you have no CML, or your image rejects `vrf definition`, read on and work from the outputs shown.

The configuration creates VRFs BLUE and RED, then gives a loopback in each of them the same address. Loopback0 stays in the global table for comparison. Each `vrf forwarding` line comes before its `ip address` line, because assigning a VRF removes an address that is already there.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# vrf definition BLUE
R1(config-vrf)# address-family ipv4
R1(config-vrf-af)# exit-address-family
R1(config-vrf)# exit
R1(config)# vrf definition RED
R1(config-vrf)# address-family ipv4
R1(config-vrf-af)# exit-address-family
R1(config-vrf)# exit
R1(config)# interface loopback10
R1(config-if)# vrf forwarding BLUE
R1(config-if)# ip address 10.39.0.1 255.255.255.255
R1(config-if)# exit
R1(config)# interface loopback20
R1(config-if)# vrf forwarding RED
R1(config-if)# ip address 10.39.0.1 255.255.255.255
R1(config-if)# exit
R1(config)# interface loopback0
R1(config-if)# ip address 192.0.2.39 255.255.255.255
R1(config-if)# end
```

:::expected
IOS accepts 10.39.0.1/32 on both Loopback10 and Loopback20, because they are in different VRFs. Loopback0 is in the global table.
:::

## Step 8: Extension: Compare three contexts

Predict which table holds each /32, and whether a plain `ping 10.39.0.1` will succeed. Write your predictions down, then check them:

```ios R1
R1# show vrf
R1# show ip route
R1# show ip route vrf BLUE
R1# show ip route vrf RED
R1# ping vrf BLUE 10.39.0.1
R1# ping vrf RED 10.39.0.1
R1# ping 10.39.0.1
```

:::solution
`show vrf` lists BLUE with Lo10 and RED with Lo20. The global table holds only 192.0.2.39/32. BLUE and RED each hold 10.39.0.1/32 through their own loopback, and both VRF pings succeed. Abbreviated entries:

```output Context comparison
Routing Table: BLUE
C 10.39.0.1/32 is directly connected, Loopback10  ← BLUE's interface
Routing Table: RED
C 10.39.0.1/32 is directly connected, Loopback20   ← RED's interface
```

The plain `ping 10.39.0.1` fails. It uses the global table, which has no route to that address. The exact layout of the route entries varies by release.
:::

## Step 9: Extension: Observe address removal on reassignment

Move Loopback10 into RED, and do not re-enter its address yet:

```ios R1
R1# configure terminal
R1(config)# interface loopback10
R1(config-if)# vrf forwarding RED
R1(config-if)# end
R1# show running-config interface loopback10
R1# show ip route vrf BLUE
```

:::expected
IOS warns that the interface's IPv4 address was removed. The running configuration shows `vrf forwarding RED` and no IP address on Loopback10, and BLUE's table has lost its connected /32. Loopback20 in RED keeps its own address.
:::

## Step 10: Extension: Restore membership and address

```ios R1
R1# configure terminal
R1(config)# interface loopback10
R1(config-if)# vrf forwarding BLUE
R1(config-if)# ip address 10.39.0.1 255.255.255.255
R1(config-if)# end
R1# show vrf
R1# show ip route vrf BLUE
R1# ping vrf BLUE 10.39.0.1
R1# ping vrf RED 10.39.0.1
R1# copy running-config startup-config
```

:::expected
Loopback10 is back in BLUE with its /32, and both VRF pings succeed. Press Enter at the save prompt. If you worked on paper, record these as predictions, not test results.
:::

## Troubleshooting

- A same-VLAN ping fails: check the PC's address and mask, the access VLAN at each end, and `show interfaces trunk` on both switches.
- Only one VLAN works: compare the allowed list at both ends of the trunk.
- Gi0/1 is not trunking: confirm `switchport mode trunk` at both ends and wait for spanning tree.
- Both VLANs fail straight after a trunk change: the last section of `show interfaces trunk` reads `none` for about 30 seconds. Wait until it lists the VLANs, then test again.
- A PC is on the wrong port: hold the pointer over the switch to see which ports are up, and recable the PC to the listed port.
- A plain ping fails but `ping vrf` works: the address is in a VRF and the plain ping used the global table. No route needs changing.
- The router rejects `vrf definition`: Packet Tracer has no VRF support, so move to CML or continue on paper. On another image, note the platform and version.

### Evidence to keep

Keep your drawing of guest, virtual port and uplink, both baseline ping results, SW1's MAC-table entries, the fault and recovery results, your Step 6 answers and your Step 8 predictions. Note whether you ran the VRF steps on a real image or on paper.

## Challenge

In a copy of the file, add a third application network without disturbing the first two. Connect a new PC, VM-C, to VSW Fa0/3 and another, PEER-C, to SW1 Fa0/3 with straight-through cables. Give them `10.39.30.10/24` and `10.39.30.20/24` with no gateways. Their traffic must cross the existing Gi0/1 trunk tagged for VLAN 30, and native VLAN 999 must stay as it is.

Write your plan before you open the answer. Configure only what is needed at both ends: the VLAN, the access port and the addition to the allowed list. Verify the new pair and both original pairs, and record the VLAN and port where SW1 learns VM-C's MAC. Explain why VM-C still cannot reach VLAN 10.

Then answer two questions on paper. A real host has a management NIC that sends only untagged frames in VLAN 99, and an application NIC that tags VLANs 10, 20 and 30: which port type does each switch port need? On R1 from Step 7, BLUE has no route to `192.0.2.39/32` but the global table does: what happens to a packet for that address that arrives in BLUE?

:::solution
Create VLAN 30 and add it to the trunk without replacing the working VLANs:

```ios VSW
VSW# configure terminal
VSW(config)# vlan 30
VSW(config-vlan)# exit
VSW(config)# interface fastethernet0/3
VSW(config-if)# switchport mode access
VSW(config-if)# switchport access vlan 30
VSW(config-if)# spanning-tree portfast
VSW(config-if)# no shutdown
VSW(config-if)# exit
VSW(config)# interface gigabitethernet0/1
VSW(config-if)# switchport trunk allowed vlan add 30
VSW(config-if)# end
VSW# show interfaces trunk
```

```ios SW1
SW1# configure terminal
SW1(config)# vlan 30
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/3
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 30
SW1(config-if)# spanning-tree portfast
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan add 30
SW1(config-if)# end
SW1# show interfaces trunk
SW1# show mac address-table
```

Enter the addresses and masks on the new PCs. VM-C pings `10.39.30.20`, VM-A still pings `10.39.10.20` and VM-B still pings `10.39.20.20`. In the run, `add 30` did not interrupt the working VLANs: the last section of `show interfaces trunk` kept 10,20,999 and gained 30 about half a minute later, where replacing the whole list in Step 4 had emptied it. After fresh traffic, SW1 learns VM-C's MAC on Gi0/1 in VLAN 30. VM-C cannot reach VLAN 10 because nothing routes between the VLANs; a shared trunk carries them side by side without joining them.

For the real host, the management NIC's port is an access port in VLAN 99. The application NIC's port is a trunk that allows VLANs 10, 20 and 30, with a native VLAN that matches how the host treats untagged frames.

The packet that arrives in BLUE is dropped. BLUE's lookup uses only BLUE's table, and the global route is not a fallback. Reaching that address would need deliberate route leaking, which this lab does not configure.
:::
