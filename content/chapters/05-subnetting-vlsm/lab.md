---
title: Build a VLSM branch and correct a growth plan
environment: packet-tracer
devices: ["1 × Cisco 2911 router (R1)", "3 × Catalyst 2960 switches (SW-USERS, SW-OPS, SW-DEV)", "3 × PC-PT devices (PC-USERS, PC-OPS, PC-DEV)"]
minutes: 55
---
You will do on a real topology what the lesson did on paper: size three LANs from one /24 with VLSM, configure the plan, and read it back from the router. Then a growth request arrives that the block cannot absorb, and you see how IOS reacts to an overlapping subnet and how to renumber one LAN into new space.

The core lab, Steps 1–6, takes about 55 minutes: you allocate the block, build and address the three LANs, read the plan back from R1's routing table, prove all six cross-LAN paths and save a baseline, then classify private and special-purpose addresses and calculate summaries on paper. The optional extension, Steps 7–9, adds about 30 minutes: the growth request, the rejected overlap, and the renumbering of Operations into new space. The challenge is independent of the extension.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

Every command here was introduced in Chapter 04 or earlier. The router's directly connected routes are enough: you need no static routes, DHCP or VLAN changes. The Packet Tracer steps (2–5 and 7–9) and the Challenge were run in Packet Tracer 9.0.1, and the messages quoted are what it printed; another version may differ in spacing and wording.

## Topology

```diagram
{ "type": "topology", "title": "Three routed LANs", "caption": "Each LAN has a dedicated interface on R1; the future WAN /30 is reserved on paper and is not connected.",
  "nodes": [
    { "id": "R1", "kind": "router", "label": "R1 · 2911", "x": 6, "y": 1 },
    { "id": "SU", "kind": "switch", "label": "SW-USERS", "x": 2, "y": 3 },
    { "id": "SO", "kind": "switch", "label": "SW-OPS", "x": 6, "y": 3 },
    { "id": "SD", "kind": "switch", "label": "SW-DEV", "x": 10, "y": 3 },
    { "id": "PU", "kind": "pc", "label": "PC-USERS", "sub": "Users: calculate first", "x": 2, "y": 5.5 },
    { "id": "PO", "kind": "pc", "label": "PC-OPS", "sub": "Operations: calculate first", "x": 6, "y": 5.5 },
    { "id": "PD", "kind": "pc", "label": "PC-DEV", "sub": "Devices: calculate first", "x": 10, "y": 5.5 }
  ],
  "links": [
    { "from": "R1", "to": "SU", "fromLabel": "Gi0/0", "toLabel": "Gi0/1" },
    { "from": "R1", "to": "SO", "fromLabel": "Gi0/1", "toLabel": "Gi0/1" },
    { "from": "R1", "to": "SD", "fromLabel": "Gi0/2", "toLabel": "Gi0/1" },
    { "from": "SU", "to": "PU", "fromLabel": "Fa0/1", "toLabel": "Fa0" },
    { "from": "SO", "to": "PO", "fromLabel": "Fa0/1", "toLabel": "Fa0" },
    { "from": "SD", "to": "PD", "fromLabel": "Fa0/1", "toLabel": "Fa0" }
  ] }
```

Use copper straight-through for all six links. The 2911 provides the three named Ethernet interfaces without additional modules. The 2960 switches use their default VLAN 1 access ports; they need no management addresses for this exercise.

## Step 1: Allocate the block on paper

Users require 100 usable addresses, Operations 50, and Devices 20. These totals include each LAN's router interface. Reserve a /30 for a future two-endpoint router link. Starting with an empty `10.44.8.0/24`, choose the smallest suitable subnet for each requirement and place them largest first, each at the lowest available valid boundary. Use each LAN's first usable address for the gateway. Complete the worksheet before you open the solution.

| Allocation | Required usable | Host bits and minimum prefix | Network/broadcast | Usable range and dotted mask |
|---|---|---|---|---|
| Users | 100, including gateway | Calculate | Calculate | Calculate |
| Operations | 50, including gateway | Calculate | Calculate | Calculate |
| Devices | 20, including gateway | Calculate | Calculate | Calculate |
| Reserved link | Two endpoints, explicitly /30 | Record | Calculate | Calculate |

Add up the block sizes, then work out the exact free interval that remains. Predict whether the reserved link will appear in R1's routing table.

:::solution
| Allocation | Prefix | Usable range | Broadcast |
|---|---|---|---|
| Users `10.44.8.0` | /25 | `.1–.126` | `.127` |
| Operations `10.44.8.128` | /26 | `.129–.190` | `.191` |
| Devices `10.44.8.192` | /27 | `.193–.222` | `.223` |
| Reserved link `10.44.8.224` | /30 | `.225–.226` | `.227` |

The allocations consume `128 + 64 + 32 + 4 = 228` addresses. The free range .228–.255 contains 28 addresses and can be represented as `.228/30`, `.232/29`, and `.240/28`. The reserved link will not appear in the routing table because no interface uses it.

Compare your subnet calculation before using these supplied test-host selections for the guided build:

| Device/interface | Address | Mask | Gateway |
|---|---|---|---|
| R1 Gi0/0 | `10.44.8.1` | `255.255.255.128` | — |
| R1 Gi0/1 | `10.44.8.129` | `255.255.255.192` | — |
| R1 Gi0/2 | `10.44.8.193` | `255.255.255.224` | — |
| PC-USERS Fa0 | `10.44.8.10` | `255.255.255.128` | `10.44.8.1` |
| PC-OPS Fa0 | `10.44.8.140` | `255.255.255.192` | `10.44.8.129` |
| PC-DEV Fa0 | `10.44.8.200` | `255.255.255.224` | `10.44.8.193` |
:::

```state
{"status":"Plan on paper","cabled":false,"addressed":false,"rows":[["Parent block","10.44.8.0/24, empty"],["Usable needed","Users 100 · Operations 50 · Devices 20"],["Reserved link","/30, paper only"],["Order","Largest first, lowest valid boundary"]]}
```

## Step 2: Cable the topology and address the router

Place and connect the devices. On R1, answer `no` to `Would you like to enter the initial configuration dialog? [yes/no]:`. If the prompt already ends in `(config)#`, the Config tab entered `enable` and `configure terminal` for you when you set the display name: continue from `hostname R1`. Configure the three interfaces from the solution table, returning to global configuration between interfaces.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# description Users LAN
R1(config-if)# ip address 10.44.8.1 255.255.255.128
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# description Operations LAN
R1(config-if)# ip address 10.44.8.129 255.255.255.192
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/2
R1(config-if)# description Devices LAN
R1(config-if)# ip address 10.44.8.193 255.255.255.224
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
```

:::expected
Gi0/0, Gi0/1, and Gi0/2 are up/up and show the three gateway addresses. Each `no shutdown` logs a `%LINK-5-CHANGED` line and a `%LINEPROTO-5-UPDOWN` line for its interface. A newly connected switch port takes about 30 seconds to start forwarding. The brief table does not show masks, so you check those in Step 4.
:::

```state
{"status":"R1 addressed","tone":"ok","cabled":true,"addressed":false,"led":true,"focus":["R1"],"chips":[{"node":"R1","text":"R1#"}],"rows":[["Gi0/0 · Users","10.44.8.1/25 · up/up","ok"],["Gi0/1 · Operations","10.44.8.129/26 · up/up","ok"],["Gi0/2 · Devices","10.44.8.193/27 · up/up","ok"],["Masks","Not shown in the brief table","dim"]]}
```

## Step 3: Address the PCs with dotted masks

On each PC, use **Desktop → IP Configuration → Static**. Enter its address, the exact dotted mask, and its gateway from the table. Replace any automatic mask entry. Then use **Desktop → Command Prompt** to check and test.

```text PC-USERS
ipconfig
ping 10.44.8.1
```

```text PC-OPS
ipconfig
ping 10.44.8.129
```

```text PC-DEV
ipconfig
ping 10.44.8.193
```

:::expected
Each PC reports the table's values and reaches its own gateway; the first echo may time out while ARP resolves. In the run, all three gateway pings received four replies with `TTL=255`. The masks are /25, /26, and /27 respectively. Packet Tracer fills in 255.0.0.0 for any address that begins with 10, which is wrong here.
:::

```state
{"status":"PCs reach gateways","tone":"ok","cabled":true,"addressed":true,"focus":["PU","PO","PD"],"flows":[{"path":["PU","SU","R1"],"back":true,"label":"PC-USERS pings 10.44.8.1"},{"path":["PO","SO","R1"],"back":true,"label":"PC-OPS pings 10.44.8.129"},{"path":["PD","SD","R1"],"back":true,"label":"PC-DEV pings 10.44.8.193"}],"chips":[{"node":"PU","text":"10.44.8.10/25 · gw 10.44.8.1"},{"node":"PO","text":"10.44.8.140/26 · gw 10.44.8.129"},{"node":"PD","text":"10.44.8.200/27 · gw 10.44.8.193"}],"rows":[["Gateway pings","All three reply","ok"],["PC masks","/25 · /26 · /27, dotted"],["255.0.0.0 on a 10.x PC","Not correct here","dim"]]}
```

## Step 4: Read the plan back from the routing table

Before running a show command, predict the three connected prefixes and their interfaces from your allocation table. Then compare the router's connected routes with the plan, and use the detailed interface command to read the Operations mask directly.

```ios R1
R1# show ip route
R1# show ip interface gigabitethernet0/1
R1# show running-config
```

:::expected
Connected routes:
```output R1# show ip route
C        10.44.8.0/25 is directly connected, GigabitEthernet0/0  ← Users
C        10.44.8.128/26 is directly connected, GigabitEthernet0/1  ← Operations
C        10.44.8.192/27 is directly connected, GigabitEthernet0/2  ← Devices
```
Packet Tracer 9.0.1 prints them under the heading `10.0.0.0/8 is variably subnetted, 6 subnets, 4 masks` and adds a local route for each of R1's own addresses: `L 10.44.8.1/32`, `L 10.44.8.129/32` and `L 10.44.8.193/32`. That is where the six subnets and four masks come from: /25, /26, /27 and /32. The detailed Gi0/1 output identifies the Operations prefix on its second line, `Internet address is 10.44.8.129/26`; press Space at `--More--` or `q` to stop. `show running-config` shows the same plan as a dotted mask under each interface.
:::

```state
{"status":"Routes match the plan","tone":"ok","cabled":true,"addressed":true,"focus":["R1"],"chips":[{"node":"SU","text":"Users · 10.44.8.0/25"},{"node":"SO","text":"Operations · 10.44.8.128/26"},{"node":"SD","text":"Devices · 10.44.8.192/27"}],"rows":[["C 10.44.8.0/25","Gi0/0 · Users","ok"],["C 10.44.8.128/26","Gi0/1 · Operations","ok"],["C 10.44.8.192/27","Gi0/2 · Devices","ok"],["Gi0/1 detail","10.44.8.129/26"]]}
```

## Step 5: Test every pair

For each pair below, confirm by calculation that the destination is outside the source's subnet and name the gateway the source will use. Then run the six tests and record the results.

| Source | Destination | Predicted next hop | Actual result |
|---|---|---|---|
| Users | Operations | Write | Record |
| Users | Devices | Write | Record |
| Operations | Users | Write | Record |
| Operations | Devices | Write | Record |
| Devices | Users | Write | Record |
| Devices | Operations | Write | Record |

```text PC-USERS
ping 10.44.8.140
ping 10.44.8.200
```

```text PC-OPS
ping 10.44.8.10
ping 10.44.8.200
```

```text PC-DEV
ping 10.44.8.10
ping 10.44.8.140
```

:::expected
All six tests succeed; repeat any whose first echo times out while ARP resolves. In the run, PC-USERS's first ping to each of the other two PCs printed `Request timed out.` once and then three replies, while R1 resolved the destination's MAC address; the other four tests received all four replies. Every reply from another LAN carries `TTL=127`. R1 needs no static routes because all three LANs are directly connected. The gateways are Users `.1`, Operations `.129`, and Devices `.193`, all under `10.44.8`. Fix any failure before continuing. Run `copy running-config startup-config` on R1 and save the file as `vlsm-original-baseline.pkt`. Step 6 finishes the core on paper. If you continue with the optional Steps 7–9, work in a copy for the growth steps.
:::

```state
{"status":"All six pairs reply","tone":"ok","cabled":true,"addressed":true,"focus":["R1"],"flows":[{"path":["PU","SU","R1","SO","PO"],"back":true,"label":"PC-USERS pings 10.44.8.140","tags":{"PU":"Off-subnet → gateway 10.44.8.1","R1":"Connected 10.44.8.128/26 → Gi0/1"}},{"path":["PO","SO","R1","SD","PD"],"back":true,"label":"PC-OPS pings 10.44.8.200","tags":{"PO":"Off-subnet → gateway 10.44.8.129","R1":"Connected 10.44.8.192/27 → Gi0/2"}},{"path":["PD","SD","R1","SU","PU"],"back":true,"label":"PC-DEV pings 10.44.8.10","tags":{"PD":"Off-subnet → gateway 10.44.8.193","R1":"Connected 10.44.8.0/25 → Gi0/0"}}],"rows":[["Six remote pings","All reply","ok"],["Gateways","Users .1 · Operations .129 · Devices .193"],["R1 routes","No static routes needed"],["Checkpoint","vlsm-original-baseline.pkt"]]}
```

## Step 6: Classify addresses and summarize blocks

Work this step on paper. First, classify each address as **RFC 1918 private**, **public**, or the **special-purpose** block it belongs to (loopback, link-local, shared address space, documentation, multicast). Say what a PC showing the link-local address tells you.

| Address | Class it as |
|---|---|
| `10.255.0.1` | Write |
| `172.15.4.4` | Write |
| `172.24.10.1` | Write |
| `192.168.255.254` | Write |
| `100.100.1.1` | Write |
| `169.254.20.7` | Write |
| `198.51.100.25` | Write |
| `127.0.0.5` | Write |
| `224.0.0.10` | Write |

Then summarize, using the shared-bits method from the lesson. For each set, give the smallest single prefix that covers it and say whether it is exact.

1. `10.60.12.0/24`, `10.60.13.0/24`, `10.60.14.0/24` and `10.60.15.0/24`.
2. `10.60.13.0/24` through `10.60.16.0/24`. If the single prefix is not exact, give the fewest prefixes that cover exactly these four /24s.

:::solution
`10.255.0.1` is private (`10.0.0.0/8`). `172.15.4.4` is public: only 172.16–172.31 is private. `172.24.10.1` is private (`172.16.0.0/12`). `192.168.255.254` is private (`192.168.0.0/16`). `100.100.1.1` is shared address space (`100.64.0.0/10`, second octet 64–127), not RFC 1918. `169.254.20.7` is IPv4 link-local: the PC asked for a DHCP lease, got no answer and assigned itself an address, so check its link and the DHCP server. `198.51.100.25` is documentation space. `127.0.0.5` is loopback. `224.0.0.10` is multicast.

You can watch the link-local case in Packet Tracer 9.0.1. On PC-DEV, set **IP Configuration** to **DHCP**. No DHCP server exists on this LAN, so the window shows `Requesting IP Address` and then `DHCP request failed.`; `ipconfig` first reports `0.0.0.0`, and within about a minute and a half it reports an `Autoconfiguration IPv4 Address` such as `169.254.180.74` with mask `255.255.0.0` and no gateway. Switching back to **Static** leaves the fields empty, so re-enter PC-DEV's address, mask and gateway from the table.

1. In binary the third octets are 12 = `00001100` and 15 = `00001111`; they share six leading bits, so the summary is `10.60.12.0/22` (8 + 8 + 6 = 22). It covers `10.60.12.0–10.60.15.255`, exactly the four /24s: 4 × 256 = 1,024 addresses, and 12 is a multiple of the /22 block size of 4.
2. 13 = `00001101` and 16 = `00010000` share only three leading bits, so the smallest single cover is `10.60.0.0/19`, covering `10.60.0.0–10.60.31.255`: 32 /24s, not exact. The exact cover is `10.60.13.0/24`, `10.60.14.0/23` (14 and 15) and `10.60.16.0/24`.
:::

```state
{"status":"Classified and summarized","rows":[["RFC 1918","10.255.0.1 · 172.24.10.1 · 192.168.255.254"],["Not private","172.15.4.4 · 100.100.1.1 and the special blocks"],["169.254.20.7","No DHCP lease","warn"],["12–15 summary","10.60.12.0/22 · exact","ok"],["13–16 summary","10.60.0.0/19 · not exact","warn"]]}
```

## Step 7: Extension: Check a proposed Operations expansion

Operations now requires 70 total usable addresses. Work out its minimum prefix and the complete range that would contain its existing `.129` gateway. Compare that range with Devices and the reserved link before reading the command. Also add the minimum block sizes of Users, enlarged Operations, Devices and the reserved /30: can any rearrangement keep all of them inside the original /24?

The command below is the tempting wrong answer: widen the mask and keep the gateway. Predict what IOS will do, then enter it in your experiment copy. Do not change the PCs yet.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.44.8.129 255.255.255.128
R1(config-if)# end
R1# show running-config
R1# show ip route
```

:::expected
A /26 has only 62 usable addresses, so 70 requires a /25. However, `10.44.8.128/25` covers .128–.255 and overlaps the Devices subnet .192–.223. IOS rejects the command with `% 10.44.8.128 overlaps with GigabitEthernet0/2`, and Gi0/1 keeps its /26. Users /25 plus Operations /25 would already consume the entire /24. With Devices and the reserved link the plan needs `128 + 128 + 32 + 4 = 292` addresses, and no ordering fits 292 into 256. The PCs still reach each other because the rejected command changed nothing.
:::

The block is full, so the next step uses new address space instead.

```state
{"status":"Overlap rejected","tone":"warn","cabled":true,"addressed":true,"focus":["R1"],"flows":[{"event":["R1"],"wait":1,"tags":{"R1":"Rejected · overlaps Devices /27"}},{"path":["PO","SO","R1","SD","PD"],"back":true,"label":"PC-OPS pings 10.44.8.200","tags":{"R1":"Connected 10.44.8.192/27 → Gi0/2"}}],"chips":[{"node":"R1","text":"Gi0/1 keeps 10.44.8.129/26","tone":"ok","from":0}],"rows":[["70 usable","Needs /25; a /26 has 62"],["10.44.8.128/25",".128–.255 overlaps Devices","bad"],["Gi0/1 after the command","Still 10.44.8.129/26","ok"],["Blocks needed","128 + 128 + 32 + 4 = 292 > 256","warn"]]}
```

## Step 8: Extension: Move Operations into additional allocated space

Assume the address administrator has now assigned `10.44.9.0/24` to this site as well. Use its lower /25 for Operations. Users, Devices, and the reserved link keep their original allocations. Before reading the configuration, calculate the new Operations network, usable range and broadcast. Choose the first usable gateway and a test PC ending in `.10`. Decide whether carrying forward `.140` would be valid in that lower /25.

Update the address table before changing R1. Operations loses connectivity while only one side has changed, so verify after both the router and the PC are updated.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 10.44.9.1 255.255.255.128
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface gigabitethernet0/1
R1# show ip route
```

On PC-OPS, enter address `10.44.9.10`, mask `255.255.255.128`, and gateway `10.44.9.1`. Both addresses lie in `10.44.9.0/25`. Do not carry the old host number 140 into this plan: `10.44.9.140/25` belongs to the upper /25 and would put the PC outside its gateway's subnet.

```text PC-OPS
ipconfig
ping 10.44.9.1
ping 10.44.8.10
ping 10.44.8.200
```

:::expected
The new network is `10.44.9.0/25`, usable range `.9.1–.9.126`, broadcast `.9.127`. R1's Operations connected route changes from `10.44.8.128/26` to `10.44.9.0/25`. The other two connected routes are unchanged, and the heading now reads `6 subnets, 3 masks` because no /26 is left. `show ip interface gigabitethernet0/1` reads `Internet address is 10.44.9.1/25`. When you retype PC-OPS's address, Packet Tracer leaves the old mask `255.255.255.192` in the field; replace it. PC-OPS reaches its new gateway and both other LANs. From PC-USERS and PC-DEV, test the new Operations address `10.44.9.10`, not the retired .8.140 address.
:::

```state
{"status":"Operations moved","tone":"ok","cabled":true,"addressed":true,"focus":["R1","PO"],"flows":[{"event":["R1","PO"],"wait":1,"tags":{"R1":"Gi0/1 now 10.44.9.1/25","PO":"10.44.9.10/25 · gw 10.44.9.1"}},{"path":["PO","SO","R1","SU","PU"],"back":true,"label":"PC-OPS pings 10.44.8.10","tags":{"PO":"Off-subnet → gateway 10.44.9.1","R1":"Connected 10.44.8.0/25 → Gi0/0"},"backTags":{"R1":"Connected 10.44.9.0/25 → Gi0/1"}},{"path":["PO","SO","R1","SD","PD"],"back":true,"label":"PC-OPS pings 10.44.8.200","tags":{"R1":"Connected 10.44.8.192/27 → Gi0/2"}}],"chips":[{"node":"SO","text":"Operations · 10.44.8.128/26","until":0},{"node":"SO","text":"Operations · 10.44.9.0/25","tone":"ok","from":0}],"rows":[["Operations route","10.44.8.128/26 → 10.44.9.0/25","ok"],["Usable · broadcast",".9.1–.9.126 · .9.127"],["PC-OPS pings",".9.1, .8.10 and .8.200 reply","ok"],["10.44.9.140/25","Upper /25: off the gateway's subnet","dim"]]}
```

## Step 9: Extension: Verify the final plan and save

Read each device's actual settings and compare them with the updated plan.

| Item | Intended final result | Actual evidence |
|---|---|---|
| Users interface and PC | R1 `.8.1/25`; PC `.8.10/25`, gateway `.8.1` | Record |
| Operations interface and PC | R1 `.9.1/25`; PC `.9.10/25`, gateway `.9.1` | Record |
| Devices interface and PC | R1 `.8.193/27`; PC `.8.200/27`, gateway `.8.193` | Record |
| Connected prefixes | `10.44.8.0/25`, `10.44.9.0/25`, `10.44.8.192/27` | Record |
| Current endpoint tests | Repeat all six directions using the new Operations address | Record |

All abbreviated addresses in the table begin with `10.44`. No interface uses the old Operations allocation after the move; its absence from connected routes is expected. From PC-USERS, run the two remote tests below, then save R1.

```text PC-USERS
ping 10.44.9.10
ping 10.44.8.200
```

```ios R1
R1# show ip interface brief
R1# show ip route
R1# copy running-config startup-config
```

:::expected
All three LANs work under the updated plan: in the run, all six directions received four replies. The copy ends with `[OK]`. Accept the default startup-config filename and save the Packet Tracer file as `vlsm-branch.pkt`. You resolved the overlap by moving Operations into new space, which is the only fix when a block is full.
:::

```state
{"status":"Final plan saved","tone":"ok","cabled":true,"addressed":true,"focus":["R1"],"flows":[{"path":["PU","SU","R1","SO","PO"],"back":true,"label":"PC-USERS pings 10.44.9.10","tags":{"PU":"Off-subnet → gateway 10.44.8.1","R1":"Connected 10.44.9.0/25 → Gi0/1"}},{"path":["PU","SU","R1","SD","PD"],"back":true,"label":"PC-USERS pings 10.44.8.200","tags":{"R1":"Connected 10.44.8.192/27 → Gi0/2"}}],"chips":[{"node":"SU","text":"Users · 10.44.8.0/25"},{"node":"SO","text":"Operations · 10.44.9.0/25"},{"node":"SD","text":"Devices · 10.44.8.192/27"}],"rows":[["PC-USERS pings",".9.10 and .8.200 reply","ok"],["10.44.8.128/26","No longer a connected route"],["R1","Saved to startup-config","ok"],["Project file","vlsm-branch.pkt"]]}
```

## Troubleshooting

- An interface is administratively down: enable the intended port, then check whether the cable and peer allow it to become up/up.
- An overlap is reported: calculate the ranges on both the proposed and named existing interface. The existing mask may be the error.
- A gateway ping fails: inspect that PC's actual address, mask, gateway, and physical connection. An overly broad mask alone does not necessarily prevent reaching a local gateway.
- Local gateway tests pass but a remote pair fails: check both endpoint configurations and R1's connected routes.
- After the move, Operations fails: confirm PC-OPS is .9.10/25 with gateway .9.1, and that other PCs target the new address.
- A ping succeeds although a mask is wrong: correct the mask from the plan anyway. A router can answer ARP on behalf of hosts on its other subnets (proxy ARP), which hides some mask errors.

## Challenge

Without looking at the guided allocation above, allocate `172.20.6.0/23` for four LANs requiring 200, 100, 50, and 20 total usable addresses, plus one /30 router link. Use the smallest suitable subnet for each, allocate largest first, and place each block at the lowest available aligned boundary. The parent spans two third-octet values, so watch where each block crosses into `172.20.7`. List all broadcasts, usable capacities, gateway reservations and the exact remaining free blocks. Prove containment and check every adjacent allocation for overlap before revealing the solution. Predict whether an additional LAN needing 25 total usable addresses could fit without moving these allocations, and whether one needing 12 could; identify the prefix of any that fits.

Save your existing file, then create a separate challenge copy. Reuse only R1 Gi0/0 and Gi0/1 with the two largest new LANs, and shut Gi0/2. Readdress PC-USERS for the Gi0/0 LAN and PC-OPS for the Gi0/1 LAN; leave PC-DEV unchanged. Choose the first usable gateway and the next usable address for each test PC. Write the intended router commands and PC settings in your notes before entering them. Configure the matching masks and gateways, then verify the two connected prefixes and bidirectional PC pings. Only the two largest new LANs are implemented, so expect two connected routes, not five; the other allocations stay on paper.

Keep your calculated table, the two C entries, both PC configurations and both ping results. Save the challenge file separately so the completed growth exercise remains available.

:::solution
| Requirement | Network | Usable | Gateway | Test PC | Broadcast |
|---|---|---|---|---|---|
| 200 | `172.20.6.0/24` | 254 | `172.20.6.1` | `172.20.6.2` | `172.20.6.255` |
| 100 | `172.20.7.0/25` | 126 | `172.20.7.1` | `172.20.7.2` | `172.20.7.127` |
| 50 | `172.20.7.128/26` | 62 | `172.20.7.129` | — | `172.20.7.191` |
| 20 | `172.20.7.192/27` | 30 | `172.20.7.193` | — | `172.20.7.223` |
| Link | `172.20.7.224/30` | 2 | Two endpoints .225 and .226 | — | `172.20.7.227` |

The allocations use 256 + 128 + 64 + 32 + 4 = 484 of the parent's 512 addresses. The free range `172.20.7.228–172.20.7.255` holds 28 addresses, recorded as `172.20.7.228/30`, `172.20.7.232/29` and `172.20.7.240/28`.

Configure Gi0/0 with `ip address 172.20.6.1 255.255.255.0`, and Gi0/1 with `ip address 172.20.7.1 255.255.255.128`; keep both enabled. Give PC-USERS `172.20.6.2`, mask `255.255.255.0`, gateway `172.20.6.1`, and PC-OPS `172.20.7.2`, mask `255.255.255.128`, gateway `172.20.7.1`. Under Gi0/2, enter `shutdown`. The active connected routes should be `172.20.6.0/24` and `172.20.7.0/25`; the two PCs should reach each other. Gi0/2 can retain its old address in the configuration while shut, but it does not supply an active connected LAN.

In the Packet Tracer run, both address replacements were accepted without an overlap message, and the `shutdown` logged `%LINK-5-CHANGED: Interface GigabitEthernet0/2, changed state to administratively down`. `show ip route` then listed only `C 172.20.6.0/24` on Gi0/0 and `C 172.20.7.0/25` on Gi0/1, each with its `L` route, under `172.20.0.0/16 is variably subnetted, 4 subnets, 3 masks`. `show ip interface brief` still showed `10.44.8.193` on Gi0/2, `administratively down`. The two PCs reached each other in both directions; the first ping lost one reply to ARP.

The extra 25-address LAN needs a /27, 32 aligned addresses. The only free /27-sized boundary, `172.20.7.224/27`, contains the router link, and the free space is only 28 addresses, so it does not fit. The 12-address LAN needs a /28, and the free `172.20.7.240/28` supplies 14 usable addresses without overlapping anything, so it fits. This is a paper growth check; do not add more devices or change the implemented two-LAN challenge.
:::
