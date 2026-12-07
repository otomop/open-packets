---
id: dhcp
number: 24
title: DHCP
subtitle: Obtain, renew, and troubleshoot IPv4 leases across local and routed networks.
part: services
domain: infra
minutes: { lesson: 110, lab: 45 }
summary: Explain DHCPv4 messages and lease state, configure IOS clients and a server, relay requests to a remote subnet, and isolate failures using client, relay, and server evidence.
objectives:
  v1: ["4.3", "4.6"]
  v2: ["1.7"]
prereqs: [inter-vlan-routing, static-routing-ipv4]
sectionIds:
  "What DHCP provides": why-a-host-cannot-address-itself
  "Understand the initial exchange": the-four-messages-dora
  "Follow renewal and lease expiry": leases-renewal-and-the-other-messages
  "Configure an IOS DHCP server": the-ios-dhcp-server
  "Configure an IOS DHCP client": the-ios-dhcp-client
  "Relay requests to another subnet": relay-crossing-the-router-with-ip-helper-address
sources:
  - { title: "Cisco IOS XE 17: DHCP server", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_config-dhcp-server-xe.html" }
  - { title: "Cisco IOS 15M&T: DHCP relay agent", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_dhcp/configuration/15-mt/dhcp-15-mt-book/config-dhcp-relay-agent.html" }
  - { title: "Cisco IOS 15M&T: DHCP client", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_dhcp/configuration/15-mt/dhcp-15-mt-book/config-dhcp-client.html" }
  - { title: "Cisco IP addressing command reference: DHCP client distance", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-i1.html" }
  - { title: "RFC 2131: Dynamic Host Configuration Protocol", url: "https://www.rfc-editor.org/rfc/rfc2131.html" }
  - { title: "RFC 2132: DHCP options", url: "https://www.rfc-editor.org/rfc/rfc2132.html" }
  - { title: "RFC 3927: IPv4 link-local addressing", url: "https://www.rfc-editor.org/rfc/rfc3927.html" }
---

Every IPv4 host needs four settings before it can do anything useful: an address, a mask, a default gateway and a DNS server. In the labs so far you typed them in by hand. That works for three PCs. It does not work for three hundred laptops that come and go, and one mistyped address creates a duplicate that breaks someone else's connection. DHCP hands out these settings automatically and takes the addresses back when hosts leave.

DHCP runs on the network you already know how to build. The client must be in the right VLAN, the gateway it is given must exist (Chapter 11), and when the server is on another subnet, a router must relay the request and the server needs a route back (Chapter 18). By the end of this chapter you will be able to follow the four-message exchange, configure a Cisco router as a DHCP server, a client and a relay, and work out which of the three is at fault when a host gets no address.

## What DHCP provides

:::facts
- **DHCPv4** uses UDP: servers listen on **67**, clients on **68**. Ordinary relay-to-server messages use **67 → 67**.
- The initial selecting exchange is **Discover, Offer, Request, Acknowledge**, often abbreviated **DORA**.
- The initial Discover and selecting Request are broadcasts from **0.0.0.0** to **255.255.255.255**. This is not the addressing of every later Request.
- Offer/ACK delivery depends on client state, the broadcast flag, and whether a relay is involved.
- Unless the server supplies different valid values, **T1 = 50%** and **T2 = 87.5%** of the lease duration.
- Configure `ip helper-address` on the Layer 3 interface receiving the clients' broadcasts.
:::

**Dynamic Host Configuration Protocol** (DHCP) is a client/server protocol. The client asks for its configuration and the server supplies it. Three terms describe the server's side:

- A **pool** is the set of addresses the server may hand out for one subnet, together with the settings that go with them.
- A **lease** is permission for one client to use one address for a limited time.
- A **binding** is the server's record of a lease: which address went to which client, and when it expires.

The settings travel as numbered **options**. Option **1** is the subnet mask, **3** the default router, **6** the DNS servers, **15** the domain name and **51** the lease time. Each option can be wrong on its own, and the symptom tells you which one. A client with the right address but the wrong gateway reaches its own subnet and nothing beyond it. A client with the right gateway but the wrong DNS server can reach `10.10.20.53` by address but cannot open a site by name.

Routers, servers and printers usually keep fixed addresses so that other devices can always find them. Exclude those addresses on the server, or it will offer one of them to a client and create a duplicate.

This chapter covers DHCP for IPv4; IPv6 assigns addresses differently, as Chapter 19 described.

## Understand the initial exchange

A new client needs to talk to a server, but it has no address and does not know where the server is. It solves both problems with a broadcast. The full exchange takes four messages, remembered as **DORA**.

1. **Discover.** The client broadcasts a DHCPDISCOVER. The source IP is `0.0.0.0` because it has no address yet. The destination is `255.255.255.255`, the destination MAC is `ffff.ffff.ffff`, and the UDP ports are 68 to 67.
2. **Offer.** A server with a free address replies with a DHCPOFFER. The offered address is in the **yiaddr** ("your IP address") field, and the options carry the mask, gateway, DNS server and lease time. An offer is only a proposal. If several servers answer, the client picks one.
3. **Request.** The client broadcasts a DHCPREQUEST naming the server it chose (option **54**) and the address it wants (option **50**). It is a broadcast so that every server that made an offer hears the decision. The servers that were not chosen return their offered addresses to their pools.
4. **Acknowledge.** The chosen server sends a DHCPACK. The lease now exists and the client starts using the address.

| Initial message | Sender | Important observation |
|---|---|---|
| Discover | Client | Local broadcast seeking service |
| Offer | Server | Proposed address and parameters; delivery may be broadcast or unicast |
| Selecting Request | Client | Broadcast identifies the selected server and address |
| ACK | Server | Confirms the lease; delivery follows state and message fields |

Put real addresses on the four messages. Suppose, for this example only, that R1 itself is the DHCP server for `10.10.10.0/24` at `10.10.10.1`, PC-A's MAC address is `0011.2233.4455`, and PC-A sets the broadcast flag. PC-A will receive `10.10.10.50`.

| Message | Source MAC → destination MAC | Source IP → destination IP | UDP | Key contents |
|---|---|---|---|---|
| Discover | `0011.2233.4455` → `ffff.ffff.ffff` | `0.0.0.0` → `255.255.255.255` | 68 → 67 | chaddr `0011.2233.4455` |
| Offer | R1's MAC → `ffff.ffff.ffff` | `10.10.10.1` → `255.255.255.255` | 67 → 68 | yiaddr `10.10.10.50`; options 1, 3, 6, 51, 54 |
| Request | `0011.2233.4455` → `ffff.ffff.ffff` | `0.0.0.0` → `255.255.255.255` | 68 → 67 | option 50 `10.10.10.50`, option 54 `10.10.10.1` |
| ACK | R1's MAC → `ffff.ffff.ffff` | `10.10.10.1` → `255.255.255.255` | 67 → 68 | yiaddr `10.10.10.50`, lease time and options |

Three patterns are worth memorizing. The client always sends from port 68 to port 67 and the server answers from 67 to 68. Until the ACK arrives, the client's source IP is `0.0.0.0`. The server is identified in two places: the source IP of its Offer and option 54, the **server identifier**, which the client copies into its Request. Without the broadcast flag, the Offer and ACK go instead to PC-A's MAC and to `10.10.10.50`; the ports and contents stay the same.

Before it uses the address, the client checks that no other device has it, normally with an ARP request for its own new address. If a device answers, the client sends a DHCPDECLINE and starts again.

Whether the Offer and ACK are broadcast or unicast depends on the client. A client that cannot receive unicast frames before it has an address sets the **broadcast flag** in its Discover, and the server broadcasts its replies. Otherwise the server can unicast them to the client's MAC address and the offered IP address. When a relay is involved, the server sends its replies to the relay.

```diagram
{"type":"sequence","title":"Initial allocation on one LAN","caption":"This example assumes a client requesting broadcast replies; other permitted reply delivery is explained in the text.","actors":["New client","DHCP server"],"steps":[{"from":0,"to":1,"label":"Discover","note":"0.0.0.0 → 255.255.255.255; UDP 68 → 67","accent":true},{"from":1,"to":0,"label":"Offer","note":"Proposed address; broadcast in this example"},{"from":0,"to":1,"label":"Selecting Request","note":"Broadcast; requested address and selected server","accent":true},{"from":1,"to":0,"label":"ACK","note":"Accepted lease and configuration options"}]}
```

:::trap Identify which DHCPREQUEST you are reading
The Request in the initial exchange is a broadcast from `0.0.0.0`, sent before the client uses the offered address. A renewal Request is a unicast from the address the client already holds. The message name alone does not tell you its source, destination or purpose.
:::

**Try it.** A new PC joins a LAN that has two DHCP servers. (a) Name the four messages of the exchange in order, and say who sends each. (b) Give the Discover's source IP, destination IP, destination MAC and UDP ports. (c) Both servers send an Offer. How does each server learn which one the client chose? (d) Which option carries the chosen server, and which the address the client asks for? (e) In which field of the Offer is the proposed address? (f) Before it uses the address, the client sends an ARP request for it and a device answers. What does the client do?

:::solution
(a) Discover from the client, Offer from a server, Request from the client, Acknowledge from the server.

(b) Source `0.0.0.0`, destination `255.255.255.255`, destination MAC `ffff.ffff.ffff`, UDP source port 68 and destination port 67.

(c) The Request is a broadcast, so both servers hear it. The server that was not chosen returns its offered address to its pool.

(d) Option 54, the server identifier, carries the chosen server. Option 50 carries the requested address.

(e) In yiaddr, "your IP address". The mask, gateway, DNS server and lease time travel as options.

(f) It sends a DHCPDECLINE to the server and starts again with a Discover.
:::

## Follow renewal and lease expiry

A lease runs out, so a client that stays connected has to extend it. It does not repeat DORA. Two timers control what it does.

At **T1**, 50% of the lease by default, the client **renews**. It sends a DHCPREQUEST by unicast to the server that gave it the lease, with its current address in the **ciaddr** ("client IP address") field. The server answers with an ACK and the lease starts again. The client keeps using its address throughout.

If no ACK has arrived by **T2**, 87.5% of the lease, the client **rebinds**. It now broadcasts the DHCPREQUEST so that any DHCP server can answer. If the lease expires with still no answer, the client must stop using the address and start again with a Discover.

Take an eight-hour lease. T1 is at four hours and T2 at seven. The client asks its own server by unicast from hour four, asks any server by broadcast from hour seven, and gives up the address at hour eight. A server can send different timers in options **58** and **59**. If a question states them, use them.

A second example, with the IOS default lease of one day. T1 is 24 × 0.5 = 12 hours. T2 is 24 × 0.875 = 21 hours. A PC that leased its address at 08:00 on Monday renews by unicast at 20:00, rebinds by broadcast from 05:00 on Tuesday if its server has not answered, and loses the address at 08:00 on Tuesday. The hours count from the moment of the last ACK, so every successful renewal restarts all three clocks.

**Try it.** A pool has `lease 0 2 0`. When do T1 and T2 fall, and what does the client send at each?

:::solution
The lease is two hours, so T1 falls at one hour and T2 at 2 × 0.875 = 1.75 hours, one hour and 45 minutes. At T1 the client sends a unicast DHCPREQUEST, from its own address with ciaddr filled in, to the server that leased the address. At T2 it broadcasts the DHCPREQUEST to any server. At two hours, with no ACK, it stops using the address and starts over with a Discover.
:::

| Message outside initial DORA | Purpose |
|---|---|
| DHCPNAK, server to client | Reject an address/configuration the server can determine is invalid |
| DHCPDECLINE, client to server | Report that the proposed address appears to be in use |
| DHCPRELEASE, client to server | Give up an allocation early |
| DHCPINFORM, client to server | Request other parameters when the client already has an address |

Renewal explains a confusing symptom. Suppose someone removes the relay configuration from a router. Clients that already hold leases keep working, and they can even renew, because a renewal is an ordinary routed unicast. Only a new client, which has to broadcast, fails. When some hosts work and others do not, ask which ones are new.

A Windows client that completes no exchange assigns itself an address in `169.254.0.0/16`. This is Automatic Private IP Addressing (APIPA), an IPv4 link-local address. It comes with no gateway and is never routed. A `169.254.x.x` address tells you the host asked for DHCP and got no lease. It does not tell you why.

The host picks the APIPA address itself, at random from `169.254.1.0` to `169.254.254.255`, checks with ARP that no neighbor uses it, and keeps sending Discovers in the background; Windows retries every five minutes. Two APIPA hosts on the same switch can ping each other, because both are in `169.254.0.0/16`, which explains a puzzling result: local tests succeed and nothing off the subnet works. Once a server answers, the host replaces the APIPA address with its lease. In `ipconfig /all` the address appears as an "Autoconfiguration IPv4 Address" with no default gateway, which is the quickest way to recognize it.

## Configure an IOS DHCP server

A Cisco router can be the DHCP server for a small site. You tell it which addresses to hold back, then describe each subnet in a pool. This example serves `10.10.10.0/24`:

```ios R2
R2# configure terminal
R2(config)# service dhcp
R2(config)# ip dhcp excluded-address 10.10.10.1 10.10.10.49
R2(config)# ip dhcp pool USERS
R2(dhcp-config)# network 10.10.10.0 255.255.255.0
R2(dhcp-config)# default-router 10.10.10.1
R2(dhcp-config)# dns-server 10.10.20.53
R2(dhcp-config)# domain-name dhcp.example
R2(dhcp-config)# lease 0 8 0
R2(dhcp-config)# end
R2# show ip dhcp pool
R2# show ip dhcp binding
```

- `service dhcp` turns on the server and relay functions. It is on by default, so it matters mainly in its negated form: `no service dhcp` stops both.
- `ip dhcp excluded-address` is a global command, not a pool command. Here it holds back `.1` through `.49` for routers, servers and printers. That leaves `.50` through `.254`, which is **205 addresses**.
- `ip dhcp pool USERS` creates the pool. The name is only a label.
- `network` sets the subnet the pool serves. The server does not have to be attached to that subnet, and in this chapter it is not.
- `default-router` is the gateway the clients will use, R1's `10.10.10.1`. It is not the DHCP server's own address.
- `dns-server` tells clients where to send DNS queries. It does not make that device a DNS server.
- `lease 0 8 0` sets the lease to 0 days, 8 hours and 0 minutes. Without it, IOS uses **one day**.

Counting what a pool can hand out is a procedure: start with the host addresses in the `network`, subtract every excluded address inside it, and what is left is the dynamic range. Exclusions can be entered in any order and as many lines as you need.

**Example 1.** The pool above serves `10.10.10.0/24`, which has 254 host addresses, `.1` to `.254`. One exclusion removes `.1` to `.49`, which is 49 addresses (49 − 1 + 1). The server can offer 254 − 49 = **205** addresses, `.50` to `.254`.

**Example 2.** Keep the first exclusion and add `ip dhcp excluded-address 10.10.10.200 10.10.10.254` for printers at the top of the range. That second range holds 254 − 200 + 1 = 55 addresses. The pool now offers 254 − 49 − 55 = **150** addresses, `.50` to `.199`. The usual slip is to forget the + 1: a range from `.200` to `.254` includes both ends.

**Try it.** A pool serves `10.10.30.0/26` with `ip dhcp excluded-address 10.10.30.1 10.10.30.9`. How many addresses can it offer, and which is the first?

:::solution
A /26 has 64 addresses, 62 of them hosts: `.1` to `.62`. The exclusion removes nine, `.1` to `.9`, which leaves 53 addresses from `.10` to `.62`. The server's first offer is normally `.10`, unless a returning client asks for its old address.
:::

`show ip dhcp pool` confirms the count from the server's side:

```output R2# show ip dhcp pool
Pool USERS :
 Utilization mark (high/low)    : 100 / 0
 Subnet size (first/next)       : 0 / 0
 Total addresses                : 254                       ← every host address in the network, exclusions included
 Leased addresses               : 1                         ← current bindings from this pool
 Pending event                  : none
 1 subnet is currently in the pool :
 Current index        IP address range                    Leased addresses
 10.10.10.51          10.10.10.1       - 10.10.10.254      1   ← next address the server will try
```

`Total addresses` counts the whole subnet; the server does not subtract exclusions here, so compare `Leased addresses` with your own count of the dynamic range. `Current index` is the next candidate address, which tells you where in the range the server has reached. A pool whose leased count equals your dynamic range is exhausted, even though `Total addresses` looks large.

The server chooses a pool by where the request came from. A client on a directly attached subnet gets the pool for that interface's subnet. A relayed client gets the pool that matches the relay's address, as the relay section explains. A returning client is normally offered the address it held before, so addresses are not always handed out in order.

Before it offers an address, the IOS server pings it. If a device replies, the server records a **conflict**, withholds that address and offers another. `show ip dhcp conflict` lists the withheld addresses. Find the device that is using the address before you clear the entry, or the duplicate returns.

```output R2# show ip dhcp conflict
IP address        Detection method   Detection time          VRF
10.10.10.60       Ping               Sep 20 2026 08:05 AM           ← a device answered the server's ping for .60
```

`Ping` means the server found the conflict with its own check before offering; the other value, `Gratuitous ARP`, means it was detected through ARP instead. Typical cause: someone gave a printer `10.10.10.60` by hand without excluding it. Exclude the address, or move the printer into the excluded range, then remove the entry with `clear ip dhcp conflict 10.10.10.60`, or `clear ip dhcp conflict *` for all of them.

An exclusion is not a reservation. It stops the server from offering an address, but it does not give that address to any particular device.

## Configure an IOS DHCP client

A router interface can be a DHCP client as well. You will see this most often on the interface that faces an internet provider, where the provider assigns the address.

```ios R3
R3# configure terminal
R3(config)# interface gigabitethernet0/0
R3(config-if)# ip address dhcp
R3(config-if)# no shutdown
R3(config-if)# end
R3# show ip interface brief
R3# show ip route
R3# show dhcp lease
```

`show ip interface brief` lists the learned address with `DHCP` in the Method column. `show dhcp lease` shows the lease time, the server and the options received; Packet Tracer does not always support it.

In the lab, R3 Gi0/0 sits on the client subnet beside PC-A, so its request goes through the same relay and comes back from the same pool:

```output R3# show ip interface brief — excerpt
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.10.10.51     YES DHCP   up                    up      ← address learned, not typed
```

`Method DHCP` is the proof that the address was leased; a typed address shows `manual`, or `NVRAM` after a reload. While the interface is still waiting for an offer, the address column reads `unassigned`.

A PC is a client by default on most operating systems. In Packet Tracer, select DHCP under Desktop → IP Configuration; on Windows, set the adapter to "Obtain an IP address automatically". `ipconfig /all` then lists the address, mask, gateway and DNS server, plus the DHCP server's address and the times the lease was obtained and expires, which lets you check T1 and T2 against the clock.

If the server sends a default-router option, IOS installs a default route to that gateway with administrative distance **254**. The distance is high on purpose: any default route you configure yourself, or learn from a routing protocol, is preferred over it.

In the server's binding table, a PC's client ID is normally `01` followed by its MAC address. A Cisco router's client ID is longer.

## Relay requests to another subnet

A DHCP server on every subnet does not scale, so most networks keep one central server. That creates a problem: the Discover is a broadcast, and routers do not forward broadcasts. The answer is a **DHCP relay agent**, a router that hears the broadcast on the client subnet and forwards it to the server as a unicast.

In this design R1 Gi0/0 is `10.10.10.1/24` and faces the clients. R1 Gi0/1 is `10.10.20.1/24`, and the server R2 is `10.10.20.2/24`.

```ios R1
R1# configure terminal
R1(config)# service dhcp
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip helper-address 10.10.20.2
R1(config-if)# end
R1# show ip interface gigabitethernet0/0
```

Follow a Discover through the relay:

1. The client's broadcast arrives on R1 Gi0/0, the interface that has the helper address.
2. R1 writes that interface's address, `10.10.10.1`, into the **giaddr** ("gateway IP address") field and sends the message as a unicast to `10.10.20.2`.
3. R2 reads giaddr, sees that the client is in `10.10.10.0/24` and picks the pool for that subnet. It sends the Offer to `10.10.10.1` on UDP port 67.
4. R1 receives the Offer and delivers it to the client on Gi0/0.

The Request and ACK take the same path.

Now the same Discover and Offer with every address and port, hop by hop. PC-A sets the broadcast flag, as in the earlier table.

| Hop | Packet | Source IP → destination IP | UDP | giaddr |
|---|---|---|---|---|
| 1. PC-A → R1 Gi0/0 | Discover, broadcast | `0.0.0.0` → `255.255.255.255` | 68 → 67 | `0.0.0.0` |
| 2. R1 → R2 | Discover, relayed unicast | R1 → `10.10.20.2` | 67 → 67 | `10.10.10.1` |
| 3. R2 → R1 | Offer, unicast | `10.10.20.2` → `10.10.10.1` | 67 → 67 | `10.10.10.1` |
| 4. R1 Gi0/0 → PC-A | Offer, broadcast on the client subnet | `10.10.10.1` → `255.255.255.255` | 67 → 68 | `10.10.10.1` |

Read the table for what changes at R1. On the way in, R1 turns a broadcast into a routed unicast and stamps giaddr; the packet then crosses the network like any other unicast, so every router on the path just routes it. On the way back, R2's Offer is addressed to giaddr, which is why R2 needs a route to `10.10.10.0/24`. R1 recognizes a reply to a relayed request and turns it back into a frame on the client subnet, sent from port 67 to the client's port 68. Both legs between R1 and R2 use port 67 at each end, because port 67 is where servers and relay agents both listen. The client never learns that a relay was involved; it sees an ordinary Offer from its own subnet.

```diagram
{"type":"sequence","title":"A Discover and Offer through the relay","caption":"R1 relays the broadcast as a unicast; R2 answers to giaddr.","actors":["Client","R1 relay","R2 server"],"steps":[{"from":0,"to":1,"label":"Discover","note":"Broadcast, arrives on Gi0/0","accent":true},{"from":1,"to":2,"label":"Discover, relayed","note":"Unicast to 10.10.20.2; giaddr 10.10.10.1","accent":true},{"from":2,"to":1,"label":"Offer","note":"Unicast to giaddr 10.10.10.1; pool 10.10.10.0/24"},{"from":1,"to":0,"label":"Offer","note":"Delivered on the client subnet"}]}
```

:::trap The two common relay faults
The helper address belongs on the interface that **receives** the client broadcasts. On the server-facing interface it does nothing, because no client broadcast arrives there. And the server replies to giaddr, `10.10.10.1`, so it needs a route to the client subnet. Being able to reach R1's other interface, `10.10.20.1`, is not enough.
:::

On a Layer 3 switch the client-facing interface is the SVI of the client VLAN, so the helper address goes there. By default the command forwards broadcasts to eight UDP ports, among them DHCP (67 and 68), TFTP (69) and DNS (53).

Chapter 16's DHCP snooping can add **option 82**, relay-agent information that identifies where a request entered the network. It is separate from giaddr. An IOS server rejects a request that carries option 82 while giaddr is still zero unless it is configured to trust it. This chapter's lab uses no snooping, so option 82 does not appear.

**Try it.** Clients in `10.10.10.0/24` sit behind R1 Gi0/0, `10.10.10.1`. The server is R2 at `10.10.20.2`. (a) Write the relay command and say which interface takes it. (b) What does R1 write into giaddr, and what does R2 use it for? (c) Which UDP ports does the relayed Discover use between R1 and R2? (d) R2 can ping `10.10.20.1` and has no route to `10.10.10.0/24`. What do the clients see? (e) The clients move to VLAN 10 on a Layer 3 switch. Where does the helper address go? (f) Does `ip helper-address` forward DHCP only?

:::solution
(a) `ip helper-address 10.10.20.2` on R1 Gi0/0, the interface that receives the clients' broadcasts. On the server-facing interface it would do nothing.

(b) `10.10.10.1`, the address of the interface where the broadcast arrived. R2 uses it to pick the pool for `10.10.10.0/24` and as the destination of its reply.

(c) 67 to 67. Only the client's own messages come from port 68.

(d) No lease. R2 receives the Discovers and sends Offers to `10.10.10.1`, and they cannot be delivered. A new Windows client ends on a `169.254.x.x` address.

(e) On `interface vlan 10`, the SVI of the client VLAN.

(f) No. By default it forwards broadcasts to eight UDP ports, among them TFTP (69) and DNS (53).
:::

## Verify and troubleshoot

Work from the client toward the server, one stage at a time.

1. **Client.** Is the link up and the port in the right VLAN? Is the host set to use DHCP? Which address, mask, gateway and DNS server does it have? On Windows, `ipconfig /all` shows them, and `ipconfig /release` followed by `ipconfig /renew` starts a new exchange.
2. **Relay.** Is the helper address on the client-facing interface, and does it point at the server? `show ip interface gigabitethernet0/0` includes the line `Helper address is 10.10.20.2`.
3. **Server.** Is there a pool for the client's subnet? Are any addresses free? Does the server have a route back to the relay?

`show ip dhcp binding` lists the leases the server has given:

```output R2# show ip dhcp binding
IP address       Client-ID/              Lease expiration        Type
                 Hardware address/
                 User name
10.10.10.50       0100.1122.3344.55       Sep 20 2026 08:00 AM     Automatic  ← One recorded allocation, not proof of current reachability
```

Read each column. `IP address` is the leased address. The client ID `0100.1122.3344.55` is the hardware type `01`, meaning Ethernet, followed by the MAC address `0011.2233.4455`, regrouped into fours; match it against `ipconfig /all` or the switch's MAC address table to find the host. `Lease expiration` is when the address returns to the pool if the client never renews; with the 8-hour lease above, a binding that expires at 08:00 was granted or last renewed at midnight. `Type` is `Automatic` for an address taken from the dynamic range and `Manual` for a fixed address that an administrator bound to one client. A binding is a record, not a test: a host that was unplugged an hour ago still has one until it expires, and `clear ip dhcp binding 10.10.10.50` removes it by hand.

`show ip dhcp pool` shows how many addresses each pool holds and how many are leased. `show ip dhcp server statistics` counts the messages of each type that the server has received and sent.

| Symptom | Likely cause | Check |
|---|---|---|
| New clients get `169.254.x.x`; clients with leases still work | Helper address missing or on the wrong interface | `show ip interface` for the client-facing interface |
| Server receives Discovers and sends Offers; client gets nothing | Server has no route to giaddr | `show ip route` on the server |
| Server receives Discovers but offers nothing | No pool for that subnet, or no free address | `show ip dhcp pool`, the exclusions, `show ip dhcp conflict` |
| Client has an address but reaches only its own subnet | Wrong `default-router` | The client's gateway and the pool |
| Client reaches addresses but not names | Wrong `dns-server` | The client's DNS setting and the pool |
| No client anywhere gets an address | `no service dhcp` on the server or relay | `show running-config` |
| A client gets an address from another VLAN's subnet | The switch port is in the wrong access VLAN | `show vlan brief` on the access switch |
| The pool has free addresses but one address is never offered | The server found it in use | `show ip dhcp conflict` |

After you correct a pool option, existing clients keep the old value until they renew. Renew the client, then test again.

A working lease gives the host a DNS server to ask. Whether that server returns the right answer is the next chapter's subject.

**Try it.** Give the likely cause of each. (a) PCs that were on since the morning work, and every PC started after lunch has a `169.254.x.x` address. (b) A PC has a lease, pings hosts in its own subnet and reaches nothing beyond it. (c) A PC in VLAN 10 receives an address from VLAN 20's subnet. (d) A binding shows client ID `0100.5056.be1a.2b`. Which MAC address is the host's? (e) R3 Gi0/0 uses `ip address dhcp`. What does `show ip interface brief` show in the Method column, and what is the distance of the default route it learns? (f) You correct the `dns-server` line in the pool, and a client still has the old value. Why?

:::solution
(a) The helper address was removed or sits on the wrong interface. Existing clients renew by routed unicast, so they keep working. A new client has to broadcast, and nothing relays it.

(b) A wrong `default-router` in the pool. Compare the client's gateway with the pool.

(c) The switch port is in the wrong access VLAN. Check `show vlan brief` on the access switch.

(d) `0050.56be.1a2b`. Drop the leading `01`, which is the hardware type for Ethernet, and regroup the rest into fours.

(e) `DHCP`. The default route has administrative distance 254, so any default route you configure yourself is preferred.

(f) A client keeps the old options until it renews. Renew the client, then test again.
:::

## Exam focus

The current v1.1 objectives emphasize the service role and client/relay configuration. The v2.0 objective explicitly includes troubleshooting the IOS server as well. Know these facts cold:

- Servers use UDP **67** and clients UDP **68**.
- DORA is Discover, Offer, Request, Acknowledge. The client sends the Discover and the Request, both as broadcasts from `0.0.0.0`.
- Renewal at T1 (50%) is a unicast Request to the leasing server. Rebinding at T2 (87.5%) is a broadcast Request.
- `ip helper-address` goes on the client-facing Layer 3 interface and names the server.
- The relay puts its client-facing address in giaddr. The server uses giaddr to pick the pool and needs a route back to it.
- `ip dhcp excluded-address` is global. `network`, `default-router`, `dns-server` and `lease` belong to the pool. The default IOS lease is one day.
- `ip address dhcp` makes a router interface a client. Its learned default route has administrative distance 254.
- A `169.254.x.x` address means the client got no lease.
- Verify with `show ip dhcp binding`, `show ip dhcp pool`, `show ip dhcp conflict` and, on the relay, `show ip interface`.
