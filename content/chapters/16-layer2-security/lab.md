---
title: Verify an access-port security policy
environment: packet-tracer
devices: ["1 × 2960-24TT switch (SW1)", "1 × 2911 router (R1)", "2 × PC-PT (PC-A, PC-B)", "1 × Printer-PT (PRINTER)", "1 × Server-PT (ROGUE, Step 6 only)"]
minutes: 60
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks. **Steps 1–8 are the core and take about 60 minutes in Packet Tracer:** port security with all three violation modes and a recovery, DHCP snooping that blocks a rogue server, a trust fault to repair, and Dynamic ARP Inspection (DAI), on one 2960. **Steps 9–11 are optional extensions.** Step 9 (about 10 minutes) permits the static printer through DAI and builds the file the Challenge uses. Steps 10–11 (about 20 minutes) cover storm control and IPv6 RA guard. Packet Tracer accepts neither the two-threshold storm-control command nor RA guard, and RA guard also needs a packet capture, so both are read-and-answer exercises.

For each control you watch it block something, read the evidence on the switch, and repair the result. Keep everything on an isolated lab network.

Steps 1–9 and the Challenge were run in Packet Tracer 9.0.1, and the output quoted for them is what its 2960, 2911 and PCs print. One difference matters: Packet Tracer accepts the DAI commands in Steps 8–9 and shows their state, but it does not enforce them, so the printer's ARP is never dropped there. Those steps describe what a real switch does and tell you what to check in Packet Tracer instead. The Simulation-mode trace suggested in Step 7 is the one part of the run steps that was not run. The DHCP server commands on R1 are supplied and explained briefly; Chapter 24 teaches them in full.

## Topology

| Connection | SW1 port | Endpoint addressing |
|---|---|---|
| R1 Gi0/0 | Gi0/1 | `10.1.10.1/24`, gateway and DHCP server |
| PC-A FastEthernet0 | Fa0/1 | DHCP |
| PC-B FastEthernet0 | Fa0/2 | DHCP |
| PRINTER FastEthernet0 | Fa0/3 | `10.1.10.20/24`, gateway `10.1.10.1` |
| ROGUE FastEthernet0, Step 6 only | Fa0/6 | `10.1.10.250/24`, runs its own DHCP pool |

Use copper straight-through cables. All the switch ports you use are access ports in VLAN 10. R1 excludes `.1` through `.49`, keeping the static printer outside the allocation range. Record your actual leases and MAC addresses.

```diagram
{"type":"topology","title":"One controlled server path","caption":"Only Gi0/1 receives legitimate DHCP server replies on SW1.","nodes":[{"id":"R1","kind":"router","label":"R1","sub":"10.1.10.1/24","x":6,"y":0.5},{"id":"SW1","kind":"switch","label":"SW1","sub":"VLAN 10","x":6,"y":3,"highlight":true},{"id":"A","kind":"pc","label":"PC-A","sub":"DHCP","x":2,"y":5.5},{"id":"B","kind":"pc","label":"PC-B","sub":"DHCP","x":6,"y":5.5},{"id":"P","kind":"printer","label":"PRINTER","sub":"10.1.10.20/24","x":10,"y":5.5},{"id":"G","kind":"server","label":"ROGUE","sub":"Step 6 only","x":10,"y":1}],"links":[{"from":"R1","to":"SW1","fromLabel":"Gi0/0","toLabel":"Gi0/1","accent":true},{"from":"A","to":"SW1","toLabel":"Fa0/1"},{"from":"B","to":"SW1","toLabel":"Fa0/2"},{"from":"P","to":"SW1","toLabel":"Fa0/3"},{"from":"G","to":"SW1","toLabel":"Fa0/6","style":"dashed"}]}
```

## Step 1: Build a working LAN

Set the printer's address and gateway in its Config tab. R1 is the DHCP server for this LAN; no relay is involved. `ip dhcp excluded-address` keeps .1 through .49 out of the pool, `network` names the pool's client subnet, and `default-router` hands clients their gateway.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.1.10.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# ip dhcp excluded-address 10.1.10.1 10.1.10.49
R1(config)# ip dhcp pool USERS
R1(dhcp-config)# network 10.1.10.0 255.255.255.0
R1(dhcp-config)# default-router 10.1.10.1
R1(dhcp-config)# end
```

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# vlan 10
SW1(config-vlan)# name USERS
SW1(config-vlan)# exit
SW1(config)# interface range fastethernet0/1 - 3
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 10
SW1(config-if-range)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# end
SW1# show vlan brief
```

On each PC select Desktop → IP Configuration → DHCP. Run `ipconfig /all` and record the PC's address and MAC, then ping `10.1.10.1` and `10.1.10.20`. Repeat a first ping that times out while ARP resolves. Record the printer's MAC from its Config tab; you need it in Step 9.

:::expected
The four switch ports are in VLAN 10: `show vlan brief` lists `10 USERS active` with Fa0/1, Fa0/2, Fa0/3 and Gig0/1. Each PC has its own address from `10.1.10.50` upward and gateway `10.1.10.1`; the first two leases are `.50` and `.51`. Both reach the gateway, which replies with `TTL=255`, and the printer, which replies with `TTL=128`. Get this baseline working before you continue.
:::

```state
{"status":"Working LAN","tone":"ok","led":true,"focus":["R1","SW1"],"chips":[{"node":"R1","text":"DHCP pool USERS"}],"flows":[{"path":["A","SW1","R1"],"back":true,"label":"PC-A requests a DHCP lease","backTags":{"R1":"Lease from outside .1–.49"}},{"path":["B","SW1","P"],"back":true,"label":"PC-B pings 10.1.10.20"}],"rows":[["SW1 ports","Fa0/1–3 and Gi0/1 · VLAN 10"],["PC leases","Unique · gateway 10.1.10.1","ok"],["Gateway and printer","Both PCs reach them","ok"]]}
```

## Step 2: Secure PC-A's port with a sticky MAC

Predict which MAC will fill the single secure entry and whether it will be in startup-config. With only PC-A on Fa0/1, enable port security with sticky learning, then ping the gateway from PC-A so the switch sees a frame from it.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport port-security
SW1(config-if)# switchport port-security mac-address sticky
SW1(config-if)# end
SW1# show port-security interface fastethernet0/1
SW1# show running-config
```

Find the Fa0/1 block in the running configuration and compare its sticky address with PC-A's MAC.

:::expected
Fa0/1 is `Secure-up` with maximum 1 and violation mode shutdown, the defaults. Once PC-A has sent a frame, `Total MAC Addresses` and `Sticky MAC Addresses` both read 1 and `Last Source Address:Vlan` shows PC-A's MAC followed by `:10`. If they read 0 and the last source is `0000.0000.0000:0`, PC-A has not sent anything since you enabled the feature: ping the gateway and run the command again.

PC-A's MAC appears as a third line under FastEthernet0/1 in the running configuration, `switchport port-security mac-address sticky` followed by the address. `show running-config | begin 0/1` jumps straight to that block. The address is not in startup-config until you save; on a switch that has never been saved, `show startup-config` answers `startup-config is not present`.
:::

```state
{"status":"PC-A's MAC is sticky","tone":"ok","focus":["SW1","A"],"flows":[{"event":["SW1"],"wait":1.2,"tags":{"SW1":"Fa0/1 learns PC-A's MAC as sticky"}}],"roles":[{"node":"SW1","peer":"A","text":"secure-up","tone":"ok"}],"rows":[["Fa0/1","Secure-up · maximum 1","ok"],["Violation mode","Shutdown"],["Sticky entry","PC-A's MAC · running-config"]]}
```

## Step 3: Trigger a violation and recover the port

Disconnect PC-A from Fa0/1 and PC-B from Fa0/2, then connect PC-B to Fa0/1. Ping the gateway from PC-B, then run:

```ios SW1
SW1# show port-security interface fastethernet0/1
SW1# show interfaces status
```

Now remove the cause first: put PC-B back on Fa0/2 and PC-A on Fa0/1. Then reset the port:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# shutdown
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show port-security interface fastethernet0/1
```

Ping the gateway from PC-A.

:::expected
PC-B's first frame on Fa0/1 err-disables the port: status `Secure-shutdown`, violation count 1, and `err-disabled` in `show interfaces status`. In Packet Tracer this happens as soon as the link comes up, before you ping, because the PC sends a frame of its own. SW1's console prints `%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/1, putting Fa0/1 in err-disable state.` and `%PORT_SECURITY-2-PSECURE_VIOLATION: Security violation occurred, caused by MAC address` followed by PC-B's MAC and `on port FastEthernet0/1.` Both ends of the cable turn red, PC-B's ping prints `Request timed out.` four times, and `Last Source Address:Vlan` names PC-B's MAC.

After the reset with PC-A back in place, Fa0/1 returns to `Secure-up` and PC-A reaches the gateway. Give the port about 30 seconds first: it is an ordinary access port, so it listens and learns before it forwards, and a ping sent straight away loses its first replies. In Packet Tracer the reset also returns the violation count to 0, so read the count and the console message before you clear the port. The last source address keeps PC-B's MAC until PC-A sends a frame. Resetting the port with PC-B still attached would shut it down again at PC-B's next frame.
:::

```state
{"status":"Violation, then PC-A restored","tone":"ok","focus":["SW1","A","B"],"flows":[{"path":["B","SW1"],"label":"PC-B's frame on Fa0/1","stop":"SW1","stopText":"Not the sticky MAC · err-disabled"},{"event":["SW1"],"wait":1.2,"tags":{"SW1":"Cause removed · shutdown, no shutdown"}},{"path":["A","SW1","R1"],"back":true,"label":"PC-A pings the gateway"}],"roles":[{"node":"SW1","peer":"A","text":"err-disabled","tone":"bad","until":1},{"node":"SW1","peer":"A","text":"secure-up","tone":"ok","from":1}],"rows":[["Violation","Secure-shutdown · count 1","bad"],["Recovery","Remove cause, then reset port","ok"],["Fa0/1 now","Secure-up · PC-A works","ok"]]}
```

## Step 4: Compare restrict and protect

Shutdown is the default response, but it takes PC-A down with the intruder. Try the two softer modes with the same intruder. Before each run, use the chapter's violation table to predict the port status, whether the violation count rises, and whether SW1 logs a message.

Set Fa0/1 to restrict, then disconnect PC-A from Fa0/1 and connect PC-B to Fa0/1 in its place. From PC-B, ping the gateway, then read the port.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport port-security violation restrict
SW1(config-if)# end
SW1# show port-security interface fastethernet0/1
SW1# show interfaces status
```

Write down the violation count. Leave PC-B on Fa0/1, switch the mode to protect, ping the gateway from PC-B again, and read the count once more.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport port-security violation protect
SW1(config-if)# end
SW1# show port-security interface fastethernet0/1
```

Now restore the lab's design: put PC-B back on Fa0/2 and PC-A on Fa0/1, return Fa0/1 to the default mode, and ping the gateway from PC-A.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/1
SW1(config-if)# switchport port-security violation shutdown
SW1(config-if)# end
SW1# show port-security interface fastethernet0/1
```

:::expected
In restrict mode the port stays up. `show port-security interface` reads `Port Status : Secure-up` and `Violation Mode : Restrict`, and `show interfaces status` lists Fa0/1 as connected, not err-disabled. PC-B's ping prints `Request timed out.` four times, because every frame from its MAC is dropped. That includes its DHCP requests, so `ipconfig` on PC-B shows `0.0.0.0`. The `Security Violation Count` rises with each dropped frame, and SW1 logs a `%PORT_SECURITY-2-PSECURE_VIOLATION` message naming PC-B's MAC for each one. In the Packet Tracer run the count read 7 after the cable move and one ping, with seven console lines; your count can differ. The sticky entry for PC-A is untouched.

In protect mode PC-B's ping still fails and the port still reads `Secure-up`, but the violation count stops rising (it stayed at 7 in the run) and SW1 logs nothing. That is why protect is rarely the right choice: an intruder leaves no evidence.

After the restore, Fa0/1 reads `Violation Mode : Shutdown` and `Secure-up`, and PC-A reaches the gateway once the port forwards again and PC-A has its lease back, about 30 seconds. In Packet Tracer the violation count reads 0 again after the cable move. Changing the mode changed only the response; the maximum and the sticky address stayed as they were.
:::

```state
{"status":"Restrict and protect compared","tone":"ok","focus":["SW1","B"],"flows":[{"path":["B","SW1"],"label":"PC-B on Fa0/1 · restrict","stop":"SW1","stopText":"Dropped · counted · logged"},{"path":["B","SW1"],"label":"PC-B on Fa0/1 · protect","stop":"SW1","stopText":"Dropped silently"},{"path":["A","SW1","R1"],"back":true,"label":"PC-A back on Fa0/1 · shutdown mode"}],"roles":[{"node":"SW1","peer":"A","text":"secure-up","tone":"ok"}],"rows":[["Restrict","Secure-up · count rises · syslog","warn"],["Protect","Secure-up · no count · no log","warn"],["Fa0/1 now","Shutdown mode · PC-A works","ok"]]}
```

## Step 5: Enable DHCP snooping and learn fresh bindings

Trace R1's Offer and ACK back to a client and note the port where they enter SW1. That port needs DHCP snooping trust; the client ports stay untrusted. Nothing here uses Option 82, and R1 would reject requests that carry it, so turn its insertion off. The rate limit of 15 DHCP packets per second on the PC ports is this lab's choice; there is no limit by default.

```ios SW1
SW1# configure terminal
SW1(config)# ip dhcp snooping
SW1(config)# ip dhcp snooping vlan 10
SW1(config)# no ip dhcp snooping information option
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# ip dhcp snooping trust
SW1(config-if)# exit
SW1(config)# interface range fastethernet0/1 - 2
SW1(config-if-range)# ip dhcp snooping limit rate 15
SW1(config-if-range)# end
SW1# show ip dhcp snooping
```

The PCs leased their addresses before snooping was on, so SW1 has no bindings yet. On each PC switch IP Configuration to Static and back to DHCP. Then compare `show ip dhcp snooping binding` on SW1 with `show ip dhcp binding` on R1.

:::expected
VLAN 10 is listed as snooped and Gi0/1 as trusted. `show ip dhcp snooping` reads `Switch DHCP snooping is enabled`, `DHCP snooping is configured on following VLANs:` with `10` under it, and `Insertion of option 82 is disabled`. Its interface table lists FastEthernet0/1 and FastEthernet0/2 as `no` with rate `15`, and GigabitEthernet0/1 as `yes` and `unlimited`.

Before the PCs renew, the binding table is empty and ends `Total number of bindings: 0`. After the renewal each PC has a binding with its own IP, MAC, VLAN 10 and access port, a lease of 86400 seconds and type `dhcp-snooping`. The table writes the MAC in pairs, such as `00:00:0C:51:7A:DE`, where `ipconfig /all` groups the same address in fours. The static printer has none. R1's table lists every lease it handed out; SW1's lists only the exchanges it watched.
:::

```state
{"status":"Bindings learned","tone":"ok","focus":["SW1"],"flows":[{"path":["A","SW1","R1"],"back":true,"label":"PC-A renews its lease","tags":{"SW1":"Untrusted Fa0/1 · rate limit 15"},"backTags":{"SW1":"Trusted Gi0/1 · binds PC-A, Fa0/1"}},{"path":["B","SW1","R1"],"back":true,"label":"PC-B renews its lease","backTags":{"SW1":"Trusted Gi0/1 · binds PC-B, Fa0/2"}}],"roles":[{"node":"SW1","peer":"R1","text":"DHCP trusted","tone":"ok"}],"rows":[["Snooping","VLAN 10 · Option 82 insertion off"],["Trusted","Gi0/1 only","ok"],["Bindings","PC-A Fa0/1 · PC-B Fa0/2","ok"],["Printer","No binding: static address","dim"]]}
```

## Step 6: Plug in a rogue DHCP server

This is the attack snooping exists to stop. Add a Server-PT named ROGUE and cable its FastEthernet0 to SW1 Fa0/6. In its Desktop → IP Configuration set `10.1.10.250`, mask `255.255.255.0`, gateway `10.1.10.1`. In its Services tab open DHCP, turn the service On, and set serverPool to Default Gateway `10.1.10.254`, Start IP Address `10.1.10.200` and Subnet Mask `255.255.255.0`, then click Save. A client that took this lease would send its off-LAN traffic to `10.1.10.254`.

Put the new switch port in VLAN 10:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/6
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# end
SW1# show ip dhcp snooping
```

Predict which server's Offer PC-B will accept, and why. Then renew PC-B's lease three times and read the result each time: select Static and then DHCP in IP Configuration and run `ipconfig`, or type `ipconfig /release` and then `ipconfig /renew` in its Command Prompt, which prints the new address and gateway. Finally compare the two servers' records: `show ip dhcp binding` on R1 and the DHCP pool on ROGUE.

:::expected
`show ip dhcp snooping` lists only Gi0/1 as trusted; Fa0/6 is untrusted by default and needs no configuration to be protected. Every renewal gives PC-B an address in R1's range, `10.1.10.50` upward, with gateway `10.1.10.1`. It never receives gateway `.254`. In the Packet Tracer run all three renewals returned gateway `10.1.10.1`. With snooping switched off for comparison, the same renewals returned gateway `10.1.10.254` and addresses such as `10.1.10.203`, so ROGUE does answer, and snooping is what keeps its Offer from PC-B. PC-B's Discover is a client message, so it is allowed in on untrusted Fa0/2. Cisco documents that SW1 forwards it only out trusted ports, so ROGUE may never hear it; if ROGUE does answer, its Offer enters SW1 on untrusted Fa0/6, so SW1 drops it. The only Offer PC-B hears comes from R1 through trusted Gi0/1.

R1's `show ip dhcp binding` lists PC-B's MAC beside the address PC-B holds, which confirms R1 issued the lease. Notice that nothing in the PC's output reveals the rogue. Snooping protects the clients; you still have to find and remove the device. Do that now: turn ROGUE's DHCP service Off, then delete ROGUE and its cable, so the rest of the lab has the original four endpoints.
:::

```state
{"status":"Rogue offers dropped","tone":"ok","focus":["SW1","G","B"],"flows":[{"path":["B","SW1","R1"],"back":true,"label":"PC-B renews its lease","backTags":{"SW1":"R1's Offer · trusted Gi0/1"}},{"path":["G","SW1"],"tone":"reply","label":"ROGUE's Offer","stop":"SW1","stopText":"Untrusted Fa0/6 · dropped"}],"roles":[{"node":"SW1","peer":"R1","text":"DHCP trusted","tone":"ok"},{"node":"SW1","peer":"G","text":"untrusted"}],"rows":[["PC-B lease","From R1 · gateway 10.1.10.1","ok"],["ROGUE Offer","Dropped at Fa0/6","ok"],["Config needed on Fa0/6","None · untrusted is the default"],["Afterwards","ROGUE removed","dim"]]}
```

## Step 7: Diagnose and repair a missing trust

This is the lab's injected fault. Remove the trust from the server port:

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# no ip dhcp snooping trust
SW1(config-if)# end
```

Request a fresh lease on PC-B (Static, then DHCP). In Simulation mode, filter on DHCP and follow R1's Offer to see where it stops. Run `show ip dhcp snooping`, then restore the trust:

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# ip dhcp snooping trust
SW1(config-if)# end
```

Renew PC-B's lease again and ping the gateway. Run `show ip dhcp snooping binding` once more and save SW1 with `copy running-config startup-config`.

:::expected
Without trust, PC-B gets no lease. In Packet Tracer 9.0.1 the IP Configuration window reads `Requesting IP Address...` and then `DHCP request failed.`, the address field stays empty, and `ipconfig` shows `0.0.0.0`. A real Windows PC gives itself a `169.254.x.x` address instead; either one means no lease. R1 still answers: its Offer reaches SW1 and is dropped at untrusted Gi0/1. `show ip dhcp snooping` still lists GigabitEthernet0/1, but with `no` in the Trusted column.

With trust restored, the window reads `DHCP request successful.`, PC-B gets a lease and a new binding on Fa0/2, and the binding table again holds one row for each PC. The save answers `Building configuration...` and `[OK]`. Trusting every port would also bring the lease back, but it would let any port act as a DHCP server.
:::

```state
{"status":"Reply path restored","tone":"ok","focus":["SW1","B"],"flows":[{"path":["R1","SW1"],"tone":"reply","label":"R1's Offer","stop":"SW1","stopText":"Dropped · Gi0/1 untrusted"},{"event":["SW1"],"wait":1.2,"tags":{"SW1":"Gi0/1 DHCP-trusted again"}},{"path":["B","SW1","R1"],"back":true,"label":"PC-B renews its lease","backTags":{"SW1":"Binds PC-B, Fa0/2"}}],"roles":[{"node":"SW1","peer":"R1","text":"DHCP untrusted","tone":"bad","until":1},{"node":"SW1","peer":"R1","text":"DHCP trusted","tone":"ok","from":1}],"rows":[["Fault","Gi0/1 not trusted","bad"],["Symptom","No lease · 0.0.0.0 in Packet Tracer"],["Repair","Trust Gi0/1 only","ok"]]}
```

## Step 8: Turn on DAI and observe the static printer

Four devices send ARP on this LAN: two DHCP clients, the router and the printer. Predict which have a snooping binding and how DAI will treat the others. Trust ARP on the router port with its own command, then inspect VLAN 10.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# ip arp inspection trust
SW1(config-if)# exit
SW1(config)# ip arp inspection vlan 10
SW1(config)# end
SW1# show ip arp inspection interfaces
SW1# show ip arp inspection statistics vlan 10
```

Ping the gateway from both PCs. On PC-B run `arp -d` to clear its ARP cache, so the next test uses a fresh ARP exchange, then ping the printer and read the statistics again.

:::expected
On a real switch, both PCs reach the gateway: their ARP matches their bindings, and R1's ARP enters on trusted Gi0/1. The ping to the printer fails and the dropped count rises, because the printer's ARP reply enters untrusted Fa0/3 and matches no binding. Nothing is attacking the network; a static host needs an explicit permit.

Packet Tracer 9.0.1 accepts every command in this step and reports the state, but it does not enforce the inspection, so do not treat what follows as your mistake. `show ip arp inspection interfaces` lists each port with a trust state, rate `15` and burst interval `1`: Gig0/1 reads `Trusted` and every other port `Untrusted`. It pauses at `--More--`; press the space bar. `show ip arp inspection vlan 10` reads `Enabled` under Configuration and `Active` under Operation.

The traffic tells a different story. After `arp -d`, PC-B's ping to the printer still gets four replies, `arp -a` on PC-B lists the printer's MAC again, and every counter in `show ip arp inspection statistics vlan 10` stays at 0, Forwarded included. A PC given a static address, which has no binding either, gets through the same way. In Packet Tracer, check this step by the two `show` commands above and learn the drop from the first paragraph: on real equipment the printer stays unreachable until Step 9.
:::

This is the end of the core. Save SW1 with `copy running-config startup-config`. Steps 9–11 are optional.

```state
{"status":"Printer ARP rejected","tone":"bad","focus":["SW1","P"],"flows":[{"path":["A","SW1","R1"],"back":true,"label":"PC-A pings the gateway","tags":{"SW1":"PC-A's ARP matches its binding"}},{"path":["B","SW1","P"],"label":"PC-B's fresh ARP for 10.1.10.20"},{"path":["P","SW1"],"tone":"reply","label":"Printer's ARP reply","stop":"SW1","stopText":"No binding · ARP dropped"}],"roles":[{"node":"SW1","peer":"R1","text":"DHCP · DAI trusted","tone":"ok"},{"node":"SW1","peer":"P","text":"DAI untrusted"}],"rows":[["DHCP clients","Valid ARP passes","ok"],["Printer 10.1.10.20","No binding · ARP dropped","bad"],["Packet Tracer","Accepts the commands · drops nothing","dim"],["Cause","Static host · not an attack","dim"]]}
```

## Step 9: Extension: Permit the printer, verify and save

Packet Tracer does not accept `arp access-list` or `ip arp inspection filter`; it refuses both with `% Invalid input detected at '^' marker.` So in this lab you permit the printer by trusting ARP on its port:

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/3
SW1(config-if)# ip arp inspection trust
SW1(config-if)# end
SW1# show ip arp inspection interfaces
SW1# show ip arp inspection vlan 10
SW1# copy running-config startup-config
```

On real IOS you would keep Fa0/3 untrusted and permit one exact IP-and-MAC pair with an ARP ACL: `arp access-list STATIC-HOSTS`, then `permit ip host 10.1.10.20 mac host` followed by the printer MAC you recorded in Step 1, then `ip arp inspection filter STATIC-HOSTS vlan 10` in global configuration. Trusting Fa0/3 is looser: it passes every ARP message arriving on the printer's port, whatever addresses it claims.

Clear PC-B's ARP cache, ping the printer and repeat both gateway pings. Save R1 too, and save the project as `16-l2-security.pkt`.

:::expected
The printer answers and both PCs still reach the gateway. Fa0/3 is listed as trusted, while the PCs' ARP on untrusted Fa0/1 and Fa0/2 is still checked against their bindings. In Packet Tracer the printer answered before this step as well, so the ping proves nothing there. Your evidence is `show ip arp inspection interfaces`, which now lists Fa0/3 and Gig0/1 as `Trusted`, and the `ip arp inspection trust` line under FastEthernet0/3 in the running configuration. Both saves answer `[OK]`. With the real-IOS ARP ACL and no `static` keyword on the filter, ARP that the ACL does not match likewise falls through to the bindings. The save keeps PC-A's sticky entry but not the snooping bindings, which SW1 relearns as clients renew.
:::

```state
{"status":"Printer port trusted","tone":"ok","focus":["SW1","P"],"chips":[{"node":"SW1","text":"Fa0/3 ip arp inspection trust"}],"flows":[{"path":["B","SW1","P"],"label":"PC-B's fresh ARP for 10.1.10.20"},{"path":["P","SW1","B"],"tone":"reply","label":"Printer's ARP reply","tags":{"SW1":"Fa0/3 DAI-trusted · ARP passes"}},{"path":["A","SW1","R1"],"back":true,"label":"PC-A pings the gateway","tags":{"SW1":"Untrusted Fa0/1 → binding check"}}],"roles":[{"node":"SW1","peer":"R1","text":"DHCP · DAI trusted","tone":"ok"},{"node":"SW1","peer":"P","text":"DAI trusted","tone":"ok"}],"rows":[["Fa0/3","DAI-trusted · printer ARP passes","ok"],["PC ports","Still checked against bindings"],["Real IOS","ARP ACL for the exact pair instead"],["Saved","Sticky MAC kept · bindings relearned","ok"]]}
```

## Step 10: Extension: Read storm-control thresholds

Packet Tracer cannot run this step: it accepts only a single threshold, such as `storm-control broadcast level 1.00`, and rejects the rising-and-falling pair below that real Catalyst IOS accepts. Read this configuration and output from a real switch port that runs at 100 Mb/s:

```ios SW1
SW1(config)# interface fastethernet0/2
SW1(config-if)# storm-control broadcast level 1.00 0.50
```

```output
SW1# show storm-control fastethernet0/2 broadcast
Interface  Filter State   Upper        Lower        Current
---------  -------------  -----------  -----------  ----------
Fa0/2      Forwarding       1.00%        0.50%        0.00%
```

1. What is 1% in Mb/s on this port?
2. Broadcasts rise to 3.2%, then fall to 0.7%, then to 0.3%. At each value, is the port dropping broadcasts?
3. While broadcasts are dropped, does PC-B's unicast traffic still flow?

:::expected
1. 1 Mb/s.
2. Dropping at 3.2%, still dropping at 0.7% because that is above the 0.50% falling threshold, forwarding again at 0.3%.
3. Yes. Without `storm-control action shutdown`, only the broadcast class is dropped and the port stays up.
:::

```state
{"status":"Storm control read on paper","tone":"dim","rows":[["Upper threshold","1.00% · 1 Mb/s at 100 Mb/s"],["Lower threshold","0.50% · forwarding resumes below it"],["3.2% · 0.7% · 0.3%","Drop · drop · forward"],["Unicast","Still flows · port stays up","ok"]]}
```

## Step 11: Extension: Read an RA guard test

Packet Tracer cannot run RA guard: it rejects `ipv6 nd raguard policy` on every switch model, so read this test as a worked example. A Catalyst 9300, SW-H, connects the legitimate router R1 (`fe80::1`) on Gi1/0/24, a test router R2 (`fe80::2`) on Gi1/0/4 and a test PC on Gi1/0/1, all in VLAN 10. Its RA guard configuration:

```ios SW-H
SW-H(config)# ipv6 nd raguard policy ENDPOINTS
SW-H(config-nd-raguard)# device-role host
SW-H(config-nd-raguard)# exit
SW-H(config)# ipv6 nd raguard policy ROUTERS
SW-H(config-nd-raguard)# device-role router
SW-H(config-nd-raguard)# exit
SW-H(config)# interface range gigabitethernet1/0/1, gigabitethernet1/0/4
SW-H(config-if-range)# ipv6 nd raguard attach-policy ENDPOINTS
SW-H(config-if-range)# exit
SW-H(config)# interface gigabitethernet1/0/24
SW-H(config-if)# ipv6 nd raguard attach-policy ROUTERS
```

```output
SW-H# show ipv6 nd raguard policy ENDPOINTS
Policy ENDPOINTS configuration:
  device-role host
Policy ENDPOINTS is applied on the following targets:
Target               Type  Policy               Feature        Target range
Gi1/0/1              PORT  ENDPOINTS            RA guard       vlan all
Gi1/0/4              PORT  ENDPOINTS            RA guard       vlan all
```

The tester captured Router Advertisements (Wireshark filter `icmpv6.type == 134`) on the PC twice, with R2 sending throughout:

| Capture | Gi1/0/4 policy | RAs from `fe80::1` | RAs from `fe80::2` |
|---|---|---|---|
| 1 | None (policy removed) | Yes | Yes |
| 2 | ENDPOINTS | Yes | None |

After capture 2, `ipconfig` on the PC still shows an address in `2001:db8:16:99::/64`, R2's prefix.

1. Which port may send RAs into VLAN 10, and why?
2. Why run capture 1 before trusting capture 2?
3. What would IPv6 hosts lose if Gi1/0/24 had the ENDPOINTS policy by mistake?
4. Does the address from R2's prefix after capture 2 mean RA guard failed?

:::expected
1. Only Gi1/0/24, because only its policy has `device-role router`. Host-role ports drop RAs and Redirects.
2. A blocked RA and a router that never sent one look the same. Capture 1 proves R2 was sending and the path worked, so the absence in capture 2 is caused by the policy.
3. Router discovery: they would stop hearing R1's RAs, so no default router or SLAAC prefix, while IPv4 keeps working.
4. No. RA guard drops new RAs; it does not erase state the PC learned in capture 1. The address and default router remain until their lifetimes expire.
:::

```state
{"status":"RA guard read on paper","tone":"dim","rows":[["Router role","Gi1/0/24 only · RAs allowed","ok"],["Host role","Gi1/0/1 and Gi1/0/4 · RAs dropped"],["Capture 1","Proves R2 was sending"],["Old SLAAC address","Stays until its lifetime ends","warn"]]}
```

## Troubleshooting

| Symptom | Check |
|---|---|
| Fa0/1 violates again as soon as it is reset | PC-A must be the device on Fa0/1 and the sticky entry must be its MAC; resetting the port cannot fix a mismatch |
| PC-B on Fa0/1 shuts the port in Step 4 | The violation mode in `show port-security interface fastethernet0/1`; set restrict or protect before you connect PC-B |
| A PC gets a `.200` lease or gateway `10.1.10.254` | Snooping is off for VLAN 10, or Fa0/6 is trusted; only Gi0/1 may carry `ip dhcp snooping trust` |
| No fresh lease | Trust on Gi0/1, `no ip dhcp snooping information option`, then R1's interface and pool |
| DAI blocks a DHCP client | The client's binding: IP, MAC, VLAN and port must all match; renew a lease that predates snooping |
| The printer answers although DAI is on and Fa0/3 is untrusted | Expected in Packet Tracer 9.0.1, which does not enforce DAI: every counter in `show ip arp inspection statistics vlan 10` stays at 0. On a real switch, look for an ARP ACL or a trust line you did not intend |
| PC shows `DHCP request failed.` or `0.0.0.0` | The same checks as the row above for no fresh lease; Packet Tracer shows `0.0.0.0` where a real PC shows `169.254.x.x` |
| Printer still blocked | `ip arp inspection trust` on Fa0/3 (on real IOS: the MAC in the ARP ACL and the VLAN on the `filter` command), and whether the test used a fresh ARP exchange |
| PCs lose ARP after an ARP ACL is applied (real IOS) | A `static` keyword on the `filter` command, which stops the fallback to bindings |
| All traffic on a port stops while DAI is on | `show interfaces status`: an ARP rate-limit shutdown err-disables the port, unlike a single dropped ARP message |

## Challenge

Use a copy of `16-l2-security.pkt`. Add a second Printer-PT, PRINTER-2, to SW1 Fa0/4 using straight-through copper. Set `10.1.10.30/24` and gateway `10.1.10.1`; that address is already inside R1's excluded range. Record its actual MAC.

Before opening the answer, write the Packet Tracer commands that let PRINTER-2 use ARP while both DHCP clients are still validated by their snooping bindings. Keep the original printer working and leave every PC port untrusted for DAI. Then write the line you would add on real IOS to the `STATIC-HOSTS` ARP ACL from Step 9 instead, without the `static` keyword. Explain why the DHCP exclusion alone is not enough.

Test with fresh ARP exchanges: both printers from PC-B, and the gateway from both PCs.

Then answer one question on paper: a new switch SW2 connects its uplink Gi0/1 to SW1 Fa0/5 and serves only DHCP clients. Both switches snoop VLAN 10 with Option 82 insertion off. Which port on each switch needs DHCP snooping trust?

:::solution
Configure the new access port and trust ARP on it, as you did for Fa0/3.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/4
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# ip arp inspection trust
SW1(config-if)# end
SW1# show ip arp inspection interfaces
```

The PCs' ports stay untrusted, so their ARP is still checked against the DHCP bindings. As Step 8 showed, Packet Tracer does not drop ARP, so successful pings do not prove your answer there. Check it against `show ip arp inspection interfaces`, which must list Fa0/3, Fa0/4 and Gig0/1 as `Trusted` and Fa0/1 and Fa0/2 as `Untrusted`, and against `show vlan brief`, which must list Fa0/4 in VLAN 10. On real IOS you would leave Fa0/4 untrusted and add one exact pair to the existing ACL: under `arp access-list STATIC-HOSTS`, enter `permit ip host 10.1.10.30 mac host` followed by PRINTER-2's MAC; the filter already applies to VLAN 10, and without `static` the PCs' ARP still falls through to the bindings. The DHCP exclusion only stops R1 leasing `.30`; it does not authorize the printer's ARP.

For SW2: trust SW1 Gi0/1, where R1's replies enter SW1, and SW2 Gi0/1, where they enter SW2. SW1 Fa0/5 receives only client messages from SW2, so it stays untrusted even though it connects to a switch.
:::
