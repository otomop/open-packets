---
title: Configure and test a WPA2-Personal WLAN
environment: mixed
devices: ["1 × WLC-3504", "1 × LAP-PT", "1 × 2960 switch", "1 × 2911 router", "1 × PC-PT", "1 × Laptop-PT with a WPC300N module", "1 × Server-PT"]
minutes: 60
---

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.
You will build a small controller-based WLAN, secure it with WPA2-Personal in the WLC GUI and prove that a wireless laptop reaches a web server. Then you will break it twice, once with a wrong passphrase and once by removing DHCP, and see that the two faults stop the client at different stages. The switch and router configuration is supplied; the skills to practice are the WLAN GUI fields and reading the client's stage.

The core lab, Steps 1–8, takes about 60 minutes: you build the wired network, set up the controller, create and secure the WPA2-Personal WLAN in the GUI, join the laptop, prove it reaches WEB1 and save the baseline, then compare WEP, WPA, WPA2, WPA3 and OWE and read three controller client records on paper. The optional extension, Steps 9–15, adds about 40 minutes: the wrong-key and missing-DHCP faults with their recoveries, a paper translation to a Catalyst 9800 and a final save.

The lab uses one subnet for management and clients so that the security steps stay easy to see. Chapter 37 separated them with VLANs. Start a new file here and do not reuse that lab's controller interfaces or DHCP pools.

:::note Controller and simulator limits
Use the WLC-3504 and LAP-PT. Their GUI is AireOS-style (it reports software version 8.3), not a Catalyst 9800. Steps 1–7, 9–13 and 15 and the Challenge were run in Packet Tracer 9.0.1, and each step says where the simulator differs from a real controller. Three differences matter most. The controller has no client list, so you read a client count instead. The QoS and Advanced tabs can be read but not changed. The laptop's site survey stays empty, so you type the SSID on the laptop. Packet Tracer does not model WPA3 or RF behavior. Its controller does have 802.1X and RADIUS pages, which this WPA2-Personal lab leaves alone. Do not substitute an autonomous AP, because the lab is about the controller GUI.
:::

## Topology

```diagram
{"type":"topology","title":"Lab topology — isolated 10.0.10.0/24 WLAN","caption":"The controller uses a trunk with native VLAN 10; the other wired attachments use access VLAN 10 in this isolated single-subnet lab.","nodes":[{"id":"R","kind":"router","label":"R1","sub":"10.0.10.1; DHCP","x":2,"y":1},{"id":"S","kind":"switch","label":"SW1","sub":"VLAN 10","x":6,"y":3},{"id":"W","kind":"wlc","label":"WLC1","sub":"10.0.10.2","x":10,"y":1},{"id":"A","kind":"ap","label":"AP1","sub":"DHCP; CAPWAP","x":10,"y":5},{"id":"L","kind":"laptop","label":"LT1","sub":"SSID CCNA-Lab","x":12,"y":3},{"id":"P","kind":"pc","label":"ADMIN","sub":"10.0.10.10","x":2,"y":5},{"id":"V","kind":"server","label":"WEB1","sub":"10.0.10.20","x":6,"y":6}],"links":[{"from":"R","to":"S","fromLabel":"Gi0/0","toLabel":"Fa0/1"},{"from":"W","to":"S","fromLabel":"Port 1","toLabel":"Fa0/2","label":"trunk; native 10"},{"from":"P","to":"S","toLabel":"Fa0/3"},{"from":"A","to":"S","fromLabel":"Gi0","toLabel":"Fa0/4"},{"from":"V","to":"S","toLabel":"Fa0/5"},{"from":"L","to":"A","style":"wireless","label":"WPA2-PSK/AES"}]}
```

Use copper straight-through for all five wired device-to-switch links. Packet Tracer calls WLC Port 1 `GigabitEthernet1` and LAP-PT's wired port `GigabitEthernet0`.

| Device | IPv4 address/mask | Gateway | Assignment |
|---|---|---|---|
| R1 Gi0/0 | `10.0.10.1/24` | None required in this isolated lab | Static |
| WLC1 management, Port 1 | `10.0.10.2/24` | `10.0.10.1` | Static, untagged (`0`) |
| ADMIN FastEthernet0 | `10.0.10.10/24` | `10.0.10.1` | Static |
| WEB1 FastEthernet0 | `10.0.10.20/24` | `10.0.10.1` | Static |
| AP1 and LT1 | `10.0.10.21–254/24` | `10.0.10.1` | DHCP |

There is no DNS server or Internet connection. Leave DNS unset and test the supplied IP addresses.

## Step 1: Cable, power and prepare the endpoints

Place all seven devices and connect the five wired links. Do not power AP1 yet. The 2960 supplies no PoE, so the AP stays off, with a red link, until you fit its power adapter in Step 4. Leave it off until then: in chapter 37's Packet Tracer run, an AP that was powered before the controller had its address took the controller's factory network as its own and never registered.

LT1 needs a wireless adapter. On its Physical tab, power the laptop off. Drag the copper Ethernet module (the long plate with the RJ-45 socket on the laptop's side) onto the module list, drag WPC300N from the list into the empty bay and power the laptop on again, as in chapter 36.

Use Desktop → IP Configuration on ADMIN and WEB1 to enter their static address, `255.255.255.0` mask and gateway. On WEB1 open Services → HTTP and check that HTTP is On, which is the default. This is a disposable local test page with no credentials.

:::expected
ADMIN and WEB1 show the static values from the table. LT1's Config tab lists a `Wireless0` interface in place of `FastEthernet0`. AP1 is cabled but not powered. Nothing has joined the WLAN yet.
:::

```state
{"status":"Cabled, endpoints ready","addressed":false,"focus":["P","V","L"],"chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"L","text":"Wireless NIC · not joined"}],"rows":[["ADMIN","10.0.10.10/24 · gw 10.0.10.1"],["WEB1","10.0.10.20/24 · gw 10.0.10.1"],["AP1","Cabled · no power until Step 4","dim"]]}
```

## Step 2: Configure the switch, router and DHCP pool

On the switch, put all five ports in access VLAN 10, then change only Fa0/2 into the trunk toward the controller. A controller connects by trunk because each WLAN can map to a different VLAN; this lab carries only native VLAN 10. `spanning-tree portfast trunk` (chapter 15) lets that trunk forward without the usual STP delay.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# name WLAN-LAB
SW1(config-vlan)# exit
SW1(config)# interface range fastethernet0/1 - 5
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# spanning-tree portfast
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface fastethernet0/2
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk native vlan 10
SW1(config-if)# switchport trunk allowed vlan 10
SW1(config-if)# spanning-tree portfast trunk
SW1(config-if)# end
SW1# show vlan brief
SW1# show interfaces trunk
```

Each `spanning-tree portfast` line prints a warning that the port should connect to a single host. That is expected here.

On the router, answer `no` if it offers the initial configuration dialog, then enter:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# ip dhcp excluded-address 10.0.10.1 10.0.10.20
R1(config)# ip dhcp pool WLAN-LAB
R1(dhcp-config)# network 10.0.10.0 255.255.255.0
R1(dhcp-config)# default-router 10.0.10.1
R1(dhcp-config)# end
R1# show ip interface brief
```

From ADMIN run `ping 10.0.10.1` and `ping 10.0.10.20` in Desktop → Command Prompt. Open `http://10.0.10.20` in ADMIN's browser.

:::expected
Fa0/1 and Fa0/3–5 are access members of VLAN 10. Fa0/2 is a trunk with native VLAN 10 and allowed VLAN 10; it appears operational once the controller link is up. R1 Gi0/0 becomes up/up. ADMIN reaches R1 and WEB1, and the test page loads. The first ping may lose a reply while ARP resolves. Fix any wired failure now, before the wireless steps.
:::

```state
{"status":"Wired baseline works","tone":"ok","addressed":false,"wake":["R"],"focus":["S","R"],"flows":[{"path":["P","S","R"],"back":true,"label":"ADMIN pings 10.0.10.1","tags":{"S":"Access VLAN 10 · out Fa0/1","R":"Gi0/0 up/up"}},{"path":["P","S","V"],"back":true,"label":"Ping and page from 10.0.10.20","tags":{"S":"Access VLAN 10 · out Fa0/5","V":"HTTP On · page loads"}}],"chips":[{"node":"S","text":"Fa0/2 trunk · native 10"},{"node":"R","text":"Pool WLAN-LAB"},{"node":"L","text":"Not connected yet"}],"rows":[["Access VLAN 10","Fa0/1 and Fa0/3–5"],["Fa0/2","Trunk · native 10 · allowed 10"],["DHCP pool","WLAN-LAB · .1–.20 excluded"],["ADMIN to R1 and WEB1","Replies · page loads","ok"]]}
```

## Step 3: Initialize controller management

WLC1's Config → Management page starts at the factory address `192.168.1.1`. Replace it with `10.0.10.2`, mask `255.255.255.0` and gateway `10.0.10.1`. Management stays untagged, which AireOS shows as VLAN `0`; the switch trunk places that untagged traffic in native VLAN 10.

From ADMIN's browser open `http://10.0.10.2`. A new controller serves its first-time setup wizard over HTTP, which is acceptable only in an isolated lab. (If your controller is already set up, go straight to `https://10.0.10.2`.) Each page takes about ten seconds to load. Create the administrator account, click Start and fill in the wizard's three pages. Leave every field the table does not name as it is:

| Wizard page and field | Value |
|---|---|
| Create admin username / password | `labadmin` / `Admin-Lab-2026!` |
| 1 Set Up Your Controller → System Name | `WLC1` |
| Management IP Address / Subnet Mask / Default Gateway | `10.0.10.2` / `255.255.255.0` / `10.0.10.1`; the wizard shows them empty, so type them again |
| Management VLAN ID | `0`, which means untagged |
| 2 Create Your Wireless Networks → Employee Network → Network Name | `SETUP-LAB` |
| Security / Passphrase | WPA2 Personal / `Setup-Lab-2026!` |
| VLAN / DHCP Server Address | Management VLAN / `10.0.10.1` |
| 3 Advanced Setting | No change |

The last page lists your entries under `Please confirm settings and apply`. Click Apply and accept the notice that the system will reboot. The page does not come back by itself: after about 20 seconds, type `https://10.0.10.2` in the URL field, click Login and sign in as `labadmin`. Keep this browser window open, because closing it ends the session. Open WLANs and note the IDs in use. The wizard's `SETUP-LAB` takes ID 1, so this lab uses ID 2.

:::expected
The controller accepts the `labadmin` login over HTTPS. WLANs lists `SETUP-LAB` as ID 1, Enabled, with security policies `[WPA2][Auth(PSK)]`.
:::

```state
{"status":"Controller management up","tone":"ok","focus":["W"],"flows":[{"path":["P","S","W"],"back":true,"label":"ADMIN browses to 10.0.10.2","tags":{"S":"Untagged out Fa0/2 · native 10","W":"Management · VLAN 0 = untagged"}}],"chips":[{"node":"W","text":"Port 1 · untagged (0)"},{"node":"L","text":"Not connected yet"}],"rows":[["Management","10.0.10.2/24 · gw 10.0.10.1"],["VLAN / port","Untagged (0) / Port 1"],["Admin account","Accepted","ok"],["WLAN IDs","Recorded · ID 2 reserved"]]}
```

## Step 4: Power AP1, then verify the join and the DHCP path

Now give AP1 power: on its Physical tab, drag the power adapter onto the socket beside the Ethernet port. AP1 must get its address by DHCP. Its Config → Settings page should show DHCP selected and, after a few seconds, default gateway `10.0.10.1`. Then look for the lease on R1:

```ios R1
R1# show ip dhcp binding
```

Note AP1's address and MAC. On the controller click Wireless, which opens Access Points → All APs, and look for AP1. The AP and controller share a subnet, so the AP finds the controller by local broadcast and needs no DHCP option 43 (chapter 37). In the run AP1 was listed within a minute; click Wireless again to refresh the list.

In Controller → Interfaces → management, set Primary DHCP Server to `10.0.10.1`, click Apply and accept the warning that WLANs are disabled for a moment. The field starts at `0.0.0.0`: the address you gave the wizard did not reach it. The controller forwards client DHCP requests to this address. Chapter 37 called this job DHCP relay; the controller's own name for it is DHCP proxy.

Controller → Internal DHCP Server → DHCP Scope lists a factory scope, `day0-dhcp-mgmt`, for `192.168.1.3` to `192.168.1.14`. Leave it alone. It belongs to the factory network, and in the run every lease in this lab came from R1.

:::expected
AP1 holds a lease in `10.0.10.21–254` (`10.0.10.21` in the run). The controller's AP list shows it with that address, model `PT-AIR-CAP1000I-A-K9` and Operational Status `REG`. The management interface points to DHCP server `10.0.10.1`. The lease alone does not prove the join; the AP list does.
:::

```state
{"status":"AP1 leased, join checked","tone":"ok","focus":["A","W"],"flows":[{"event":["A"],"wait":1.2,"tags":{"A":"Power adapter fitted"}},{"path":["A","S","R"],"back":true,"label":"DHCP lease for AP1","tags":{"R":"Lease in 10.0.10.21–254"}},{"path":["A","S","W"],"back":true,"label":"CAPWAP discovery and join","tags":{"A":"Same VLAN · no option 43","W":"All APs · REG"}}],"chips":[{"node":"W","text":"Primary DHCP 10.0.10.1"},{"node":"L","text":"Not connected yet"}],"rows":[["AP1 lease","In 10.0.10.21–254 · record it"],["AP1 join","All APs · REG","ok"],["Primary DHCP server","10.0.10.1"],["Lease alone","Not proof of a join","dim"]]}
```

## Step 5: Create the WLAN and configure security while disabled

Before you open the GUI, write down four decisions: the SSID, the client network, the cipher and the key-management method. Decide whether this Personal design needs a RADIUS server. Then open WLANs, leave the list at Create New and click Go. Enter profile name `CCNA-USERS` and SSID `CCNA-Lab`; the ID field already offers `2`. Click Apply, which opens the WLAN's edit page. Leave Status unticked while you edit, set the fields below and click Apply when the Security tab is complete.

| Page/field | Required setting |
|---|---|
| General → Interface/Interface Group(G) | `management` for this flat lab |
| General → Radio Policy | All; Packet Tracer shows it greyed out |
| General → Broadcast SSID | Enabled; already ticked and greyed out |
| Security → Layer 2 → Layer 2 Security | `WPA+WPA2` |
| WPA Policy / WPA2 Policy | Off / On |
| WPA2 Encryption: AES / TKIP | On / Off; the row appears when WPA2 Policy is ticked |
| Authentication Key Management: 802.1X / PSK | Off / On |
| PSK Format / key | ASCII / `StudyLab-2026!`; the fields appear below when PSK is ticked, so scroll down |
| Security → Layer 3 → Layer 3 Security | None; no WebAuth for this test |

The `WPA+WPA2` choice only opens these options; the checkboxes decide the result. The starting point differs between the simulator and real equipment. Packet Tracer 9.0.1 creates the WLAN with Layer 2 Security `None` and, once you choose `WPA+WPA2`, with every box unticked. A real AireOS controller creates it as WPA2 with AES and 802.1X already ticked, so there you must untick 802.1X as well as tick PSK.

:::expected
The WLAN is stored but still disabled. After Apply, the Security Policies line on the General tab changes from `None` to `[WPA2][Auth(PSK)]`. The WLAN maps to `management` only because this lab is one flat subnet. The design needs no RADIUS server.
:::

```state
{"status":"WLAN 2 built, disabled","focus":["W"],"chips":[{"node":"W","text":"WLAN 2 · disabled"},{"node":"L","text":"Not connected yet"}],"rows":[["WLAN","ID 2 · CCNA-USERS · SSID CCNA-Lab"],["Layer 2","WPA2 · AES · PSK (ASCII)"],["Off","WPA, TKIP, 802.1X, WebAuth"],["Interface","management · no RADIUS"]]}
```

## Step 6: Inspect policy, enable and save

Open the QoS tab. Quality of Service (QoS) reads `Silver (best effort)`, which suits ordinary data, and WMM Policy reads `Allowed`. Open the Advanced tab and write down four values: Enable Session Timeout, Client Exclusion, DHCP Addr. Assignment and P2P Blocking Action. You change nothing here, and Packet Tracer 9.0.1 would not let you: both tabs are greyed out, apart from the two FlexConnect boxes. The aim is to know where these policies live.

Return to General, tick Status Enabled and click Apply. Click < BACK to return to the list, open WLAN `1` (`SETUP-LAB`, which the wizard created), untick its Status and click Apply, so that LT1 cannot join it by mistake. Then click Save Configuration at the top right and confirm with OK.

:::expected
The WLAN list shows ID 1 `SETUP-LAB` Disabled and ID 2 `CCNA-USERS` Enabled, both with `[WPA2][Auth(PSK)]`. In Packet Tracer 9.0.1 the Advanced tab shows Enable Session Timeout unticked, Client Exclusion enabled with a timeout of `60` seconds, DHCP Addr. Assignment not required and P2P Blocking Action `Disabled`.

You can say what each one means. A session timeout makes a client authenticate again when the time is up; `1800` is 30 minutes. The exclusion time applies only to a client the controller has actually excluded. DHCP Required refuses a client that sets its own static address. P2P blocking stops clients of the WLAN from talking to each other.
:::

```state
{"status":"WLAN 2 enabled, saved","tone":"ok","focus":["W"],"flows":[{"event":["W"],"wait":1.2,"tags":{"W":"Enable · Apply · Save"}}],"chips":[{"node":"W","text":"WLAN 2 · disabled","until":0},{"node":"W","text":"WLAN 2 · enabled","tone":"ok","from":0},{"node":"L","text":"Not connected yet"}],"rows":[["QoS","Silver (best effort) · WMM Allowed"],["Advanced values","Recorded · not faults"],["WLAN 2","Enabled · WPA2/PSK/AES","ok"],["WLAN 1 · SETUP-LAB","Disabled"]]}
```

## Step 7: Join LT1 and prove actual data access

Before you connect, predict what each of these will prove: the laptop reporting that it is connected to the access point, a DHCP lease, and a loaded web page.

In Packet Tracer 9.0.1 the site survey under Desktop → PC Wireless → Connect stays empty with a controller-based AP, even after Refresh, so type the settings instead. On LT1 open Config → Wireless0. Set SSID to `CCNA-Lab`, choose WPA2-PSK under Authentication and enter `StudyLab-2026!` as the PSK Pass Phrase. Leave Encryption Type at AES and IP Configuration at DHCP. Within about 15 seconds the IPv4 Address field fills in and the workspace draws a striped link from LT1 to AP1. Desktop → PC Wireless → Link Information now reads `You have successfully connected to the access point`.

Run these in LT1's Command Prompt:

```text
ipconfig
ping 10.0.10.1
ping 10.0.10.20
```

Open `http://10.0.10.20` in LT1's browser. Then look for LT1 on the controller. A real controller lists each client and its state under Monitor → Clients. Packet Tracer 9.0.1 answers that link with `This feature is not supported in Packet Tracer`, so read Monitor → Summary instead: its Client Summary counts the current, excluded and disabled clients. Then run `show ip dhcp binding` on R1 and check that one binding carries LT1's IP address and the MAC address shown on its Wireless0 page.

:::expected
LT1 has an address in `10.0.10.21–254/24` (`10.0.10.23` in the run) with gateway `10.0.10.1`. The gateway and WEB1 reply and the page loads. Client Summary shows Current Clients `1`, and R1 holds two bindings, AP1's and LT1's. The connected message proved that the SSID and key were accepted. The lease proved that DHCP works through the controller. The page proved the data path.
:::

This ends the hands-on part of the core. Click Save Configuration on WLC1, run `copy running-config startup-config` on R1 and SW1 (type `enable` first if a prompt has dropped back to `>`, and accept the default filename), and save the project as `wlan-security-baseline.pkt`. The extension starts from this file. Step 8 completes the core on paper.

```state
{"status":"LT1 reaches WEB1","tone":"ok","focus":["L"],"flows":[{"event":["L"],"wait":1.2,"tags":{"L":"Wireless0: CCNA-Lab · WPA2-PSK"}},{"path":["L","A","S","W","S","R"],"back":true,"label":"DHCP lease for LT1","tags":{"A":"CAPWAP tunnel to WLC1","W":"Primary DHCP server 10.0.10.1","R":"Lease in 10.0.10.21–254"}},{"path":["L","A","S","W","S","V"],"back":true,"label":"Ping and page from WEB1","tags":{"A":"CAPWAP tunnel to WLC1","W":"WLAN 2 → management interface","V":"HTTP On · page loads"}}],"chips":[{"node":"L","text":"Not connected yet","until":0},{"node":"L","text":"CCNA-Lab · WPA2/AES","tone":"ok","from":0}],"rows":[["LT1","10.0.10.21–254/24 · gw 10.0.10.1","ok"],["Gateway and WEB1","Ping replies","ok"],["http://10.0.10.20","Page loads","ok"],["Not proven","Internet, DNS, RF","dim"]]}
```

## Step 8: Compare security generations and read client records

This step is on paper. Part A covers the security generations from the lesson, which the lab's WPA2-Personal WLAN cannot show. Part B gives you three client records of the kind a real controller shows. Packet Tracer has no client list, so the extension reads a client count instead.

**Part A.** For each case, name the generation or mode that fits, its cipher, how its keys are established and one thing it does or does not protect.

1. A café hotspot with no password. The owner wants each guest's traffic hidden from other guests on the same channel.
2. A warehouse scanner that supports only TKIP.
3. A new laptop joining a WPA3-Personal WLAN.
4. An attacker captured a WPA2-Personal four-way handshake last week and now runs a dictionary against it offline. Would the same attack work against WPA3-Personal?
5. A site whose policy requires the 192-bit security level for its staff WLAN.
6. A WPA2/WPA3 transition WLAN. An old phone joins with WPA2. Does the phone get PMF and forward secrecy?
7. An old printer that supports only WEP.

Then name the 802.1X role of LT1, AP1/WLC1 and a RADIUS server in an Enterprise design, and match each EAP method (LEAP, EAP-FAST, PEAP, EAP-TLS) to the credentials it uses.

**Part B.** A colleague copied these records from an AireOS controller for three laptops on WLAN 2 of this lab's design. For each record, name the last stage the client passed, the stage it is waiting at, and the first thing you would check. Then match each record to the baseline (Step 7), the wrong key (Step 9) or the missing pool (Step 12).

```output AireOS client records on WLAN 2 (abbreviated)
Client MAC Address           0060.2f11.0a01
Client State                 Associated
Wireless LAN ID              2
Policy Manager State         8021X_REQD
IP Address                   Unknown

Client MAC Address           0060.2f11.0a02
Client State                 Associated
Wireless LAN ID              2
Policy Manager State         DHCP_REQD
IP Address                   Unknown

Client MAC Address           0060.2f11.0a03
Client State                 Associated
Wireless LAN ID              2
Policy Manager State         RUN
IP Address                   10.0.10.23
```

:::solution Security generations and client records
**Part A**

| Case | Answer |
|---|---|
| 1 | OWE (Enhanced Open). AES-CCMP with a key exchange during association, so each client gets its own keys without a password. It encrypts but does not authenticate the AP. |
| 2 | WPA with TKIP (RC4 with per-frame keys and the Michael MIC), PSK or 802.1X then the four-way handshake. It is an obsolete stopgap; put the scanner on its own WLAN or replace it. |
| 3 | WPA3-Personal. SAE, then the four-way handshake; AES-CCMP or AES-GCMP. PMF is required and SAE gives forward secrecy. |
| 4 | It works against WPA2-Personal, because a PSK handshake can be guessed offline. It fails against WPA3-Personal, because every SAE guess needs a live exchange with the network. |
| 5 | WPA3-Enterprise in 192-bit mode. 802.1X/EAP with RADIUS, then the four-way handshake; GCMP-256. |
| 6 | No. The phone negotiated WPA2, so it gets WPA2 protection: PSK and AES-CCMP, PMF only if both sides enable it, and no forward secrecy. |
| 7 | WEP: RC4 with a static key and a CRC integrity check. It is broken and protects nothing; never select it. Replace the printer or connect it by cable. |

LT1 is the supplicant, AP1 with WLC1 is the authenticator and the RADIUS server is the authentication server. LEAP uses a username and password and is broken. EAP-FAST builds a tunnel from a PAC and needs no certificates. PEAP needs a server certificate only and a password inside the tunnel. EAP-TLS needs certificates on the server and on every client.

**Part B**

- `0060.2f11.0a01` passed association but not security. `8021X_REQD` on a PSK WLAN means the four-way handshake has not finished: check the client's passphrase and the WLAN's AKM setting. This is the wrong key in Step 9.
- `0060.2f11.0a02` passed security and is waiting for an address. Check the WLAN's interface, its Primary DHCP Server and R1's pool; changing the passphrase fixes nothing. This is the missing pool in Step 12.
- `0060.2f11.0a03` is admitted and has an address. `RUN` is not the end of the test: ping the gateway and load WEB1's page, as in Step 7. This is the baseline.

`Associated` appears in all three records, so it tells you nothing about security or addressing.
:::

```state
{"status":"Security and client states","rows":[["WPA3-Personal","SAE · PMF required · no offline guessing"],["OWE","Encrypts · does not authenticate"],["8021X_REQD","Handshake or 802.1X not finished","bad"],["DHCP_REQD","Security passed · no address","warn"],["RUN","Admitted · still test the path","ok"]]}
```

## Step 9: Extension: Save the baseline and introduce a wrong key

Open `wlan-security-baseline.pkt` from the core and save a working copy as `wlan-security-fault.pkt`. On LT1's Config → Wireless0 page, delete the final exclamation mark from the PSK Pass Phrase, so that it reads `StudyLab-2026`, and press Tab to leave the field. Do not change the controller key.

Before you change the key, predict which stage will fail and what will happen to LT1's address. Afterwards read three things: Desktop → PC Wireless → Link Information on LT1, `ipconfig` on LT1, and Client Summary on the controller (click Monitor again to refresh it). Match what you see to one of the records in Step 8. Then ping WEB1. Do not restore the key yet.

:::expected
The connection fails at the key exchange, because the four-way handshake cannot complete with a wrong passphrase. In the Packet Tracer 9.0.1 run, Link Information changed to `No association with access point`, the striped link disappeared, `ipconfig` showed `0.0.0.0` for Wireless0, all four pings to WEB1 timed out and Current Clients fell to `0`. A real controller would list this client for a while as the first record in Step 8, waiting at `8021X_REQD`.

The laptop lost its address, but that is a result of the failed join, not a DHCP fault: R1's pool is untouched.
:::

```state
{"status":"Wrong key on LT1","tone":"bad","focus":["L"],"flows":[{"event":["L"],"wait":1.2,"tags":{"L":"Pass phrase lacks final !"}},{"path":["L","A"],"label":"WEB1 test","stop":"L","stopText":"Wrong key · no association"}],"chips":[{"node":"L","text":"CCNA-Lab · WPA2/AES","tone":"ok","until":0},{"node":"L","text":"Wrong pass phrase","tone":"bad","from":0},{"node":"W","text":"Controller key unchanged"}],"rows":[["Saved","Baseline and fault .pkt"],["LT1","No association · 0.0.0.0","bad"],["Controller","Current Clients 0","bad"],["WEB1 test","Times out","bad"]]}
```

## Step 10: Extension: Restore the key and verify recovery

Type the exclamation mark back, so that the PSK Pass Phrase reads `StudyLab-2026!`, and press Tab. On the same page, check that IP Configuration is still on DHCP; in the run it showed Static at this point and had to be set back.

On a real controller, repeated failures can trigger the client exclusion policy you read in Step 6. You would then wait for the exclusion time to pass or remove the client from the excluded list. Packet Tracer 9.0.1 kept Excluded Clients at `0`.

Repeat the `ipconfig`, ping and WEB1 page checks.

:::expected
LT1 passes the same tests as in Step 7; in the run it took its old address, `10.0.10.23`, again. If it does not, compare the SSID and the pass phrase with the WLAN character by character, then run `ipconfig /renew`.
:::

```state
{"status":"Key restored","tone":"ok","focus":["L"],"flows":[{"event":["L"],"wait":1.2,"tags":{"L":"Pass phrase corrected"}},{"path":["L","A","S","W","S","R"],"back":true,"label":"LT1 pings 10.0.10.1"},{"path":["L","A","S","W","S","V"],"back":true,"label":"Ping and page from WEB1","tags":{"A":"CAPWAP tunnel to WLC1","W":"WLAN 2 → management interface","V":"Page loads"}}],"chips":[{"node":"L","text":"Wrong pass phrase","tone":"bad","until":0},{"node":"L","text":"CCNA-Lab · WPA2/AES","tone":"ok","from":0}],"rows":[["LT1 Wireless0","Key corrected · DHCP selected"],["Current IP","10.0.10.21–254/24","ok"],["Gateway and WEB1","Replies · page loads","ok"],["Excluded Clients","0 in Packet Tracer 9.0.1","dim"]]}
```

## Step 11: Extension: Remove the DHCP service after clearing the client's lease

This fault removes the DHCP server, so that a client with the correct key stops at the addressing stage instead. Keep AP1 and WLC1 running. AP1 uses the same DHCP server; its existing lease survives a short outage but not a reboot.

On LT1, release the lease:

```text
ipconfig /release
```

Run `ipconfig` and confirm that Wireless0 now shows `0.0.0.0`.

Then remove the pool on R1:

```ios R1
R1# configure terminal
R1(config)# no ip dhcp pool WLAN-LAB
R1(config)# end
R1# show ip dhcp pool
R1# show ip dhcp binding
```

:::expected
`show ip dhcp pool` prints nothing, and `show ip dhcp binding` is empty too: deleting the pool deletes its bindings, AP1's included. Nothing about the WLAN's security has changed, and AP1 is still joined, because it keeps using the address it already holds.
:::

```state
{"status":"DHCP pool removed","tone":"bad","focus":["L","R"],"flows":[{"event":["L"],"wait":1.2,"tags":{"L":"ipconfig /release"}},{"event":["R"],"tags":{"R":"no ip dhcp pool WLAN-LAB"}}],"chips":[{"node":"L","text":"Current lease","tone":"ok","until":0},{"node":"L","text":"No usable lease","tone":"warn","from":0},{"node":"R","text":"Pool WLAN-LAB","until":1},{"node":"R","text":"No WLAN-LAB pool","tone":"bad","from":1},{"node":"A","text":"Keeps its address"}],"rows":[["LT1 release","Confirmed before removal"],["R1","No pool · no bindings","bad"],["WLAN security","Not changed"],["AP1, WLC1","Powered · connected"]]}
```

## Step 12: Extension: Observe a fresh address request

Predict first: can a correct PSK make up for a missing DHCP server? Then request a new lease on LT1:

```text
ipconfig /renew
ipconfig
```

Switching Desktop → IP Configuration to Static and back to DHCP sends the same request. Before you decide which stage failed, read the same three things as in Step 9: Link Information on LT1, `ipconfig` on LT1 and Client Summary on the controller. Match what you see to one of the records in Step 8.

:::expected
LT1 gets no lease. In the Packet Tracer 9.0.1 run, `ipconfig /renew` answered `DHCP request failed.`, the message kept repeating and Wireless0 stayed at `0.0.0.0`. A real Windows client would give itself a `169.254.x.x` link-local address instead (chapter 30). WEB1 is unreachable.

The wireless connection itself still succeeds, because the key is correct. Link Information still reads `You have successfully connected to the access point`, the striped link is still drawn and Current Clients is still `1`. A real controller would list this client as the second record in Step 8, waiting at `DHCP_REQD`.

Compare this with Step 9. Both faults leave LT1 at `0.0.0.0`, so the address cannot tell them apart. The association can: it failed with the wrong key and it holds here. Name the last successful stage and the repair before you open the answer.
:::

:::solution DHCP worksheet
Security succeeded; address allocation did not. Restore the intended pool and request a fresh lease, then retest the known server. Replacing the correct PSK would not restore the absent DHCP service.
:::

```state
{"status":"No DHCP offer","tone":"bad","focus":["L","R"],"flows":[{"path":["L","A","S","W","S","R"],"label":"Fresh DHCP request, repeated","tags":{"A":"CAPWAP tunnel to WLC1","W":"Primary DHCP server 10.0.10.1"},"stop":"R","stopText":"No WLAN-LAB pool · no offer"}],"chips":[{"node":"L","text":"Associated · 0.0.0.0","tone":"bad"},{"node":"R","text":"No WLAN-LAB pool","tone":"bad"}],"rows":[["Association","Holds · Current Clients 1","ok"],["Fresh DHCP","Repeats · no offer","bad"],["LT1 address","0.0.0.0 · DHCP request failed","bad"],["Before concluding","Check controller and R1 pool state"]]}
```

## Step 13: Extension: Restore DHCP and retest

If you removed the pool, recreate it. The excluded range from Step 2 remains configured.

```ios R1
R1# configure terminal
R1(config)# ip dhcp pool WLAN-LAB
R1(dhcp-config)# network 10.0.10.0 255.255.255.0
R1(dhcp-config)# default-router 10.0.10.1
R1(dhcp-config)# end
R1# show ip dhcp pool WLAN-LAB
```

Run `ipconfig /renew` on LT1 and repeat the gateway and WEB1 tests. In the run LT1 had already taken a lease by itself, because it keeps asking. Then read R1's console and run `show ip dhcp binding`.

:::expected
LT1 receives a lease again and the page loads. In the run the new lease was `10.0.10.22`, and R1 logged `%DHCPD-4-PING_CONFLICT: DHCP address conflict: server pinged 10.0.10.21.` The new pool had no record of AP1's lease, so it was about to hand out `10.0.10.21`. R1 pings an address before it offers it, AP1 answered, and R1 moved on to the next address. The binding table now lists only LT1, while AP1 is still registered on the address it kept.

The two faults produced two different pictures: a wrong key stopped the client before it could associate, and a missing DHCP server stopped it after security had passed.
:::

```state
{"status":"DHCP restored","tone":"ok","focus":["R","L"],"flows":[{"event":["R"],"wait":1.2,"tags":{"R":"ip dhcp pool WLAN-LAB again"}},{"path":["L","A","S","W","S","R"],"back":true,"label":"Fresh DHCP lease","tags":{"R":"Lease in 10.0.10.21–254"}},{"path":["L","A","S","W","S","V"],"back":true,"label":"Ping and page from WEB1","tags":{"V":"Page loads"}}],"chips":[{"node":"R","text":"No WLAN-LAB pool","tone":"bad","until":0},{"node":"R","text":"Pool WLAN-LAB","tone":"ok","from":0},{"node":"L","text":"No lease","tone":"bad","until":2},{"node":"L","text":"Fresh lease","tone":"ok","from":2}],"rows":[["R1 pool","WLAN-LAB · exclusions kept","ok"],["LT1","Fresh lease · gw 10.0.10.1","ok"],["Gateway and WEB1","Replies · page loads","ok"],["R1 log","Ping conflict on AP1's 10.0.10.21","dim"]]}
```

## Step 14: Extension: Translate the configuration to a 9800 worksheet

This step is on paper, because Packet Tracer's controller is not a 9800. Using the 9800 objects from the lesson, sketch how the same WLAN would be built from this specification before you open the answer:

- WLAN profile `CCNA-USERS`, SSID `CCNA-Lab`, ID `2`, WPA2/AES/PSK.
- Enabled policy profile `PP-LAB`, client VLAN `10`, central switching.
- Policy tag `PT-LAB` mapping `CCNA-USERS` to `PP-LAB`.
- The intended AP assigned `PT-LAB`, with appropriate existing site/RF tags and an operational radio.

Name the GUI page for each object, and say what users would see if the AP kept a different policy tag.

:::solution
The pages are Configuration → Tags & Profiles → WLANs, then Policy, then Tags → Policy, and Configuration → Wireless → Access Points for the assignment. An AP advertises only the WLANs in its policy tag, so with a different tag `CCNA-Lab` never appears on that AP. Check the tag before you touch the client's passphrase.
:::

```state
{"status":"9800 worksheet","rows":[["WLAN profile","CCNA-USERS · CCNA-Lab · ID 2"],["Policy profile","PP-LAB · VLAN 10 · central"],["Policy tag","PT-LAB: CCNA-USERS → PP-LAB"],["AP","Assigned PT-LAB · paper only","dim"]]}
```

## Step 15: Extension: Save and document the recovered lab

Use Save Configuration on WLC1. Save the IOS devices separately:

```ios R1
R1# copy running-config startup-config
```

Accept the destination filename with Enter. On SW1:

```ios SW1
SW1# copy running-config startup-config
```

Press Enter there too; if either prompt has dropped back to `>`, type `enable` first. Then save `wlan-security-recovered.pkt`. In your notes, record the final SSID, security settings and interface, LT1's address, and what you saw during each fault and each recovery. In a real support record, leave out the administrator password and the PSK.

:::expected
The baseline file is untouched and the recovered project is saved separately. Your notes mark any step you completed as a worksheet instead of in the simulator.
:::

```state
{"status":"Recovered lab saved","tone":"ok","focus":["R","S","W"],"chips":[{"node":"R","text":"startup-config saved","tone":"ok"},{"node":"S","text":"startup-config saved","tone":"ok"},{"node":"W","text":"Configuration saved","tone":"ok"}],"rows":[["WLC1","Save Configuration","ok"],["R1 and SW1","copy running-config startup-config","ok"],["Project","wlan-security-recovered.pkt","ok"],["Controller reload","Not required","dim"]]}
```

## Troubleshooting

- **Controller page unavailable:** ping `10.0.10.2` from ADMIN. Then check the management address, that management is untagged (`0`) and that Fa0/2's native VLAN is 10. After the setup wizard, use `https://`, not `http://`.
- **AP absent from controller:** check AP1's power, its Ethernet link and its DHCP lease, then allow a minute or two for the join.
- **LT1 will not associate:** Packet Tracer's site survey stays empty with this AP, so an empty list is not a fault. Check that WLAN 2 is enabled, that AP1 is listed as `REG` and that LT1's SSID matches `CCNA-Lab` exactly, capitals included.
- **Security fails:** compare LT1's SSID, security type and key with the WLAN character by character, and confirm that PSK is ticked and 802.1X is not.
- **Security complete, fresh DHCP fails:** check the WLAN's interface, its Primary DHCP Server and R1's pool. An address LT1 still displays from earlier is not a new lease.
- **Address works but application fails:** test the service itself. WEB1's HTTP service must be On; DNS and Internet access are not part of this topology.

### Evidence to keep

Keep the WLAN's security settings, LT1's `ipconfig` output and page result at baseline and after each recovery, and your observation of each fault. The two faults should point you to different places: the passphrase for the first, the DHCP path for the second.

## Challenge

Save a separate copy. Add a second WLAN without disturbing `CCNA-Lab` or LT1. Use profile `CCNA-SECOND`, SSID `CCNA-Second`, unused ID `3`, WPA2-Personal with AES and the key `Maple-Lab-2026!`. It uses the same flat network and DHCP server as the first WLAN. This WLAN carries voice handsets. On a real controller you would set its QoS profile to Platinum. Packet Tracer 9.0.1 shows the QoS tab but will not change it, so write the setting in your plan and leave the tab alone.

Add a second Laptop-PT, LT2, and fit its wireless module as in Step 1. Before you edit anything, list the GUI fields you must set and predict why LT1's settings would not join the new WLAN. Create and enable the WLAN, connect LT2 through its Config → Wireless0 page and open WEB1 from both laptops. Then ping LT2 from LT1.

Then explain why a second SSID alone does not create an isolated guest network, and sketch the 9800 objects the second WLAN would need.

:::solution
Use WLANs → Create New with profile `CCNA-SECOND`, SSID `CCNA-Second` and the unused ID. Leave it disabled during edits. General maps to `management` for this flat exercise and uses a compatible radio policy. Security selects WPA2/AES, PSK enabled with ASCII `Maple-Lab-2026!`, 802.1X disabled, legacy WPA/TKIP disabled and no Layer 3 WebAuth. On a real controller's QoS tab choose Platinum (voice), the highest of the four profiles (Platinum, Gold, Silver, Bronze), so the controller and AP give its traffic the voice priority, and leave WMM at Allowed or Required. Packet Tracer 9.0.1 keeps the tab at Silver. Apply the Security tab, enable, and Save Configuration. Leave the original WLAN and its key alone.

On LT2's Wireless0 page enter SSID `CCNA-Second`, choose WPA2-PSK, enter the new key and leave DHCP selected. Both laptops should hold different leases in `10.0.10.21–254/24` with gateway `10.0.10.1` (`10.0.10.22` and `10.0.10.23` in the run), both should load `http://10.0.10.20`, and Client Summary should count two current clients. Retest LT1 after LT2 succeeds. LT1's settings name the old SSID and the old key, so it cannot join the new WLAN unchanged.

Both WLANs map to the same interface, so their clients share one subnet and can reach each other: in the run LT1 on `CCNA-Lab` pinged LT2 on `CCNA-Second` and got four replies. An SSID is only a name. Isolation needs a separate interface and VLAN for the guest WLAN, plus routing or ACL rules for what guests may reach.

On a 9800, create WLAN profile `CCNA-SECOND` with the new SSID and security, map it to an enabled policy profile for VLAN 10, and add that mapping to the AP's policy tag next to the original WLAN's entry.
:::
