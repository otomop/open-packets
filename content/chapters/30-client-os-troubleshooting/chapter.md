---
id: client-os-troubleshooting
number: 30
title: Client OS troubleshooting
subtitle: Read the endpoint, test a specific path, and separate symptoms from causes.
part: services
domain: infra
minutes: { lesson: 105, lab: 60 }
summary: Verify IP configuration on Windows, macOS and Linux, diagnose address, mask, gateway and DNS faults, and check wireless connection and security evidence without overclaiming what a ping or connection icon proves.
objectives:
  v1: ["1.10"]
  v2: ["1.6"]
prereqs: [ipv4-addressing, ipv6-addressing, dhcp, dns]
sectionIds:
  "Start with the active adapter and its parameters": four-parameters-decide-everything
  "Ask the same questions on three operating systems": the-same-questions-on-three-operating-systems
  "Read Windows configuration and routes": reading-windows
  "Read macOS and Linux configuration": reading-macos-and-linux
  "Recognize fault patterns and their limits": four-parameters-four-failure-signatures
  "Verify wireless connection and security settings": wireless-clients-three-settings-that-must-match
  "Test a path and verify the repair": verify-and-troubleshoot-the-ladder
  "Exam focus": exam-focus
sources:
  - { title: "Cisco: WLAN authentication and security modes", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-10/config-guide/b_cg810/wlan_security.html" }
  - { title: "Microsoft: ipconfig", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig" }
  - { title: "Microsoft: route", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/route_ws2008" }
  - { title: "Microsoft: route selection and metric", url: "https://learn.microsoft.com/en-us/windows-hardware/customize/desktop/unattend/microsoft-windows-tcpip-interfaces-interface-routes-route-metric" }
  - { title: "Microsoft: nslookup", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup" }
  - { title: "Microsoft: Test-NetConnection", url: "https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection?view=windowsserver2025-ps" }
  - { title: "Microsoft: netsh wlan", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netsh-wlan" }
  - { title: "Apple: DHCP or manual IP settings", url: "https://support.apple.com/guide/mac-help/use-dhcp-or-a-manual-ip-address-on-mac-mchlp2718/mac" }
  - { title: "Apple: Renew a DHCP lease", url: "https://support.apple.com/en-asia/guide/mac-help/mchlp1545/mac" }
  - { title: "Apple: Wireless Diagnostics", url: "https://support.apple.com/guide/mac-help/use-wireless-diagnostics-mchlf4de377f/mac" }
  - { title: "Apple: networksetup", url: "https://support.apple.com/guide/remote-desktop/about-networksetup-apdd0c5a2d5/mac" }
  - { title: "Apple source: scutil manual", url: "https://github.com/apple-oss-distributions/configd/blob/main/scutil.tproj/scutil.8" }
  - { title: "Debian iproute2: ip-address", url: "https://manpages.debian.org/trixie/iproute2/ip-address.8.en.html" }
  - { title: "Debian iproute2: ip-route", url: "https://manpages.debian.org/trixie/iproute2/ip-route.8.en.html" }
  - { title: "NetworkManager: nmcli", url: "https://networkmanager.pages.freedesktop.org/NetworkManager/NetworkManager/nmcli.html" }
  - { title: "NetworkManager: IPv4 settings", url: "https://networkmanager.pages.freedesktop.org/NetworkManager/NetworkManager/settings-ipv4.html" }
  - { title: "systemd source: resolvectl manual", url: "https://github.com/systemd/systemd/blob/main/man/resolvectl.xml" }
  - { title: "RFC 3927: IPv4 link-local addressing", url: "https://www.rfc-editor.org/rfc/rfc3927" }
  - { title: "RFC 5416: SSID length in the 802.11 binding", url: "https://www.rfc-editor.org/rfc/rfc5416" }
  - { title: "Cisco: WLAN authentication and key exchange", url: "https://www.cisco.com/c/en/us/support/docs/wireless-mobility/wireless-lan-wlan/116493-technote-technology-00.html" }
  - { title: "Cisco: WPA2 WLAN security settings", url: "https://www.cisco.com/c/en/us/td/docs/wireless/controller/8-5/config-guide/b_cg85/wlan_security.html" }
---

A user tells you “the network is down.” The switch port is up and the desk next to them works, so the network is fine. The fault is on that one client, and it is usually one of a few things: the PC has no DHCP lease, its mask or default gateway is wrong, it is asking the wrong DNS server, or its Wi-Fi profile does not match the WLAN. Each of these leaves a different pattern in the client's own settings and in what it can and cannot reach.

You already know what an address, a mask and a gateway do, how DHCP hands them out and how DNS turns names into addresses. This chapter uses that knowledge on the endpoint. By the end you will be able to read the IP settings on Windows, macOS and Linux, match a symptom to the setting that causes it, check a wireless client's SSID and security, and prove a repair by repeating the test that failed.

## Start with the active adapter and its parameters

Every case in this chapter is worked with the same seven-step method. Each step depends on the ones before it, so the first step that fails is where you look:

1. **Identify the scope.** One user, one desk, one VLAN or everyone? One application or all of them? A fault shared by many clients is in the network; a fault on one client is usually in its settings.
2. **Check the link.** Cable connected and link light on, or Wi-Fi associated to the right SSID.
3. **Check the client's own IP configuration:** address, mask, gateway and DNS server on the adapter in use.
4. **Ping the default gateway.**
5. **Ping a remote IP address,** on another subnet.
6. **Resolve a name** with `nslookup`.
7. **Test the application port,** for example TCP 443 for a website.

Before you read any setting, find the adapter the failing traffic uses. A laptop may have Ethernet, Wi-Fi, a VPN and virtual-machine adapters at the same time. A **virtual adapter** is a software interface: a VPN client uses one to send traffic into its tunnel, and virtual-machine software uses them to connect guest computers. Reading a correct address on the wrong adapter tells you nothing. The name is not always `Ethernet`, `en0` or `eth0`, so list the adapters first.

On that adapter, four IPv4 settings decide almost everything:

- The **address** identifies the host.
- The **subnet mask** tells the host which destinations are on its own subnet (on-link). It sends to those directly, using ARP to find the destination's MAC address.
- The **default gateway** is the router the host sends to for every destination that is not on-link.
- The **DNS server** turns names into addresses. It plays no part in forwarding a packet whose destination is already an IP address.

:::facts
- A ping to a numeric address on the host's own subnet needs neither a default gateway nor DNS.
- A ping to a numeric address on another subnet needs the mask and gateway to be right, but not DNS.
- A test that uses a name needs DNS as well.
- DHCP normally supplies all four settings; a manual setting on the client overrides the DHCP value.
- A host can have several adapters, routes and DNS servers, and both IPv4 and IPv6. Read the ones the failing traffic uses.
:::

Other things can still go wrong with all four correct. A VPN can add a more specific route that bypasses the default gateway, and HTTPS fails on a client whose clock is wrong, because the client checks the validity dates on the server's certificate (chapter 32).

Check IPv6 separately. Every IPv6-enabled interface has a link-local `fe80::` address, so seeing one does not mean IPv6 routing works. Look for a global or unique-local address, its prefix and an IPv6 default route. IPv4 and IPv6 have their own addresses, routes and gateways, so a test that passes over one says nothing about the other.

## Ask the same questions on three operating systems

The three operating systems name their commands differently, but you ask each one the same five questions:

| Question | Windows | macOS | Linux |
|---|---|---|---|
| Addresses, masks and adapter details? | `ipconfig /all` | `ifconfig`; Network settings | `ip -br address` |
| Default route and other routes? | `route print -4` / `route print -6` | `route -n get default`; `netstat -rn` | `ip route` / `ip -6 route` |
| DNS configuration? | `ipconfig /all` | `scutil --dns` | `resolvectl status` or `nmcli device show` |
| Cached IPv4 neighbors? | `arp -a` | `arp -a` | `ip neigh` |
| DNS query to a specified server? | `nslookup name server` | `nslookup name server`, where installed | `nslookup name server`, where installed |

Linux distributions use different network managers: `nmcli` belongs to NetworkManager and `resolvectl` to systemd-resolved. The `ip` command works on all of them. Older Linux systems, and many exam exhibits, use `ifconfig` and `netstat -rn` instead; modern distributions often do not install them.

The neighbor cache (`arp -a`, `ip neigh`) lists the IP-to-MAC mappings the host has learned. An entry for the gateway shows that the gateway answered ARP at some point. Entries can be stale, so send a fresh ping before you rely on one.

```output Windows: arp -a
Interface: 192.168.40.100 --- 0xb
  Internet Address      Physical Address      Type
  192.168.40.1          00-1a-2b-3c-4d-01     dynamic    ← gateway answered ARP: step 4 has a Layer 2 path
  192.168.40.20         00-1a-2b-3c-4d-14     dynamic
  192.168.40.255        ff-ff-ff-ff-ff-ff     static     ← subnet broadcast, always present
```

The `Interface` line names the adapter's own address, so check it is the adapter you meant. A host never has ARP entries for remote hosts: traffic to them goes to the gateway's MAC, which is why the gateway is the entry that matters.

The test tools are also nearly the same on all three systems, with a few differences the exam likes:

| Tool | Windows | macOS and Linux | What it tells you |
|---|---|---|---|
| Ping | `ping 192.168.50.10` sends 4 echoes; `-t` repeats until Ctrl+C, `-n 10` sends 10, `-l 1400` sets the payload size | `ping` repeats until Ctrl+C; `-c 4` sends 4 | Whether ICMP echo replies come back, and the round-trip time |
| Trace the path | `tracert 192.168.50.10`, using ICMP echo | `traceroute 192.168.50.10`, using UDP by default; `-I` for ICMP | Each router hop, from replies to packets sent with TTL 1, 2, 3 and so on |
| Name lookup | `nslookup name [server]` | `nslookup`, `dig` or `host` | Which server answered and what it returned |
| Connections and ports | `netstat -an` | `netstat -an`; `ss -tan` on Linux | Open TCP connections and listening ports on this host |
| DNS cache | `ipconfig /displaydns`, `ipconfig /flushdns` | Varies by system | The cached answers the client is using |

Traceroute works by sending probes with a time-to-live of 1, then 2, then 3. Each router that decrements the TTL to 0 discards the probe and returns an ICMP Time Exceeded message, which reveals its address. A line of asterisks means a hop did not answer in time, often a firewall dropping the probes rather than a broken path; because the probe types differ, the same path can look different from a Windows and a Linux client.

**Try it.** (a) Which of the mask, the gateway and the DNS server does a ping to a numeric address on the host's own subnet need? And a ping to a numeric address on another subnet? (b) Give the command that shows the default route on Windows, on macOS and on Linux. (c) PC-A exchanges traffic all day with a server on another subnet. Does `arp -a` on PC-A list that server? (d) How many echoes does a plain `ping` send on Windows, and on Linux? (e) Which kind of probe does `tracert` send, and which does `traceroute` send by default?

:::solution
(a) On its own subnet: the mask, to know the address is on-link. No gateway and no DNS. On another subnet: the mask and the gateway, still no DNS.

(b) `route print -4` on Windows, `route -n get default` or `netstat -rn` on macOS, and `ip route` on Linux.

(c) No. A host has ARP entries only for its own subnet. Traffic for the remote server goes to the gateway's MAC address, so the gateway is the entry to look for.

(d) Four on Windows. On Linux and macOS it repeats until Ctrl+C, unless `-c 4` limits it.

(e) `tracert` sends ICMP echoes. `traceroute` sends UDP by default, and `-I` switches it to ICMP.
:::

## Read Windows configuration and routes

Plain `ipconfig` prints the address, mask and default gateway of each adapter. `ipconfig /all` adds the MAC address, whether DHCP is enabled, the DHCP server, the lease times and the DNS servers, so it is the command to start with. Find the adapter the user is actually connected through and ignore disconnected ones.

An excerpt:

```output Windows: ipconfig /all
Ethernet adapter Ethernet:

   Connection-specific DNS Suffix  . : lab.example      ← domain added to short names
   Description . . . . . . . . . . . : Intel(R) Ethernet Connection I219-LM
   Physical Address. . . . . . . . . : 00-1B-21-3A-4F-57    ← this adapter's MAC
   DHCP Enabled. . . . . . . . . . . : Yes              ← address configuration uses DHCP
   Autoconfiguration Enabled . . . . : Yes              ← APIPA used if DHCP fails
   Link-local IPv6 Address . . . . . : fe80::4c1a:9b2e:7d10:3f21%12(Preferred)
   IPv4 Address. . . . . . . . . . . : 10.1.20.57(Preferred)
   Subnet Mask . . . . . . . . . . . : 255.255.255.0    ← expected /24
   Lease Obtained. . . . . . . . . . : Monday, December 7, 2026 8:02:11 AM
   Lease Expires . . . . . . . . . . : Tuesday, December 8, 2026 8:02:11 AM
   Default Gateway . . . . . . . . . : 10.1.20.1
   DHCP Server . . . . . . . . . . . : 10.1.10.5        ← can be remote through a relay
   DNS Servers . . . . . . . . . . . : 10.1.10.5
```

Read it top to bottom. The heading names the adapter; a Wi-Fi adapter is headed `Wireless LAN adapter Wi-Fi`, and one with no link says `Media State . . . : Media disconnected` and nothing else. `Physical Address` is the MAC you would look for in the switch's MAC address table. `(Preferred)` after an address means it is valid and in use; `(Duplicate)` means another host already has it. The two lease lines show when DHCP last answered, a quick way to tell an old lease from a fresh one.

Two details in this output catch people out. `DHCP Enabled: Yes` covers the address; the DNS servers can still be typed in by hand on the same adapter, and a manual value wins over the one DHCP offers. And a DHCP server on another subnet (here 10.1.10.5) is normal: the router relays the client's broadcasts to it, as you configured with `ip helper-address` in the DHCP chapter.

When a Windows client is set for DHCP and gets no answer, it gives itself an address. The output then shows **Autoconfiguration IPv4 Address** with a value in `169.254.0.0/16`, mask 255.255.0.0 and no default gateway. This is IPv4 link-local addressing, which Microsoft calls **APIPA** (Automatic Private IP Addressing). The host picks from 169.254.1.0 to 169.254.254.255. Routers do not forward these addresses, so the client can reach at most other self-addressed hosts on the same link. A 169.254 address therefore tells you that DHCP failed, but not why: the server may be down, the pool may be empty, or the relay or the client's VLAN may be wrong.

Use `route print -4` when more than one adapter is active. Windows picks the route with the longest matching prefix. If two routes tie on prefix length, such as two default routes from Ethernet and Wi-Fi, the lower metric wins. A wired adapter does not win automatically.

Three more `ipconfig` options change state, so know exactly what each does:

- `ipconfig /release` gives up the DHCP lease. The adapter has no address until you renew.
- `ipconfig /renew` asks the DHCP server for a lease. Add the adapter name, as in `ipconfig /renew "Ethernet"`, to leave other adapters alone.
- `ipconfig /flushdns` empties the DNS resolver cache (`ipconfig /displaydns` shows it). It has nothing to do with the lease. Use it after a DNS record has been corrected, so the client stops using the old answer.

**Try it.** Use the `ipconfig /all` excerpt above for (a) and (b). (a) Which address would you look for in the switch's MAC address table to find this PC's port? (b) The DHCP server, `10.1.10.5`, is not in the PC's subnet. Is that a fault? (c) Another PC shows `Autoconfiguration IPv4 Address . . : 169.254.17.3`. What happened, and what can that PC reach? (d) A laptop has a default route on Ethernet and another on Wi-Fi. Which one does Windows use? (e) Which `ipconfig` option do you use after a DNS record has been corrected? Which asks for a new lease on the Ethernet adapter only?

:::solution
(a) The Physical Address, `00-1B-21-3A-4F-57`. A Cisco switch prints the same address as `001b.213a.4f57`.

(b) No. The router on the PC's subnet relays the DHCP broadcasts to the server.

(c) No DHCP server answered, so Windows gave itself an APIPA address with the mask 255.255.0.0 and no gateway. It can reach, at most, other self-addressed hosts on the same link. The address does not tell you why DHCP failed.

(d) The one with the lower metric. Both have the same prefix length, and a wired adapter does not win automatically. `route print -4` shows the metrics.

(e) `ipconfig /flushdns` for the record. `ipconfig /renew "Ethernet"` for the lease.
:::

## Read macOS and Linux configuration

On macOS, Network settings shows each network service's details. TCP/IP shows the address, subnet mask, router and configuration method. DNS settings shows resolver choices. `networksetup -listallhardwareports` helps map a friendly service to an interface; `networksetup -getinfo "Wi-Fi"` reads that named service's IP settings.

In `ifconfig en0`, a mask such as `0xffffff00` is hexadecimal. Each `f` represents four one-bits: six of them give 24 one-bits, so the mask is `255.255.255.0` or /24. `0xffffff80` is /25 because `0x80` adds one further one-bit. Use the actual interface, which may differ from en0.

```output macOS: ifconfig en0
en0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	ether a4:83:e7:12:34:56                                   ← MAC address
	inet6 fe80::1c2b:3d4e:5f60:7182%en0 prefixlen 64 secured scopeid 0x6
	inet 192.168.40.105 netmask 0xffffff00 broadcast 192.168.40.255   ← address, /24 in hex
	status: active                                            ← link is up
```

`UP`, `RUNNING` and `status: active` mean the interface has a link. The `inet` line gives address, hex mask and broadcast; `ifconfig` shows no gateway or DNS server.

`route -n get default` shows the default IPv4 route: its gateway and its interface. `netstat -rn` prints the whole routing table:

```output macOS: netstat -rn
Routing tables

Internet:
Destination        Gateway            Flags               Netif Expire
default            192.168.40.1       UGScg                 en0       ← default gateway
192.168.40         link#6             UCS                   en0       ← connected subnet, on-link
```

`G` in the flags marks a route through a gateway, and `link#6` instead of a gateway means the subnet is on-link. `networksetup -getinfo "Wi-Fi"` prints the same address, mask and router for one named service in plain dotted decimal, which is easier to read than the hex mask. `scutil --dns` lists every DNS resolver the Mac uses. A VPN often adds a resolver for one domain only, so the first server in the list does not answer every query.

On Linux, `ip -br address` provides a compact interface/address view. `ip route` shows IPv4 routes:

```output Linux: ip -br address and ip route
enp0s3  UP  10.1.20.59/24 fe80::a00:27ff:fe4e:66a1/64
default via 10.1.20.1 dev enp0s3 proto dhcp src 10.1.20.59 metric 100
10.1.20.0/24 dev enp0s3 proto kernel scope link src 10.1.20.59
```

Read the first line as “interface enp0s3 is up with 10.1.20.59/24.” In the second line, the address after `via` (10.1.20.1) is the default gateway. The address after `src` (10.1.20.59) is the host's own source address, not a second gateway. `proto dhcp` means DHCP installed this route. The third line is the connected subnet: no `via`, so the host delivers to 10.1.20.0/24 directly.

The full `ip address` form shows more about the same interface:

```output Linux: ip address show enp0s3
2: enp0s3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000
    link/ether 08:00:27:4e:66:a1 brd ff:ff:ff:ff:ff:ff          ← MAC address
    inet 10.1.20.59/24 brd 10.1.20.255 scope global dynamic enp0s3   ← dynamic: learned from DHCP
       valid_lft 85733sec preferred_lft 85733sec                ← lease time left
    inet6 fe80::a00:27ff:fe4e:66a1/64 scope link                ← link-local only
       valid_lft forever preferred_lft forever
```

`UP` means the interface is enabled and `LOWER_UP` that it has a physical link; `UP` without `LOWER_UP` is an unplugged cable. `dynamic` and the lifetime in seconds show a DHCP lease; a manual address has `valid_lft forever`. The only IPv6 address is `scope link`, so IPv6 reaches no further than this link.

Linux DNS settings depend on the resolver in use. On a system running systemd-resolved, `/etc/resolv.conf` usually lists only `127.0.0.53`. That is a local stub that forwards queries; `resolvectl status` shows the real upstream servers for each link. With NetworkManager, `nmcli device show` prints the addresses, gateway and DNS servers together.

When DHCP fails on Linux, the interface usually ends up with no IPv4 address at all rather than a 169.254 one.

**Try it.** (a) `ifconfig en0` on a Mac shows `netmask 0xfffffe00`. Write the mask in dotted decimal and as a prefix length. (b) In the Linux line `default via 10.1.20.1 dev enp0s3 proto dhcp src 10.1.20.59`, which address is the gateway, and what is the other one? (c) A Linux interface shows `UP` in its flags and no `LOWER_UP`. What does that mean? (d) An `inet` line ends with `valid_lft forever` and has no `dynamic`. Did DHCP supply the address? (e) `/etc/resolv.conf` on a Linux PC lists only `127.0.0.53`. Is that the DNS server the PC uses? (f) On a Mac, `netstat -rn` shows `192.168.40` with `link#6` in the Gateway column. What does that say?

:::solution
(a) `255.255.254.0`, which is /23. `ff ff fe` is 8 + 8 + 7 one-bits.

(b) `10.1.20.1`, after `via`, is the gateway. `10.1.20.59`, after `src`, is the host's own source address.

(c) The interface is enabled but has no physical link, as with an unplugged cable.

(d) No. It was set by hand. A DHCP address shows `dynamic` and a lifetime in seconds.

(e) Not the real one. It is a local stub that forwards queries. `resolvectl status` shows the upstream servers for each link.

(f) The subnet is on-link. The Mac sends to those addresses directly, without a gateway.
:::

## Recognize fault patterns and their limits

Each wrong setting breaks a different set of destinations, so the pattern of what works and what fails points at the setting. Use a simple network to see why. PC-A is intended to be `192.168.40.100/24`, gateway `192.168.40.1`. A local server is `192.168.40.20`; a remote PC is `192.168.50.10/24` behind the router.

| Fault | What you see | How to confirm it |
|---|---|---|
| No DHCP lease | A 169.254 address on Windows, or no IPv4 address | Check the DHCP server, its pool and the relay for this VLAN |
| Wrong gateway | Local hosts answer; every remote host fails | Compare the gateway setting with the router's actual address |
| Wrong mask | Some remote subnets fail and others work | Work out which destinations the mask puts on-link |
| Wrong DNS server | Addresses work; names fail | Query the correct server by name with `nslookup` |
| Duplicate address | An address-conflict warning; connectivity comes and goes | Find the second device using the address in the ARP table or DHCP leases |

The wrong-gateway row is the simplest: local traffic is sent directly and never touches the gateway, so only remote destinations fail (Case 1 below works it through). The mask row needs more thought. Give PC-A the right gateway but a /16 mask. PC-A believes all of `192.168.0.0/16` is on-link, so for `192.168.50.10` it does not use the gateway at all. It sends an ARP request for .50.10 on its own LAN, where that host does not exist. The ping fails even though the gateway setting is correct. A destination outside 192.168.0.0/16, such as 10.1.1.1, is still sent to the gateway and still works, so one successful remote ping does not clear the mask.

One IOS default can hide this fault. With **proxy ARP**, which is on by default on router interfaces, a router answers an ARP request for an address on another subnet it can route to, giving its own MAC address. R1 would answer PC-A's request for .50.10 and the ping would work despite the wrong mask. The lab turns proxy ARP off on R1 so that you can see the failure.

```diagram
{"type":"topology","title":"Test the local and routed paths separately","nodes":[{"id":"pc","kind":"pc","label":"PC-A","sub":"192.168.40.100/24","x":1,"y":1},{"id":"server","kind":"server","label":"Local server","sub":"192.168.40.20/24","x":1,"y":5},{"id":"sw","kind":"switch","label":"SW1","x":4,"y":3},{"id":"r","kind":"router","label":"R1","sub":".40.1 / .50.1","x":8,"y":3},{"id":"remote","kind":"pc","label":"PC-B","sub":"192.168.50.10/24","x":11,"y":3}],"links":[{"from":"pc","to":"sw"},{"from":"server","to":"sw"},{"from":"sw","to":"r"},{"from":"r","to":"remote"}],"caption":"A /16 error changes PC-A's decision about PC-B; a local server test does not exercise the gateway.","trace":{"chips":[{"node":"pc","text":"Wrong mask /16","tone":"bad"}],"flows":[{"path":["pc","sw","server"],"back":true,"label":"Ping 192.168.40.20","tags":{"pc":"Inside the /16 · sent directly"}},{"path":["pc","sw",["server","r"]],"label":"ARP for 192.168.50.10","tags":{"pc":"/16 puts .50.10 on-link · ARP","sw":"Broadcast · flooded","r":"Proxy ARP disabled · no answer"}}]}}
```

DNS faults come in three kinds, and `nslookup` tells them apart. A **timeout** means no server answered: the client is asking the wrong address, or the server or the path to it is down. **NXDOMAIN** means a server did answer and said the name does not exist. A **wrong answer** means the server is reachable but its record is wrong. To test one particular server, name it: `nslookup lab.example 192.168.40.20`.

The three cases below put the method to work on PC-A, in rising order of difficulty. Each runs symptom, evidence, cause, fix. The local server `192.168.40.20` is also the site's DNS server.

**Case 1: wrong gateway.** *Symptom:* PC-A reaches the local file server but no website and nothing on 192.168.50.0/24. *Evidence:* step 3 shows `Default Gateway . . . : 192.168.40.254`. Step 4, `ping 192.168.40.254`, fails, and `arp -a` has no entry for .254. A ping to the remote PC fails in a telling way:

```output Windows: ping 192.168.50.10
Pinging 192.168.50.10 with 32 bytes of data:
Reply from 192.168.40.100: Destination host unreachable.   ← PC-A itself replies: its ARP for the next hop failed
```

*Cause:* the next hop does not exist, so nothing leaves the subnet. The "reply" comes from PC-A's own address, which shows the packet never left. *Fix:* set the gateway to `192.168.40.1` (in the DHCP scope's router option if DHCP supplied it, then `ipconfig /renew`), and repeat step 5.

**Case 2: wrong mask, so some hosts PC-A believes are local never answer.** *Symptom:* PC-A reaches the local server, the gateway and a server at `10.1.1.1` on another network, but not PC-B at `192.168.50.10`. *Evidence:* steps 4 and 5 pass for one remote address and fail for another, which already rules out the gateway. `ipconfig` shows mask `255.255.0.0`, and the routing table shows why:

```output Windows: route print -4 (excerpt)
Network Destination        Netmask          Gateway       Interface  Metric
          0.0.0.0          0.0.0.0     192.168.40.1   192.168.40.100     25
      192.168.0.0      255.255.0.0         On-link    192.168.40.100    281   ← all of 192.168.x.x treated as local
```

*Cause:* the /16 puts 192.168.50.10 on-link, so PC-A ARPs for it on its own LAN instead of using the gateway, and with proxy ARP off on R1 nobody answers. *Fix:* correct the mask to `255.255.255.0`; the on-link route becomes `192.168.40.0 255.255.255.0` and the ping to PC-B goes through R1.

**Case 3: DNS only.** *Symptom:* "the intranet is down." *Evidence:* steps 2 to 5 pass: PC-A pings its gateway and PC-B by address. Step 6 fails:

```output Windows: ping and nslookup by name
C:\> ping pc-b.lab.example
Ping request could not find host pc-b.lab.example. Please check the name and try again.

C:\> nslookup pc-b.lab.example
DNS request timed out.
    timeout was 2 seconds.
Server:  UnKnown
Address:  192.168.40.53          ← the DNS server PC-A is asking
```

`ipconfig /all` confirms `DNS Servers . . . : 192.168.40.53`, an address no server uses, and `nslookup pc-b.lab.example 192.168.40.20` returns the right address. *Cause:* the wrong DNS server, a timeout rather than NXDOMAIN, so no server answered at all. *Fix:* correct the DNS server in the DHCP scope or on the adapter, run `ipconfig /renew` and `ipconfig /flushdns`, and repeat step 6 with a name PC-A has not looked up before.

**Try it.** A user on Wi-Fi says nothing works. The icon shows connected to `CCNA-Lab` with a strong signal. `ipconfig /all` on the `Wireless LAN adapter Wi-Fi` shows `DHCP Enabled: Yes`, `Autoconfiguration IPv4 Address: 169.254.37.112(Preferred)`, `Subnet Mask: 255.255.0.0`, and a blank `Default Gateway` and `DHCP Server`. Three wired PCs in the same VLAN have normal 192.168.40.x leases. What has failed, what has not, and what do you check next?

:::solution
The client associated, so the radio link works, but it never got a DHCP lease: a 169.254.0.0/16 address with no gateway is APIPA, which Windows assigns only when DHCP goes unanswered. The wired PCs get leases, so the DHCP server, pool and relay for 192.168.40.0/24 are working; the fault is in how this client reaches that VLAN. Run `netsh wlan show interfaces` to confirm the state is connected with the expected authentication and cipher. A wrong WPA2 passphrase fails the four-way handshake, so no DHCP traffic passes, but Windows then reports that it cannot connect. If the state is connected, check that the `CCNA-Lab` WLAN maps to the same VLAN as the wired PCs. The strong signal rules out neither.
:::

:::trap A failed ping does not name its cause
A timeout says only that no reply came back. The request may never have left the client, a firewall may have dropped it, or the reply may have been lost on the way back. Check the client's route and ARP cache before you blame the far end.
:::

## Verify wireless connection and security settings

A **wireless LAN (WLAN)** connects clients by radio through an **access point (AP)**. Its **service set identifier (SSID)** is the network name the client selects. The client stores that name and its security settings in a saved **profile**; a saved profile is not a current connection. **Association** is the client joining an AP at the 802.11 level. On a secured WLAN the security exchange must then succeed before any user data passes.

Three things in the client's profile must match the WLAN: the SSID, the security mode and the credential. SSIDs are case-sensitive and at most 32 octets long, so `CCNA-Lab` and `CCNA-LAB` are different networks.

In **Personal** security, every client uses the same shared passphrase. **Enterprise** security authenticates each user or device individually through 802.1X and **EAP (Extensible Authentication Protocol)**, usually against a RADIUS server (chapter 33). The **cipher** is the algorithm that encrypts the data, AES in WPA2 and WPA3. The profile's security mode and cipher must match the WLAN's as well as its name. Chapters 36–38 configure the WLAN side; here you read the client.

A WPA2-Personal passphrase is 8 to 63 ASCII characters, or the key can be entered directly as 64 hexadecimal digits. WPA3-Personal replaces WPA2's pre-shared key method with **SAE (Simultaneous Authentication of Equals)**, which resists offline guessing of the passphrase; the four-way handshake still follows it. Enterprise security uses 802.1X/EAP with certificates, usernames and passwords, or both.

A wrong passphrase fails at a specific stage. In WPA2-Personal the client first associates with the AP, and only then do the two run the **four-way handshake** that proves both hold the same key and derives the encryption keys. With the wrong passphrase the association succeeds and the handshake fails. No data passes until the handshake completes, and that includes DHCP, so the client gets no lease, and the operating system reports that it cannot connect rather than showing the network as connected.

On Windows, `netsh wlan show interfaces` shows the current connection: its state, SSID, authentication (such as WPA2-Personal), cipher (such as CCMP, the AES-based cipher) and signal. `netsh wlan show profiles` lists saved profiles; `netsh wlan show profile name="CCNA-LAB"` shows a saved profile's security settings without displaying its key.

On macOS, hold Option and click the Wi-Fi icon in the menu bar to see the current SSID, security type, channel and signal, and to open Wireless Diagnostics. On Linux with NetworkManager, `nmcli device wifi list` shows nearby networks with their security, and `nmcli connection show` lists saved profiles. A profile's `802-11-wireless-security.key-mgmt` field gives its authentication method.

A Wi-Fi icon that says “connected” next to a 169.254 address means the client joined the WLAN but did not get a lease. Confirm the authentication state, then check whether the WLAN maps to the right VLAN, then the DHCP server or relay for that VLAN. Signal strength is a separate matter: a strong signal says nothing about the passphrase, DHCP or DNS.

**Try it.** (a) Which three things in a client's profile must match the WLAN? (b) Are `CCNA-Lab` and `CCNA-LAB` the same network? (c) What is the difference between Personal and Enterprise security? (d) A user types the wrong WPA2-Personal passphrase. Does the client associate? Which step fails, and does the client get a DHCP lease? (e) Windows lists a saved profile for `CCNA-Lab`. Does that prove the PC is connected to it? (f) What does `netsh wlan show interfaces` show that `netsh wlan show profiles` does not? (g) On Linux with NetworkManager, which command lists the nearby networks with their security, and which lists the saved profiles? (h) In WPA3-Personal, what does SAE replace, and which attack does it resist?

:::solution
(a) The SSID, the security mode and the credential.

(b) No. SSIDs are case-sensitive.

(c) In Personal security every client uses the same shared passphrase. Enterprise security authenticates each user or device individually through 802.1X and EAP, usually against a RADIUS server.

(d) Yes, the client associates. The four-way handshake then fails. The client gets no lease, because no data passes until the handshake completes, and that includes DHCP.

(e) No. A saved profile is not a current connection.

(f) The current connection: its state, SSID, authentication, cipher and signal. `show profiles` only lists the saved profiles.

(g) `nmcli device wifi list` and `nmcli connection show`.

(h) WPA2's pre-shared key method. SAE resists offline guessing of the passphrase, and the four-way handshake still follows it.
:::

## Test a path and verify the repair

Once you have read the settings (steps 1 to 3 of the method), test outward from the client one step at a time, so that the first test that fails marks where the fault begins. Starting with a ping to a host on the same subnet adds one check before the gateway:

1. Ping a host on the same subnet. This checks the adapter, cable or WLAN, and the address and mask.
2. Ping the default gateway. This checks that the client can reach its router.
3. Ping an address on another subnet. This checks the gateway setting and the routed path.
4. Look up a name with `nslookup`. This checks the DNS server setting and the record.
5. Open the application itself.

A ping to `127.0.0.1` or to the client's own address tests only the client's TCP/IP software. It does not touch the cable, the AP or the gateway. Some gateways and servers are set not to answer ping, so when a ping fails but the next step works, move on.

Ping tests reachability, not the service. On Windows PowerShell, `Test-NetConnection 192.168.50.20 -Port 443` tries to open a TCP connection to that address and port, which tells you whether the server is listening and nothing in the path blocks the port. It does not check the TLS certificate or the login. `Test-NetConnection` with `-TraceRoute` instead traces the path, and cannot be combined with `-Port`.

Change one setting at a time and repeat the test that failed. After you correct a DNS server address, query a name the client has not looked up before, or query the server directly, because a cached answer can make a broken resolver look healthy.

If the DHCP settings were wrong, fix them on the server, then renew the client's lease: `ipconfig /renew` on Windows, Renew DHCP Lease in the service's TCP/IP pane on macOS, and on Linux with NetworkManager `nmcli connection up "<profile>"`. Renewing briefly interrupts the client's traffic.

When a client fails, match what you see to one check:

| Symptom | Check | Likely cause |
|---|---|---|
| Address in 169.254.0.0/16, no gateway | `ipconfig /all`; the DHCP server, pool and relay for the VLAN | DHCP unanswered: server down, pool empty, relay missing, or the port or WLAN in the wrong VLAN |
| `Media disconnected`, or no `LOWER_UP` on Linux | Cable, switch port status, Wi-Fi association | No link; IP settings are irrelevant until it is fixed |
| Local hosts answer; every remote host fails | Gateway setting; `ping` the gateway; `arp -a` | Wrong or unreachable default gateway |
| Some remote hosts answer and others do not | Mask; `route print` or `ip route` for an over-wide on-link route | Wrong subnet mask |
| Ping by address works; ping by name fails | `ipconfig /all` DNS servers; `nslookup name server` | Wrong DNS server, or a missing or wrong record |
| Old address returned after a DNS fix | `ipconfig /displaydns` | Cached answer; run `ipconfig /flushdns` |
| Ping and DNS work; the application fails | `Test-NetConnection server -Port 443` | Service not listening, or a firewall blocking the port |
| `tracert` stops at the same hop every time | The routing table of the last router that answered, then the service itself | Missing route, out or back, or an ACL beyond that hop; or a destination that does not answer ICMP |

**Try it.** Say what each result proves, or what you check next. (a) A user pings `127.0.0.1` and the PC's own address, gets replies, and concludes that the cable is fine. (b) The ping to the gateway fails, but the ping to a remote address works. (c) Ping by address and `nslookup` both work, and the web application still does not open. (d) You corrected the DNS server address, and the name that failed now resolves at once. Is the new resolver proven? (e) `tracert` stops at the same hop on every run.

:::solution
(a) Only that the PC's TCP/IP software works. Those pings never touch the cable, the AP or the gateway.

(b) The gateway forwards packets and is set not to answer ping. The later step passed, so move on.

(c) Reachability and DNS are proven, not the service. `Test-NetConnection` with the server and `-Port 443` shows whether the port answers. A firewall or a stopped service is likely.

(d) Not yet. The answer may have come from the cache. Query a name the client has not looked up before, or query the server directly with `nslookup`.

(e) The path is good as far as the last router that answered. Look at that router's routing table for a missing route, or at an ACL beyond it.
:::

## Exam focus

For v1.1, read and verify client IP parameters on Windows, macOS and Linux. For v2.0, also verify wired and wireless reachability and the wireless security settings. Be able to name the next test and say what its result tells you.

Expect exhibits of client output with a question about what is wrong or which command produced it. Know these cold:

- Which command shows what on each OS: `ipconfig /all`, `ifconfig`, `ip address`, `route print`, `netstat -rn`, `ip route`.
- A Windows address in 169.254.0.0/16 means DHCP failed (APIPA).
- Local hosts reachable but remote ones not: suspect the default gateway, then the mask.
- Addresses reachable but names not: suspect the DNS server setting.
- `/release` and `/renew` act on the DHCP lease; `/flushdns` acts on the DNS cache.
- `tracert` on Windows uses ICMP; `traceroute` on Linux and macOS uses UDP by default.
- A wireless client needs the right SSID, security mode and credential; a wrong WPA2 passphrase fails at the four-way handshake.
