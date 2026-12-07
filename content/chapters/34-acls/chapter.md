---
id: acls
number: 34
title: Access control lists
subtitle: Turn an access policy into IPv4 rules, then test the packet path in both directions.
part: security
domain: services
minutes: { lesson: 125, lab: 55 }
summary: Configure standard and extended IPv4 ACLs, calculate wildcard matches, edit named and numbered lists, choose interface direction, restrict VTY access, and verify the intended policy without mistaking TCP flags or counters for session tracking.
objectives:
  v1: ["5.6"]
  v2: ["4.6"]
prereqs: [static-routing-ipv4, tcp-udp-ports, ios-essentials, nat-pat]
sectionIds:
  "Start with the access policy": why-a-router-needs-a-filter
  "First match and implicit deny": how-an-acl-is-evaluated
  "Wildcard masks": wildcard-masks
  "Standard ACLs": standard-acls
  "Extended ACLs and return traffic": extended-acls
  "Names, sequence numbers and safe edits": named-acls-sequence-numbers-and-editing
  "Interfaces, direction and VTY access": applying-an-acl-interfaces-direction-and-the-vty-lines
  "Verify and troubleshoot": verify-and-troubleshoot
  "Exam focus": exam-focus
sources:
  - { title: "Cisco CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: IP Access List Overview, IOS 15M&T", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/15-mt/sec-data-acl-15-mt-book/sec-access-list-ov.html" }
  - { title: "Cisco: Creating an IP Access List and Applying It to an Interface", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/15-mt/sec-data-acl-15-mt-book/sec-create-ip-apply.html" }
  - { title: "Cisco: IP Access List Entry Sequence Numbering", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/15-mt/sec-data-acl-15-mt-book/sec-acl-seq-num.html" }
  - { title: "Cisco: Configure IP Access Lists", url: "https://www.cisco.com/c/en/us/support/docs/security/ios-firewall/23602-confaccesslists.html" }
  - { title: "Cisco: Harden IOS Devices, management access controls", url: "https://www.cisco.com/c/en/us/support/docs/ip/access-lists/13608-21.html" }
  - { title: "Cisco: Commonly Used IP ACLs, TCP flag matching", url: "https://www.cisco.com/c/en/us/support/docs/ip/access-lists/26448-ACLsamples.html" }
  - { title: "Cisco: Classic IOS locally generated packet behavior", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960xr/software/15-2_5_e/configuration_guide/b_1525e_consolidated_2960xr_cg/b_1525e_consolidated_2960xr_cg_chapter_01000000.pdf" }
  - { title: "Cisco: Clear access-list counters command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/a1/sec-a1-cr-book/sec-cr-c1.html" }
  - { title: "Cisco: Catalyst 9000 Access Control Lists Configuration Guide", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/security/acls/acls-configuration-guide/access-control-lists.html" }
---

A router forwards every packet it has a route for. That is its job, but it means that once two LANs are routed together, any client can reach any port on any server. Suppose the rule is that clients may browse the web server but must not ping it or reach anything else on it. Routing cannot express that. You need the router to look at each packet's addresses, protocol and port and decide whether to forward or drop it. An access control list (ACL) is the list of those decisions.

You have already written small ACLs to select traffic for NAT and to restrict an SNMP community. This chapter covers ACLs as packet filters: how the router matches a packet against the list, how wildcard masks select addresses, the difference between standard and extended lists, and where and in which direction to apply one. By the end you will be able to turn a short written policy into a numbered or named ACL, apply it to the right interface, and work out which line any given packet matches.

## Start with the access policy

:::facts
- An access control entry (ACE) contains matching conditions and a `permit` or `deny` action. An ACL is a list of those entries.
- For an IPv4 interface filter, the first matching entry decides; traffic matching no entry is implicitly denied.
- Standard IPv4 ACLs match source addresses. Extended IPv4 ACLs can also match destinations, IP protocols and relevant protocol fields.
- Standard numbered ranges: `1–99`, `1300–1999`. Extended numbered ranges: `100–199`, `2000–2699`.
- Wildcard bit `0` means compare; bit `1` means ignore. `host` compares all 32 address bits; `any` ignores all 32.
- `ip access-group NAME in|out` attaches an interface filter. `access-class NAME in` restricts incoming VTY management access.
- Ordinary interface ACLs do not keep a connection table. TCP `established` tests ACK or RST, not a remembered session.
:::

Every example in this chapter uses one router. R1 G0/0 (`10.100.10.1`) faces the client LAN `10.100.10.0/24`, where PC-A is `10.100.10.10` and PC-B is `10.100.10.11`. R1 G0/1 (`10.100.20.1`) faces the server LAN `10.100.20.0/24`, where WEB is `10.100.20.20` and FILES is `10.100.20.30`. The lab builds exactly this network.

The first policy is: allow the clients to use HTTP on WEB, deny their other traffic to WEB, and leave other destinations, including FILES, available. This needs an extended ACL because source addresses alone cannot distinguish HTTP from ping or one server from another.

Before you configure anything, write down what must keep working: the application's requests, their replies, DNS if names are used, and your own management connection. Then decide the default. “Permit the listed services and deny everything else” needs no final permit, because an ACL denies whatever it does not match. “Block these exceptions and allow the rest” needs a final `permit ip any any`.

An ACL only filters when an interface refers to it. NAT, QoS and VPN features also refer to ACLs, but there a match selects traffic for that feature: a `deny` in a NAT ACL means “do not translate”, not “drop”. Read the command that references the ACL before you interpret its entries.

## First match and implicit deny

Two rules decide every packet: the first matching entry wins, and a packet that matches nothing is dropped. The router reads the entries from the top and stops at the first match. A matching permit lets the packet continue through processing; it does not supply a missing route or override a later filter. A matching deny discards it. A nonempty list also has an implicit deny at its end, even when no deny appears in the displayed configuration.

```output CLIENTS-IN rules
10 permit tcp 10.100.10.0 0.0.0.255 host 10.100.20.20 eq 80
20 deny ip 10.100.10.0 0.0.0.255 host 10.100.20.20
30 permit ip any any
```

A TCP request from `10.100.10.11:51000` to `10.100.20.20:80` matches entry 10. An ICMP echo from the same client to the same server misses 10 because ICMP is not TCP, then matches deny 20. A packet to `10.100.20.30` misses both destination tests and reaches permit 30. All fields on an entry must match; matching the destination alone is insufficient.

A longer list shows the same procedure with more chances to go wrong. Suppose this five-entry list, LAB-IN, is applied inbound on G0/0, so it sees every packet the clients send toward R1:

```output LAB-IN, applied inbound on G0/0
10 deny   icmp host 10.100.10.11 host 10.100.20.20 echo
20 permit tcp 10.100.10.0 0.0.0.255 host 10.100.20.20 eq 80
30 permit tcp host 10.100.10.10 host 10.100.20.30 eq 22
40 deny   ip 10.100.10.0 0.0.0.255 10.100.20.0 0.0.0.255
50 permit ip any any
```

Walk six packets through it. For each one, test the entries in order and stop at the first whose every field matches.

| Packet | Entries tested | First match | Result |
|---|---|---|---|
| PC-B ICMP echo → WEB | 10: ICMP echo, source .11, destination WEB all match | 10 | Dropped |
| PC-B TCP 51000 → WEB port 80 | 10: not ICMP. 20: TCP, source in /24, WEB, port 80 | 20 | Forwarded |
| PC-A TCP 51200 → FILES port 22 | 10: not ICMP. 20: wrong destination. 30: all match | 30 | Forwarded |
| PC-B TCP 51300 → FILES port 22 | 10, 20: miss. 30: source is .11, not .10. 40: TCP is IP, source and destination in range | 40 | Dropped |
| PC-A ICMP echo → WEB | 10: source is .10, not .11. 20, 30: not TCP. 40: match | 40 | Dropped |
| PC-A TCP → R1 `10.100.10.1` port 22 | 10–40: destination not in `10.100.20.0/24`. 50: match | 50 | Delivered to R1 |

The fifth packet is the one people get wrong. Entry 10 denies only PC-B's ping, so it is tempting to conclude that PC-A's ping is allowed. It is not: nothing permits it before the broad deny 40 catches it. An entry says nothing about packets it does not match; they simply move on to the next line. The sixth packet shows the job of entry 50. Delete it and that packet matches nothing, so the implicit deny drops it, and with it every other packet the list does not explicitly permit.

Order matters as much as content. Move CLIENTS-IN's permit 30 to the top and deny 20 becomes unreachable, because every packet matches `permit ip any any` first. The router does not search for the most specific ACL entry as it searches for the longest matching route. Specific exceptions therefore normally precede broader rules. Likewise, a list containing only denies blocks all IPv4 traffic evaluated by that filter: an unmatched packet reaches the implicit deny.

One exception catches people out. If an interface refers to an ACL that does not exist or has no entries, IOS filters nothing: the implicit deny applies only once the list has at least one entry. So a mistyped ACL name on `ip access-group` silently leaves the interface open. For the same reason, do not build a restrictive list line by line on a live interface, because after the first `permit` everything else is denied. Write the whole list first, then apply it.

**Try it.** Walk each packet through LAB-IN above and give the first entry that matches and the result. (a) PC-A, TCP to WEB port 443. (b) PC-B, ICMP echo to FILES. (c) PC-A, UDP to `8.8.8.8` port 53. (d) PC-B, ICMP echo to R1's own address `10.100.10.1`. (e) Entry 50 is removed. What changes for (c) and (d)?

:::solution
(a) Entry 40, dropped. Entry 10 is ICMP, entry 20 wants port 80, entry 30 wants FILES. Entry 40 matches any IP packet from the client LAN to the server LAN.

(b) Entry 40, dropped. Entry 10 names WEB as the destination, so it misses a ping to FILES, and entries 20 and 30 are TCP.

(c) Entry 50, forwarded. The destination is outside `10.100.20.0/24`, so entries 10 to 40 all miss.

(d) Entry 50, delivered to R1. Entry 10 denies PC-B's ping to WEB only, and entry 40 needs a destination in the server LAN.

(e) Both packets now match nothing and meet the implicit deny. The clients lose every destination outside the server LAN, including their own gateway.
:::

## Wildcard masks

An ACL entry rarely names one address. It names a set of addresses with an address and a **wildcard mask**. An IPv4 address is 32 bits, and the wildcard says which of those bits the ACL compares. For the pair `10.100.10.64 0.0.0.31`, the first three octets must match exactly. In the final octet, `64` is `01000000` and `31` is `00011111`. The first three bits must therefore be `010`; the remaining five may vary. That matches `.64` through `.95`.

For a subnet, subtract its mask from `255.255.255.255`, octet by octet. A /27 mask is `255.255.255.224`; its wildcard is `0.0.0.31`. Write the subnet's network address as the base for clarity. The ACL compares addresses, including the network and broadcast values; it does not automatically remove values that cannot be ordinary host assignments.

| Intended set | Address and wildcard | Matching address range |
|---|---|---|
| One server | `host 10.100.20.20` | Only `10.100.20.20` |
| /24 | `10.100.10.0 0.0.0.255` | `10.100.10.0–10.100.10.255` |
| /27 | `10.100.10.64 0.0.0.31` | `10.100.10.64–10.100.10.95` |
| /30 | `10.100.10.4 0.0.0.3` | `10.100.10.4–10.100.10.7` |
| /20 | `172.16.32.0 0.0.15.255` | `172.16.32.0–172.16.47.255` |
| /21 | `192.168.16.0 0.0.7.255` | `192.168.16.0–192.168.23.255` |

The shortcuts are `host A` = `A 0.0.0.0`, and `any` = `0.0.0.0 255.255.255.255`. Ignored bits in the base do not affect the match: `.77` with wildcard `0.0.0.31` describes the same last-octet set as `.64`, because both begin `010`. Network-aligned notation is easier to review, but alignment is not an additional wildcard matching rule.

Three worked conversions build the skill, each harder than the last.

**Example 1: a whole /24.** Match the server LAN `10.100.20.0/24`. The mask is `255.255.255.0`. Subtract each octet from 255: `0.0.0.255`. The entry is `10.100.20.0 0.0.0.255`, and it matches `10.100.20.0` through `10.100.20.255`. When the prefix falls on an octet boundary, every octet of the wildcard is 0 or 255.

**Example 2: a boundary inside an octet.** Match `172.16.8.0/22`. The mask is `255.255.252.0`; subtracting gives `0.0.3.255`. To find the range, add the wildcard to the base address: `172.16.8.0` + `0.0.3.255` = `172.16.11.255`. The entry `172.16.8.0 0.0.3.255` matches `172.16.8.0` through `172.16.11.255`. Check the base: in the third octet the wildcard ignores the last two bits, so the base must be a multiple of 4. `8` is, so the range starts where you expect. Had you written `172.16.10.0 0.0.3.255`, the router would ignore the same two bits and match the same `8`–`11` block, which surprises anyone who reads the entry as "starting at 10".

**Example 3: from a range of hosts.** Match hosts `10.100.10.32` through `10.100.10.47`. That is 16 addresses, a power of two, so one wildcard can cover it if the range starts on a multiple of 16. `32` is a multiple of 16, so the wildcard is 16 − 1 = 15: `10.100.10.32 0.0.0.15`. Now try `10.100.10.40` through `10.100.10.55`, also 16 addresses. `40` is not a multiple of 16, so no single address and wildcard pair matches exactly that set. Split it into aligned blocks: `40`–`47` is 8 addresses starting on a multiple of 8, and `48`–`55` is the same. The answer is two entries, `10.100.10.40 0.0.0.7` and `10.100.10.48 0.0.0.7`.

**Try it.** Write the address and wildcard for each set: (a) only FILES; (b) every IPv4 address; (c) `192.168.4.0` through `192.168.7.255`; (d) the client hosts `10.100.10.64` through `10.100.10.127`.

:::solution
The answers: (a) `host 10.100.20.30`, which is `10.100.20.30 0.0.0.0`. (b) `any`, which is `0.0.0.0 255.255.255.255`. (c) Four /24s starting on a multiple of 4 in the third octet form a /22, so `192.168.4.0 0.0.3.255`. (d) 64 addresses starting at 64 form a /26, so `10.100.10.64 0.0.0.63`.
:::

A wildcard need not be the inverse of a valid subnet mask. For example, `10.1.1.0 0.0.254.255` compares only the lowest bit of the third octet. That bit is `1`, so it matches odd third octets, including `10.1.1.0/24`, `10.1.3.0/24` and `10.1.255.0/24`. It does not describe one contiguous subnet. For any wildcard pattern, compare packet and base address bits only where the wildcard contains zero; every compared bit must match. The simpler block-range shortcut works only for the corresponding contiguous pattern.

:::trap Using a subnet mask as a wildcard
`10.100.10.0 255.255.255.0` ignores the first three octets and compares the last octet to zero. It matches `192.0.2.0` and excludes `10.100.10.25`. IOS can accept a logically wrong wildcard because noncontiguous wildcards are legitimate syntax.
:::

## Standard ACLs

A standard ACL looks at one field only, the source address. It can permit PC-A and deny other sources, but it cannot tell one destination or service from another. A numbered standard ACL is written with the global command `access-list <1–99> permit|deny <source> [wildcard]`. This example lets only PC-A (`10.100.10.10`) through:

```ios R1
R1# configure terminal
R1(config)# access-list 10 permit host 10.100.10.10
R1(config)# access-list 10 deny any
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip access-group 10 out
R1(config-if)# end
```

Here G0/1 faces the entire server LAN. PC-A can reach both servers; PC-B can reach neither. The explicit deny documents the policy and provides an observable entry. Omitting it gives the same forwarding decision through implicit deny, but usually less useful counter evidence.

The usual placement guideline is to put a standard ACL near the destination. Denying PC-B inbound on the client LAN would also block its traffic to other destinations. Filtering outbound toward the protected LAN confines the effect to that path. A standard list still cannot distinguish two hosts on that same destination LAN: use an extended ACL if one must remain available while the other is blocked.

A named standard ACL holds the same source-only entries under `ip access-list standard NAME`. Keep the two distinctions apart: standard or extended says what the list can match, and numbered or named says how you refer to it. The exam expects all four combinations.

| | Numbered | Named |
|---|---|---|
| Standard (source only) | `access-list 10 permit 10.100.10.0 0.0.0.255` | `ip access-list standard CLIENTS` then `permit 10.100.10.0 0.0.0.255` |
| Extended (protocol, source, destination, ports) | `access-list 101 permit tcp any host 10.100.20.20 eq 80` | `ip access-list extended WEB-ONLY` then `permit tcp any host 10.100.20.20 eq 80` |

The number itself tells IOS the type: 1–99 and 1300–1999 are standard, 100–199 and 2000–2699 are extended. A name tells it nothing, so the `standard` or `extended` keyword is required. In a standard entry, an address with no wildcard means one host: `access-list 10 permit 10.100.10.10` is the same as `permit host 10.100.10.10`, and `show access-lists` displays it without the `host` keyword. Add `remark` lines (`access-list 10 remark Admin PC only`, or `remark` inside named mode) to record why an entry exists; a remark matches nothing.

**Try it.** (a) Say whether each list is standard or extended: ACL 50, ACL 150, ACL 1350 and ACL 2100. (b) Write numbered standard ACL 20 so that it permits only the `10.100.10.0/24` clients. Which entry do you not have to type? (c) What does `access-list 20 permit 10.100.10.10` match? (d) ACL 10 above is applied outbound on G0/1, toward the server LAN. What would go wrong if it were applied inbound on the client LAN's interface? (e) PC-B must reach one server on the server LAN but not the other. Can a standard ACL do that?

:::solution
(a) Standard, extended, standard and extended.

(b) `access-list 20 permit 10.100.10.0 0.0.0.255`. The deny is implicit. Typing `access-list 20 deny any` changes nothing that is forwarded; it adds an entry whose counter you can read.

(c) The single host `10.100.10.10`. In a standard entry an address with no wildcard means one host.

(d) A standard ACL reads the source only, so there it would block the denied clients from every destination, not only from the servers.

(e) No. A standard ACL cannot tell one destination from another. That needs an extended ACL.
:::

## Extended ACLs and return traffic

An extended ACL can match the protocol, the source, the destination and, for TCP and UDP, the ports, so it can express “HTTP to this server only”. Read an extended ACE in this order: action, protocol, source, optional source-port test, destination, optional destination-port test, additional options. Use `ip` for all IPv4 protocols, `tcp` or `udp` when ports matter, and `icmp` when matching messages such as `echo` or `echo-reply`.

```ios R1
R1# configure terminal
R1(config)# access-list 101 permit tcp 10.100.10.0 0.0.0.255 host 10.100.20.20 eq 80
R1(config)# access-list 101 deny ip 10.100.10.0 0.0.0.255 host 10.100.20.20
R1(config)# access-list 101 permit ip any any
R1(config)# end
```

The `eq 80` follows the destination and matches the service port on the server. Moving it after the source would require the client to use source port 80, which ordinary web requests do not. For the reply, the addresses reverse and TCP source port is 80; its destination is the client's chosen port. Treat it as a separate packet through a separate interface direction.

| Operator | Meaning | Example |
|---|---|---|
| `eq` | Equal | `eq 443` |
| `neq` | Not equal | `neq 23` |
| `lt` | Less than | `lt 1024` |
| `gt` | Greater than | `gt 1023` |
| `range` | Inclusive range | `range 10000 10010` |

Port numbers are unambiguous; IOS may display familiar aliases such as `www` for 80 or `domain` for 53. Use TCP 22 for SSH, TCP 80 for HTTP, TCP 443 for HTTPS, and both UDP and TCP 53 when a DNS policy must support both transports. A permit for one transport does not permit the other.

The TCP option `established` matches when **ACK or RST is set**. A normal initial SYN lacks both and misses that entry. A SYN-ACK response matches. However, a packet with a forged ACK also matches, even when no client opened a session. An ordinary ACL does not validate that a packet belongs to a connection. A stateful firewall maintains connection state and applies additional checks; this keyword does not turn the ACL into one.

ICMP echo and echo-reply also need separate consideration. Their meaning does not determine interface direction: a server can send an echo request too. UDP has no TCP flags, so `established` cannot help its replies. If filtering both directions, write the necessary reverse rules explicitly and test them with the intended application.

**Try it.** Write one extended entry for each requirement. (a) Any host may reach WEB with HTTPS. (b) The client LAN may not use Telnet to any destination. (c) The client LAN may send DNS queries over UDP to the server `10.100.20.53`. (d) The replies to (a) cross a list applied in the other direction. Write an entry that permits them, and say which port is now the source port.

:::solution
(a) `permit tcp any host 10.100.20.20 eq 443`.

(b) `deny tcp 10.100.10.0 0.0.0.255 any eq 23`.

(c) `permit udp 10.100.10.0 0.0.0.255 host 10.100.20.53 eq 53`. A policy that must also allow DNS over TCP needs a second entry with `tcp`.

(d) `permit tcp host 10.100.20.20 eq 443 any`. In the reply the addresses are reversed and 443 is the source port; the destination is the client's high-numbered port. `permit tcp host 10.100.20.20 any established` also passes the replies, because each carries ACK.
:::

## Names, sequence numbers and safe edits

A numbered ACL built with `access-list` commands can only be added to at the end. A named ACL has its own configuration mode in which every entry has a sequence number, so you can insert or delete a single line. Give the list a meaningful name and number the entries yourself:

```ios R1
R1# configure terminal
R1(config)# ip access-list extended CLIENTS-IN
R1(config-ext-nacl)# 10 permit tcp 10.100.10.0 0.0.0.255 host 10.100.20.20 eq 80
R1(config-ext-nacl)# 20 deny ip 10.100.10.0 0.0.0.255 host 10.100.20.20
R1(config-ext-nacl)# 30 permit ip any any
R1(config-ext-nacl)# end
```

On IOS supporting ACL sequence editing, `15 permit icmp host 10.100.10.10 host 10.100.20.20 echo` inserts an exception before deny 20. `no 20` in this ACL's configuration mode removes that entry. `ip access-list resequence CLIENTS-IN 100 10` in global configuration renumbers entries starting at 100 in increments of 10, preserving their relative order. It is housekeeping, not a policy change. Without explicit numbers, IOS commonly assigns increments of ten; always inspect the actual list before editing. An entry typed without a number is added after the last existing entry, so a permit added that way to CLIENTS-IN lands below `permit ip any any` and never matches anything new. Give it a number that places it where it must be evaluated.

Numbered ACLs can also be edited through named-list configuration mode on supported IOS: `ip access-list extended 101`. In contrast, the global command `no access-list 101` deletes the whole ACL, and so does `no access-list 101` followed by the text of one entry. To remove one line, go into the list's configuration mode and use `no` with its sequence number.

For a substantial change, build a complete replacement under a new name, review it, then change the interface reference. Keep console access while changing management rules. Do not delete the live list first and create an unfiltered interval. Simulator support for individual editing commands varies; if resequencing is unavailable, keep the existing numbers or build a replacement list offline.

**Try it.** Use CLIENTS-IN as configured above. (a) PC-A (`10.100.10.10`) must be able to ping `10.100.20.20`. Which sequence number do you give the new permit, and what happens to the same entry typed without a number? (b) Which command removes only entry 20, and in which mode do you type it? (c) What does `no access-list 101` followed by the text of one entry remove? (d) Start again from the three entries in the listing. After `ip access-list resequence CLIENTS-IN 100 10`, what are their sequence numbers, and has the policy changed? (e) You must rewrite most of a list that is filtering live traffic. In what order do you work?

:::solution
(a) Any unused number below 20, such as 15, so that the permit is read before the deny. Without a number the entry goes after entry 30. The ping is denied by entry 20 first, so the new line is never reached.

(b) `no 20`, typed in the list's own mode after `ip access-list extended CLIENTS-IN`.

(c) The whole of ACL 101, not the one entry.

(d) 100, 110 and 120. No: the entries keep their order, so the list filters exactly as before.

(e) Build the complete replacement under a new name and review it. Then change the interface's `ip access-group` command to the new name. Do not delete the live list first, because that leaves the interface unfiltered in between.
:::

## Interfaces, direction and VTY access

“In” and “out” are relative to the interface on the device doing the filtering. Follow the packet, not the location of the user. The request enters R1 G0/0 and leaves G0/1. Its reply enters G0/1 and leaves G0/0.

```diagram
{ "type": "topology", "title": "Request and reply use opposite directions", "caption": "CLIENTS-IN on G0/0 inbound checks the request. It is not automatically evaluated for the return packet leaving G0/0.", "nodes": [ { "id": "C", "kind": "pc", "label": "Client", "sub": "10.100.10.10", "x": 1, "y": 3 }, { "id": "R", "kind": "router", "label": "R1", "x": 6, "y": 3 }, { "id": "S", "kind": "server", "label": "WEB", "sub": "10.100.20.20", "x": 11, "y": 3 } ], "links": [ { "from": "C", "to": "R", "toLabel": "G0/0 in", "accent": true }, { "from": "R", "to": "S", "fromLabel": "G0/1 out", "accent": true } ], "trace": { "flows": [ { "path": ["C", "R", "S"], "back": true, "label": "Request, then its reply", "tags": { "R": "In G0/0 · CLIENTS-IN · out G0/1" }, "backTags": { "R": "In G0/1 → out G0/0 · no CLIENTS-IN" } } ] } }
```

For ordinary routed IPv4 interface ACLs, there is one inbound and one outbound list per interface. Another IPv4 `ip access-group` in the same direction replaces that reference; it does not append a second independent list. In the normal forwarding path, inbound filtering precedes the route lookup and outbound filtering follows selection of the egress interface. Place extended filters near the source when that enforces the intended policy efficiently; placement is a guideline, not a syntax restriction.

The two placement rules follow from what each type can see. A standard ACL knows only the source, so near the source it would block that source from every destination; that is why the Standard ACLs section put it near the destination. An extended ACL names the destination and service, so it can sit near the source without collateral damage, and there it discards unwanted packets before they use bandwidth and router work crossing the network.

Work one placement decision on the chapter topology. The policy: PC-B must not reach FILES; everything else stays open.

1. Try a standard ACL. It can only say "deny `10.100.10.11`". Inbound on G0/0 would also cut PC-B off from WEB and from R1 itself. Outbound on G0/1, the interface nearest the destination, is better but still blocks PC-B from WEB, because WEB and FILES share that LAN. A standard ACL cannot meet this policy on R1.
2. Use an extended ACL: `deny ip host 10.100.10.11 host 10.100.20.30`, then `permit ip any any`.
3. Place it near the source: inbound on G0/0. PC-B's packets to FILES are dropped as they arrive, before the route lookup, and nothing else is affected.
4. Check the reply direction. FILES never receives PC-B's request, so there is no reply to filter, and other replies leaving G0/0 are not checked by an inbound list.

To find the direction, stand on the router and watch the packet. Arriving at an interface is `in`; leaving through one is `out`. A packet from PC-A to WEB is inbound on G0/0 and outbound on G0/1, so an ACL meant for it can go in either place, and the two choices differ only in which other traffic also crosses that interface and direction.

A VTY access class protects sessions terminating on the router. The following allows only PC-A as a source; SSH and authentication must also be configured, as the lab demonstrates:

```ios R1
R1# configure terminal
R1(config)# ip access-list standard VTY-ADMINS
R1(config-std-nacl)# permit host 10.100.10.10
R1(config-std-nacl)# exit
R1(config)# line vty 0 4
R1(config-line)# access-class VTY-ADMINS in
R1(config-line)# end
```

Because VTY-ADMINS ends in an implicit deny, every source except PC-A is refused a session, whether it tries SSH or Telnet. The console line is not a VTY line and is unaffected, which is why you make management changes from the console. Keep the commands apart: `ip access-group` is an interface command and `access-class` is a line command; neither works in the other's mode.

Apply the restriction to every VTY range present on the device; check `show line` and the running configuration. `in` here means incoming management connections. It is not an interface direction and does not filter transit web traffic. An interface ACL can still reject the SSH packet before it reaches the VTY control.

**Try it.** On the chapter topology, choose the type of list, the place and the direction. (a) Only PC-A may open an SSH session to R1. (b) The client LAN must not reach FILES on any port, and everything else stays open. (c) A list meant to stop client requests to WEB is applied `out` on G0/0, and its counters stay at zero. Why? (d) G0/0 already has CLIENTS-IN applied inbound, and someone enters a second `ip access-group` with another list in the same direction. What happens?

:::solution
(a) A standard ACL that permits `host 10.100.10.10`, applied with `access-class` `in` on every VTY range. It filters sessions to the router itself, whichever interface they arrive on.

(b) An extended ACL: `deny ip 10.100.10.0 0.0.0.255 host 10.100.20.30`, then `permit ip any any`, inbound on G0/0. A standard list could not name FILES, and near the source the packets are dropped before R1 routes them.

(c) Client requests arrive on G0/0. An `out` list there sees only packets leaving toward the clients, which are replies. Apply it `in` on G0/0, or `out` on G0/1.

(d) The new list replaces CLIENTS-IN. An interface holds one IPv4 list per direction, so the second command does not add a second filter.
:::

## Verify and troubleshoot

Check both definition and attachment. `show access-lists CLIENTS-IN` shows entries and supported counters; `show ip interface gigabitethernet0/0` identifies its inbound and outbound lists. An ACL's existence alone proves no attachment.

```output Excerpt after controlled tests
Extended IP access list CLIENTS-IN  ← type and name; a numbered list shows its number here
    10 permit tcp 10.100.10.0 0.0.0.255 host 10.100.20.20 eq www (12 matches)  ← port 80 displayed as its alias www
    15 permit icmp host 10.100.10.10 host 10.100.20.20 echo (4 matches)  ← the inserted exception sits between 10 and 20
    20 deny ip 10.100.10.0 0.0.0.255 host 10.100.20.20 (4 matches)
    30 permit ip any any (8 matches)  ← no line for the implicit deny
```

Read it from the top. The first line says whether the list is standard or extended and gives its name or number. Each entry starts with its sequence number, which is the number you use to insert before it or delete it. The match count in brackets appears only after the entry has matched at least once. The implicit deny never appears and has no counter, which is one reason to end a list with an explicit `deny ip any any` when you need to see what it drops.

The list's definition says nothing about where it is used. `show ip interface` answers that, per interface:

```output R1# show ip interface gigabitethernet0/0 (excerpt)
GigabitEthernet0/0 is up, line protocol is up  ← interface usable
  Internet address is 10.100.10.1/24
  Outgoing access list is not set  ← nothing filters packets leaving G0/0
  Inbound  access list is CLIENTS-IN  ← this list checks packets arriving on G0/0
```

If the inbound line names a list that `show access-lists` does not display, the reference points to an ACL that does not exist, and the interface filters nothing. `show running-config interface gigabitethernet0/0` shows the same attachment as the `ip access-group CLIENTS-IN in` line.

Each entry counts the packets it has matched. Note the counters, run one test, and read them again: the entry whose count rose is the one your packet matched. One web page is many packets, so do not expect the count to rise by one. A rising permit counter shows the packet passed this ACL, not that the application worked. A zero counter may mean no matching traffic arrived, the list is attached elsewhere, or an earlier rule matched.

Test from a host whose packet traverses the intended interface. Router-originated probes can have a different source address and processing path; classic IOS outbound filters commonly exclude locally generated traffic. Never use a successful router ping alone to prove a host's ACL path is permitted. For a failure, check links, addressing, routes and application service as well as the forward and return filters. An ICMP error may help localize a rejection, but a timeout does not prove a request passed: loss or filtering anywhere can produce silence.

Most ACL faults fall into a few patterns. Each has a symptom you can observe and a check that points straight at it.

| Symptom | Check | Cause and fix |
|---|---|---|
| The list never matches; its counters stay at zero while traffic flows | `show ip interface` for the direction; trace the packet's entry and exit interfaces | Wrong direction or interface: an `out` list on G0/0 never sees client requests, which arrive on G0/0. Re-apply it `in`, or on the interface the packet leaves |
| A permit you added has no effect | `show access-lists`: which entry above it is counting? | Wrong order: an earlier deny matches first. Insert the permit with a lower sequence number |
| Everything is blocked after a small deny was added | Is there a final permit? | The implicit deny now drops all unmatched traffic. Add `permit ip any any` if the policy is "block the exceptions" |
| Requests leave, but the application fails | Filters on the reply path, in the reply's direction | Forgotten permit for return traffic: replies have reversed addresses and ports and need their own permit |
| OSPF neighbors drop about 40 seconds after an inbound ACL is applied | `show ip ospf neighbor`; does the inbound list permit OSPF? | Forgotten permit for routing-protocol traffic: hellos to `224.0.0.5` (IP protocol 89) hit the implicit deny. Add `permit ospf any any` |
| One host is missed, or an extra host matches | Convert the wildcard back to a range | Wildcard off by one bit: `10.100.10.0 0.0.0.127` covers only `.0`–`.127`, so `.200` is not matched; `0.0.0.255` was intended |
| The interface filters nothing at all | Does `show access-lists` show the name used in `ip access-group`? | Mistyped or empty ACL: a reference to a missing list permits everything |

The routing-protocol fault is easy to miss because only traffic through the router is in your mind while writing the list. An inbound ACL also checks packets addressed to the router itself, including OSPF hellos, so an extended list on an OSPF interface needs a permit for them. Outbound lists do not have this problem, because packets the router generates are not checked by its outbound ACLs.

**Try it.** Use the CLIENTS-IN output above. (a) PC-A (`10.100.10.10`) sends one ping to `10.100.20.20`, and then another client, `10.100.10.50`, does the same. Which entry's counter rises each time? (b) Which command shows whether CLIENTS-IN is applied to G0/0, and in which direction? (c) An interface's `ip access-group` command names `CLIENT-IN`, a list that does not exist. What does the interface filter? (d) CLIENTS-IN is applied `out` on G0/0 by mistake. The clients on G0/0 now reach `10.100.20.20` on every port, and the counters of entries 10, 15 and 20 stay at zero. Why? (e) You apply an inbound extended ACL to a router interface that has an OSPF neighbor, and the neighbor drops about 40 seconds later. Why, and what is the fix? (f) An entry reads `permit ip 10.100.10.0 0.0.0.127 any`, and host `10.100.10.200` is not matched. Which addresses does that wildcard cover? (g) A ping from R1 itself to the server succeeds. Does that prove that a client's packets pass the ACL?

:::solution
(a) Entry 15 for PC-A, the ICMP exception. Entry 20 for the other client, whose echo is denied.

(b) `show ip interface gigabitethernet0/0`, on its `Inbound access list is` and `Outgoing access list is` lines. `show access-lists` shows the entries, not where the list is applied.

(c) Nothing. A reference to a list that does not exist permits everything.

(d) An `out` list on G0/0 checks only packets that leave through G0/0. The clients' requests arrive there, so the list never sees them. What leaves is the replies, whose source is the server, and they match only entry 30. Apply the list `in`.

(e) An inbound list also checks packets addressed to the router, so the neighbor's Hellos hit the implicit deny and the 40-second dead interval runs out. Add `permit ospf any any`.

(f) `10.100.10.0` to `10.100.10.127`. The whole /24 needs `0.0.0.255`.

(g) No. CLIENTS-IN checks packets that arrive on G0/0. R1's own ping starts inside R1 and never arrives on G0/0, so the list never sees it. Test from a client on the G0/0 LAN.
:::

The exam asks you to do exactly what this chapter has practiced: compute a wildcard, walk a packet down a list, choose an interface and direction, and read these two `show` commands.

## Exam focus

V1.1 requires configuring and verifying ACLs; v2.0 explicitly names IPv4 standard, extended, numbered and named lists. IPv6 ACLs are outside this chapter. Expect to be given an ACL and a packet and asked what happens, or a policy and asked for the entry and where to apply it. Know these:

- Entries are checked top down, the first match decides, and an implicit `deny any` ends every list that has at least one entry.
- Standard ACLs (1–99, 1300–1999) match the source only; place them close to the destination. Extended ACLs (100–199, 2000–2699) match protocol, source, destination and ports; place them close to the source.
- Wildcard = 255.255.255.255 minus the subnet mask. `host` means wildcard 0.0.0.0; `any` means 0.0.0.0 255.255.255.255. For a range, the size must be a power of two and the start a multiple of that size; otherwise split it into several entries.
- Named lists, and numbered lists edited in `ip access-list` mode, accept `<seq> <entry>` to insert and `no <seq>` to delete one line. Global `no access-list N` deletes the whole list.
- An inbound ACL also checks routing-protocol packets sent to the router, such as OSPF hellos; permit them or the adjacency drops.
- In an extended entry a port written after the source is a source port; after the destination it is a destination port. A client's request has the service port as its destination.
- One ACL per interface, per direction. `ip access-group` applies an ACL to an interface; `access-class` applies one to the VTY lines.
- A reply is a separate packet traveling the other way and is checked only by the ACLs in its own path. `established` matches TCP segments with ACK or RST set; it does not track sessions.
- A router's outbound ACL does not filter packets the router itself generates.
- Verify with `show access-lists` (entries and match counts) and `show ip interface` (which list is applied in which direction).
