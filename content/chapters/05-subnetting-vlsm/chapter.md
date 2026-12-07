---
id: subnetting-vlsm
number: 5
title: Subnetting & VLSM
subtitle: Size each subnet, place it correctly, and check the plan before configuring devices.
part: foundations
domain: infra
minutes: { lesson: 105, lab: 55 }
summary: Calculate subnet capacities and boundaries, build a nonoverlapping VLSM plan, recognize private and special-purpose addresses, and verify the plan against router and host configurations.
objectives:
  v1: ["1.6", "1.7"]
  v2: ["1.3"]
prereqs: [ipv4-addressing]
sectionIds:
  "Summarization: keep the shared bits": summarisation-keep-the-shared-bits
sources:
  - { title: "Cisco: Configure IP Addresses and Unique Subnets", url: "https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13788-3.html" }
  - { title: "Cisco: Configure Subnet Zero and All-Ones Subnet", url: "https://www.cisco.com/c/en/us/support/docs/ip/dynamic-address-allocation-resolution/13711-40.html" }
  - { title: "RFC 1918: Address Allocation for Private Internets", url: "https://www.rfc-editor.org/rfc/rfc1918.html" }
  - { title: "RFC 4632: Classless Inter-domain Routing", url: "https://www.rfc-editor.org/rfc/rfc4632.html" }
  - { title: "IANA: IPv4 Special-Purpose Address Registry", url: "https://www.iana.org/assignments/iana-ipv4-special-registry/" }
  - { title: "RFC 3021: 31-bit prefixes on point-to-point links", url: "https://www.rfc-editor.org/rfc/rfc3021.html" }
  - { title: "RFC 3927: IPv4 Link-Local Addresses", url: "https://www.rfc-editor.org/rfc/rfc3927.html" }
  - { title: "RFC 6598: Shared Address Space", url: "https://www.rfc-editor.org/rfc/rfc6598.html" }
  - { title: "RFC 5737: Documentation Address Blocks", url: "https://www.rfc-editor.org/rfc/rfc5737.html" }
  - { title: "Cisco: Configuring IPv4 Addresses", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-addressing/ip-addressing/m_config-ipv4-addr-0.html" }
---

You have been given one block, `10.44.8.0/24`, for a branch with three LANs: 100 users, 50 operations hosts and 20 devices, with a router link still to come. Give each LAN its own /24 and you need three blocks you do not have. Cut the /24 into four equal quarters and the users no longer fit. Subnetting is how you cut one block into pieces of the right sizes, and it is the calculation CCNA candidates most often get wrong under time pressure.

Chapter 04 showed how a mask turns one address into a network, a broadcast and a usable range. Here you use that in both directions: from a host count to a mask, and from a mask to exact boundaries. By the end you will be able to size a subnet for any requirement, place subnets of different sizes in one block without overlap, summarize a group of subnets, recognize the private ranges, and check a plan against a router's configuration. Keep an address table as you work: a mistake is easier to find in a table than on configured devices.

## Why one mask never fits everyone

**Fixed-length subnet masking (FLSM)** divides a parent block into equal-size subnets. It works well when every site or VLAN needs the same allocation. It fails when the sizes differ. Suppose `192.168.40.0/24` must hold LANs of 120, 55 and 25 hosts and two router links: five subnets. Five equal subnets need three extra prefix bits, which gives eight /27s of 30 hosts each, and the 120-host LAN does not fit. A mask large enough for that LAN, /25, gives only two subnets.

**Variable-length subnet masking (VLSM)** uses different prefix lengths within a parent block, so each subnet is only as large as it needs to be. The same branch can use a /25 for the largest LAN, a /26 and a /27 for the others, and a /30 for each router link. These are separate subnets, each with its own boundaries. Sharing the first three octets does not make them one LAN.

:::facts
- An ordinary subnet through /30 has `2^(32 − prefix) − 2` usable addresses.
- Dividing a parent /p into equal /q subnets gives `2^(q − p)` subnets, where q is at least p.
- Do not subtract two from the modern subnet count. The all-zero and all-one subnet numbers are usable.
- Count all addressed interfaces, including gateways, and any explicit growth allowance.
- In an empty allocation, place the largest required blocks first. Every subnet must be aligned, contained in the parent, and nonoverlapping.
- RFC 1918 private space is `10.0.0.0/8`, `172.16.0.0/12`, and `192.168.0.0/16`.
:::

Write requirements in unambiguous terms. “50 hosts” may mean 50 workstations or 50 total interface addresses. In this chapter's allocation tables, the stated usable-address requirement includes the gateway unless explicitly stated otherwise. If a customer needs 50 workstations plus a gateway, calculate for 51 addresses before adding planned growth.

Before you allocate, confirm that the parent block is assigned to your site. A range that looks unused may be reserved elsewhere, and private addresses must still be unique across connected sites.

## The block-size method in any octet

Every subnet question comes down to one number: the **block size**, the distance between subnet boundaries in the octet where the mask stops. Start by converting the prefix to a mask. Locate the partial octet, subtract its mask value from 256 to get the block size, and find the block boundary at or below the address. Zero all host bits for the network and set all host bits to one for the broadcast. For octet-aligned prefixes such as /16 and /24, retain the complete network octets and set the remaining octets to zero or 255.

Chapter 04 called this the magic number and worked it in the fourth octet. The examples here start in the third octet and then move left.

**Worked example 1.** Take `172.16.77.210/20`. The mask is `255.255.240.0`, so the third-octet increment is 16. Boundaries around 77 are 64 and 80. The network is `172.16.64.0`, the broadcast is `172.16.79.255`, and the usable range is `172.16.64.1–172.16.79.254`. A /20 has 12 host bits, giving 4,096 total addresses and 4,094 usable addresses.

**Worked example 2.** Compare `172.16.77.210/23`. Now the mask is `255.255.254.0`, with an increment of 2. The network becomes `172.16.76.0`, broadcast `172.16.77.255`, and usable count 510. The address is unchanged; the boundary moves because the mask changes.

**Worked example 3.** Take `10.77.130.5/12`. The mask is `255.240.0.0`, so the second octet is interesting and the block size is 16. Multiples of 16 around 77 are 64 and 80. The network is `10.64.0.0`; the broadcast is `10.79.255.255`, because every octet to the right of the interesting one becomes 255. The usable range is `10.64.0.1–10.79.255.254`, with 20 host bits and `2^20 − 2 = 1,048,574` usable addresses. The third and fourth octets of the original address (`130.5`) play no part in finding the boundary.

**Try it.** Find the network and broadcast of `192.168.13.77/21`.

:::solution
The mask is `255.255.248.0`, block size 8 in the third octet; 13 sits in the 8–15 block. The network is `192.168.8.0` and the broadcast `192.168.15.255`. A /21 inside a 192.168 address is legal: the class C label does not limit the prefix.
:::

```diagram
{ "type": "binary", "ip": "172.16.77.210", "prefix": 23, "title": "A /23 includes two consecutive third-octet values", "caption": "The third octet retains seven network bits; its final bit and the entire fourth octet form the host portion." }
```

| Prefix | Dotted mask | Total addresses | Usable addresses |
|---|---|---|---|
| /22 | `255.255.252.0` | 1,024 | 1,022 |
| /23 | `255.255.254.0` | 512 | 510 |
| /24 | `255.255.255.0` | 256 | 254 |
| /25 | `255.255.255.128` | 128 | 126 |
| /26 | `255.255.255.192` | 64 | 62 |
| /27 | `255.255.255.224` | 32 | 30 |
| /28 | `255.255.255.240` | 16 | 14 |
| /29 | `255.255.255.248` | 8 | 6 |
| /30 | `255.255.255.252` | 4 | 2 |

Choosing a prefix works in reverse. The rule is: find the smallest number of host bits h for which `2^h − 2` is at least the required number of addresses, then the prefix is `32 − h`. Memorize the powers of two up to 2^12 (4,096) so this is a lookup, not a calculation.

**Worked example 1.** A LAN needs 25 addresses. `2^4 − 2 = 14` is too few; `2^5 − 2 = 30` fits. Five host bits give /27.

**Worked example 2.** For 70 workstations and one gateway, you need 71 usable addresses. A /26 provides only 62; a /25 provides 126. Choose /25 if the requirement is the smallest subnet that fits. A longer prefix reduces the subnet's capacity; moving from /26 to /27 cannot solve a shortage of addresses.

**Worked example 3.** A LAN needs 1,000 hosts. `2^9 − 2 = 510` is too few; `2^10 − 2 = 1,022` fits. Ten host bits give /22, mask `255.255.252.0`. The edge cases are where the −2 matters: 30 addresses fit a /27 exactly, but 31 need a /26, and 62 fit a /26 but 63 need a /25.

**Try it.** Choose the smallest prefix for 300 hosts and for 14 hosts.

:::solution
300 needs nine host bits (`510`), so /23; 14 fits four host bits exactly (`2^4 − 2 = 14`), so /28.
:::

For equal-size subnet counts, compare the parent and child prefixes. Each bit you **borrow** from the host portion doubles the number of subnets and halves each subnet's size. To get at least N subnets, borrow the fewest bits s for which `2^s ≥ N`; nothing is subtracted.

**Worked example 1.** Divide `192.168.10.0/24` into four equal subnets. `2^2 = 4`, so borrow two bits: /26. The block size is 64, giving `192.168.10.0`, `.64`, `.128` and `.192`, each with 62 usable addresses.

**Worked example 2.** Dividing a /24 into at least 12 equal subnets requires four added bits: /28 gives 16 subnets with 14 usable addresses each. Three bits would give only eight subnets.

**Worked example 3.** Dividing `172.16.0.0/16` into /23s adds seven network bits: `2^7 = 128` subnets. Each /23 still has nine host bits and 510 usable addresses. Run it the other way: if a design needs at least 100 subnets from the /16, `2^6 = 64` is too few and `2^7 = 128` fits, so /23 is the shortest prefix that gives enough subnets, and therefore the one with the most hosts per subnet.

Exam questions often set both limits at once: "at least 6 subnets with at least 25 hosts each from a /24". Six subnets need three borrowed bits (/27, 8 subnets); 25 hosts need five host bits (/27, 30 hosts). Both point to /27, so it is the answer. If the two requirements pointed to different prefixes with the subnet prefix longer than the host prefix, no mask would satisfy both and the block is too small.

**Try it.** Divide `10.0.0.0/8` into at least 1,000 equal subnets with the most hosts possible in each. Give the prefix, the hosts per subnet, and the first three subnets.

:::solution
`2^10 = 1,024`, so borrow ten bits: /18, mask `255.255.192.0`. Fourteen host bits remain, so each subnet has `2^14 − 2 = 16,382` usable addresses. The block size is 64 in the third octet: `10.0.0.0/18`, `10.0.64.0/18`, `10.0.128.0/18`, and the fifth would carry into `10.1.0.0/18`.
:::

To list equal-size subnets in order, start at the parent's network address and keep adding the block size, carrying into the next octet at 256. Dividing `172.20.4.0/23` into /26s gives eight subnets with a block size of 64: `172.20.4.0`, `.4.64`, `.4.128` and `.4.192`. Adding 64 again carries into the third octet, so the fifth subnet is `172.20.5.0` and the eighth and last is `172.20.5.192`. The exam asks for "the fifth subnet" or "the last subnet" in exactly this way.

The two formulas answer different questions. Do not subtract network and broadcast addresses from the number of subnets. You subtract them from an ordinary subnet's host capacity. As covered earlier, /31 point-to-point links use both endpoint addresses, and /32 identifies one address; treat those as explicit exceptions.

## VLSM: allocate largest first

Suppose `192.168.40.0/24` must support Engineering with 120 total usable addresses, Guests with 55, Sales with 25, and two router links needing two endpoints each. Convert the requirements into block sizes first. Engineering needs /25, Guests /26, Sales /27, and each link /30. The blocks consume `128 + 64 + 32 + 4 + 4 = 232` of the parent's 256 addresses.

Place the largest block at the beginning of the unused parent, then place each smaller block at the next valid boundary. In an empty contiguous parent, descending block sizes make this straightforward. If parts of the parent are already assigned or reserved, check each free interval; largest-first does not make existing fragmentation disappear.

| Segment | Network/prefix | Usable range | Broadcast |
|---|---|---|---|
| Engineering | `192.168.40.0/25` | `.1–.126` | `.127` |
| Guests | `192.168.40.128/26` | `.129–.190` | `.191` |
| Sales | `192.168.40.192/27` | `.193–.222` | `.223` |
| Link A | `192.168.40.224/30` | `.225–.226` | `.227` |
| Link B | `192.168.40.228/30` | `.229–.230` | `.231` |

Check the Guests allocation independently. A /26 starts at fourth-octet multiples of 64: 0, 64, 128, or 192. The boundary .128 is valid, .128–.191 supplies 64 total addresses, and its 62 usable addresses exceed the requirement of 55. It begins immediately after Engineering's broadcast .127 and ends before Sales starts at .192.

The remaining interval is `.232–.255`, or 24 addresses. It can be recorded exactly as `192.168.40.232/29` and `192.168.40.240/28`. It cannot hold a /27, which needs 32 aligned addresses. Free addresses are not interchangeable with free subnets; both size and location matter.

:::trap A host/prefix notation is not necessarily a network boundary
`172.16.40.16/25` is a valid way to describe a host and its mask, but .16 is not the start of a /25. Its containing network is `172.16.40.0/25`. A plan calling .16 the beginning of a new /25 would overlap anything already allocated in .0–.127.
:::

For requirements of 100, 60, and 10 usable addresses plus a two-endpoint link inside `172.16.40.0/24`, a valid largest-first plan is `.0/25`, `.128/26`, `.192/28`, and `.208/30`. Write every broadcast too: .127, .191, .207, and .211. This exposes accidental overlap before you type an interface command.

**A harder example, across an octet.** The parent is `10.10.0.0/22` (`10.10.0.0–10.10.3.255`, 1,024 addresses). Requirements: 300, 200, 100 and 50 usable addresses, plus three router links. Size first: 300 needs /23 (510), 200 needs /24 (254), 100 needs /25 (126), 50 needs /26 (62), each link /30. Then place largest first, carrying into the next third-octet value whenever a block fills 256 addresses:

| Requirement | Network/prefix | Usable range | Broadcast |
|---|---|---|---|
| 300 | `10.10.0.0/23` | `10.10.0.1–10.10.1.254` | `10.10.1.255` |
| 200 | `10.10.2.0/24` | `10.10.2.1–10.10.2.254` | `10.10.2.255` |
| 100 | `10.10.3.0/25` | `10.10.3.1–10.10.3.126` | `10.10.3.127` |
| 50 | `10.10.3.128/26` | `10.10.3.129–10.10.3.190` | `10.10.3.191` |
| Link 1 | `10.10.3.192/30` | `.193–.194` | `.195` |
| Link 2 | `10.10.3.196/30` | `.197–.198` | `.199` |
| Link 3 | `10.10.3.200/30` | `.201–.202` | `.203` |

The /23 is aligned because a /23 must start on an even third-octet value, and 0 is even. The free space is `10.10.3.204–10.10.3.255`, recorded as `10.10.3.204/30`, `10.10.3.208/28` and `10.10.3.224/27`. Check the total: `512 + 256 + 128 + 64 + 12 = 972` used plus `4 + 16 + 32 = 52` free is 1,024.

**Try it.** Allocate `172.16.10.0/24`, largest first from the bottom, for LANs of 50, 25 and 10 usable addresses and two router links. Write each network and broadcast.

:::solution
50 needs /26: `172.16.10.0/26`, broadcast .63. 25 needs /27: `.64/27`, broadcast .95. 10 needs /28: `.96/28`, broadcast .111. The links are `.112/30` (broadcast .115) and `.116/30` (broadcast .119). Free space is `.120/29` and `.128/25`. If you placed the /28 at .64 before the /27, the /27 would have to skip to .96 and leave a gap at .80–.95: that is why largest-first matters.
:::

Some requirements cannot fit. Two LANs needing 100 addresses each require two /25s, consuming all 256 addresses of a /24. A third LAN needing 50 addresses adds a /26: 320 total addresses are required. Reordering or summarizing does not create space. Obtain an appropriate larger block or revise the requirements. An available, aligned /23 has 512 total addresses and can contain those three allocations.

## Summarization: keep the shared bits

A **summary route** describes several subnets with one shorter prefix, so a distant router can hold one route instead of many. Summarization is subnetting run backwards: instead of adding network bits to split a block, you keep only the bits the subnets share. Configuring a summary belongs in the routing chapters; here you calculate which prefix covers a set of subnets.

For `10.44.8.0/24` through `10.44.11.0/24`, look at the third octet in binary. The values 8, 9, 10, and 11 share six leading bits. Together with the first two octets, that gives `16 + 6 = 22` shared bits.

```text
8  = 00001000
9  = 00001001
10 = 00001010
11 = 00001011
     ------     six shared leading bits
```

The exact summary is `10.44.8.0/22`, covering `10.44.8.0–10.44.11.255`. Four /24s contain `4 × 256 = 1,024` addresses; a /22 also contains 1,024. The starting value 8 is aligned to a third-octet increment of 4. Both the size and the boundary agree.

Now shift the requirement to `10.44.9.0/24` through `10.44.12.0/24`. These four networks straddle a /22 boundary. The smallest single containing prefix is `10.44.8.0/21`, which also includes the .8, .13, .14, and .15 /24s. An exact cover would instead use `10.44.9.0/24`, `10.44.10.0/23`, and `10.44.12.0/24`.

Subnets of different lengths summarize the same way, because only the lowest and highest addresses matter. Take `192.168.8.0/23`, `192.168.10.0/24`, `192.168.11.0/25` and `192.168.11.128/25`. The lowest address is `192.168.8.0` and the highest is `192.168.11.255`. In the third octet, 8 is `00001000` and 11 is `00001011`: six shared bits, so the summary is `192.168.8.0/22`. Its 1,024 addresses equal `512 + 256 + 128 + 128`, so the summary is exact.

The procedure, in order: write the lowest and highest addresses; find the first octet where they differ; count the leading bits that match in that octet and add 8 for every octet before it; set all later bits to zero for the summary's network address; then check that the summary covers nothing you did not intend.

**Try it.** Summarize `10.20.16.0/24` through `10.20.23.0/24` in one prefix, and say whether it is exact.

:::solution
16 is `00010000` and 23 is `00010111`, sharing five leading bits, so `16 + 5 = 21` and the summary is `10.20.16.0/21`. It covers `10.20.16.0–10.20.23.255`, eight /24s, exactly the listed networks.
:::

A summary that covers more than you own is a real risk. The router advertising it attracts traffic for every address in the range, including networks that live elsewhere or do not exist. Write down the exact range a summary covers before you use it.

## Private, public and special-purpose ranges

There are not enough IPv4 addresses for every device to have a globally unique one. **Private IPv4 addresses** are the three ranges that RFC 1918 sets aside for internal use, so any organization can use them without asking anyone. Different organizations reuse the same private addresses independently. Inside one connected organization, each subnet must still be unique.

| Private block | First address | Last address |
|---|---|---|
| `10.0.0.0/8` | `10.0.0.0` | `10.255.255.255` |
| `172.16.0.0/12` | `172.16.0.0` | `172.31.255.255` |
| `192.168.0.0/16` | `192.168.0.0` | `192.168.255.255` |

Only the second-octet values 16–31 of the 172 range are private. The /12 explains why: it fixes the first four bits of the second octet at `0001`, and the values with that pattern are `00010000` (16) through `00011111` (31). Thus `172.31.200.1` is private, but `172.32.5.10` is outside RFC 1918. Likewise, `192.169.1.1` is not in `192.168.0.0/16`. Being outside RFC 1918 does not make an address usable on the Internet: the special-purpose blocks below are not private either.

Public addresses are globally unique because they are allocated, by IANA to regional registries, then to providers, then to customers. You cannot pick a public address that merely looks unused.

| Address or block | Recognition needed here |
|---|---|
| `127.0.0.0/8` | Loopback; traffic remains within the host |
| `169.254.0.0/16` | IPv4 link-local; may indicate a client did not obtain DHCP configuration |
| `100.64.0.0/10` | Shared space, .64–.127 in the second octet; often used with provider NAT |
| `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` | Documentation examples, not ordinary public deployment addresses |
| `0.0.0.0` | Unspecified address: a host that has no address yet |
| `255.255.255.255` | Limited broadcast |
| `224.0.0.0/4` | IPv4 multicast, not ordinary unicast interface addressing |

**Multicast** addresses a group of receivers, unlike unicast to one interface or broadcast to a local broadcast domain. The loopback block in this table, commonly represented by `127.0.0.1`, is for a host communicating with itself. It is distinct from a router's named software loopback interface, which can use another assigned address and be reached through routing.

Keep the address `0.0.0.0` separate from the route prefix `0.0.0.0/0`. The address can indicate that a host has not yet selected its IPv4 address. The /0 prefix contains no fixed network bits and matches every IPv4 destination; it is used for a default route. The prefix changes the meaning of the notation.

Neither link-local nor shared address space is RFC 1918 space. Link-local is the one you will meet in troubleshooting. DHCP hands a client its address settings automatically; each assignment is a **lease**, valid for a set period. A client that asks for a lease and gets no answer assigns itself an address from `169.254.0.0/16`, which Windows calls Automatic Private IP Addressing (APIPA). A PC showing `169.254.x.x` is therefore telling you it did not reach a DHCP server. Check its link and the server before anything else. Chapter 24 teaches DHCP itself.

Private addresses route normally between your own LANs and sites. Internet providers do not route them, so the Internet edge translates them. **Network Address Translation (NAT)** replaces a private source address with a public one, and **Port Address Translation (PAT)** lets many clients share one public address by tracking transport ports. Chapter 06 teaches ports and Chapter 26 teaches translation. NAT is needed only at that edge, not between internal subnets, and it is not a firewall.

If two sites use the same private subnet, connecting them breaks communication between them: a host treats the remote address as local and sends ARP for it instead of using its gateway. The clean fix is to renumber one site.

**Try it.** (a) Which of these are RFC 1918 private addresses: `172.20.9.1`, `172.15.0.9`, `192.168.255.254`, `10.255.0.1`, `192.169.0.1`? (b) A PC shows the address `169.254.37.12`. What does that tell you, and what do you check first? (c) `100.64.9.9` is outside RFC 1918. Is it an ordinary public address? (d) What is the difference between the address `0.0.0.0` and the prefix `0.0.0.0/0`? (e) On a PC, `ping 127.0.0.1` succeeds. Has the ping tested the cable or the switch? (f) Two offices both use `192.168.1.0/24` and are then connected. A host in one office pings `192.168.1.50` in the other. What does the host do with the packet, and what is the clean fix? (g) Inside one organization, does a host in `10.1.1.0/24` need NAT to reach a server in `10.2.2.0/24`?

:::solution
(a) `172.20.9.1`, `192.168.255.254` and `10.255.0.1`. In `172.15.0.9` the second octet is below 16, and `192.169.0.1` is outside `192.168.0.0/16`.

(b) The PC asked for a DHCP lease, got no answer and gave itself a link-local address. Check its link and the DHCP server.

(c) No. It is in the shared space `100.64.0.0/10`, which providers often use with their own NAT.

(d) The address means a host that has no address yet. The /0 prefix matches every IPv4 destination and is used for a default route.

(e) No. Loopback traffic stays inside the host, so the ping never reaches the cable or the switch.

(f) The host sees `192.168.1.50` as an address on its own LAN, so it sends an ARP request there and never uses its gateway. The remote host never hears the request. Renumber one site.

(g) No. Private addresses route normally between internal subnets. NAT is needed only at the Internet edge.
:::

## Ten drills

Use the table to check your work after attempting each calculation. In allocation questions, all stated usable-address requirements include gateways.

| # | Task | Answer and check |
|---|---|---|
| 1 | Network and broadcast for `192.168.10.77/27` | `192.168.10.64`, `.95`; increment 32 |
| 2 | Network and broadcast for `172.16.77.210/23` | `172.16.76.0`, `172.16.77.255`; increment 2 |
| 3 | Network and broadcast for `10.4.200.77/20` | `10.4.192.0`, `10.4.207.255`; increment 16 |
| 4 | /28 subnets inside one /22 | `2^(28−22) = 64`; each has 14 usable addresses |
| 5 | Smallest subnet for 500 usable addresses | /23 gives 510; /24 gives only 254 |
| 6 | `192.168.72.0/24`: needs 60, 28, 12, 6, and one /30 | `.0/26`, `.64/27`, `.96/28`, `.112/29`, `.120/30` |
| 7 | Exact summary of `172.16.32.0/24–172.16.47.0/24` | `172.16.32.0/20`; 16 aligned /24s |
| 8 | Smallest single cover of `10.44.9.0/24–10.44.12.0/24` | `10.44.8.0/21`; contains additional networks |
| 9 | RFC 1918: `172.31.255.1`, `172.32.0.1`, `100.64.5.5` | Only `172.31.255.1` |
| 10 | Is `10.44.8.160/27` inside `10.44.8.128/26`? | Yes: .160–.191 is inside .128–.191 |

## Verify and troubleshoot

A plan is only correct once the devices match it, so read the masks back from the router. On a router, `show ip interface brief` checks addresses and state, while `show ip interface` includes the prefix. `show running-config` shows the configured dotted mask. The routing table shows connected prefixes when the corresponding interfaces are operational.

For the Guests LAN from the VLSM section's `192.168.40.0/24` plan, on the router's Gi0/1, the command sequence is:

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 192.168.40.129 255.255.255.192
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface gigabitethernet0/1
R1# show ip route
```

Abbreviated output with Engineering on Gi0/0, Guests on Gi0/1 and Sales on Gi0/2:

```output R1# show ip route
...
C        192.168.40.0/25 is directly connected, GigabitEthernet0/0
L        192.168.40.1/32 is directly connected, GigabitEthernet0/0
C        192.168.40.128/26 is directly connected, GigabitEthernet0/1  ← Guests has a /26
L        192.168.40.129/32 is directly connected, GigabitEthernet0/1  ← the router's own address
C        192.168.40.192/27 is directly connected, GigabitEthernet0/2
L        192.168.40.193/32 is directly connected, GigabitEthernet0/2
```

If Gi0/1 were configured with /25, its range would be .128–.255 and overlap the Sales /27. Check the masks on existing interfaces before blaming the new address. If IOS rejects an address command, verify the retained configuration; a failed replacement may leave the previous address in place.

For a host fault, compute both the PC's subnet and the gateway's location. `192.168.41.140/25` belongs to `192.168.41.128/25`, while gateway `192.168.41.1` belongs to `192.168.41.0/25`. The correct repair must follow the intended LAN plan, not simply widen the mask until the numbers seem to fit. If the plan puts this LAN in the lower /25, renumber the host into `.1–.126`, for example `192.168.41.10/25`, and keep gateway `192.168.41.1`.

Test local and remote destinations separately. A PC whose mask is too wide still pings its own LAN, so a successful local ping does not clear the mask. Read the configured values, make one change, then repeat the same tests.

| Symptom | Check | Likely cause |
|---|---|---|
| IOS rejects an address with `overlaps with GigabitEthernet0/x` | Ranges of the proposed and the named interface | Prefix too short, or the plan placed two subnets on shared addresses |
| IOS rejects an address with `Bad mask` | Network and broadcast of the proposed subnet | The address is that subnet's network or broadcast address |
| A connected route shows a prefix you did not plan | `show running-config` for the interface's dotted mask | Mask typed wrong, for example 255.255.255.0 instead of .192 |
| One LAN reaches its gateway but no other LAN | The PC's gateway, then whether the gateway is inside the PC's subnet | Gateway left from an old plan after renumbering |
| A PC shows mask 255.0.0.0 on a 10.x address | The PC's IP configuration | The class A default was accepted instead of the planned mask |
| Hosts on two sites cannot reach each other across a new link | Both sites' address tables | The same private subnet used at both sites |

**Try it.** Use R1's routing table above. (a) Which interface command shows an address with its prefix length, and which command shows the dotted mask that was configured? (b) Which subnet is on Gi0/1, and what is its usable range? (c) Someone configures Gi0/1 with `192.168.40.129 255.255.255.128` instead. Which range does that mask claim, and which existing subnet does it overlap? (d) IOS answers `Bad mask` to `ip address 192.168.40.191 255.255.255.192`. Why? (e) A PC has `192.168.41.140/25` and the gateway `192.168.41.1`. What is wrong? The plan puts this LAN in the lower /25. What is the repair? (f) A PC's mask is wider than the plan says, and the PC pings a neighbor on its own LAN. Does that prove the mask is right? (g) On another router, a connected route shows a /24 where the plan says /26. What is the likely cause, and where do you look?

:::solution
(a) `show ip interface` shows the prefix length. `show running-config` shows the dotted mask.

(b) `192.168.40.128/26`, the Guests LAN. Its usable range is `.129` to `.190`.

(c) `.128` to `.255`, which overlaps the Sales subnet `192.168.40.192/27` on Gi0/2.

(d) `.191` is the broadcast address of `192.168.40.128/26`, so it cannot be an interface address.

(e) The PC is in `192.168.41.128/25` and its gateway is in `192.168.41.0/25`, so the gateway is outside the PC's subnet. Renumber the PC into `.1` to `.126`, for example `192.168.41.10/25`, and keep the gateway. Do not widen the mask.

(f) No. A PC whose mask is too wide still reaches its own LAN. Read the configured mask, and test a remote destination separately.

(g) The mask was typed wrong, for example `255.255.255.0` instead of `255.255.255.192`. Look at the interface in `show running-config`.
:::

## Exam focus

- Calculate the containing network and broadcast with masks that end in different octets.
- Use the parent and child prefixes to count equal-size subnets, and pick a mask that meets a subnet count and a host count together.
- Choose the smallest suitable subnet from the total required usable addresses.
- Allocate VLSM blocks with valid boundaries, no overlap, and room for stated growth.
- Recognize when requirements exceed the parent block's capacity.
- Understand a summary's covered range and distinguish exact from broader coverage.
- Recognize all three RFC 1918 ranges and distinguish private from other special-purpose space.
- Verify masks and connected prefixes, and correct gateway or overlap mistakes using the intended plan.

Carry your address-planning method forward: capacity, boundary, containment, overlap, then device verification. Chapter 06 adds another identifier to the packet walk: the transport port that selects an application endpoint within the addressed host.
