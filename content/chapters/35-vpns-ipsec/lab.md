---
title: Build a site-to-site IPsec VPN and separate path, negotiation and data faults
environment: mixed
devices: ["3 × Cisco 2911 router (R-BR, ISP, R-HQ)", "2 × Catalyst 2960 switch (SW-BR, SW-HQ)", "2 × PC-PT (PC-BR, PC-HQ)"]
minutes: 60
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

You build a branch and a headquarters network joined by a transit router that knows nothing about either LAN, prove that the two LANs cannot reach each other, and then join them with a site-to-site IPsec VPN between the two edge routers. You verify the tunnel in the order the lesson teaches: path, IKE, IPsec counters, application. Then you break the pre-shared key and find the fault from the evidence.

**Steps 1–8 are the core and take about 60 minutes:** the routed baseline (Steps 1–2), a paper drawing of the protected packet (Step 3), the security license and the IKEv1 configuration (Steps 4–5), verification (Step 6), a key-mismatch fault (Step 7), and a paper step on the VPN types and protocols the exam asks you to describe (Step 8). **Steps 9–11 are an optional 40-minute extension:** an ESP filter on the transit router (Step 9), a plain GRE tunnel compared with IPsec (Step 10), and the same VPN in current IKEv2 syntax on paper (Step 11).

Packet Tracer's 2911 runs IOS 15.1, which uses IKEv1: ISAKMP phase 1, then quick mode for the IPsec SAs. The lesson calls IKEv1 legacy, and new VPNs use IKEv2; the steps are the same ideas under older names. Every password and key in this lab is a fictional lab value.

Steps 1–2, 4–7, 9 and 10 were run in Packet Tracer 9.0.1, and the output quoted in them is what its 2911 routers and PCs print; your SPIs, connection IDs and counters will differ. Steps 3, 8 and 11 are paper steps. Packet Tracer differs from real IOS in three places, and the steps say so where it matters: the transform-set command opens no submode, the one-line `ping … source` form is rejected, and there is no `clear crypto` command.

## Topology

Use new devices with default configurations. All host-to-switch and switch-to-router links use copper straight-through. The two router-to-ISP links use copper crossover or Packet Tracer's automatic cable choice. SW-BR and SW-HQ use default VLAN 1 access ports; no switch management address is needed.

```diagram
{ "type": "topology", "title": "A branch and headquarters through a transit router", "caption": "ISP has only the two WAN /30 networks. The IPsec tunnel runs between the edge routers' WAN addresses.", "nodes": [ { "id": "P1", "kind": "pc", "label": "PC-BR", "sub": "10.1.1.10/24", "x": 0.5, "y": 3 }, { "id": "S1", "kind": "switch", "label": "SW-BR", "x": 2, "y": 3 }, { "id": "B", "kind": "router", "label": "R-BR", "sub": "198.51.100.1", "x": 4, "y": 3 }, { "id": "I", "kind": "router", "label": "ISP", "sub": "WAN routes only", "x": 6.5, "y": 3 }, { "id": "H", "kind": "router", "label": "R-HQ", "sub": "203.0.113.1", "x": 9, "y": 3 }, { "id": "S2", "kind": "switch", "label": "SW-HQ", "x": 11, "y": 3 }, { "id": "P2", "kind": "pc", "label": "PC-HQ", "sub": "10.2.2.20/24", "x": 12.5, "y": 3 } ], "links": [ { "from": "P1", "to": "S1" }, { "from": "S1", "to": "B" }, { "from": "B", "to": "I", "label": "198.51.100.0/30", "accent": true }, { "from": "I", "to": "H", "label": "203.0.113.0/30", "accent": true }, { "from": "H", "to": "S2" }, { "from": "S2", "to": "P2" } ] }
```

| Device / port | Connected port | Address / mask | Gateway or next hop |
|---|---|---|---|
| R-BR G0/0 | ISP G0/0 | `198.51.100.1 / 255.255.255.252` | Default route via `198.51.100.2` |
| ISP G0/0 | R-BR G0/0 | `198.51.100.2 / 255.255.255.252` | None |
| ISP G0/1 | R-HQ G0/0 | `203.0.113.2 / 255.255.255.252` | None |
| R-HQ G0/0 | ISP G0/1 | `203.0.113.1 / 255.255.255.252` | Default route via `203.0.113.2` |
| R-BR G0/1 | SW-BR Gi0/1 | `10.1.1.1 / 255.255.255.0` | None |
| PC-BR FastEthernet0 | SW-BR Fa0/1 | `10.1.1.10 / 255.255.255.0` | `10.1.1.1` |
| R-HQ G0/1 | SW-HQ Gi0/1 | `10.2.2.1 / 255.255.255.0` | None |
| PC-HQ FastEthernet0 | SW-HQ Fa0/1 | `10.2.2.20 / 255.255.255.0` | `10.2.2.1` |

| VPN setting | R-BR | R-HQ |
|---|---|---|
| Peer address | `203.0.113.1` | `198.51.100.1` |
| ISAKMP policy 10 | AES-256, SHA, pre-shared key, DH group 5 | Same |
| Pre-shared key (lab only) | `Lab-VPN-Key-35` | `Lab-VPN-Key-35` |
| Transform set | `BR-HQ-SET`: `esp-aes 256 esp-sha-hmac` | Same |
| Crypto ACL `VPN-SELECT` | `10.1.1.0/24` → `10.2.2.0/24` | `10.2.2.0/24` → `10.1.1.0/24` |
| Crypto map | `BR-HQ-MAP 10` on G0/0 | `BR-HQ-MAP 10` on G0/0 |

Do not configure NAT, GRE, OSPF or any private routes on ISP.

## Step 1: Build the routed baseline

Cable the devices and set both PC addresses and gateways under Desktop → IP Configuration → Static. Use the routers' local CLI tabs. No DNS is needed because every test uses an address.

```ios R-BR
Router> enable
Router# configure terminal
Router(config)# hostname R-BR
R-BR(config)# interface gigabitethernet0/0
R-BR(config-if)# ip address 198.51.100.1 255.255.255.252
R-BR(config-if)# no shutdown
R-BR(config-if)# exit
R-BR(config)# interface gigabitethernet0/1
R-BR(config-if)# ip address 10.1.1.1 255.255.255.0
R-BR(config-if)# no shutdown
R-BR(config-if)# exit
R-BR(config)# ip route 0.0.0.0 0.0.0.0 198.51.100.2
R-BR(config)# end
```

```ios ISP
Router> enable
Router# configure terminal
Router(config)# hostname ISP
ISP(config)# interface gigabitethernet0/0
ISP(config-if)# ip address 198.51.100.2 255.255.255.252
ISP(config-if)# no shutdown
ISP(config-if)# exit
ISP(config)# interface gigabitethernet0/1
ISP(config-if)# ip address 203.0.113.2 255.255.255.252
ISP(config-if)# no shutdown
ISP(config-if)# end
```

```ios R-HQ
Router> enable
Router# configure terminal
Router(config)# hostname R-HQ
R-HQ(config)# interface gigabitethernet0/0
R-HQ(config-if)# ip address 203.0.113.1 255.255.255.252
R-HQ(config-if)# no shutdown
R-HQ(config-if)# exit
R-HQ(config)# interface gigabitethernet0/1
R-HQ(config-if)# ip address 10.2.2.1 255.255.255.0
R-HQ(config-if)# no shutdown
R-HQ(config-if)# exit
R-HQ(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.2
R-HQ(config)# end
```

:::expected
Each PC and its local router share a /24. Each WAN link has the two usable addresses of its /30. ISP needs only its connected WAN routes to reach either edge's public address. These documentation WAN addresses model a transit network; this lab is not connected to the public Internet.
:::

```state
{"status":"Routed baseline built","cabled":true,"addressed":true,"led":true,"focus":["B","I","H"],"chips":[{"node":"B","text":"Default → 198.51.100.2"},{"node":"H","text":"Default → 203.0.113.2"}],"rows":[["Each site","PC and router share a /24"],["Each WAN link","Two usable addresses of a /30"],["ISP routes","Connected WAN /30s only"],["PC gateways","10.1.1.1 · 10.2.2.1"]]}
```

## Step 2: Verify what works before IPsec

On each router, inspect `show ip interface brief` and `show ip route`. From PC-BR ping `10.1.1.1`; from PC-HQ ping `10.2.2.1`. From the edge routers test the opposite public address:

```ios R-BR
R-BR# ping 203.0.113.1
R-BR# show ip route 203.0.113.1
```

```ios R-HQ
R-HQ# ping 198.51.100.1
R-HQ# show ip route 198.51.100.1
```

Now predict: can ISP forward a packet addressed to `10.2.2.20` using the routes it has? Then ping `10.2.2.20` from PC-BR and record the result. Do not add a private route to ISP.

:::expected
The gateway pings and the edge-to-edge public pings succeed (the first ping can lose its first one or two echoes while ARP resolves, for example `..!!!`). `show ip route 203.0.113.1` answers `% Network not in table`, and so does R-HQ's lookup of `198.51.100.1`: that command prints only a specific route that contains the address, and neither edge has one. The pings still succeed because the routers fall back to the default route, which `show ip route` names at the top as `Gateway of last resort is 198.51.100.2 to network 0.0.0.0` on R-BR and `203.0.113.2` on R-HQ. The PC-BR to PC-HQ ping fails. R-BR's default route gets the packet to ISP, but ISP has no route to `10.2.2.0/24` and drops it. ISP has no route back to `10.1.1.0/24` either, so its unreachable message cannot reach PC-BR, which shows “Request timed out”. This is the problem a tunnel-mode VPN solves: ISP only ever has to route the public addresses. Save the file as `vpn-underlay.pkt`.
:::

```state
{"status":"Underlay up · no LAN route","tone":"ok","focus":["B","I","H"],"flows":[{"path":["P1","S1","B"],"back":true,"label":"PC-BR pings 10.1.1.1"},{"path":["P2","S2","H"],"back":true,"with":true,"tone":"alt","label":"PC-HQ pings 10.2.2.1"},{"path":["B","I","H"],"back":true,"label":"R-BR pings 203.0.113.1","tags":{"B":"Default route → 198.51.100.2","I":"Connected 203.0.113.0/30 · G0/1"}},{"path":["H","I","B"],"back":true,"label":"R-HQ pings 198.51.100.1","tags":{"H":"Default route → 203.0.113.2","I":"Connected 198.51.100.0/30 · G0/0"}},{"path":["P1","S1","B","I"],"label":"PC-BR pings 10.2.2.20","tags":{"B":"Default route → 198.51.100.2"},"stop":"I","stopText":"No route to 10.2.2.20"}],"chips":[{"node":"B","text":"Default → 198.51.100.2"},{"node":"H","text":"Default → 203.0.113.2"}],"rows":[["Local gateway pings","Both succeed","ok"],["Edge public-address pings","Both succeed","ok"],["PC-BR → 10.2.2.20","Fails · ISP has no LAN route","dim"],["Saved as","vpn-underlay.pkt"]]}
```

## Step 3: Draw the protected packet on paper

For an ESP tunnel-mode VPN between R-BR and R-HQ, write the source and destination at three points: PC-BR to R-BR, R-BR to ISP, and R-HQ to PC-HQ. Mark where encryption starts and ends, and which destination ISP routes on.

:::solution Check the packet drawing
Before R-BR: original IP `10.1.1.10 -> 10.2.2.20`. Across ISP: outer IP `198.51.100.1 -> 203.0.113.1`, protocol 50 (ESP), then the ESP header, then the encrypted original packet. After R-HQ decrypts: original IP `10.1.1.10 -> 10.2.2.20` again. Encryption starts at R-BR and ends at R-HQ; both LANs carry the packet unencrypted. ISP routes on `203.0.113.1` and never sees the inner destination, which is why it needs no route to `10.2.2.0/24`.
:::

```state
{"status":"Paper: tunnel-mode packet","focus":["B","H"],"chips":[{"node":"B","text":"VPN peer"},{"node":"H","text":"VPN peer"}],"rows":[["VPN","ESP tunnel mode · with encryption"],["Peers","R-BR and R-HQ"],["Write src → dst at","PC-BR→R-BR · R-BR→ISP · R-HQ→PC-HQ"],["ISP routes on","Outer destination only"]]}
```

## Step 4: Enable the security technology package

The crypto commands on a 2911 belong to the `securityk9` technology package, which is off by default. Enable it on R-BR and on R-HQ. The new package takes effect only after a reload, so save first:

```ios R-BR
R-BR# configure terminal
R-BR(config)# license boot module c2900 technology-package securityk9
R-BR(config)# end
R-BR# copy running-config startup-config
R-BR# reload
R-BR> enable
R-BR# show version
```

The license command prints the license agreement and stops at `ACCEPT? [yes/no]:`; type `yes`. IOS then reminds you that the package takes effect on the next boot. Press Enter at the destination-filename prompt of the copy, and press Enter again at `Proceed with reload? [confirm]`. Repeat the same block on R-HQ with its own prompt. Do not do this on ISP; a transit router needs no crypto.

:::expected
After the reload, the technology-package table near the end of `show version` has the row `security   securityk9   Evaluation   securityk9`, and both routers keep their addresses and default routes because you saved them. Until this step, `crypto isakmp policy 10` is rejected with `% Invalid input detected at '^' marker.`
:::

```state
{"status":"securityk9 active on both edges","tone":"ok","focus":["B","H"],"chips":[{"node":"B","text":"securityk9 · reloaded","tone":"ok"},{"node":"H","text":"securityk9 · reloaded","tone":"ok"}],"rows":[["R-BR, R-HQ","securityk9 enabled after reload","ok"],["Saved first","Addresses and routes kept"],["ISP","No license change needed","dim"]]}
```

## Step 5: Configure IKEv1 and the crypto map on both edges

Before typing, find each lesson idea in the commands: the phase 1 policy (encryption, hash, authentication, DH group, lifetime), the peer authentication secret, the phase 2 transform set, the traffic selector and the object that ties them to an interface. Predict what R-HQ's crypto ACL must look like.

```ios R-BR
R-BR# configure terminal
R-BR(config)# crypto isakmp policy 10
R-BR(config-isakmp)# encryption aes 256
R-BR(config-isakmp)# hash sha
R-BR(config-isakmp)# authentication pre-share
R-BR(config-isakmp)# group 5
R-BR(config-isakmp)# lifetime 86400
R-BR(config-isakmp)# exit
R-BR(config)# crypto isakmp key Lab-VPN-Key-35 address 203.0.113.1
R-BR(config)# crypto ipsec transform-set BR-HQ-SET esp-aes 256 esp-sha-hmac
R-BR(config)# ip access-list extended VPN-SELECT
R-BR(config-ext-nacl)# permit ip 10.1.1.0 0.0.0.255 10.2.2.0 0.0.0.255
R-BR(config-ext-nacl)# exit
R-BR(config)# crypto map BR-HQ-MAP 10 ipsec-isakmp
R-BR(config-crypto-map)# set peer 203.0.113.1
R-BR(config-crypto-map)# set transform-set BR-HQ-SET
R-BR(config-crypto-map)# match address VPN-SELECT
R-BR(config-crypto-map)# exit
R-BR(config)# interface gigabitethernet0/0
R-BR(config-if)# crypto map BR-HQ-MAP
R-BR(config-if)# end
R-BR# show crypto map
```

```ios R-HQ
R-HQ# configure terminal
R-HQ(config)# crypto isakmp policy 10
R-HQ(config-isakmp)# encryption aes 256
R-HQ(config-isakmp)# hash sha
R-HQ(config-isakmp)# authentication pre-share
R-HQ(config-isakmp)# group 5
R-HQ(config-isakmp)# lifetime 86400
R-HQ(config-isakmp)# exit
R-HQ(config)# crypto isakmp key Lab-VPN-Key-35 address 198.51.100.1
R-HQ(config)# crypto ipsec transform-set BR-HQ-SET esp-aes 256 esp-sha-hmac
R-HQ(config)# ip access-list extended VPN-SELECT
R-HQ(config-ext-nacl)# permit ip 10.2.2.0 0.0.0.255 10.1.1.0 0.0.0.255
R-HQ(config-ext-nacl)# exit
R-HQ(config)# crypto map BR-HQ-MAP 10 ipsec-isakmp
R-HQ(config-crypto-map)# set peer 198.51.100.1
R-HQ(config-crypto-map)# set transform-set BR-HQ-SET
R-HQ(config-crypto-map)# match address VPN-SELECT
R-HQ(config-crypto-map)# exit
R-HQ(config)# interface gigabitethernet0/0
R-HQ(config-if)# crypto map BR-HQ-MAP
R-HQ(config-if)# end
R-HQ# show crypto map
```

`hash sha` is SHA-1 and DH group 5 is 1536-bit. Both are legacy choices that this IOS 15.1 policy uses for compatibility; current designs use IKEv2 with SHA-256 and DH group 14 or an elliptic-curve group, as Step 11 shows. On real IOS the `crypto ipsec transform-set` line opens a submode, `(cfg-crypto-trans)#`, where `mode tunnel` or `mode transport` can be set and which you leave with `exit`. Packet Tracer stays at `(config)#`, so the blocks above have no `exit` there. No mode is set, so the transform set uses the default, tunnel mode.

Two messages are normal. `crypto map BR-HQ-MAP 10 ipsec-isakmp` prints `% NOTE: This new crypto map will remain disabled until a peer and a valid access list have been configured.`, which the next three lines satisfy. Applying the map to G0/0 logs `%CRYPTO-6-ISAKMP_ON_OFF: ISAKMP is ON`.

:::expected
`show crypto map` on each router names the peer, the transform set `BR-HQ-SET`, the access list `VPN-SELECT` and interface GigabitEthernet0/0. On R-BR the lines to find are `Peer = 203.0.113.1`, `access-list VPN-SELECT permit ip 10.1.1.0 0.0.0.255 10.2.2.0 0.0.0.255`, `Transform sets={ BR-HQ-SET, }` and `Interfaces using crypto map BR-HQ-MAP: GigabitEthernet0/0`. The two crypto ACLs are mirror images: R-BR protects `10.1.1.0/24` to `10.2.2.0/24`, R-HQ the reverse. Nothing has been negotiated yet, because no traffic has matched the ACL: `show crypto isakmp sa` prints its headings and no SA.
:::

```state
{"status":"Crypto map on both WAN interfaces","focus":["B","H"],"chips":[{"node":"B","text":"BR-HQ-MAP on G0/0 · peer 203.0.113.1"},{"node":"H","text":"BR-HQ-MAP on G0/0 · peer 198.51.100.1"}],"rows":[["Phase 1","AES-256 · SHA · PSK · group 5"],["Phase 2","esp-aes 256 esp-sha-hmac · tunnel"],["Crypto ACLs","Mirror images"],["SAs","None yet · no matching traffic","dim"]]}
```

## Step 6: Bring the tunnel up and read each kind of evidence

Ping `10.2.2.20` from PC-BR. The first one or two pings can time out completely while IKE negotiates; repeat until replies arrive. Then on R-BR read the phase 1 and phase 2 state. `show crypto ipsec sa` is long: press Space at `--More--` to page and `q` to stop.

```ios R-BR
R-BR# show crypto isakmp sa
R-BR# show crypto ipsec sa
```

Write down `#pkts encaps` and `#pkts decaps`. Ping `10.2.2.20` from PC-BR once more (four echo requests), then read `show crypto ipsec sa` again and compute the change in both counters. Run the same two commands on R-HQ.

Finally, predict and test two router-sourced pings on R-BR. The first is an ordinary ping:

```ios R-BR
R-BR# ping 10.2.2.20
```

The second is an extended ping that uses R-BR's LAN address as its source. Real IOS accepts the one-line form `ping 10.2.2.20 source 10.1.1.1`, but Packet Tracer's router rejects the `source` keyword there, so use the dialog: type `ping` with no address, give target `10.2.2.20`, press Enter to accept each default until `Extended commands [n]:`, answer `y`, give `10.1.1.1` at `Source address or interface:`, and accept the remaining defaults.

:::expected
`show crypto isakmp sa` on R-BR lists one SA with destination `203.0.113.1`, source `198.51.100.1`, state `QM_IDLE` and status `ACTIVE`: phase 1 is complete and quick mode has built IPsec SAs. On R-HQ the same SA is listed with destination `198.51.100.1` and source `203.0.113.1`. `show crypto ipsec sa` shows `local ident (addr/mask/prot/port): (10.1.1.0/255.255.255.0/0/0)`, the remote identity `10.2.2.0`, `current_peer 203.0.113.1 port 500`, and an inbound and an outbound ESP SA, each with its own SPI, the transform `esp-aes 256 esp-sha-hmac`, `in use settings ={Tunnel, }` and `Status: ACTIVE`. R-HQ shows the mirror image: the identities swapped and R-BR's outbound SPI as its inbound SPI.

Your first counter reading need not be a multiple of 4, and the two counters need not be equal: packets sent while IKE was negotiating are counted unevenly, and the test run started at 6 encaps and 5 decaps with `#send errors 1`. The change is what you measure. The second PC ping raises `#pkts encaps` and `#pkts decaps` by 4 each on R-BR; on R-HQ the same four requests are decapsulated and four replies encapsulated.

The plain `ping 10.2.2.20` from R-BR fails with `U.U.U` and a 0 percent success rate. Its source is the exit interface address `198.51.100.1`, which `VPN-SELECT` does not match, so the packet leaves unencrypted, ISP has no route for it, and ISP's destination-unreachable replies can reach R-BR's public address (`U`). The ping sourced from `10.1.1.1` matches the ACL, is encrypted, and succeeds: the router prints `Packet sent with a source address of 10.1.1.1` and `!!!!!`, and the counters rise by 5, the number of echoes in a router ping.

Each piece of evidence proves one layer: `QM_IDLE` proves negotiation and authentication, the counter deltas prove protected data in both directions, and the PC's echo replies prove the application test.
:::

Save the project as `vpn-ipsec-complete.pkt`.

```state
{"status":"Tunnel up · counters rising","tone":"ok","focus":["B","H"],"flows":[{"path":["B","I","H"],"back":true,"label":"IKEv1 phase 1 and quick mode","tags":{"B":"UDP 500 to 203.0.113.1"},"backTags":{"B":"QM_IDLE"}},{"path":["P1","S1","B","I","H","S2","P2"],"back":true,"label":"PC-BR pings 10.2.2.20","tags":{"B":"VPN-SELECT match · encaps","I":"Forwards on outer 203.0.113.1","H":"decaps · to 10.2.2.20"},"backTags":{"H":"encaps reply","B":"decaps · to 10.1.1.10"}}],"chips":[{"node":"B","text":"QM_IDLE","tone":"ok"},{"node":"H","text":"QM_IDLE","tone":"ok"}],"rows":[["show crypto isakmp sa","QM_IDLE","ok"],["Counters per 4-echo ping","encaps +4 · decaps +4","ok"],["Router ping, no source","Not encrypted · fails","warn"],["Ping source 10.1.1.1","Encrypted · counters +5","ok"]]}
```

## Step 7: Break the pre-shared key and diagnose it

Change the key on R-HQ only, then read `show crypto isakmp sa`:

```ios R-HQ
R-HQ# configure terminal
R-HQ(config)# no crypto isakmp key Lab-VPN-Key-35 address 198.51.100.1
R-HQ(config)# crypto isakmp key Lab-VPN-Key-53 address 198.51.100.1
R-HQ(config)# end
R-HQ# show crypto isakmp sa
```

The SA is still `QM_IDLE`. A key is checked only when phase 1 is negotiated, so an SA that is already up keeps working until it expires or is removed. To see the fault you must remove the existing SAs on both routers. Real IOS does that with `clear crypto sa` and `clear crypto isakmp`. Packet Tracer has no `clear crypto` command and rejects both as invalid input. In Packet Tracer, take the crypto map off the WAN interface and put it back, which deletes that router's SAs:

```ios R-HQ
R-HQ# configure terminal
R-HQ(config)# interface gigabitethernet0/0
R-HQ(config-if)# no crypto map BR-HQ-MAP
R-HQ(config-if)# crypto map BR-HQ-MAP
R-HQ(config-if)# end
R-HQ# show crypto isakmp sa
```

```ios R-BR
R-BR# configure terminal
R-BR(config)# interface gigabitethernet0/0
R-BR(config-if)# no crypto map BR-HQ-MAP
R-BR(config-if)# crypto map BR-HQ-MAP
R-BR(config-if)# end
R-BR# show crypto isakmp sa
```

Each router logs `%CRYPTO-6-ISAKMP_ON_OFF: ISAKMP is OFF` and then `ISAKMP is ON`, and `show crypto isakmp sa` now prints only its headings.

Predict which of these still work: R-BR's ping to `203.0.113.1`, PC-BR's ping to `10.2.2.20`. Then test both and check the layers in order on R-BR:

```ios R-BR
R-BR# ping 203.0.113.1
R-BR# show crypto isakmp sa
R-BR# show crypto ipsec sa
```

:::expected
The public-address ping still succeeds (`!!!!!`), so the path is fine. PC-BR's ping to `10.2.2.20` fails every time, however often you repeat it. `show crypto isakmp sa` never reaches `QM_IDLE`: phase 1 stalls in a main-mode state, because each side's authentication check uses a different key. In the test run R-BR showed `MM_KEY_EXCH` and R-HQ showed `MM_SA_SETUP`, both with status `ACTIVE (deleted)`; before the first ping triggers an attempt the list is empty. With no phase 1 there is no quick mode, so `show crypto ipsec sa` shows `current outbound spi: 0x0(0)`, empty SA lists, and encaps and decaps counters at zero. Matching proposals and a working path with no `QM_IDLE` point to peer authentication: compare the keys.
:::

Repair the key on R-HQ and repeat PC-BR's ping. Nothing needs removing this time, because no SA was built with the wrong key:

```ios R-HQ
R-HQ# configure terminal
R-HQ(config)# no crypto isakmp key Lab-VPN-Key-53 address 198.51.100.1
R-HQ(config)# crypto isakmp key Lab-VPN-Key-35 address 198.51.100.1
R-HQ(config)# end
```

:::expected
The first echo or two can time out while IKE negotiates again; then the PC pings succeed, `show crypto isakmp sa` on R-BR shows `QM_IDLE` again and the counters rise from zero. In the test run R-HQ's line read `QM_IDLE` with the status `ACTIVE (deleted)` left over from the failed attempts while traffic passed normally, so judge R-HQ by the state and by its counters. Save the project again as `vpn-ipsec-complete.pkt`.
:::

```state
{"status":"Key mismatch found and fixed","tone":"ok","focus":["B","H"],"flows":[{"event":["H"],"wait":1.2,"tags":{"H":"Key → Lab-VPN-Key-53"}},{"path":["B","I","H"],"back":true,"label":"R-BR pings 203.0.113.1","tags":{"I":"Path works"}},{"path":["B","I","H"],"label":"IKE phase 1","stop":"H","stopText":"Keys differ · no QM_IDLE"},{"event":["H"],"wait":1.2,"tags":{"H":"Key restored · Lab-VPN-Key-35"}},{"path":["P1","S1","B","I","H","S2","P2"],"back":true,"label":"PC-BR pings 10.2.2.20 again","tags":{"B":"QM_IDLE · encaps"}}],"chips":[{"node":"B","text":"QM_IDLE","tone":"ok"}],"rows":[["Path","Public ping works","ok"],["Phase 1 with wrong key","Never QM_IDLE","bad"],["IPsec SAs","None · counters flat","bad"],["After repair","QM_IDLE · pings work","ok"]]}
```

## Step 8: Describe the VPN types and protocols

The exam asks you to describe more than this one tunnel. Answer on paper:

1. A laptop on hotel Wi-Fi connects to headquarters with an IKEv2/IPsec client. The hotel uses PAT. Which devices are the IPsec endpoints, and how does ESP cross the PAT device? Contrast this with your R-BR to R-HQ tunnel.
2. The same laptop has a split-tunnel route for `10.2.2.0/24` only. Is its traffic to a public website protected by the VPN?
3. Your transform set used ESP. What would AH give instead, and why would AH fail through the hotel's PAT?
4. Your tunnel ran in tunnel mode. In transport mode, which header would ISP see, and when is transport mode used between routers?
5. Headquarters wants OSPF between sites. Why is plain IPsec with crypto maps not enough, and what does GRE over IPsec add? What does GRE alone not provide?
6. Forty branches must also reach each other directly. Name the Cisco design, its three building blocks and what a new branch needs configured.
7. A contractor needs one internal web application from an unmanaged PC with no VPN client. Which VPN type fits, and on which port does it run?
8. Fill in: ESP is IP protocol \_\_, AH is IP protocol \_\_, GRE is IP protocol \_\_, IKE uses UDP \_\_, NAT-T uses UDP \_\_.

:::solution Check the describe-level answers
1. The laptop and the headquarters VPN gateway are the endpoints; the hotel router only translates. IKE detects the NAT and both ends wrap ESP in UDP 4500 (NAT-T), so PAT can translate it by port. In your site-to-site tunnel the endpoints are two gateways that protect whole LANs, and no host runs a client.
2. No. Only `10.2.2.0/24` uses the tunnel; the website traffic leaves through the hotel connection, protected only if the site uses HTTPS.
3. AH gives integrity, origin authentication and anti-replay but no encryption. Its integrity check covers the outer IP addresses, so PAT's address rewrite breaks it.
4. ISP would see the original header `10.1.1.10 -> 10.2.2.20`, which it cannot route. Transport mode is used host to host, or to protect a GRE tunnel between routers, where GRE has already added the router-to-router header.
5. Crypto maps carry only unicast IP, and OSPF uses multicast. GRE wraps any packet, including multicast, in a unicast router-to-router header; IPsec then protects the GRE packet. GRE alone encrypts nothing.
6. DMVPN: a multipoint GRE (mGRE) tunnel on the hub, NHRP for spokes to register and find each other's public addresses, and IPsec to protect the tunnels. A new branch needs only its own configuration pointing at the hub.
7. A clientless TLS (SSL) VPN through a web browser, on TCP 443. The gateway publishes only the applications it chooses.
8. ESP 50, AH 51, GRE 47, IKE UDP 500, NAT-T UDP 4500.
:::

This ends the core lab.

```state
{"status":"Paper: VPN types and protocols","focus":["B","H"],"chips":[{"node":"B","text":"Site-to-site endpoint"},{"node":"H","text":"Site-to-site endpoint"}],"rows":[["Remote access","Client to gateway · NAT-T UDP 4500"],["ESP vs AH","Encrypts vs authenticates only"],["GRE over IPsec · DMVPN","Multicast · mGRE + NHRP + IPsec"],["TLS VPN","TCP 443 · client or browser"]]}
```

## Step 9: Extension: Drop ESP on the transit router

Open `vpn-ipsec-complete.pkt` and Save As `vpn-esp-fault.pkt`. An ACL on ISP, applied outbound toward R-HQ, denies ESP from R-BR and permits everything else. Unlike `VPN-SELECT`, this one is applied with `ip access-group`, so it really drops packets. Predict which of these it passes: a ping to R-HQ's public address, IKE on UDP 500, and ESP.

```ios ISP
ISP# configure terminal
ISP(config)# ip access-list extended VPN-FAULT
ISP(config-ext-nacl)# deny esp host 198.51.100.1 host 203.0.113.1
ISP(config-ext-nacl)# permit ip any any
ISP(config-ext-nacl)# exit
ISP(config)# interface gigabitethernet0/1
ISP(config-if)# ip access-group VPN-FAULT out
ISP(config-if)# end
```

Note both routers' encaps and decaps counters. Ping `10.2.2.20` from PC-BR, ping `203.0.113.1` from R-BR, then read `show crypto isakmp sa` and `show crypto ipsec sa` on both edges and `show access-lists VPN-FAULT` on ISP.

:::expected
The public ping succeeds and the ISAKMP SA stays `QM_IDLE`: ICMP and IKE match `permit ip any any`. PC-BR's ping fails. On R-BR, `#pkts encaps` rises by 4 for one PC ping and `#pkts decaps` does not; on R-HQ, neither counter rises; the `deny esp host 198.51.100.1 host 203.0.113.1` line on ISP counts the dropped packets, `(4 match(es))` after one ping. R-BR's counters alone say only that nothing came back; R-HQ's flat decaps and ISP's deny counter locate the fault on the path.

Remove the filter with `no ip access-group VPN-FAULT out` on ISP G0/1, ping again, and confirm both counters rise on both routers. The existing SAs carry traffic as soon as the filter is gone.
:::

```state
{"status":"ESP denied at ISP, then restored","tone":"warn","focus":["I"],"flows":[{"event":["I"],"wait":1.2,"tags":{"I":"VPN-FAULT out G0/1 · deny ESP"}},{"path":["B","I","H"],"back":true,"label":"R-BR pings 203.0.113.1","tags":{"I":"ICMP passes permit ip any any"}},{"path":["P1","S1","B","I","H"],"label":"PC-BR pings 10.2.2.20","tags":{"B":"ESP encaps · counter rises"},"stop":"I","stopText":"deny esp · VPN-FAULT"}],"chips":[{"node":"I","text":"VPN-FAULT out G0/1","tone":"bad"},{"node":"B","text":"QM_IDLE"}],"rows":[["Public ping · IKE","Pass · QM_IDLE stays","ok"],["R-BR counters","encaps up · decaps flat","bad"],["R-HQ decaps","No increase","bad"],["Filter removed","Counters rise again","ok"]]}
```

## Step 10: Extension: Compare a plain GRE tunnel

Open `vpn-ipsec-complete.pkt` and Save As `vpn-gre.pkt`. In this copy, take the crypto map off both WAN interfaces so that nothing is encrypted, then build a GRE tunnel between the edge routers and route each LAN into it:

```ios R-BR
R-BR# configure terminal
R-BR(config)# interface gigabitethernet0/0
R-BR(config-if)# no crypto map BR-HQ-MAP
R-BR(config-if)# exit
R-BR(config)# interface tunnel 0
R-BR(config-if)# ip address 172.16.0.1 255.255.255.252
R-BR(config-if)# tunnel source gigabitethernet0/0
R-BR(config-if)# tunnel destination 203.0.113.1
R-BR(config-if)# exit
R-BR(config)# ip route 10.2.2.0 255.255.255.0 172.16.0.2
R-BR(config)# end
```

```ios R-HQ
R-HQ# configure terminal
R-HQ(config)# interface gigabitethernet0/0
R-HQ(config-if)# no crypto map BR-HQ-MAP
R-HQ(config-if)# exit
R-HQ(config)# interface tunnel 0
R-HQ(config-if)# ip address 172.16.0.2 255.255.255.252
R-HQ(config-if)# tunnel source gigabitethernet0/0
R-HQ(config-if)# tunnel destination 198.51.100.1
R-HQ(config-if)# exit
R-HQ(config)# ip route 10.1.1.0 255.255.255.0 172.16.0.1
R-HQ(config)# end
```

Check `show ip interface brief` for Tunnel0, then ping `10.2.2.20` from PC-BR. Switch to Simulation mode. In the Simulation Panel click **Show All/None** so that no protocol is listed, then **Edit Filters** and tick **ICMP**. Send one more ping from PC-BR and click the capture-forward button until the envelope has passed ISP. In the event list, click the event whose Last Device is the R-BR router (the packet as ISP receives it) and open the **Inbound PDU Details** tab.

:::expected
Tunnel0 comes up as soon as it has a source and a destination (`Line protocol on Interface Tunnel0, changed state to up`) and `show ip interface brief` lists it as up/up on both routers. The PC-to-PC ping succeeds after the first echo or two, although ISP still has no route to either LAN: like IPsec tunnel mode, GRE adds an outer header between the public addresses. In Simulation mode the packet ISP receives has an outer IP header with `SRC IP:198.51.100.1`, `DST IP:203.0.113.1` and `PRO:0x2f` (hexadecimal for 47, GRE), then a GRE header, then the inner header with `SRC IP:10.1.1.10` and `DST IP:10.2.2.20` and the ICMP message, all readable. GRE is a tunnel without security; GRE over IPsec adds the encryption you built in Steps 5–6.
:::

```state
{"status":"GRE tunnel · not encrypted","tone":"warn","focus":["B","H"],"flows":[{"path":["P1","S1","B","I","H","S2","P2"],"back":true,"label":"PC-BR pings 10.2.2.20 via Tunnel0","tags":{"B":"GRE · outer 198.51.100.1 → 203.0.113.1","I":"Protocol 47 · inner header readable"}}],"chips":[{"node":"B","text":"Tunnel0 172.16.0.1"},{"node":"H","text":"Tunnel0 172.16.0.2"}],"rows":[["Tunnel0","up/up on both edges","ok"],["PC-BR → PC-HQ","Succeeds through GRE","ok"],["On the ISP link","Inner packet readable","warn"],["Encryption","None without IPsec","bad"]]}
```

## Step 11: Extension: Read the same VPN in IKEv2 syntax

Current IOS XE builds this VPN with IKEv2. Packet Tracer's 2911 does not accept these commands; read them on paper. Match each IKEv2 object to the IKEv1 command it replaces in Step 5, then answer: which two values must match on both routers, and which names are only local?

```ios R-BR — IOS XE reference, not for Packet Tracer
R-BR(config)# crypto ikev2 proposal CCNA-PROPOSAL
R-BR(config-ikev2-proposal)# encryption aes-cbc-256
R-BR(config-ikev2-proposal)# integrity sha256
R-BR(config-ikev2-proposal)# group 14
R-BR(config-ikev2-proposal)# exit
R-BR(config)# crypto ikev2 policy CCNA-POLICY
R-BR(config-ikev2-policy)# proposal CCNA-PROPOSAL
R-BR(config-ikev2-policy)# exit
R-BR(config)# crypto ikev2 profile CCNA-PROFILE
R-BR(config-ikev2-profile)# match identity remote address 203.0.113.1 255.255.255.255
R-BR(config-ikev2-profile)# authentication remote pre-share key Lab-VPN-Key-35
R-BR(config-ikev2-profile)# authentication local pre-share key Lab-VPN-Key-35
R-BR(config-ikev2-profile)# exit
R-BR(config)# crypto ipsec transform-set CCNA-ESP esp-aes 256 esp-sha256-hmac
R-BR(cfg-crypto-trans)# mode tunnel
R-BR(cfg-crypto-trans)# exit
R-BR(config)# crypto map CCNA-MAP 10 ipsec-isakmp
R-BR(config-crypto-map)# set peer 203.0.113.1
R-BR(config-crypto-map)# set transform-set CCNA-ESP
R-BR(config-crypto-map)# set ikev2-profile CCNA-PROFILE
R-BR(config-crypto-map)# match address VPN-SELECT
```

:::solution Map IKEv2 to IKEv1
| IKEv2 object | Step 5 IKEv1 equivalent |
|---|---|
| `crypto ikev2 proposal` (encryption, integrity, group) and `crypto ikev2 policy` | `crypto isakmp policy 10` (encryption, hash, group) |
| `crypto ikev2 profile` with `authentication ... pre-share key` | `authentication pre-share` plus `crypto isakmp key ... address` |
| `crypto ipsec transform-set` | Same command; SHA-256 replaces SHA-1 |
| `crypto map` with `set ikev2-profile` | `crypto map ... ipsec-isakmp` without a profile, which uses IKEv1 |

The algorithms (proposal and transform set) and the pre-shared key must match on both routers, and the crypto ACLs must mirror. Names such as `CCNA-PROPOSAL`, `CCNA-PROFILE` and `CCNA-MAP` are local. Verification uses `show crypto ikev2 sa`, whose healthy status is `READY`, in place of `show crypto isakmp sa` and `QM_IDLE`; `show crypto ipsec sa` is the same.
:::

```state
{"status":"Paper: IKEv2 reference","focus":["B","H"],"rows":[["IKEv2 proposal + policy","Replaces isakmp policy"],["IKEv2 profile","Peer identity · PSK"],["Must match","Algorithms · key · mirrored ACLs"],["Verify","show crypto ikev2 sa · READY"]]}
```

## Troubleshooting

- **Public-address ping fails:** check interfaces, /30 masks, connected routes and both edge default routes. Restore the path before investigating IKE.
- **`crypto isakmp` is rejected as invalid input:** the `securityk9` package is not active. Repeat Step 4, including the save and the reload.
- **Public ping works but `show crypto isakmp sa` is empty:** no traffic has matched the crypto ACL yet, or the crypto map is not on G0/0. Ping from PC-BR, not from the router without a source.
- **Phase 1 never reaches `QM_IDLE`:** compare the ISAKMP policy (encryption, hash, authentication, group) and the pre-shared key and its peer address on both routers.
- **`clear crypto sa` or `clear crypto isakmp` is rejected:** Packet Tracer has no `clear crypto` command. Remove the crypto map from G0/0 and apply it again, as in Step 7.
- **`QM_IDLE` but no IPsec SA:** compare the transform sets and check that the crypto ACLs are exact mirror images.
- **Encaps rises, decaps stays flat:** nothing protected is coming back. Check R-HQ's decaps counter, filters on the path, and R-HQ's route back toward `10.1.1.0/24`.
- **Both counters rise but an application fails:** the tunnel is working; test the service, host settings and packet size.

## Challenge

Complete this independent paper case without using the guided topology's addresses.

A laptop behind hotel PAT establishes a remote-access IKEv2/IPsec VPN. Its hotel address is `192.168.50.10`; the PAT public address is `198.51.100.50`. The corporate gateway is `203.0.113.5`. The VPN assigns inner address `10.250.35.10` and protects only destinations in `10.35.8.0/23`; other destinations follow the local Internet route. The negotiated mode is ESP tunnel with encryption and integrity, carried using UDP NAT-T. Server `10.35.9.80` serves a controlled HTTP application. A public website is at `192.0.2.80` and uses HTTPS.

1. Identify the IPsec endpoints, inner HTTP request addresses, and outer addresses visible on the hotel uplink after PAT. State the encapsulation's destination port.
2. Decide which of the two destinations is covered by the split route. Explain whether the public website may still have protection outside this VPN.
3. Draw what remains visible to the transit network and what is encrypted. Contrast a simple host-to-host ESP transport-mode packet.
4. During a fresh request to `10.35.9.80`, the relevant client SA changes from encaps 900/decaps 300 to encaps 906/decaps 306. The application returns its normal login page, then displays “This account is not authorized” after login. State what the combined evidence supports, what it does not prove about other flows, and the next owner or check.
5. A later screenshot contains the same totals but no new test. Does it demonstrate that the application works at that later time? Define the evidence needed for closure.

:::solution Check the new remote-access case
The laptop and corporate gateway terminate IPsec; the hotel PAT device does not. The original HTTP request uses inner `10.250.35.10 → 10.35.9.80`. The hotel uplink sees outer `198.51.100.50 → 203.0.113.5` with UDP destination port 4500 in the stated NAT-T arrangement. PAT may also translate the UDP source port.

The /23 covers `10.35.8.0–10.35.9.255`, so the internal server is included. `192.0.2.80` is outside that VPN selection; its HTTPS connection has its own application-layer protection.

Transit observers can see outer addresses, the UDP and ESP headers, lengths and timing. The original host packet is inside encrypted ESP content. In host-to-host ESP transport mode, the original endpoint IP header remains the routing header rather than being enclosed in a new outer header.

The interval adds six encapsulations and six decapsulations, and the returned page shows a working application transaction for that test. The account denial calls for checking the application's authorization policy with its owner. It does not justify rebuilding IKE or declaring every destination and user permitted, and six packets are not six HTTP transactions.

Unchanged cumulative totals without a fresh test do not establish present service. Record the source, destination, service and authorization requirement; take new counter deltas during a fresh test; then repeat the authorized user's actual application action.
:::
