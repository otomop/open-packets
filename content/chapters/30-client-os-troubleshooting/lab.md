---
title: Isolate client address, gateway, DNS and wireless faults
environment: mixed
devices: ["1 × ISR 2911 (R1)", "1 × Catalyst 2960 (SW1)", "2 × PC-PT (PC-A, PC-B)", "1 × Server-PT (Server-A)", "Optional: 1 × WRT300N (WRT1)", "Optional: 1 × Laptop-PT with WPC300N"]
minutes: 60
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

You will build a small LAN, record what a healthy client looks like, then break one client setting at a time and see which tests fail. Run the same tests each time, in the lesson's order: **settings → local host → gateway → remote address → DNS lookup → application**. Before each fault, write down which tests you expect to fail, then repair the fault in the next step.

The core lab, Steps 1–10, takes about 60 minutes: you build the LAN, record a baseline, then break and repair the DNS server, the default gateway and the subnet mask, finish with every test passing again, and then read macOS, Linux and Windows output on paper. The optional extension, Steps 11–16, adds about 60 minutes: a DHCP failure that produces a 169.254 address, a Wi-Fi client with a wrong WPA2 passphrase, and a read-only look at the settings of one real computer you have. If your Packet Tracer version lacks the wireless devices, Step 14 includes a worksheet to use instead.

## Topology

```diagram
{"type":"topology","title":"Lab 30 — A client LAN, a routed PC and optional Wi-Fi","caption":"PC-A uses DHCP, Server-A and PC-B are static, and the optional WRT1 has its DHCP service disabled.","nodes":[{"id":"PCA","kind":"pc","label":"PC-A","sub":"DHCP","x":1,"y":1},{"id":"SRV","kind":"server","label":"Server-A","sub":"192.168.40.20/24 · GW 192.168.40.1","x":1,"y":5},{"id":"SW1","kind":"switch","label":"SW1","x":4,"y":3},{"id":"R1","kind":"router","label":"R1","sub":"192.168.40.1/24 · 192.168.50.1/24","x":8,"y":3},{"id":"PCB","kind":"pc","label":"PC-B","sub":"192.168.50.10/24 · GW 192.168.50.1","x":11,"y":3},{"id":"WRT1","kind":"ap","label":"WRT1","sub":"LAN 192.168.40.2/24 · DHCP disabled","x":6,"y":5},{"id":"LAP","kind":"laptop","label":"Laptop","x":10,"y":5}],"links":[{"from":"PCA","to":"SW1","fromLabel":"Fa0","toLabel":"Fa0/1"},{"from":"SRV","to":"SW1","fromLabel":"Fa0","toLabel":"Fa0/2"},{"from":"R1","to":"SW1","fromLabel":"Gi0/0","toLabel":"Fa0/3"},{"from":"R1","to":"PCB","fromLabel":"Gi0/1","toLabel":"Fa0"},{"from":"WRT1","to":"SW1","fromLabel":"Ethernet 1","toLabel":"Fa0/4"},{"from":"WRT1","to":"LAP","style":"wireless"}]}
```

Build a new isolated Packet Tracer project. Use an ISR 2911 R1, a 2960 SW1, two PC-PT endpoints and Server-PT. The optional wireless extension uses WRT300N and a Laptop-PT with a compatible wireless adapter.

| Connection | Cable | Address / gateway |
|---|---|---|
| PC-A Fa0 — SW1 Fa0/1 | Copper straight-through | DHCP |
| Server-A Fa0 — SW1 Fa0/2 | Copper straight-through | 192.168.40.20/24, GW 192.168.40.1 |
| R1 Gi0/0 — SW1 Fa0/3 | Copper straight-through | R1 192.168.40.1/24 |
| R1 Gi0/1 — PC-B Fa0 | Copper crossover | R1 192.168.50.1/24; PC-B 192.168.50.10/24, GW 192.168.50.1 |
| Optional WRT1 Ethernet 1 — SW1 Fa0/4 | Copper straight-through | WRT1 LAN 192.168.40.2/24; its DHCP service disabled |

Server-A provides DHCP, DNS and HTTP. Its DHCP range is **192.168.40.100–149**, safely excluding the router, wireless device and static server. There is no Internet connection. R1 needs only its connected routes.

Steps 1–9, Steps 11–15 and the Challenge were run in Packet Tracer 9.0.1, and the output quoted in them is what its PCs, laptop, server, wireless router and 2911 show. Step 10 is a paper step and Step 16 uses your own computer. Another Packet Tracer version may word a screen differently; if a PC command is missing there, use the IP Configuration window instead.

## Step 1: Configure router and static endpoints

Set Server-A and PC-B in Desktop → IP Configuration → Static from the topology table, mask `255.255.255.0`. Server-A's DNS field is `192.168.40.20`; PC-B's is also `192.168.40.20`.

The router configuration has one command you have not used before, `no ip proxy-arp`. Proxy ARP is on by default: the router answers ARP requests for hosts on other subnets with its own MAC address. That would let PC-A reach PC-B even with the wrong mask in Step 8, so turn it off on the client-facing interface.

On a new router, decline the setup dialog if presented:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 192.168.40.1 255.255.255.0
R1(config-if)# no ip proxy-arp
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 192.168.50.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
R1# show ip route connected
```

:::expected
`show ip interface brief` lists GigabitEthernet0/0 with 192.168.40.1 and GigabitEthernet0/1 with 192.168.50.1, both `up` and `up`. `show ip route connected` lists `192.168.40.0/24` and `192.168.50.0/24`, each `is directly connected`. Packet Tracer accepts `no ip proxy-arp` without a message.
:::

```state
{"status":"R1 and static hosts set","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB"],"cabled":true,"led":true,"focus":["R1","SRV","PCB"],"chips":[{"node":"R1","text":"no ip proxy-arp · Gi0/0"}],"rows":[["R1 Gi0/0 and Gi0/1","up/up · two connected /24s","ok"],["Proxy ARP","Disabled on Gi0/0"],["Server-A and PC-B DNS","192.168.40.20"]]}
```

## Step 2: Configure DHCP, DNS and HTTP explicitly

On Server-A → Services:

1. **DHCP:** turn the service On. The built-in pool `serverPool` is already shown; it starts at 192.168.40.0 with 512 users. Set default gateway `192.168.40.1`, DNS server `192.168.40.20`, start IP address `192.168.40.100`, subnet mask `255.255.255.0` and maximum number of users `50`, so the pool ends at .149. Click Save and check the row in the table below. Do not create a second pool for the same subnet.
2. **DNS:** turn the service On; it starts Off. Add A records `lab.example` and `fresh.example`, each resolving to `192.168.40.20`.
3. **HTTP:** confirm HTTP is On; Packet Tracer starts it On. The default page is adequate; its content is not part of the diagnosis.

On PC-A → Desktop → IP Configuration, select DHCP.

:::expected
PC-A's IP Configuration window shows `DHCP request successful.` and an address in .100–.149, mask 255.255.255.0, gateway 192.168.40.1 and DNS server 192.168.40.20. The first lease is usually 192.168.40.100, but do not assume which exact address it receives. If the fields are wrong, fix the server pool before continuing; the static server at .20 is outside the lease range.
:::

```state
{"status":"PC-A leased from Server-A","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["SRV","PCA"],"flows":[{"path":["PCA","SW1",["SRV","R1"]],"label":"PC-A asks for a lease","tags":{"PCA":"DHCP selected · broadcast","SW1":"Broadcast · flooded"}},{"path":["SRV","SW1","PCA"],"tone":"reply","label":"Server-A leases from serverPool","tags":{"SRV":"serverPool · .100–.149","PCA":"/24 · GW .40.1 · DNS .40.20"}}],"chips":[{"node":"SRV","text":"DHCP · DNS · HTTP On","tone":"ok"}],"rows":[["PC-A address","In .100–.149 · /24","ok"],["Gateway · DNS","192.168.40.1 · 192.168.40.20","ok"],["A records","lab.example, fresh.example → .40.20"]]}
```

## Step 3: Record a known working baseline

Make a six-row worksheet: settings, local server, gateway, remote PC, DNS lookup, web page. You will fill it in again after every fault. On PC-A, read the leased settings with `ipconfig /all` or the IP Configuration window. `ipconfig /all` stops at `--More--`; press Space to see the rest. Then use its command prompt:

```text
ping 192.168.40.20
ping 192.168.40.1
ping 192.168.50.10
tracert 192.168.50.10
nslookup lab.example
```

Open Desktop → Web Browser and visit `http://192.168.40.20`, then `http://lab.example`.

:::expected
`ipconfig /all` lists `DHCP Servers` 192.168.40.20 and `DNS Servers` 192.168.40.20. The server answers four times with `TTL=128` and the gateway with `TTL=255`. The first ping to 192.168.50.10 can begin with one `Request timed out.` while R1 finds PC-B's MAC address; the replies that follow show `TTL=127`, one less because R1 routed them. `tracert` lists two hops, 192.168.40.1 then 192.168.50.10, and ends with `Trace complete.`

`nslookup` prints `Server: [192.168.40.20]`, then under `Non-authoritative answer:` the name `lab.example` and `Address: 192.168.40.20`. Both browser tests show the server's Cisco Packet Tracer welcome page. The remote PC ping exercises routing; browsing the local server alone does not. Save `clients-baseline.pkt` and continue in `clients-faults.pkt`.
:::

```state
{"status":"Baseline recorded","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"flows":[{"path":["PCA","SW1","SRV"],"back":true,"label":"Ping 192.168.40.20","tags":{"PCA":"On-link /24 · deliver directly"}},{"path":["PCA","SW1","R1"],"back":true,"label":"Ping 192.168.40.1"},{"path":["PCA","SW1","R1","PCB"],"back":true,"label":"Ping 192.168.50.10","tags":{"PCA":"Off-link · to gateway .40.1","R1":"Connected .50.0/24 · out Gi0/1"}},{"path":["PCA","SW1","SRV"],"back":true,"label":"nslookup lab.example","tags":{"SRV":"lab.example → 192.168.40.20"}},{"path":["PCA","SW1","SRV"],"back":true,"label":"Browse http://lab.example","tags":{"SRV":"HTTP · server page"}}],"rows":[["Server, gateway, PC-B","All reply","ok"],["lab.example","192.168.40.20","ok"],["Web by address and name","Server page","ok"],["Saved","clients-baseline.pkt"]]}
```

## Step 4: Introduce only a DNS-selection fault

Predict which worksheet rows should change when only the DNS selection changes. Write down PC-A's leased address. Change PC-A to Static. Packet Tracer empties the fields when you select Static, so type that exact address, mask `255.255.255.0` and gateway `192.168.40.1` again, and enter the unused `192.168.40.99` as the DNS server. No other device uses .99 in this topology.

Repeat the numeric pings and try `nslookup fresh.example`; it takes about 45 seconds to give up. Read which DNS server the query uses. Then open `http://lab.example` in the browser and wait about a minute for its answer.

:::solution
The numeric local and routed pings still work. `nslookup fresh.example` prints `Server: [192.168.40.99]`, then `DNS request timed out.` three times, 15 seconds each, and ends with `*** Request to 192.168.40.99 timed-out`: no server at .99 answers. In Packet Tracer the browser fails as well. `http://lab.example` stays blank for about a minute and then shows `Host Name Unresolved`, although the same page opened by name in Step 3.

A real computer keeps recent answers in a cache, so a name it used a moment ago can keep working for a while and hide this fault. That is why the test uses `fresh.example`, a name PC-A has not looked up before. Compare the DNS server PC-A is using, .40.99, with the server you know is right, .40.20: that mismatch is the fault.
:::

```state
{"status":"DNS set to unused .99","tone":"bad","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"chips":[{"node":"PCA","text":"Static · DNS 192.168.40.99","tone":"bad"}],"rows":[["PC-A","Static · same address, /24, GW .40.1"],["DNS server field","192.168.40.99 · unused","bad"],["Tests","Numeric pings · nslookup fresh.example"]]}
```

## Step 5: Restore DNS and verify its response

Keep the same static address, mask and gateway, and restore DNS to `192.168.40.20`. Repeat `nslookup fresh.example`, then open `http://fresh.example`.

:::expected
`nslookup` prints `Server: [192.168.40.20]` again and answers 192.168.40.20 for the name. The page opens. Record this recovery before creating the next fault.
:::

```state
{"status":"DNS restored","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA","SRV"],"flows":[{"path":["PCA","SW1","SRV"],"back":true,"label":"nslookup fresh.example","tags":{"PCA":"Resolver 192.168.40.20","SRV":"fresh.example → 192.168.40.20"}},{"path":["PCA","SW1","SRV"],"back":true,"label":"Browse http://fresh.example","tags":{"SRV":"HTTP · server page"}}],"chips":[{"node":"PCA","text":"Static · DNS 192.168.40.20","tone":"ok"}],"rows":[["Resolver","192.168.40.20","ok"],["fresh.example","192.168.40.20","ok"],["http://fresh.example","Page opens","ok"]]}
```

## Step 6: Introduce only a gateway fault

Predict local delivery, remote delivery and the local DNS query separately. In PC-A's static IP settings, change gateway to unused `192.168.40.254`. Keep its address, /24 mask and correct local DNS. Test:

```text
ping 192.168.40.20
ping 192.168.50.10
tracert 192.168.50.10
arp -a
```

`tracert` waits about 12 seconds on each hop and would go on to 30 hops. Press Ctrl+C after two or three. Then try `nslookup lab.example`.

:::solution
The local server still answers. The ping to 192.168.50.10 prints `Request timed out.` four times. `tracert` prints `*  *  *  Request timed out.` for every hop and never lists 192.168.40.1: PC-A sends each packet toward .40.254, and nothing there forwards it. `arp -a` lists 192.168.40.20 and has no entry for .40.254, because nothing answered the ARP requests for it. The entry for 192.168.40.1 has gone too: Packet Tracer empties the ARP table when you change a setting.

`nslookup lab.example` still answers, because the DNS server is on PC-A's own subnet and needs no gateway. A wrong gateway does not make every name lookup fail. Real Windows often words this case differently: `Reply from 192.168.40.100: Destination host unreachable.`, a message from the PC itself, which could not find its gateway's MAC address.
:::

```state
{"status":"Gateway set to unused .254","tone":"bad","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"chips":[{"node":"PCA","text":"GW 192.168.40.254","tone":"bad"}],"rows":[["Gateway field","192.168.40.254 · unused","bad"],["Kept","Address, /24 mask, DNS .40.20"],["Tests","Ping .40.20 and .50.10 · tracert · arp -a"]]}
```

## Step 7: Restore the gateway

Return PC-A's gateway to `192.168.40.1` without changing its other values. Repeat the local and remote pings.

:::expected
Both pings succeed, and `arp -a` lists 192.168.40.1 again beside 192.168.40.20. Changing only the gateway fixed the remote ping, which confirms the gateway was the fault. Do not change DNS or R1 as well: then you would not know which change fixed it.
:::

```state
{"status":"Gateway restored","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"flows":[{"path":["PCA","SW1","SRV"],"back":true,"label":"Ping 192.168.40.20"},{"path":["PCA","SW1","R1","PCB"],"back":true,"label":"Ping 192.168.50.10","tags":{"PCA":"Off-link · to gateway .40.1","R1":"Connected .50.0/24 · out Gi0/1"}}],"chips":[{"node":"PCA","text":"GW 192.168.40.1","tone":"ok"}],"rows":[["Gateway","192.168.40.1","ok"],["Local and remote pings","Work","ok"],["DNS and R1","Unchanged"]]}
```

## Step 8: Introduce only a subnet-mask fault

Before testing, compute whether .40.20 and .50.10 appear on-link under the new mask, and name the ARP target for .50.10. Change PC-A's mask to `255.255.0.0`. Retain its address, gateway and DNS. Ping the local server, the gateway `192.168.40.1` and remote `192.168.50.10`, then run `arp -a`.

To watch the decision, switch to Simulation mode, click Show All/None, then Edit Filters and tick ARP and ICMP. Type `ping 192.168.50.10` in PC-A's Command Prompt and click Capture/Forward three or four times. Click the first event in the list to read PC-A's decision, then the event that arrives at R1 (Packet Tracer names it Router0 unless you renamed the icon) and click its inbound Layer 2. Return to Realtime mode when you have read both.

:::solution
The server and the gateway still answer: both are inside the /16 that PC-A now believes it is on. The ping to 192.168.50.10 prints `Request timed out.` four times, and `arp -a` has no entry for it.

In Simulation mode, PC-A's first PDU says "The destination IP address is in the same subnet. The device sets the next-hop to destination." PC-A then broadcasts an ARP request for 192.168.50.10 itself, and SW1 floods it to Server-A and R1. R1's PDU says "The ARP request's target IP address does not match the receiving port's IP address. Proxy ARP is disabled on the receiving port." and ends "The ARP process drops the frame." Nobody answers, so PC-A never sends the echo request.

The fault is the mask's local-or-remote decision. The displayed gateway is correct and even answers a ping, but PC-A never uses it for .50.10.
:::

```state
{"status":"Mask changed to /16","tone":"bad","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"chips":[{"node":"PCA","text":"Mask 255.255.0.0","tone":"bad"}],"rows":[["PC-A mask","255.255.0.0","bad"],["Kept","Address, GW .40.1, DNS .40.20"],["Tests","Ping .40.20 and 192.168.50.10"]]}
```

## Step 9: Restore the mask and repeat the same destination test

Return PC-A's mask to `255.255.255.0`. Repeat the remote ping and inspect a new simulation event if available.

:::expected
PC-A now recognizes .50.10 as outside its /24 and sends toward .40.1. The remote ping succeeds and `tracert` lists the two hops again. Repeat the full Step 3 worksheet: every row matches the baseline again. Save a separate checkpoint `clients-recovered.pkt`.
:::

```state
{"status":"Mask restored","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["PCA"],"flows":[{"path":["PCA","SW1","R1","PCB"],"back":true,"label":"Ping 192.168.50.10","tags":{"PCA":".50.10 outside /24 · to .40.1","R1":"Connected .50.0/24 · out Gi0/1"}}],"chips":[{"node":"PCA","text":"Mask 255.255.255.0","tone":"ok"}],"rows":[["Mask","255.255.255.0","ok"],["PC-B .50.10","Via 192.168.40.1 · replies","ok"],["Saved","clients-recovered.pkt"]]}
```

## Step 10: Read client settings on macOS, Linux and Windows

Packet Tracer PCs only imitate Windows, but the exam shows output from all three systems. Read each exhibit and answer its questions on paper.

**Exhibit A, macOS.** The design for this office is subnet 10.30.8.128/25 with gateway 10.30.8.129.

```output macOS: ifconfig en0 and netstat -rn
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	inet 10.30.8.140 netmask 0xffffff80 broadcast 10.30.8.255
	status: active
Internet:
Destination        Gateway            Flags               Netif Expire
default            10.30.8.1          UGScg                 en0
10.30.8.128/25     link#6             UCS                   en0
```

A1. What prefix length is `0xffffff80`, and what host range does it give? A2. Which setting is wrong, and what do you expect when this Mac pings a host on another subnet?

**Exhibit B, Linux.**

```output Linux: ip address show enp0s3
2: enp0s3: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN group default qlen 1000
    link/ether 08:00:27:9c:41:0e brd ff:ff:ff:ff:ff:ff
```

B1. Is the interface enabled, and does it have a link? B2. What do you check first?

**Exhibit C, Linux.**

```output Linux: ip route
default via 172.16.4.1 dev wlp2s0 proto dhcp src 172.16.4.37 metric 600
172.16.4.0/24 dev wlp2s0 proto kernel scope link src 172.16.4.37 metric 600
```

C1. What is the default gateway, what is the host's own address, and how was the default route learned? C2. Which destinations does the host deliver directly?

**Exhibit D, macOS, with a VPN connected.**

```output macOS: scutil --dns (excerpt)
resolver #1
  nameserver[0] : 192.168.1.1
  if_index : 6 (en0)

resolver #2
  domain   : corp.example
  nameserver[0] : 10.99.0.53
  if_index : 18 (utun3)
```

D1. Which server answers a query for `intranet.corp.example`, and which answers `www.example.net`? D2. The user disconnects the VPN. Which names stop working?

**Exhibit E, Windows, with Ethernet and Wi-Fi both connected.**

```output Windows: route print -4 (excerpt)
Network Destination        Netmask          Gateway       Interface  Metric
          0.0.0.0          0.0.0.0       10.30.20.1     10.30.20.57     25
          0.0.0.0          0.0.0.0      192.168.8.1    192.168.8.23     35
       10.30.20.0    255.255.255.0         On-link      10.30.20.57    281
      192.168.8.0    255.255.255.0         On-link     192.168.8.23    291
```

E1. Which gateway does traffic to 203.0.113.9 use, and why? E2. Which interface carries traffic to 192.168.8.40, and why does the metric not matter here?

**Exhibit F, Windows.** `ipconfig /all` shows `Autoconfiguration IPv4 Address. . : 169.254.18.7(Preferred)` on the Wi-Fi adapter, and:

```output Windows: netsh wlan show interfaces (excerpt)
    State                  : connected
    SSID                   : CCNA-LAB
    Authentication         : WPA2-Personal
    Cipher                 : CCMP
```

F1. Did the passphrase work? F2. Which service failed, and what do you test next?

:::solution
A1. Each `f` is four one-bits, so `ffffff` is 24 bits, and `0x80` is `10000000`, one more bit: /25, mask 255.255.255.128. The subnet is 10.30.8.128/25, hosts .129–.254, broadcast .255. A2. The default gateway, 10.30.8.1, is outside the Mac's own subnet, so the Mac cannot reach it on the link. Hosts in .129–.254 answer; every host on another subnet fails. Correct the gateway to 10.30.8.129, then ping it.

B1. `UP` means the interface is enabled. There is no `LOWER_UP`, and `NO-CARRIER` with `state DOWN` means there is no link. There is no `inet` line either, so there is no IPv4 address. B2. The cable and the switch port. Address settings do not matter until the link is up.

C1. The gateway is 172.16.4.1, the address after `via`. The host's own address is 172.16.4.37, the address after `src`. `proto dhcp` means DHCP installed the default route. The interface name starting `wl` is a wireless adapter. C2. Everything in 172.16.4.0/24, the route with `scope link` and no `via`.

D1. `intranet.corp.example` goes to 10.99.0.53 through the VPN interface utun3, because resolver #2 handles the corp.example domain. `www.example.net` goes to 192.168.1.1, the general resolver on en0. D2. Only corp.example names, because their resolver is reached through the VPN. Other names keep working through 192.168.1.1.

E1. 10.30.20.1. Both default routes are /0, so neither is a longer match, and the lower metric, 25, wins. E2. The Wi-Fi interface 192.168.8.23, through its on-link 192.168.8.0/24 route. A /24 is a longer match than /0, and Windows compares metrics only between routes with the same prefix length.

F1. Yes. `State: connected` with WPA2-Personal and CCMP, which is AES, means the four-way handshake succeeded; a wrong passphrase would not reach the connected state. F2. DHCP. A 169.254 address means the client got no lease. Check that the DHCP server is up and has a pool, or a relay, for the WLAN's VLAN, then run `ipconfig /renew`.
:::

```state
{"status":"Paper: read three systems","rows":[["macOS","Hex mask · gateway off the subnet · VPN resolver"],["Linux","No LOWER_UP · via versus src"],["Windows","Two defaults: lower metric · longest match first"],["Wi-Fi connected · 169.254","Handshake fine · DHCP failed"]]}
```

This completes the core lab; Steps 11–16 are the optional extension.

## Step 11: Extension: Observe a DHCP acquisition failure

Predict why leaving a still-valid lease in place would be a poor test of fresh DHCP acquisition. First return PC-A to DHCP and verify it again receives the correct settings; the address can differ from its first lease. Turn **Server-A's DHCP service Off**, leaving DNS and HTTP On. On this isolated PC-A only, discard the existing lease and request another:

```text
ipconfig /release
ipconfig /renew
```

Run `ipconfig` straight after the renew. Wait about a minute, run `ipconfig` again and open the IP Configuration window. Then ping the server.

:::solution
`ipconfig /release` sets the address, mask, gateway and DNS server to 0.0.0.0. `ipconfig /renew` answers `DHCP request failed.`, and the same line keeps appearing at the prompt while PC-A tries again. Straight after the renew, `ipconfig` shows 0.0.0.0. About a minute later it shows `Autoconfiguration IPv4 Address` with a 169.254.x.x address and mask 255.255.0.0, and the IP Configuration window shows the same address with no gateway and no DNS server. That is APIPA, as on Windows.

Run the Step 3 tests: every ping prints `Request timed out.`, because a link-local address with no gateway cannot reach the /24 hosts. On a real network the same display would only tell you that DHCP failed; here you know why because you switched the service off.
:::

```state
{"status":"Server-A DHCP Off","tone":"bad","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["SRV","PCA"],"chips":[{"node":"SRV","text":"DHCP Off · DNS, HTTP On","tone":"bad"}],"rows":[["PC-A before the test","DHCP · correct settings","ok"],["Server-A DHCP","Off","bad"],["DNS and HTTP","Still On"],["PC-A","Lease released · new one requested"]]}
```

## Step 12: Extension: Restore DHCP without changing unrelated services

Turn Server-A's DHCP service On. Confirm `serverPool` still contains .100–.149, gateway .40.1 and DNS .40.20. Renew on PC-A or click DHCP in its GUI. Repeat the baseline tests after a valid lease appears.

:::expected
`ipconfig /renew` prints the new lease: an address in .100–.149, mask 255.255.255.0, gateway 192.168.40.1 and DNS server 192.168.40.20. The client resolves lab.example and reaches PC-B. The numeric address may differ from an earlier lease. Server-A's static .20 address has not entered the pool, and DNS/HTTP did not need restarting.
:::

```state
{"status":"DHCP restored","tone":"ok","absent":["WRT1","LAP"],"addressed":["R1","SRV","PCB","PCA"],"focus":["SRV","PCA"],"flows":[{"path":["PCA","SW1",["SRV","R1"]],"label":"PC-A requests a lease","tags":{"PCA":"Request a lease · broadcast"}},{"path":["SRV","SW1","PCA"],"tone":"reply","label":"Lease from serverPool","tags":{"SRV":"serverPool · .100–.149","PCA":"GW .40.1 · DNS .40.20"}},{"path":["PCA","SW1","SRV"],"back":true,"label":"nslookup lab.example","tags":{"SRV":"lab.example → 192.168.40.20"}},{"path":["PCA","SW1","R1","PCB"],"back":true,"label":"Ping 192.168.50.10"}],"chips":[{"node":"SRV","text":"DHCP · DNS · HTTP On","tone":"ok"}],"rows":[["PC-A lease","In .100–.149 · may differ","ok"],["lab.example, PC-B","Resolves · reachable","ok"],["DNS and HTTP","Not restarted"]]}
```

## Step 13: Extension: Build the wireless client path

Add a WRT300N named WRT1. Connect **Ethernet 1, a LAN port**, to SW1 Fa0/4; leave its Internet/WAN port disconnected. Through WRT1's GUI:

- On Setup → Basic Setup, under Network Setup → Router IP, set IP Address to `192.168.40.2` and leave Subnet Mask at `255.255.255.0`. It starts as 192.168.0.1.
- On the same page, set DHCP Server to Disabled; Server-A remains the only intended DHCP server. Scroll down and click Save Settings.
- On Wireless → Basic Wireless Settings, set Network Name (SSID) to `CCNA-LAB` and save.
- On Wireless → Wireless Security, set Security Mode to **WPA2 Personal**, leave Encryption at **AES**, enter the fictional lab passphrase `StudyNet2026!` and save.
- Each page has its own Save Settings button at the bottom. A change you do not save is lost when you leave the page. The GUI tab keeps working after the LAN address changes.

Laptop-PT comes with a wired Ethernet module, so replace it. On the laptop's Physical tab, click the power button so that its light goes out. Drag the Ethernet module from the side of the laptop to the module list, drag the WPC300N from the picture at the bottom right into the empty slot, then click the power button again.

Open Desktop → PC Wireless → Connect, select CCNA-LAB and click Connect. Type the lab passphrase in the Pre-shared Key box and click Connect again. The wireless adapter uses DHCP by default; confirm that in IP Configuration.

:::expected
The Connect tab lists CCNA-LAB with security `WPA2-PSK`. After you connect, the Link Information tab says "You have successfully connected to the access point" and the adapter is active. The laptop obtains a .100–.149 address from Server-A, gateway .40.1 and DNS .40.20. Its pings to the server and PC-B succeed, with longer times than the wired PCs show, and it opens lab.example. An address in the WRT's own default subnet, 192.168.0.x, means its DHCP server is still on or the cable is in its Internet port. If your Packet Tracer version has no WRT300N or no WPA2-Personal option, skip to the worksheet in Step 14 and note that you did the wireless part on paper.
:::

```state
{"status":"Laptop on CCNA-LAB","tone":"ok","focus":["WRT1","LAP"],"flows":[{"path":["LAP","WRT1","SW1",["PCA","SRV","R1"]],"label":"Laptop asks for a lease","tags":{"LAP":"Joined CCNA-LAB · DHCP","WRT1":"Bridges to SW1 · own DHCP off"}},{"path":["SRV","SW1","WRT1","LAP"],"tone":"reply","label":"Lease from Server-A","tags":{"SRV":"serverPool · .100–.149","LAP":"GW .40.1 · DNS .40.20"}},{"path":["LAP","WRT1","SW1","R1","PCB"],"back":true,"label":"Ping 192.168.50.10","tags":{"LAP":"Off-link · to gateway .40.1"}}],"chips":[{"node":"WRT1","text":"CCNA-LAB · WPA2-Personal/AES"}],"rows":[["WRT1","192.168.40.2/24 · DHCP disabled"],["Laptop lease","From Server-A · .100–.149","ok"],["Tests","Server, PC-B, lab.example","ok"]]}
```

## Step 14: Extension: Observe a wireless credential fault

Predict whether a retained IP address alone can demonstrate a successful new protected connection. On the simulated laptop, open PC Wireless → Connect, select CCNA-LAB, click Connect and this time enter `WrongStudyKey!` as the Pre-shared Key. Do not change the AP, DHCP pool or router. Then read the Link Information tab, the IP Configuration window and `ipconfig`, and ping the server.

If your simulator cannot do this, use this **worksheet** instead. Before the change, the laptop connected and leased 192.168.40.120. After the passphrase change, a new connection attempt reports that authentication failed, but the window still shows 192.168.40.120. A wired PC can still open the lab web page. Answer: which observation shows the current failure, what does the old address not prove, and what must you test again after fixing the passphrase?

:::solution
Packet Tracer shows no error message. The Link Information tab says "No association with access point" and the adapter is inactive, because the four-way handshake failed. Packet Tracer also drops the old lease: IP Configuration shows `DHCP request failed.`, `ipconfig` shows 0.0.0.0 for the wireless adapter, and the ping to the server prints `Request timed out.`

A real client often behaves like the worksheet instead: it reports that it cannot connect, or asks for the password again, while an address from the earlier lease is still displayed for a while. Either way, the failed connection is the current evidence. An old address is left over from the earlier lease and does not prove the laptop can send anything now. The wired PC working shows the server and LAN are fine, so the fault is on the wireless side. After correcting the passphrase, reconnect, confirm a lease, and repeat the server, PC-B and web tests from the laptop.
:::

```state
{"status":"Laptop key mismatched","tone":"bad","focus":["LAP"],"chips":[{"node":"LAP","text":"Key entered: WrongStudyKey!","tone":"bad"},{"node":"WRT1","text":"CCNA-LAB · WPA2-Personal/AES"}],"rows":[["AP, DHCP pool, router","Unchanged"],["Laptop","Only the passphrase changed","bad"],["Test","Connect again with the wrong key"]]}
```

## Step 15: Extension: Repair wireless access and save the complete lab

Connect again from the laptop's Connect tab, this time with `StudyNet2026!`. The lease returns by itself within a few seconds. Retest the server, remote PC and name-based page. Confirm PC-A is also using correct DHCP settings. Save `clients-complete.pkt`. Save R1 separately:

```ios R1
R1# copy running-config startup-config
```

Complete the destination prompt with Enter.

:::expected
The Link Information tab again says "You have successfully connected to the access point". Both clients have intended addresses and can use the lab services. WRT1's DHCP service remains disabled, its LAN port provides the bridge to SW1, and every introduced fault is repaired. `copy running-config startup-config` answers `[OK]`.
:::

```state
{"status":"All faults repaired","tone":"ok","focus":["LAP","WRT1"],"flows":[{"path":["LAP","WRT1","SW1","R1","PCB"],"back":true,"label":"Laptop pings 192.168.50.10","tags":{"WRT1":"Key matches · bridged to SW1"}},{"path":["LAP","WRT1","SW1","SRV"],"back":true,"label":"Laptop opens http://lab.example","tags":{"SRV":"HTTP · server page"}}],"chips":[{"node":"LAP","text":"Key corrected","tone":"ok"},{"node":"WRT1","text":"CCNA-LAB · WPA2-Personal/AES"},{"node":"R1","text":"Saved to startup-config","tone":"ok"}],"rows":[["Laptop","Server, PC-B, lab.example","ok"],["PC-A","Correct DHCP settings","ok"],["WRT1 DHCP","Still disabled"],["Saved","clients-complete.pkt · R1 startup","ok"]]}
```

## Step 16: Extension: Inspect a real computer without changing it

Step 10 gave you exhibits from all three systems. Now read the same fields on one computer you actually use. Only look: do not release a lease, change DNS, disconnect Wi-Fi or change security on a personal or work machine. Its addresses will not match the lab.

**Windows:** open Command Prompt and run:

```text
ipconfig /all
route print -4
route print -6
arp -a
netsh wlan show interfaces
netsh wlan show profiles
```

Record the intended adapter, IPv4/IPv6 addresses, prefixes, gateway/route and resolver choices. If a wireless adapter is active, record its displayed SSID, authentication and cipher. To inspect a chosen saved profile without displaying its cleartext password, use `netsh wlan show profile name="PROFILE-NAME"` after replacing the name with one from the list. If location/privacy permission restricts radio fields, note the restriction; an absent field is not proof of a network fault.

**macOS:** in System Settings → Network, inspect the active service → Details → TCP/IP and DNS. In Terminal:

```text
networksetup -listallhardwareports
ifconfig
route -n get default
netstat -rn
scutil --dns
```

Map the active service to its actual interface. For Wi-Fi, Option-click its menu-bar icon and open Wireless Diagnostics. Read current connection/security details available in that release; the analysis does not change settings. Keep generated diagnostic archives private because they contain network details.

**Linux:** use:

```bash
ip -br address
ip route
ip -6 route
ip neigh
```

On NetworkManager systems, add:

```bash
nmcli device status
nmcli device show
nmcli connection show --active
nmcli -f IN-USE,SSID,SECURITY,SIGNAL device wifi list
```

For an active wireless profile, use `nmcli -f 802-11-wireless-security.key-mgmt connection show "PROFILE-NAME"` with its actual profile name. On systemd-resolved systems, inspect `resolvectl status`. Missing NetworkManager or resolved tools can simply mean a different network manager is in use.

:::expected
Write down, for the adapter that carries your traffic: its address and prefix length, its default gateway, its DNS servers, and, on Wi-Fi, the SSID, authentication and cipher. If two adapters have default routes, note which one wins and why, as in Exhibit E. If a VPN is connected, note any resolver or route it added, as in Exhibit D. Keep the notes private, and never record a Wi-Fi password.
:::

```state
{"status":"Lab unchanged · OS read-only","rows":[["Real OS","One, inspected read-only"],["Record","Address, prefix, gateway, DNS"],["Wireless","SSID, authentication, cipher"],["VPN","Extra resolver or route, if any"]]}
```

## Troubleshooting

- No link at the start: check the ports in the table, the crossover cable between R1 and PC-B, `no shutdown` on both R1 interfaces, and wait for the switch ports to turn green.
- PC-A gets an address outside .100–.149: correct `serverPool` on Server-A; .1, .2 and .20 must stay outside the range.
- The local web page opens but PC-B does not answer: browsing Server-A never uses the gateway. Check PC-A's mask and gateway.
- A DNS change seems to have no effect: query `fresh.example`, which has not been cached, and check which DNS server `ipconfig /all` lists.
- PC-A still reaches PC-B with the wrong mask: proxy ARP is still on. Check `no ip proxy-arp` under R1 Gi0/0.
- The laptop gets a 192.168.0.x address: WRT1's own DHCP server is still on, or the cable is in its Internet port instead of a LAN port.
- Wi-Fi shows connected but the laptop has a 169.254 address: the passphrase worked, so check DHCP: is Server-A's service on, and is WRT1 bridged to SW1?

## Challenge

A new routed application must work from a new wired client. It adds a new server on a new subnet, and two settings are wrong: one on the client and one on the DNS server. Keep the recovered baseline and save a copy as `clients-challenge.pkt`.

### Supplied setup and service plan

Add **PC-PT PC-C** to SW1 Fa0/5 using copper straight-through. Add **Server-PT Server-B** directly to R1 Gi0/2 using copper crossover or the auto-connect tool. These named ports exist on the selected 2911/2960 models.

| Device | Intended address | Intended gateway / DNS |
|---|---|---|
| PC-C | 192.168.40.60/24 | GW 192.168.40.1; DNS 192.168.40.20 |
| R1 Gi0/2 | 192.168.60.1/27 | Connected route; no new static route |
| Server-B | 192.168.60.10/27 | GW 192.168.60.1; DNS 192.168.40.20 |

PC-C's .60 address is outside the DHCP pool. Server-B's mask is `255.255.255.224`. Set its static fields from the plan and confirm its **HTTP** service is On. Use this supplied router preparation:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/2
R1(config-if)# description CHALLENGE_WEB_LAN
R1(config-if)# ip address 192.168.60.1 255.255.255.224
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
R1# show ip route connected
```

The service plan says `challenge.example` must resolve to Server-B at `192.168.60.10`. Establish these initial incident settings rather than immediately correcting them:

- On PC-C, enter static `192.168.40.60/24`, gateway `192.168.40.254` and DNS `192.168.40.20`.
- On Server-A's DNS service, add the A record `challenge.example → 192.168.60.30`. Address .60.30 is unused; it is not the broadcast address.
- Keep every other recovered baseline field unchanged.

### Independent investigation

Do not open the solution yet. First use healthy PC-A as a control to verify numeric HTTP at `http://192.168.60.10`. If that control fails, fix the supplied physical/server/router setup before diagnosing PC-C.

From PC-C, record: actual parameters, local `.40.20` reachability, intended gateway `.40.1` reachability, numeric `.60.10` reachability/HTTP, a fresh `challenge.example` query, and the named web result. Choose the next test rather than changing both suspicious fields at once.

Explain why pinging the real gateway can succeed even when the configured default next hop is wrong. Make one demonstrated correction, repeat its numeric/applicable tests, then investigate the remaining named-service failure. Record the actual resolver and answer; a DNS response is not automatically the right answer.

Submit the two causes, the evidence distinguishing them, each narrow repair, and a fresh successful `http://challenge.example` test. Keep the base clients working.

:::solution
The new /27 is `192.168.60.0/27`: ordinary host range .1–.30, broadcast .31. Server-B .10 and router .1 are valid. PC-C .40.60 is on the existing /24 and outside .100–.149.

The initial evidence should distinguish these outcomes:

| Test from PC-C | Expected result and reason |
|---|---|
| Local Server-A .40.20 | Works on the local link |
| Intended gateway .40.1 | Can work directly; ping does not use the incorrect default next hop |
| Remote .60.10 / numeric HTTP | Fails through unused configured gateway .40.254 |
| Fresh DNS query to .40.20 | Can answer locally, but returns the wrong .60.30 address |
| Named challenge application | Fails; both the wrong next hop and wrong record must be addressed |

First set only PC-C's gateway to `192.168.40.1`, retaining .40.60/24 and DNS .40.20. Check a fresh remote ping and `http://192.168.60.10`. The successful numeric page demonstrates the routed application path. The name still fails: `nslookup challenge.example` answers 192.168.60.30, and the browser shows `Request Timeout`, because nothing uses .60.30.

Next correct only Server-A's `challenge.example` A record to `192.168.60.10`: click its row in the DNS service, change Address and click Save. Query that same resolver again and read the answer. Use `nslookup challenge.example 192.168.40.20`, which names the server to ask; it now answers 192.168.60.10. Close and reopen PC-C's Web Browser before testing the name again, so that the test is a new request.

Open `http://challenge.example` and verify Server-B's page. Compare with the healthy PC-A numeric control; do not change its working configuration. Record the two repaired values and keep the new topology if desired. Save `clients-challenge-complete.pkt`. Save verified R1 configuration with a separate `copy running-config startup-config` and finish its destination prompt. No router static route, DHCP-pool change or wider client mask was needed.
:::
