---
title: Build, verify and troubleshoot the integrated branch
environment: packet-tracer
devices: ["2 × 2960 (SW1, SW2)", "3 × 2911 (R1, R2, ISP)", "2 × PC-PT", "2 × Server-PT"]
minutes: 345
---
Build the branch from fresh devices, then verify allowed and denied traffic. Keep a baseline project and introduce one fault at a time in a copy. Finish with three blind tickets, where you find a fault you did not see being made. The completion standard is explained evidence, not a build time.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Nearly six hours is too long for one sitting. The steps follow the lesson's build stages and fall into five sittings. Each sitting ends with a verification and a saved project, so you can stop there and resume later by opening that file:

| Sitting | Steps | Build stages | Time | Ends with | Save the project as |
|---|---|---|---|---|---|
| 1 | 1–4 | Physical, Layer 2, gateways and DHCP | 80 min | Step 4: both leases correct, staff pings reply | `capstone-sitting1.pkt` |
| 2 | 5–7 | OSPF, PAT, guest ACL | 70 min | Step 7: allowed and denied tests match the counters | `capstone-sitting2.pkt` |
| 3 | 8–10 | SSH, NTP, syslog, full acceptance test | 65 min | Step 10: every acceptance test passes | `capstone-baseline.pkt`, then a working copy `capstone-faults.pkt` |
| 4 | 11–19 | Three faults and the handover | 85 min | Step 19: repaired build and handover record | `capstone-repaired.pkt` |
| 5 | 20–22 | Three blind tickets | 45 min | Step 22: each ticket diagnosed, repaired and retested | `capstone-ticket1.pkt` to `capstone-ticket3.pkt` |

The independent challenge at the end is a separate exercise outside the 345 minutes. Before each configuration block, write what it should change, which observation will demonstrate that change, and which existing service should remain available. The guided faults in Steps 11–18 teach cause and effect; you make each one knowingly. Steps 20–22 are blind: you paste a block you do not read, then work from the user's symptom alone.

## Topology

```diagram
{ "type": "topology", "title": "Lab topology",
  "caption": "Branch on the left (two switches, R1), HQ in the middle (R2 and the NTP/syslog server), a stub ISP and a web/DNS server on the right.",
  "nodes": [
    { "id": "PCS", "kind": "pc", "label": "PC-STAFF", "sub": "VLAN 10 · DHCP", "x": 0.5, "y": 1 },
    { "id": "PCG", "kind": "pc", "label": "PC-GUEST", "sub": "VLAN 20 · DHCP", "x": 0.5, "y": 5 },
    { "id": "SW1", "kind": "switch", "label": "SW1 · root", "sub": "10.10.99.11", "x": 2.5, "y": 1, "highlight": true },
    { "id": "SW2", "kind": "switch", "label": "SW2", "sub": "10.10.99.12", "x": 2.5, "y": 5 },
    { "id": "R1", "kind": "router", "label": "R1", "sub": "1.1.1.1", "x": 4.5, "y": 3 },
    { "id": "R2", "kind": "router", "label": "R2", "sub": "2.2.2.2 · PAT", "x": 7, "y": 3 },
    { "id": "HQ", "kind": "server", "label": "SRV-HQ", "sub": "10.255.20.10", "x": 7, "y": 5.5 },
    { "id": "ISP", "kind": "router", "label": "ISP", "sub": "203.0.113.2", "x": 9.5, "y": 3 },
    { "id": "WEB", "kind": "server", "label": "SRV-REMOTE", "sub": "198.51.100.10", "x": 11.5, "y": 3 }
  ],
  "links": [
    { "from": "PCS", "to": "SW1", "toLabel": "Fa0/1" },
    { "from": "PCG", "to": "SW2", "toLabel": "Fa0/2" },
    { "from": "SW1", "to": "SW2", "label": "Po1", "fromLabel": "Fa0/23-24", "toLabel": "Fa0/23-24", "accent": true },
    { "from": "SW1", "to": "R1", "label": "trunk", "fromLabel": "Gi0/1", "toLabel": "G0/0" },
    { "from": "R1", "to": "R2", "label": "10.255.12.0/30", "fromLabel": "G0/1", "toLabel": "G0/0" },
    { "from": "R2", "to": "HQ", "label": "10.255.20.0/24", "fromLabel": "G0/2" },
    { "from": "R2", "to": "ISP", "label": "203.0.113.0/24", "fromLabel": "G0/1", "toLabel": "G0/0", "style": "dashed" },
    { "from": "ISP", "to": "WEB", "label": "198.51.100.0/24", "fromLabel": "G0/1", "style": "dashed" }
  ] }
```

| Link | Cable in Packet Tracer |
|---|---|
| PC-STAFF Fa0 — SW1 Fa0/1; PC-GUEST Fa0 — SW2 Fa0/2 | Copper straight-through |
| SW1 Fa0/23 — SW2 Fa0/23; SW1 Fa0/24 — SW2 Fa0/24 | Copper cross-over (two cables) |
| SW1 Gi0/1 — R1 G0/0 | Copper straight-through |
| R1 G0/1 — R2 G0/0; R2 G0/1 — ISP G0/0 | Copper cross-over |
| R2 G0/2 — SRV-HQ Fa0; ISP G0/1 — SRV-REMOTE Fa0 | Copper cross-over |

| Device / interface | Address | Notes |
|---|---|---|
| R1 G0/0.10 / .20 / .99 / .999 | `10.10.10.1/24`, `10.10.20.1/24`, `10.10.99.1/24`, none | dot1Q 10 / 20 / 99 / 999 native |
| R1 G0/1 — R2 G0/0 | `10.255.12.1/30` — `10.255.12.2/30` | OSPF point-to-point, area 0 |
| R2 G0/2 | `10.255.20.1/24` | SRV-HQ `10.255.20.10/24`, gateway `.1` |
| R2 G0/1 — ISP G0/0 | `203.0.113.1/24` — `203.0.113.2/24` | NAT outside; R2 default route to `.2` |
| ISP G0/1 | `198.51.100.1/24` | SRV-REMOTE `198.51.100.10/24`, gateway `.1` |
| SW1 / SW2 VLAN 99 | `10.10.99.11/24` / `10.10.99.12/24` | `ip default-gateway 10.10.99.1` |
| PC-STAFF / PC-GUEST | DHCP from R1 | candidate leases `.50–.254`; DNS `198.51.100.10` |

These are isolated teaching addresses, not Internet endpoints. The simulated ISP has no route to private branch networks. Use the actual DHCP leases in all client tests. Device outputs below show what to expect. Steps 1–22 were run in Packet Tracer 9.0.1; the few places where it differs from real IOS are pointed out where they occur.


## Step 1 — Inventory, cable and prepare the external service

Create a new Packet Tracer project named `capstone-build.pkt`. Place the nine devices and connect them using the cable/address tables. When you choose a port from a device's cable menu, read the name: ports already in use are left out of the menu, so the list shifts. Each 2911 opens with `Would you like to enter the initial configuration dialog?`; answer `no`. The 2960s do not ask. Renaming an icon does not set its IOS hostname; the command blocks do that separately.

On SRV-HQ, Desktop → IP Configuration: address `10.255.20.10`, mask `255.255.255.0`, gateway `10.255.20.1`. In its Services tab check that NTP and SYSLOG are On; both are on by default. Use its time only as this isolated lab's reference; it is not a trusted Internet clock. On SRV-REMOTE set `198.51.100.10/24`, gateway `198.51.100.1`, DNS `198.51.100.10`. HTTP is on by default. DNS is off: in Services → DNS select On, enter the name `portal.capstone.test` and the address `198.51.100.10`, and click Add to create the A record.

```ios ISP
Router> enable
Router# configure terminal
Router(config)# hostname ISP
ISP(config)# interface gigabitethernet0/0
ISP(config-if)# ip address 203.0.113.2 255.255.255.0
ISP(config-if)# no shutdown
ISP(config-if)# interface gigabitethernet0/1
ISP(config-if)# ip address 198.51.100.1 255.255.255.0
ISP(config-if)# no shutdown
ISP(config-if)# end
ISP# show ip interface brief
```

From SRV-REMOTE's Desktop → Command Prompt run `ping 198.51.100.1`. Repeat after address resolution if needed.

:::expected
ISP Gi0/1 is up/up and SRV-REMOTE's ping to `198.51.100.1` replies. ISP Gi0/0 stays down until R2's end is enabled in Step 5; that is expected. If the server cannot ping its own gateway, fix the addressing or cable now, before anything else depends on it.
:::

```state
{"status":"External service ready","tone":"ok","cabled":true,"addressed":false,"led":true,"down":["R1","R2"],"focus":["ISP","WEB","HQ"],"flows":[{"path":["WEB","ISP"],"back":true,"label":"SRV-REMOTE pings 198.51.100.1"}],"chips":[{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["ISP G0/1 · server link","up/up","ok"],["SRV-REMOTE → 198.51.100.1","Replies","ok"],["DNS A record","portal.capstone.test → .10"],["ISP G0/0","Not up/up until R2","dim"]]}
```

## Step 2 — Create VLANs and endpoint ports

Configure each switch separately. The 2960 uses 802.1Q without a trunk-encapsulation selection command. The inter-switch links are still unbundled during this step; default STP may block one to avoid a loop.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# name STAFF
SW1(config-vlan)# vlan 20
SW1(config-vlan)# name GUEST
SW1(config-vlan)# vlan 99
SW1(config-vlan)# name MGMT
SW1(config-vlan)# vlan 999
SW1(config-vlan)# name NATIVE-UNUSED
SW1(config-vlan)# exit
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# spanning-tree portfast
SW1(config-if)# spanning-tree bpduguard enable
SW1(config-if)# interface gigabitethernet0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 999
SW1(config-if)# switchport trunk allowed vlan 10,20,99,999
SW1(config-if)# end
SW1# show vlan brief
SW1# show interfaces trunk
```

```ios SW2
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2
SW2(config)# vlan 10
SW2(config-vlan)# name STAFF
SW2(config-vlan)# vlan 20
SW2(config-vlan)# name GUEST
SW2(config-vlan)# vlan 99
SW2(config-vlan)# name MGMT
SW2(config-vlan)# vlan 999
SW2(config-vlan)# name NATIVE-UNUSED
SW2(config-vlan)# exit
SW2(config)# interface fastethernet0/2
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 20
SW2(config-if)# spanning-tree portfast
SW2(config-if)# spanning-tree bpduguard enable
SW2(config-if)# end
SW2# show vlan brief
```

:::expected
Both VLAN databases list 10, 20, 99 and 999. SW1 Fa0/1 is in VLAN 10 and SW2 Fa0/2 in VLAN 20. `show interfaces trunk` on SW1 does not list Gi0/1 yet: R1 Gi0/0 is still administratively down, so the link is down and a down port is not an operational trunk. It appears in Step 4.
:::

```state
{"status":"VLANs and access ports set","addressed":false,"down":["R1","R2"],"focus":["SW1","SW2"],"chips":[{"node":"SW1","text":"VLANs 10, 20, 99, 999"},{"node":"SW2","text":"VLANs 10, 20, 99, 999"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["SW1 Fa0/1 · SW2 Fa0/2","Access 10 · 20 · PortFast, BPDU guard"],["SW1 Gi0/1","Trunk · native 999 · 10,20,99,999"],["Operational trunk","May be absent · R1 G0/0 down","dim"]]}
```

## Step 3 — Bundle the links and establish management reachability

Before entering commands, predict which switch should become root, whether two passive LACP ends would initiate a bundle, and whether a management SVI alone proves its VLAN crosses the link. Keep your prediction beside the actual output.

Use LACP active at both ends with matching trunk properties. The newly created port-channel inherits compatible member settings; confirm the logical interface and both members after configuration.

While only one switch has the new settings, the consoles log `%CDP-4-NATIVE_VLAN_MISMATCH`, spanning-tree `PVID` inconsistency messages and `LACP currently not enabled on the remote port`. That is the half-configured link reporting itself. The messages stop, and the blocked ports are released, as soon as SW2 has the same settings.

```ios SW1
SW1# configure terminal
SW1(config)# interface range fastethernet0/23 - 24
SW1(config-if-range)# switchport mode trunk
SW1(config-if-range)# switchport trunk native vlan 999
SW1(config-if-range)# switchport trunk allowed vlan 10,20,99,999
SW1(config-if-range)# channel-group 1 mode active
SW1(config-if-range)# exit
SW1(config)# spanning-tree mode rapid-pvst
SW1(config)# spanning-tree vlan 10,20,99,999 priority 24576
SW1(config)# interface vlan 99
SW1(config-if)# ip address 10.10.99.11 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 10.10.99.1
SW1(config)# end
SW1# show etherchannel summary
SW1# show interfaces trunk
```

```ios SW2
SW2# configure terminal
SW2(config)# interface range fastethernet0/23 - 24
SW2(config-if-range)# switchport mode trunk
SW2(config-if-range)# switchport trunk native vlan 999
SW2(config-if-range)# switchport trunk allowed vlan 10,20,99,999
SW2(config-if-range)# channel-group 1 mode active
SW2(config-if-range)# exit
SW2(config)# spanning-tree mode rapid-pvst
SW2(config)# interface vlan 99
SW2(config-if)# ip address 10.10.99.12 255.255.255.0
SW2(config-if)# no shutdown
SW2(config-if)# exit
SW2(config)# ip default-gateway 10.10.99.1
SW2(config)# end
SW2# show etherchannel summary
SW2# show spanning-tree vlan 20
SW2# ping 10.10.99.11
```

:::expected
Both switches show `Po1(SU)` with Fa0/23 and Fa0/24 flagged `(P)`: a Layer 2 channel in use with both members bundled. Po1 carries 10,20,99,999 with native 999. SW1 is root, and SW2's `show spanning-tree vlan 20` shows the root priority as 24596, which is 24576 plus the VLAN ID. Both VLAN 99 SVIs are up/up and SW2's ping to 10.10.99.11 replies. The first one or two echoes of a first ping can time out (`..!!!`) while ARP resolves; that is normal here and in every later step. The router uplink comes up in Step 4.
:::

```state
{"status":"Po1 up · SW1 is root","tone":"ok","addressed":false,"down":["R1","R2"],"focus":["SW1","SW2"],"flows":[{"path":["SW2","SW1"],"back":true,"label":"SW2 pings 10.10.99.11","tags":{"SW2":"SVI VLAN 99 · tagged onto Po1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"}],"chips":[{"node":"SW1","text":"Root · 24576","tone":"accent"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Po1","Po1(SU) · Fa0/23, Fa0/24 (P)","ok"],["Po1 trunk","10,20,99,999 · native 999"],["Root","SW1 · VLAN 20 shows 24596","ok"],["SW2 → 10.10.99.11","Replies","ok"]]}
```

## Step 4 — Configure the VLAN gateways and request leases

Configure R1. The parent is enabled and unaddressed; subinterfaces bind the tags to the gateway addresses. VLAN 999 remains unaddressed.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# interface gigabitethernet0/0.10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 10.10.10.1 255.255.255.0
R1(config-subif)# interface gigabitethernet0/0.20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 10.10.20.1 255.255.255.0
R1(config-subif)# interface gigabitethernet0/0.99
R1(config-subif)# encapsulation dot1Q 99
R1(config-subif)# ip address 10.10.99.1 255.255.255.0
R1(config-subif)# interface gigabitethernet0/0.999
R1(config-subif)# encapsulation dot1Q 999 native
R1(config-subif)# exit
R1(config)# ip dhcp excluded-address 10.10.10.1 10.10.10.49
R1(config)# ip dhcp excluded-address 10.10.20.1 10.10.20.49
R1(config)# ip dhcp pool STAFF
R1(dhcp-config)# network 10.10.10.0 255.255.255.0
R1(dhcp-config)# default-router 10.10.10.1
R1(dhcp-config)# dns-server 198.51.100.10
R1(dhcp-config)# exit
R1(config)# ip dhcp pool GUEST
R1(dhcp-config)# network 10.10.20.0 255.255.255.0
R1(dhcp-config)# default-router 10.10.20.1
R1(dhcp-config)# dns-server 198.51.100.10
R1(dhcp-config)# end
R1# show ip interface brief
R1# show ip dhcp binding
```

On each PC, Desktop → IP Configuration → DHCP. Then use `ipconfig /all` to record the actual address, mask, gateway and DNS. After requests, repeat R1's `show ip dhcp binding`. From staff, ping its gateway, the guest's actual lease and `10.10.99.12`.

:::expected
PC-STAFF's lease is in 10.10.10.50–254 and PC-GUEST's in 10.10.20.50–254, each with a /24 mask, gateway .1 and DNS 198.51.100.10. Record the exact addresses: the server picks any free address in the range, not always .50. R1's subinterfaces are up/up, Gi0/1 now appears in SW1's trunk output, and all three staff pings reply. The PCs cannot browse yet, because R1 has no route beyond its own subnets.
:::

End of sitting 1. Save the project as `capstone-sitting1.pkt`; open it to resume at Step 5.

```state
{"status":"Gateways up · leases issued","tone":"ok","addressed":false,"down":["R2"],"wake":["R1"],"focus":["R1"],"flows":[{"path":["PCS","SW1","R1"],"back":true,"label":"PC-STAFF DHCP, Discover to Ack","tags":{"SW1":"VLAN 10 · tagged onto Gi0/1","R1":"G0/0.10 · pool STAFF"},"backTags":{"PCS":"Lease in .50–.254 · gw 10.10.10.1"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"with":true,"wait":1.2,"tone":"alt","label":"PC-GUEST DHCP, Discover to Ack","tags":{"SW2":"VLAN 20 · tagged onto Po1","R1":"G0/0.20 · pool GUEST"},"backTags":{"PCG":"Lease in .50–.254 · gw 10.10.20.1"}},{"path":["PCS","SW1","R1","SW1","SW2","PCG"],"back":true,"label":"PC-STAFF pings the guest lease","tags":{"PCS":"Off subnet → gw 10.10.10.1","R1":"Connected · out G0/0.20 · tag 20"},"backTags":{"R1":"Out G0/0.10 · tag 10"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"}],"chips":[{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["PC-STAFF lease","In 10.10.10.50–254 · gw .1","ok"],["PC-GUEST lease","In 10.10.20.50–254 · gw .1","ok"],["DNS option","198.51.100.10"],["Staff → gateway, guest, .99.12","Replies","ok"]]}
```

## Step 5 — Connect HQ and verify OSPF routes in both directions

Draw the forward and return paths for staff-to-HQ traffic. List the client prefixes R2 must learn and the remote prefixes R1 must learn. Predict whether a successful transit ping would prove those routes exist.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.255.12.1 255.255.255.252
R1(config-if)# ip ospf network point-to-point
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# router ospf 1
R1(config-router)# router-id 1.1.1.1
R1(config-router)# passive-interface default
R1(config-router)# no passive-interface gigabitethernet0/1
R1(config-router)# network 10.10.10.0 0.0.0.255 area 0
R1(config-router)# network 10.10.20.0 0.0.0.255 area 0
R1(config-router)# network 10.10.99.0 0.0.0.255 area 0
R1(config-router)# network 10.255.12.0 0.0.0.3 area 0
R1(config-router)# end
```

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.255.12.2 255.255.255.252
R2(config-if)# ip ospf network point-to-point
R2(config-if)# no shutdown
R2(config-if)# interface gigabitethernet0/1
R2(config-if)# ip address 203.0.113.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# interface gigabitethernet0/2
R2(config-if)# ip address 10.255.20.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.2
R2(config)# router ospf 1
R2(config-router)# router-id 2.2.2.2
R2(config-router)# passive-interface default
R2(config-router)# no passive-interface gigabitethernet0/0
R2(config-router)# network 10.255.12.0 0.0.0.3 area 0
R2(config-router)# network 10.255.20.0 0.0.0.255 area 0
R2(config-router)# default-information originate
R2(config-router)# end
R2# show ip ospf neighbor
R2# show ip route ospf
```

On R1 also run `show ip ospf neighbor`, `show ip route` and `ping 10.255.12.2`. From staff ping `10.255.20.10`. Check SRV-HQ's gateway if the return test fails.

:::expected
`show ip ospf neighbor` shows the peer in state `FULL/  -` on each router: point-to-point links elect no DR or BDR. R2's `show ip route ospf` lists the three branch /24s. R1 learns 10.255.20.0/24 and an `O*E2` default through 10.255.12.2. Staff's ping to 10.255.20.10 replies. A staff ping to 198.51.100.10 still fails at this point: the request reaches the server, but the ISP has no route back to 10.10.10.0/24 until PAT replaces that source address in Step 6.
:::

```state
{"status":"OSPF FULL · staff reaches HQ","tone":"ok","focus":["R1","R2"],"flows":[{"event":["R1","R2"],"wait":1.2,"tags":{"R1":"FULL · 10.255.20.0/24 + default","R2":"FULL · three branch /24s"}},{"path":["R1","R2"],"back":true,"label":"R1 pings 10.255.12.2"},{"path":["PCS","SW1","R1","R2","HQ"],"back":true,"label":"PC-STAFF pings 10.255.20.10","tags":{"R1":"O 10.255.20.0/24 via 10.255.12.2"},"backTags":{"R2":"O 10.10.10.0/24 via 10.255.12.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"}],"chips":[{"node":"R2","text":"default → 203.0.113.2"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["R1 ↔ R2","FULL · point-to-point, no DR/BDR","ok"],["R2 learns","Three branch /24s","ok"],["R1 learns","10.255.20.0/24 · default via .2","ok"],["Staff → 10.255.20.10","Replies","ok"]]}
```

## Step 6 — Configure PAT and compare sources

Predict which sources the selector below will translate: staff, guest, SW1 management and R1 transit. Explain how the ISP's missing private return routes affect the untranslated cases before running the comparison.

```ios R2
R2# configure terminal
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip nat inside
R2(config-if)# interface gigabitethernet0/1
R2(config-if)# ip nat outside
R2(config-if)# exit
R2(config)# ip access-list standard NAT-LANS
R2(config-std-nacl)# permit 10.10.10.0 0.0.0.255
R2(config-std-nacl)# permit 10.10.20.0 0.0.0.255
R2(config-std-nacl)# exit
R2(config)# ip nat inside source list NAT-LANS interface gigabitethernet0/1 overload
R2(config)# end
R2# show ip nat statistics
```

From both PCs browse `http://198.51.100.10`, then `http://portal.capstone.test`. While generating traffic, inspect R2's `show ip nat translations` and `show ip nat statistics`.

For an additional source comparison, run `ping 198.51.100.10` from R1. Then run `ping` alone: accept IP, enter target `198.51.100.10`, accept count/size/timeout, answer `y` to Extended commands, supply source `10.10.10.1` at `Source address or interface:`, and accept the remaining defaults. The router confirms with `Packet sent with a source address of 10.10.10.1`. Real IOS also has the one-line form `ping 198.51.100.10 source 10.10.10.1`; Packet Tracer's `ping` takes no `source` keyword, so use the dialog.

:::expected
Both clients load the page by address and by name. `show ip nat translations` lists entries with inside global 203.0.113.1 and each client's own lease as inside local, each with its own port number. R1's plain ping, sourced from 10.255.12.1, fails: NAT-LANS does not match it, so it leaves untranslated and the ISP has no route back. The extended ping from 10.10.10.1 matches NAT-LANS, is translated and gets replies. Leave NAT-LANS as it is; the transit address is excluded by design.
:::

```state
{"status":"PAT for both client subnets","tone":"ok","focus":["R2"],"flows":[{"path":["PCS","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-STAFF browses by address and name","tags":{"R1":"Default via 10.255.12.2","R2":"PAT 10.10.10.x → 203.0.113.1"},"backTags":{"PCS":"Page loads"}},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"with":true,"wait":1.5,"tone":"alt","label":"PC-GUEST browses by address and name","tags":{"R2":"PAT 10.10.20.x → 203.0.113.1"},"backTags":{"PCG":"Page loads"}},{"path":["R1","R2","ISP","WEB"],"back":true,"label":"R1 pings 198.51.100.10 from its transit address","tags":{"R1":"src 10.255.12.1 · egress transit","R2":"Not in NAT-LANS · untranslated"},"backStop":"ISP","backStopText":"No route to 10.255.12.1"},{"path":["R1","R2","ISP","WEB"],"back":true,"label":"R1 extended ping from 10.10.10.1","tags":{"R1":"Extended ping · src 10.10.10.1","R2":"NAT-LANS match → 203.0.113.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Both clients","Page by address and name","ok"],["PAT inside global","203.0.113.1 · per-client entries","ok"],["R1 ping, transit source","Not translated · no return"],["R1 ping, source 10.10.10.1","Eligible · translated","ok"]]}
```

## Step 7 — Install the guest packet policy and test both directions

Draw a staff echo request and its guest echo reply with source, destination and direction at Gi0/0.20. Predict the first matching entry for the reply, a new guest-to-staff request, a DHCP Discover and a guest external HTTP request. A permit for a reply type is not a session table.

First record that the guest can currently ping staff, management and HQ. Install this complete list on R1:

```ios R1
R1# configure terminal
R1(config)# ip access-list extended GUEST-IN
R1(config-ext-nacl)# 10 permit udp any eq 68 any eq 67
R1(config-ext-nacl)# 20 permit icmp 10.10.20.0 0.0.0.255 10.10.10.0 0.0.0.255 echo-reply
R1(config-ext-nacl)# 40 deny ip 10.10.20.0 0.0.0.255 10.10.10.0 0.0.0.255
R1(config-ext-nacl)# 50 deny ip 10.10.20.0 0.0.0.255 10.10.99.0 0.0.0.255
R1(config-ext-nacl)# 60 deny ip 10.10.20.0 0.0.0.255 10.255.0.0 0.0.255.255
R1(config-ext-nacl)# 70 permit ip 10.10.20.0 0.0.0.255 any
R1(config-ext-nacl)# exit
R1(config)# interface gigabitethernet0/0.20
R1(config-subif)# ip access-group GUEST-IN in
R1(config-subif)# end
R1# show ip interface gigabitethernet0/0.20
R1# show access-lists GUEST-IN
```

Using actual leases, test guest→staff ping (deny), staff→guest ping (allow), guest→10.10.99.11 and 10.255.20.10 ping (deny), guest→10.10.20.1 ping and external HTTP (allow). Renew guest DHCP with `ipconfig /release` and `ipconfig /renew`, or reselect DHCP in its IP Configuration GUI. Compare ACL counters before and after each new test.

:::expected
`show ip interface gigabitethernet0/0.20` shows `Inbound access list is GUEST-IN`. Guest pings to staff, 10.10.99.11 and 10.255.20.10 fail, and the counters on lines 40, 50 and 60 rise. The staff ping to the guest succeeds, with each reply counted on line 20. The guest renews its lease (line 10), pings its gateway and loads the external page (line 70). A denied ping shows as `Reply from 10.10.20.1: Destination host unreachable`: R1 dropped the packet and told the sender so. On real equipment it can also show as a plain timeout; both mean the ACL dropped it. Packet Tracer's `show access-lists` prints the entries in order with their match counts but without the sequence numbers, so read the six lines from the top as 10, 20, 40, 50, 60 and 70. Line 20 admits echo replies only, so a staff-initiated TCP session to the guest would still fail at line 40.
:::

End of sitting 2. Save the project as `capstone-sitting2.pkt`; open it to resume at Step 8.

```state
{"status":"GUEST-IN in on G0/0.20","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"GUEST-IN in on G0/0.20"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST pings PC-STAFF, 10.10.99.11 and 10.255.20.10","stop":"R1","stopText":"GUEST-IN 40, 50, 60 · deny"},{"path":["PCS","SW1","R1","SW1","SW2","PCG"],"back":true,"label":"PC-STAFF pings PC-GUEST","tags":{"R1":"Out G0/0.20 · no outbound list"},"backTags":{"R1":"GUEST-IN 20 · echo-reply permit"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"label":"PC-GUEST pings 10.10.20.1","tags":{"R1":"GUEST-IN 70 · permit"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok","from":0},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Guest → staff, mgmt, HQ","Denied · 40, 50, 60"],["Staff → guest ping","Reply permitted by 20","ok"],["Guest DHCP renew","Permitted by 10","ok"],["Guest → gateway, external HTTP","Permitted by 70","ok"]]}
```

## Step 8 — Restrict management and verify fresh sessions

Configure R1, R2, SW1 and SW2; ISP is excluded. On the routers, `show line` lists the lines: a 2911 in Packet Tracer has five VTY lines, 0–4, which is the range the router blocks configure. The 2960 has no `show line` in Packet Tracer; `show running-config | begin line con` shows `line vty 0 4` and `line vty 5 15`, so the switch blocks configure all sixteen with `line vty 0 15`. On other equipment, apply the same four line settings to every VTY line that exists. Keep the console session as your recovery path. A console left idle for ten minutes drops back to the `>` prompt; from this step on, getting back in takes `enable` and the enable secret you set here. If you mistype a word at the `>` or `#` prompt, the device tries to resolve it as a host name and appears to hang: press Ctrl+Shift+6 to abort the lookup.

On **R1**, keep its console open. Use these fictional credentials only in this isolated project:

```ios R1
R1# configure terminal
R1(config)# ip domain-name capstone.test
R1(config)# username admin privilege 15 secret Capst0ne-Adm1n
R1(config)# enable secret Capst0ne-En4ble
R1(config)# ip access-list standard MGMT-SOURCES
R1(config-std-nacl)# permit 10.10.10.0 0.0.0.255
R1(config-std-nacl)# exit
R1(config)# crypto key generate rsa
```

Answer `How many bits in the modulus [512]:` with **2048** and wait for `[OK]`. The one-line form Packet Tracer accepts is `crypto key generate rsa general-keys modulus 2048`; real IOS also takes `crypto key generate rsa modulus 2048`. Do not regenerate an existing intended key on a reused device.

```ios R1
R1(config)# ip ssh version 2
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# access-class MGMT-SOURCES in
R1(config-line)# exec-timeout 10 0
R1(config-line)# end
R1# show ip ssh
R1# show running-config
```

On **R2**, keep its console open. Use these fictional credentials only in this isolated project:

```ios R2
R2# configure terminal
R2(config)# ip domain-name capstone.test
R2(config)# username admin privilege 15 secret Capst0ne-Adm1n
R2(config)# enable secret Capst0ne-En4ble
R2(config)# ip access-list standard MGMT-SOURCES
R2(config-std-nacl)# permit 10.10.10.0 0.0.0.255
R2(config-std-nacl)# exit
R2(config)# crypto key generate rsa
```

Answer `How many bits in the modulus [512]:` with **2048** and wait for `[OK]`. The one-line form Packet Tracer accepts is `crypto key generate rsa general-keys modulus 2048`; real IOS also takes `crypto key generate rsa modulus 2048`. Do not regenerate an existing intended key on a reused device.

```ios R2
R2(config)# ip ssh version 2
R2(config)# line vty 0 4
R2(config-line)# login local
R2(config-line)# transport input ssh
R2(config-line)# access-class MGMT-SOURCES in
R2(config-line)# exec-timeout 10 0
R2(config-line)# end
R2# show ip ssh
R2# show running-config
```

On **SW1**, keep its console open. Use these fictional credentials only in this isolated project:

```ios SW1
SW1# configure terminal
SW1(config)# ip domain-name capstone.test
SW1(config)# username admin privilege 15 secret Capst0ne-Adm1n
SW1(config)# enable secret Capst0ne-En4ble
SW1(config)# ip access-list standard MGMT-SOURCES
SW1(config-std-nacl)# permit 10.10.10.0 0.0.0.255
SW1(config-std-nacl)# exit
SW1(config)# crypto key generate rsa
```

Answer `How many bits in the modulus [512]:` with **2048** and wait for `[OK]`. The one-line form Packet Tracer accepts is `crypto key generate rsa general-keys modulus 2048`; real IOS also takes `crypto key generate rsa modulus 2048`. Do not regenerate an existing intended key on a reused device.

```ios SW1
SW1(config)# ip ssh version 2
SW1(config)# line vty 0 15
SW1(config-line)# login local
SW1(config-line)# transport input ssh
SW1(config-line)# access-class MGMT-SOURCES in
SW1(config-line)# exec-timeout 10 0
SW1(config-line)# end
SW1# show ip ssh
SW1# show running-config
```

On **SW2**, keep its console open. Use these fictional credentials only in this isolated project:

```ios SW2
SW2# configure terminal
SW2(config)# ip domain-name capstone.test
SW2(config)# username admin privilege 15 secret Capst0ne-Adm1n
SW2(config)# enable secret Capst0ne-En4ble
SW2(config)# ip access-list standard MGMT-SOURCES
SW2(config-std-nacl)# permit 10.10.10.0 0.0.0.255
SW2(config-std-nacl)# exit
SW2(config)# crypto key generate rsa
```

Answer `How many bits in the modulus [512]:` with **2048** and wait for `[OK]`. The one-line form Packet Tracer accepts is `crypto key generate rsa general-keys modulus 2048`; real IOS also takes `crypto key generate rsa modulus 2048`. Do not regenerate an existing intended key on a reused device.

```ios SW2
SW2(config)# ip ssh version 2
SW2(config)# line vty 0 15
SW2(config-line)# login local
SW2(config-line)# transport input ssh
SW2(config-line)# access-class MGMT-SOURCES in
SW2(config-line)# exec-timeout 10 0
SW2(config-line)# end
SW2# show ip ssh
SW2# show running-config
```

From staff use `ssh -l admin 10.10.10.1`, then independently test `10.255.12.2`, `10.10.99.11` and `10.10.99.12`. Enter the lab password, check the device prompt and exit each session. From guest test SSH to its own gateway `10.10.20.1`, which is reachable by ping, and to `10.10.99.11`. From staff confirm Telnet is refused.

:::expected
All four staff SSH sessions ask for the password and end at the device's `#` prompt; `exit` returns `[Connection to … closed by foreign host]`. Guest SSH to 10.10.20.1 passes GUEST-IN line 70 and is then refused by MGMT-SOURCES on the VTY lines: `% Connection refused by remote host`. Guest SSH to 10.10.99.11 never gets that far: GUEST-IN line 50 drops it, and the PC reports `% Connection timed out; remote host not responding`. A refusal means a device answered; a timeout means something on the path dropped the packet. Staff Telnet is refused because the lines accept SSH only: Packet Tracer prints `Open` and closes the connection at once. The two lists do different jobs: the interface ACL filters traffic through R1, and the VTY access-class filters logins to the device itself. On real equipment you would also check the host key fingerprint, as in Chapter 29.
:::

```state
{"status":"SSH from staff only","tone":"ok","focus":["R1","R2","SW1","SW2"],"flows":[{"path":["PCS","SW1","R1"],"back":true,"label":"PC-STAFF ssh -l admin 10.10.10.1","tags":{"R1":"VTY: MGMT-SOURCES · login local"},"backTags":{"PCS":"R1# prompt · exit"}},{"path":["PCS","SW1","R1","SW1","SW2"],"back":true,"label":"PC-STAFF SSH to 10.10.99.12","tags":{"R1":"Routed · out G0/0.99 · tag 99","SW2":"VTY: MGMT-SOURCES · login local"},"backTags":{"PCS":"SW2# prompt · exit"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST SSH to 10.10.20.1","stop":"R1","stopText":"Passes GUEST-IN 70 · VTY rejects"},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST SSH to 10.10.99.11","stop":"R1","stopText":"GUEST-IN 50 · deny guest → mgmt"}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Staff SSH · R1, R2, SW1, SW2","Local login succeeds","ok"],["Guest SSH to 10.10.20.1","Rejected · VTY source list"],["Guest SSH to 10.10.99.11","Blocked · GUEST-IN"],["Staff Telnet","Not accepted"]]}
```

## Step 9 — Verify time and collect a known log event

Configure syslog on the managed devices:

```ios R1
R1# configure terminal
R1(config)# logging host 10.255.20.10
R1(config)# service timestamps log datetime msec
R1(config)# end
R1# show logging
```

```ios R2
R2# configure terminal
R2(config)# logging host 10.255.20.10
R2(config)# service timestamps log datetime msec
R2(config)# end
R2# show logging
```

```ios SW1
SW1# configure terminal
SW1(config)# logging host 10.255.20.10
SW1(config)# service timestamps log datetime msec
SW1(config)# end
SW1# show logging
```

```ios SW2
SW2# configure terminal
SW2(config)# logging host 10.255.20.10
SW2(config)# service timestamps log datetime msec
SW2(config)# end
SW2# show logging
```

Each device answers `logging host` with `%SYS-6-LOGGINGHOST_STARTSTOP: Logging to host 10.255.20.10 port 514 started`. On real IOS you would normally add `logging trap informational` to state the threshold: severities 0 to 6 are sent and debugging, severity 7, is not. Informational is already the IOS default. Packet Tracer does not accept that command (its `logging trap` offers only `debugging`), and it sends the severity 5 and 6 messages this step needs without it.

Configure NTP on **R1** and **R2** separately:

```ios R1
R1# configure terminal
R1(config)# ntp server 10.255.20.10
R1(config)# end
R1# show ntp associations
R1# show ntp status
```

```ios R2
R2# configure terminal
R2(config)# ntp server 10.255.20.10
R2(config)# end
R2# show ntp associations
R2# show ntp status
```

Synchronization takes a few minutes. At first `show ntp status` reports `Clock is unsynchronized, stratum 16`; go on to the syslog event below and come back. If a router stays unsynchronized, check that NTP is on in SRV-HQ's Services tab and that the router can ping 10.255.20.10; do not configure `ntp master` on the router to hide the failure. Switch NTP is optional: the 2960 takes the same `ntp server 10.255.20.10` command.

Generate a controlled event on R1 by creating a loopback interface with no IP address, then administratively shutting it:

```ios R1
R1# configure terminal
R1(config)# interface loopback44
R1(config-if)# no shutdown
R1(config-if)# end
R1# configure terminal
R1(config)# interface loopback44
R1(config-if)# shutdown
R1(config-if)# end
```

Inspect SRV-HQ → Services → SYSLOG for the device, interface and severity of the new event.

:::expected
`show ntp associations` marks 10.255.20.10 with `*` as the selected source, and `show ntp status` reports `Clock is synchronized` with a stratum one higher than the server's (stratum 2 under Packet Tracer's stratum 1 server). Once the clock is synchronized, new log lines carry the real date instead of `*Mar 01`. SRV-HQ's SYSLOG list shows R1's `%LINK-5-CHANGED` message for Loopback44 being administratively down: severity 5, inside the informational (6) threshold, so it is forwarded. The HostName column holds the sender's address, 10.255.12.1 for R1, and Packet Tracer shows interface messages as `...` until you double-click the Message cell. If the message never arrives, record syslog as not demonstrated; an empty receiver is not a pass.
:::

```state
{"status":"Time source and log event","tone":"ok","focus":["R1","R2","HQ"],"flows":[{"path":["R1","R2","HQ"],"back":true,"label":"R1 NTP with 10.255.20.10","backTags":{"R1":"Selected source 10.255.20.10"}},{"path":["R2","HQ"],"back":true,"with":true,"tone":"alt","label":"R2 NTP with 10.255.20.10","backTags":{"R2":"Selected source 10.255.20.10"}},{"event":["R1"],"tags":{"R1":"Loopback44 up, then shut"}},{"path":["R1","R2","HQ"],"label":"R1 syslog message for the event","tags":{"R1":"%LINK-5-CHANGED · severity 5","HQ":"Event logged · sender, message"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["R1, R2 NTP","Source 10.255.20.10 · actual stratum","ok"],["Syslog","R1, R2, SW1, SW2 → 10.255.20.10"],["Logged event","%LINK-5-CHANGED · severity 5"],["Switch NTP","Optional · same command","dim"]]}
```

## Step 10 — Remove the temporary interface and preserve the baseline

Remove only the loopback created in the preceding step:

```ios R1
R1# configure terminal
R1(config)# no interface loopback44
R1(config)# end
R1# show ip interface brief
```

Run the lesson's acceptance matrix, including all four staff logins and both clients' address/name browsing. Record any simulator limitations separately from successful tests. Save on each device individually with `copy running-config startup-config`, accepting its destination prompt before entering the next command. Save the project as `capstone-baseline.pkt`, then Save As `capstone-faults.pkt`. Work only in the fault copy below.

:::expected
Loopback44 is gone from `show ip interface brief` and every acceptance test passes. You now have two checkpoints: each device's startup-config, and the `capstone-baseline.pkt` project to compare against while you work in the fault copy.
:::

End of sitting 3. Open `capstone-faults.pkt` to resume at Step 11.

```state
{"status":"Baseline saved","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"no interface loopback44"}},{"path":["PCS","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-STAFF browses by address and name","tags":{"R2":"PAT 10.10.10.x → 203.0.113.1"},"backTags":{"PCS":"Page loads"}},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"with":true,"wait":1.5,"tone":"alt","label":"PC-GUEST browses by address and name","tags":{"R1":"GUEST-IN 70 · permit","R2":"PAT 10.10.20.x → 203.0.113.1"},"backTags":{"PCG":"Page loads"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Loopback44","Removed"],["Acceptance matrix","Original requirements pass","ok"],["Saved","Each device · capstone-baseline.pkt","ok"],["Continue in","capstone-faults.pkt"]]}
```

## Step 11 — Observe one EtherChannel member failure

On SW1 shut only Fa0/23:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/23
SW1(config-if)# shutdown
SW1(config-if)# end
SW1# show etherchannel summary
```

Check SW2's summary. From guest ping its gateway, then open the external page. Do not repair yet; record channel/member state and any loss.

:::expected
Both switches show Fa0/23 as down `(D)` and Fa0/24 still `(P)`; Po1 stays `(SU)`. The guest's gateway ping and page load work through Fa0/24. You can lose a ping or two while traffic moves to the remaining member; the channel now has half its capacity.
:::

```state
{"status":"One Po1 member shut","tone":"warn","focus":["SW1","SW2"],"flows":[{"event":["SW1","SW2"],"wait":1.2,"tags":{"SW1":"Fa0/23 shut · leaves Po1","SW2":"Po1 continues on Fa0/24"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"label":"PC-GUEST pings its gateway","tags":{"SW2":"Po1 via Fa0/24"}},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-GUEST opens the external page","tags":{"R2":"PAT 10.10.20.x → 203.0.113.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"SW1","text":"Fa0/23 shut · Po1 on Fa0/24","tone":"warn","from":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Fa0/23","No longer participates","warn"],["Po1","Operational on Fa0/24","ok"],["Guest gateway, external page","Recover or remain","ok"],["Transient loss","Possible · record it","dim"]]}
```

## Step 12 — Restore the member and recheck participation

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/23
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show etherchannel summary
```

Check the other switch and repeat the guest test.

:::expected
After LACP renegotiates, both switches show Fa0/23 and Fa0/24 as `(P)` again and the guest test passes. Finish this recovery before you introduce the next fault.
:::

```state
{"status":"Both members bundled","tone":"ok","focus":["SW1","SW2"],"flows":[{"event":["SW1","SW2"],"wait":1.2,"tags":{"SW1":"Fa0/23 no shutdown","SW2":"Fa0/23, Fa0/24 bundled (P)"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"label":"PC-GUEST pings its gateway"},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-GUEST opens the external page","tags":{"R2":"PAT 10.10.20.x → 203.0.113.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"SW1","text":"Fa0/23 shut · Po1 on Fa0/24","tone":"warn","until":0},{"node":"SW1","text":"Po1 · both members (P)","tone":"ok","from":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Fa0/23, Fa0/24","Bundled (P) on both switches","ok"],["Guest test","Repeated","ok"],["Next fault","Only after this recovery"]]}
```

## Step 13 — Observe a VLAN omitted from the router trunk

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 10,99,999
SW1(config-if)# end
SW1# show interfaces trunk
```

From guest try its gateway ping and renew DHCP. From staff verify external HTTP still works. On R1 inspect `show ip interface brief` and `show ip ospf neighbor`.

:::expected
SW1's `show interfaces trunk` lists 10,99,999 as allowed on Gi0/1 while Po1 still allows VLAN 20. The guest's gateway ping and DHCP renewal fail; staff browsing and the OSPF neighbor are unaffected. R1's G0/0.20 still shows up/up, because a subinterface follows the physical link, which is still up. That combination, router up/up but VLAN missing from one trunk, points straight at the trunk's allowed list. The guest PC reports `Request timed out` and `DHCP request failed`. For a few seconds after the change, `show interfaces trunk` can list `none` as forwarding on both trunks while spanning tree settles; repeat the command before you judge it.
:::

```state
{"status":"VLAN 20 off the router trunk","tone":"bad","focus":["SW1"],"flows":[{"event":["SW1"],"wait":1.2,"tags":{"SW1":"Gi0/1 allowed 10,99,999"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST gateway ping and DHCP renew","tags":{"SW2":"VLAN 20 · still on Po1"},"stop":"SW1","stopText":"VLAN 20 not allowed on Gi0/1"},{"path":["PCS","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-STAFF external HTTP","tags":{"SW1":"VLAN 10 still allowed on Gi0/1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"SW1","text":"Gi0/1 allowed 10,20,99,999","until":0},{"node":"SW1","text":"Gi0/1 allowed 10,99,999","tone":"bad","from":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Guest gateway, lease","Fail","bad"],["Po1","Still carries VLAN 20"],["Staff HTTP, OSPF","Still available","ok"],["R1 G0/0.20","May still show up/up","warn"]]}
```

## Step 14 — Restore VLAN 20 and renew the client

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport trunk allowed vlan 10,20,99,999
SW1(config-if)# end
SW1# show interfaces trunk
SW1# show spanning-tree vlan 20
```

Wait until the VLAN's path is forwarding, renew the guest lease and record its current address. Retest gateway, external HTTP and the guest policy.

:::expected
Gi0/1 lists VLAN 20 again as allowed, active and forwarding. The guest renews its lease, reaches its gateway and loads the external page, and its denied tests are still denied. Wait for `show spanning-tree vlan 20` to show Gi0/1 forwarding before you test. Allow up to 30 seconds: R1 is not a switch and sends no BPDUs, so this port gets no rapid handshake and waits out its timers. Packet Tracer usually shows it forwarding within a few seconds.
:::

```state
{"status":"VLAN 20 restored","tone":"ok","focus":["SW1"],"flows":[{"event":["SW1"],"wait":1.2,"tags":{"SW1":"Gi0/1 allowed 10,20,99,999"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"label":"PC-GUEST renews its lease","tags":{"SW1":"VLAN 20 allowed · forwarding","R1":"GUEST-IN 10 · pool GUEST"},"backTags":{"PCG":"Lease renewed · record it"}},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-GUEST external HTTP","tags":{"R1":"GUEST-IN 70 · permit","R2":"PAT 10.10.20.x → 203.0.113.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"SW1","text":"Gi0/1 allowed 10,99,999","tone":"bad","until":0},{"node":"SW1","text":"Gi0/1 allowed 10,20,99,999","tone":"ok","from":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Gi0/1 VLAN 20","Allowed, active, forwarding","ok"],["Guest lease","Renewed · record the address","ok"],["Gateway, external HTTP","Work again","ok"],["Guest policy","Denials unchanged","ok"]]}
```

## Step 15 — Observe a passive OSPF transit

```ios R1
R1# configure terminal
R1(config)# router ospf 1
R1(config-router)# passive-interface gigabitethernet0/1
R1(config-router)# end
R1# show ip protocols
R1# show ip ospf neighbor
R1# show ip route
R1# ping 10.255.12.2
```

Check both routers as the change converges. From staff compare HQ/external access with a local VLAN gateway ping.

:::expected
`show ip protocols` lists GigabitEthernet0/1 as passive. R1 drops the neighbor at once, because it stops sending and processing hellos on that interface; R2 drops it when its 40-second dead timer expires, and logs `Neighbor Down: Dead timer expired`. R1's routing table loses the `O` route to 10.255.20.0/24 and the `O*E2` default; if both are still listed, repeat `show ip route` after a few seconds. R1 still pings 10.255.12.2, because that subnet is connected. Staff reaches its own gateway but not HQ or the external server.
:::

```state
{"status":"Transit made passive","tone":"bad","focus":["R1"],"flows":[{"event":["R1","R2"],"wait":1.2,"tags":{"R1":"G0/1 passive · neighbor lost","R2":"May wait for dead timer"}},{"path":["R1","R2"],"back":true,"label":"R1 pings 10.255.12.2","tags":{"R1":"Connected 10.255.12.0/30"}},{"path":["PCS","SW1","R1"],"label":"PC-STAFF to HQ and external","stop":"R1","stopText":"No OSPF or default route"},{"path":["PCS","SW1","R1"],"back":true,"label":"PC-STAFF pings 10.10.10.1","tags":{"R1":"Connected G0/0.10"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"passive G0/1","tone":"bad","from":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["R1 ↔ R2 OSPF","Neighbor lost","bad"],["Learned routes","Remote and default gone","bad"],["R1 → 10.255.12.2","Still replies · connected","ok"],["Staff → own gateway","Replies","ok"]]}
```

## Step 16 — Restore the active transit and prove the routes

```ios R1
R1# configure terminal
R1(config)# router ospf 1
R1(config-router)# no passive-interface gigabitethernet0/1
R1(config-router)# end
R1# show ip ospf neighbor
R1# show ip route
```

Verify R2's branch routes and repeat the HQ and external service tests.

:::expected
The neighbor returns to FULL within about ten seconds, one hello interval, and R1 relearns 10.255.20.0/24 and the default, R2 relearns the three branch /24s, and the HQ and external tests pass again. A static route would also have restored reachability, but it would hide the OSPF fault instead of fixing it.
:::

```state
{"status":"Transit active again","tone":"ok","focus":["R1","R2"],"flows":[{"event":["R1","R2"],"wait":1.2,"tags":{"R1":"G0/1 active · FULL again","R2":"Three branch /24s again"}},{"path":["PCS","SW1","R1","R2","HQ"],"back":true,"label":"PC-STAFF pings 10.255.20.10","tags":{"R1":"O 10.255.20.0/24 via 10.255.12.2"},"backTags":{"R2":"O 10.10.10.0/24 via 10.255.12.1"}},{"path":["PCS","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-STAFF external HTTP","tags":{"R1":"Default via 10.255.12.2","R2":"PAT 10.10.10.x → 203.0.113.1"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"passive G0/1","tone":"bad","until":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["R1 ↔ R2","FULL again","ok"],["R2 branch routes","Three /24s back","ok"],["HQ and external tests","Succeed again","ok"],["Static workaround","Not added · it would hide the fault"]]}
```

## Step 17 — Observe an ACL entry that is too broad

```ios R1
R1# configure terminal
R1(config)# ip access-list extended GUEST-IN
R1(config-ext-nacl)# 35 deny ip 10.10.20.0 0.0.0.255 any
R1(config-ext-nacl)# end
R1# show access-lists GUEST-IN
```

From guest renew DHCP, ping its gateway and start a new external request. Compare staff service. Recheck counters and R2's translation table while distinguishing existing translations from new traffic.

:::expected
The guest still renews its lease, because line 10 matches DHCP before line 35 is reached. Its gateway ping and new external request fail, and line 35's counter rises. Staff's ping to the guest still works, because the echo replies match line 20, which is also above 35. R2 can still list guest translations from before the fault until they age out; check that no new entry appears for the new request.
:::

```state
{"status":"Line 35 too broad","tone":"bad","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"Line 35 · deny guest → any"}},{"path":["PCG","SW2","SW1","R1"],"back":true,"label":"PC-GUEST renews DHCP","tags":{"R1":"GUEST-IN 10 · still permits DHCP"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST gateway ping and new external request","stop":"R1","stopText":"GUEST-IN 35 · deny before 40–70"},{"path":["PCS","SW1","R1","SW1","SW2","PCG"],"back":true,"label":"PC-STAFF pings PC-GUEST","backTags":{"R1":"GUEST-IN 20 · above 35 · permit"}}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok","until":0},{"node":"R1","text":"35 deny guest → any","tone":"bad","from":0},{"node":"R2","text":"Old PAT entries may remain","tone":"warn"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Guest DHCP","Line 10 · still works","ok"],["Guest gateway, external","Denied by 35","bad"],["Staff → guest ping","Reply permitted by 20","ok"],["Old PAT entries","May remain · not new traffic","warn"]]}
```

## Step 18 — Remove only the unintended rule

```ios R1
R1# configure terminal
R1(config)# ip access-list extended GUEST-IN
R1(config-ext-nacl)# no 35
R1(config-ext-nacl)# end
R1# show access-lists GUEST-IN
```

`no 35` removes exactly one entry by its sequence number. The older way, `no` followed by the full text of the line, also works, but one slip in that text can remove nothing or the wrong entry.

Repeat allowed and denied tests from Step 7, plus the guest-gateway SSH denial from Step 8.

:::expected
`show access-lists GUEST-IN` shows lines 10 to 70 without 35, and the list is still applied. The guest loads the external page and a new translation appears on R2. Guest pings to staff, management and HQ are still denied, and guest SSH to 10.10.20.1 is still refused.
:::

```state
{"status":"Intended policy restored","tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.2,"tags":{"R1":"no 35 · rest of GUEST-IN kept"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST pings PC-STAFF, 10.10.99.11 and 10.255.20.10","stop":"R1","stopText":"GUEST-IN 40, 50, 60 · deny"},{"path":["PCG","SW2","SW1","R1","R2","ISP","WEB"],"back":true,"label":"PC-GUEST opens the external page","tags":{"R1":"GUEST-IN 70 · permit","R2":"PAT 10.10.20.x → 203.0.113.1"}},{"path":["PCG","SW2","SW1","R1"],"label":"PC-GUEST SSH to 10.10.20.1","stop":"R1","stopText":"Passes GUEST-IN 70 · VTY rejects"}],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"35 deny guest → any","tone":"bad","until":0},{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok","from":0},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Line 35","Removed · list still applied","ok"],["Guest external","New translations again","ok"],["Internal, mgmt denials","Remain","ok"],["Guest SSH to gateway","Still rejected","ok"]]}
```

## Step 19 — Record a reproducible handover

Save the verified running configuration on all five Cisco devices, handling each copy prompt separately. Save `capstone-repaired.pkt`. Record the actual leases, port map, OSPF routes, translation example, ACL counter observations, four login results, time source and collected log. Include every simulator feature you could not demonstrate.

Include a small acceptance table with columns for source, destination/service, expected allow/deny, observed result and supporting evidence. Include staff-to-HQ, both external URLs from both clients, all four staff SSH sessions, guest gateway ping, guest gateway SSH denial and guest-to-staff denial. Record where help was needed; there is no required cold-build time.

:::expected
Your record has three parts: requirements that pass, with their evidence; the three faults, each with its symptom, cause and repair; and any feature the simulator would not demonstrate. The independent challenge below tests whether you can rebuild it with changed addresses.
:::

```state
{"status":"Handover recorded","tone":"ok","focus":["SW1","SW2","R1","R2","ISP"],"roles":[{"node":"SW1","peer":"SW2","text":"Desg FWD"},{"node":"SW2","peer":"SW1","text":"Root FWD"},{"node":"R2","peer":"R1","text":"inside"},{"node":"R2","peer":"ISP","text":"outside"}],"chips":[{"node":"R1","text":"GUEST-IN in · G0/0.20","tone":"ok"},{"node":"HQ","text":"NTP · SYSLOG On","tone":"ok"},{"node":"WEB","text":"HTTP · DNS On","tone":"ok"}],"rows":[["Saved","Five devices · capstone-repaired.pkt","ok"],["Acceptance table","Source, service, expected, observed, evidence"],["Also recorded","Leases, routes, NAT, ACL, logins, time, log"],["Unverified features","Listed separately","dim"]]}
```

## Step 20 — Blind ticket 1: the guest desk

Each blind ticket starts from `capstone-repaired.pkt`. Open it and Save As `capstone-ticket1.pkt`. On SW2's console, reach the `SW2#` prompt first: type `enable` and the enable secret from Step 8 if the console shows `SW2>`. Open the break script below, copy everything after the prompts, paste it at `SW2#`, and close the panel without reading it. Each script makes several harmless changes and one fault, and every ticket's script starts at the `#` prompt in the same way. Then renew PC-GUEST's lease, as the user's PC does when it restarts.

:::solution Break script for ticket 1: copy without reading
```ios SW2
SW2# configure terminal
SW2(config)# service password-encryption
SW2(config)# interface fastethernet0/23
SW2(config-if)# description Po1 member to SW1
SW2(config-if)# interface fastethernet0/2
SW2(config-if)# description Guest desk
SW2(config-if)# switchport access vlan 10
SW2(config-if)# interface fastethernet0/24
SW2(config-if)# description Po1 member to SW1
SW2(config-if)# exit
SW2(config)# banner motd #Authorized access only#
SW2(config)# end
```
:::

**Ticket.** "After last night's change window, the security team saw PC-GUEST ping PC-STAFF successfully. The guest user says the external page still loads."

Work the chapter's method in your notebook: state the failed requirement as a test, find the closest test that behaves as designed, split the path, check one layer at a time from the bottom, change one thing, then repeat the Step 7 guest tests.

:::solution Diagnosis for ticket 1
The failed requirement is "a new guest ping to staff is denied". Start at the guest PC: `ipconfig /all` shows a lease in `10.10.10.50–254` with gateway `10.10.10.1`, a staff address (`10.10.10.51` in the Packet Tracer run). Its ping to PC-STAFF is answered with `TTL=128`: no router lowered the TTL, so the two PCs are now in one subnet. R1's `show ip dhcp binding` lists PC-GUEST's MAC address in the staff range. So the guest is no longer a guest at Layer 3, and GUEST-IN on G0/0.20 never sees its packets.

Go down one layer to the guest's switch port. On SW2, `show vlan brief` lists Fa0/2 in VLAN 10, not 20, and `show running-config` shows `switchport access vlan 10` under `interface FastEthernet0/2`. The cause is the wrong access VLAN on the guest port. The descriptions, the banner and password encryption are harmless.

Repair only that line, then renew the guest lease:

```ios SW2
SW2# configure terminal
SW2(config)# interface fastethernet0/2
SW2(config-if)# switchport access vlan 20
SW2(config-if)# end
SW2# show vlan brief
```

After `ipconfig /renew`, PC-GUEST gets a lease in `10.10.20.50–254` again. Its ping to staff prints `Reply from 10.10.20.1: Destination host unreachable.` four times and line 40's counter rises, staff's ping to the guest succeeds, and the guest's external page loads. A requirement that "works too well" is a failure too: the external page loading hid the fault from the user.
:::

```state
{"status":"Ticket 1 · guest reaches staff","tone":"warn","focus":["SW2","PCG"],"rows":[["Symptom","Guest ping to staff succeeds","bad"],["First evidence","Guest holds a staff lease"],["Layer to check","SW2 access port"],["Retest","Step 7 guest tests"]]}
```

## Step 21 — Blind ticket 2: no external sites

Open `capstone-repaired.pkt` and Save As `capstone-ticket2.pkt`. Open the break script, copy it, paste it into R2's console and close the panel without reading it.

:::solution Break script for ticket 2: copy without reading
```ios R2
R2# configure terminal
R2(config)# service password-encryption
R2(config)# interface gigabitethernet0/2
R2(config-if)# description HQ server LAN
R2(config-if)# exit
R2(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.20
R2(config)# no ip route 0.0.0.0 0.0.0.0 203.0.113.2
R2(config)# interface gigabitethernet0/1
R2(config-if)# description ISP uplink
R2(config-if)# end
```
:::

**Ticket.** "Since this morning, neither PC opens `http://portal.capstone.test` or `http://198.51.100.10`. Staff can still reach the HQ server."

Work the same method and record each command and what it rules out.

:::solution Diagnosis for ticket 2
The failed test is "staff to SRV-REMOTE over HTTP": the browser shows `Request Timeout`, and a ping to `198.51.100.10` prints `Request timed out.` four times. No router is refusing the packets; they leave and nothing comes back. The closest working test is "staff to SRV-HQ", which proves Layer 2, the gateway, OSPF and R2's inside interface. Look beyond R2's inside.

R1 still has `O*E2 0.0.0.0/0` via `10.255.12.2`, because R2 still has a default route to originate. On R2, `show ip route` shows `S* 0.0.0.0/0 [1/0] via 203.0.113.20`. That address is on R2's connected `203.0.113.0/24`, so IOS installs the route, but no device owns it. `ping 203.0.113.2` from R2 succeeds and `ping 203.0.113.20` fails, and `show ip arp` has no line for `.20` (real IOS may list it briefly as `Incomplete`). Translations still appear in `show ip nat translations`, such as `tcp 203.0.113.1:1025 10.10.10.50:1025 198.51.100.10:80 198.51.100.10:80`, because R2 translates a packet after the routing decision; an entry proves translation, not delivery. DNS fails for the same reason, because the DNS server is also `198.51.100.10`.

The cause is the wrong next hop on R2's static default route. Repair it:

```ios R2
R2# configure terminal
R2(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.2
R2(config)# no ip route 0.0.0.0 0.0.0.0 203.0.113.20
R2(config)# end
R2# show ip route static
```

`show ip route static` shows `S* 0.0.0.0/0 [1/0] via 203.0.113.2`. Both PCs load the page by address and by name, new translations appear, and staff still reaches SRV-HQ. If the first request after the repair still shows `Request Timeout`, select Go again.

Add the correct route before you remove the wrong one, so that R2 always has a default route to originate into OSPF. The break script was written the same way. Packet Tracer 9.0.1 mishandles the other order: when the old route is removed and the new one is added straight after it, R1 drops its `O*E2` route and does not learn it again, even once R2's route is correct. The staff ping then prints `Reply from 10.10.10.1: Destination host unreachable.`, and `show ip route ospf` on R1 has no default route although the neighbor is FULL. If that happens, enter `clear ip ospf process` on R1 and answer `yes`; the adjacency re-forms in a few seconds and the route returns. A real router relearns the default route without that reset.
:::

```state
{"status":"Ticket 2 · no external access","tone":"warn","focus":["R2","ISP"],"rows":[["Symptom","Both PCs fail to external","bad"],["Closest working test","Staff to SRV-HQ","ok"],["Split","Beyond R2's inside"],["Retest","Both URLs from both PCs"]]}
```

## Step 22 — Blind ticket 3: the guest cannot browse

Open `capstone-repaired.pkt` and Save As `capstone-ticket3.pkt`. Open the break script, copy it, paste it into R1's console and close the panel without reading it.

:::solution Break script for ticket 3: copy without reading
```ios R1
R1# configure terminal
R1(config)# banner motd #Branch R1: authorized access only#
R1(config)# interface gigabitethernet0/0.10
R1(config-subif)# description Staff gateway
R1(config-subif)# interface gigabitethernet0/0.20
R1(config-subif)# description Guest gateway
R1(config-subif)# no ip access-group GUEST-IN in
R1(config-subif)# ip access-group GUEST-IN out
R1(config-subif)# interface gigabitethernet0/0.99
R1(config-subif)# description Management gateway
R1(config-subif)# end
```
:::

**Ticket.** "The guest PC has an address and its gateway answers a ping, but no web page loads, by name or by address. Staff users notice nothing."

Work the same method. Then answer: is the guest policy still protecting staff, management and HQ?

:::solution Diagnosis for ticket 3
The failed test is "guest to SRV-REMOTE over HTTP". Staff browsing works, so R2, PAT and the ISP are fine. The guest's lease and gateway ping work, so SW2, Po1, VLAN 20 and R1's G0/0.20 are fine. What differs between staff and guest at R1 is the guest policy.

`show ip interface gigabitethernet0/0.20` shows `Outgoing access list is GUEST-IN` and `Inbound  access list is not set`. The list is applied in the wrong direction. Line 10 matches only client-to-server DHCP and every other GUEST-IN entry matches a guest source address, but packets leaving R1 toward the guest carry other sources, such as `198.51.100.10`. None matches, so the implicit deny drops every reply, and `show access-lists GUEST-IN` counters do not rise for them. The lease and the gateway ping still work, because an outbound ACL does not filter packets the router itself sends.

And no, the policy is not protecting anything. Nothing filters the guest's requests on the way in, so a guest ping reaches staff, management and HQ hosts; only their replies are dropped on the way back. The guest's ping to PC-STAFF shows the difference: it prints `Request timed out.`, not the `Reply from 10.10.20.1: Destination host unreachable.` that the working policy returns. The descriptions and banner are harmless.

Repair the direction:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0.20
R1(config-subif)# no ip access-group GUEST-IN out
R1(config-subif)# ip access-group GUEST-IN in
R1(config-subif)# end
R1# show ip interface gigabitethernet0/0.20
```

The interface now shows `Outgoing access list is not set` and `Inbound  access list is GUEST-IN`. Repeat the Step 7 tests: the guest loads the external page (line 70), its pings to staff, management and HQ are answered with `Destination host unreachable` from `10.10.20.1` with lines 40, 50 and 60 rising, and staff's ping to the guest succeeds (line 20). In the Packet Tracer run, one ping of each kind left `(4 match(es))` beside each of those four lines.
:::

```state
{"status":"Ticket 3 · guest cannot browse","tone":"warn","focus":["R1","PCG"],"rows":[["Symptom","Guest web fails · lease and gateway ping work","bad"],["Staff","Unaffected","ok"],["Layer to check","Guest policy on R1"],["Retest","Step 7 allowed and denied tests"]]}
```

## Troubleshooting

- Missing lease: inspect the access VLAN, both trunks, R1 subinterface, DHCP pool/exclusions and policy. A missing binding does not prove that the server received no request.
- Missing route with FULL neighbor: check advertised networks and route selection, then topology consistency including both network types. FULL alone does not diagnose one particular fault.
- No external access: compare route, source selector, inside/outside roles, ACL counters and a fresh application request. Separate numeric-address access from DNS resolution.
- Staff SSH failure: check IP return path, active VTY coverage, local account, key/server state and MGMT-SOURCES. A timeout or refusal is not a complete diagnosis.
- No time/log evidence: verify the actual service and appropriate transport, not only ICMP. A simulator limitation must remain marked unverified.

## Challenge

In a **fresh** project, use staff `10.20.10.0/24` and guest `10.20.20.0/24`, keeping VLAN IDs, management, transit and server networks unchanged. List every dependent configuration area before building. Verify client services, staff management and all guest denials. Do not edit the only working baseline.

For this variation, allow guest HTTP (TCP destination port 80) to SRV-HQ, but continue denying guest HQ ping and all other guest-to-HQ IP traffic. Enable HTTP on SRV-HQ first and prove staff can load its page. Write the guest ACL entry, its position and both required test outcomes before configuring it. Preserve guest external browsing and staff-to-guest ping.

After your build, diagnose this separate incident without changing unrelated settings: staff external HTTP works; guest DHCP and gateway ping work; a fresh guest external request passes GUEST-IN but creates no PAT entry; NAT-LANS contains the new staff prefix and the **old** guest prefix. The ISP still has no private return route. State the smallest repair and the positive/negative controls you will retest.

:::solution Review after your independent attempt
On R1 change both gateway addresses, DHCP exclusions, pool networks/default routers and OSPF network statements. Change guest/staff prefixes in GUEST-IN, including the echo-reply exception and final guest-source permit. On R2 change both NAT-LANS entries. On **R1, R2, SW1 and SW2** change MGMT-SOURCES to permit the new staff subnet. Obtain new leases and update test records. VLAN IDs, trunk allowance, LACP, native VLAN and management addresses stay the same.

With the original sequence numbers, the new HQ exception can be inserted before sequence 60:

```ios R1
R1# configure terminal
R1(config)# ip access-list extended GUEST-IN
R1(config-ext-nacl)# 55 permit tcp 10.20.20.0 0.0.0.255 host 10.255.20.10 eq 80
R1(config-ext-nacl)# end
R1# show access-lists GUEST-IN
```

Guest HTTP to `http://10.255.20.10` should load the page and increment the exception. A new guest HQ ping remains denied by sequence 60. HQ replies leave the guest subinterface, so they do not traverse this inbound list. This service stays on the internal routed path; it does not need the external PAT mapping.

For the separate incident, replace only the retired guest selector through R2's console:

```ios R2
R2# configure terminal
R2(config)# ip access-list standard NAT-LANS
R2(config-std-nacl)# no permit 10.10.20.0 0.0.0.255
R2(config-std-nacl)# permit 10.20.20.0 0.0.0.255
R2(config-std-nacl)# end
R2# show access-lists NAT-LANS
R2# show ip nat translations
```

Generate new guest external HTTP by address and name and observe its actual source translation. Retest staff browsing, guest HQ HTTP, guest HQ/staff ping denial and guest gateway SSH denial. A selector miss leaves the packet untranslated; it is not itself an interface ACL drop. The missing private return route explains why that untranslated flow cannot complete here. Preserve the working staff entry and all interface policy.
:::
