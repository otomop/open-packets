---
id: dns
number: 25
title: DNS
subtitle: Resolve names, interpret records, and isolate the cause of a failed lookup.
part: services
domain: services
minutes: { lesson: 115, lab: 45 }
summary: Explain DNS client, resolver, and authoritative roles; diagnose A, AAAA, CNAME, MX, NS, and PTR records; configure an IOS DNS client and distinguish resolution from application reachability.
objectives:
  v1: ["4.3"]
  v2: ["4.4"]
prereqs: [tcp-udp-ports, dhcp, ipv6-addressing]
sectionIds:
  "What names and DNS records provide": why-the-network-needs-a-directory
  "Follow a lookup and its cached answer": how-a-query-walks-the-tree
  "Choose and verify the correct record type": the-record-types-and-their-rules
  "Configure the router as a DNS client": dns-on-a-cisco-router
  "Diagnose the failing stage": diagnosing-by-symptom
sources:
  - { title: "RFC 1034: Domain name concepts", url: "https://www.rfc-editor.org/rfc/rfc1034.html" }
  - { title: "RFC 1035: DNS records and messages", url: "https://www.rfc-editor.org/rfc/rfc1035.html" }
  - { title: "RFC 2181: DNS clarification and alias rules", url: "https://www.rfc-editor.org/rfc/rfc2181.html" }
  - { title: "RFC 2308: Negative caching", url: "https://www.rfc-editor.org/rfc/rfc2308.html" }
  - { title: "RFC 7766: DNS over TCP", url: "https://www.rfc-editor.org/rfc/rfc7766.html" }
  - { title: "Cisco IOS 15M&T: DNS configuration", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_dns/configuration/15-mt/dns-15-mt-book/dns-config-dns.html" }
  - { title: "Cisco IOS: clear host command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr/command/ipaddr-cr-book/ipaddr-a1.html" }
  - { title: "Microsoft: nslookup", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/nslookup" }
  - { title: "Microsoft: ipconfig", url: "https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/ipconfig" }
  - { title: "ISC BIND: dig command documentation", url: "https://bind9.readthedocs.io/en/latest/manpages.html" }
---

A user reports that the intranet is down. You ping the web server by address and it replies, and the page loads by address. Switching, routing and the server are all fine. What failed is the step before any packet went to the server: turning the name the user typed into the right address. Until you can show where that step broke, every other test points you the wrong way.

Chapter 6 introduced port 53, and Chapter 24 showed DHCP handing each host the address of a DNS server. This chapter covers what happens when the host uses that address: who it asks, who holds the answer, what a record contains and how long an answer is remembered. By the end you will be able to read the six record types the exam names, configure an IOS router as a DNS client, and tell apart a query that timed out, a name that does not exist, a wrong answer and a broken application.

## What names and DNS records provide

:::facts
- **DNS**, the Domain Name System, stores different types of information under names; it does more than return IPv4 addresses.
- **A** identifies IPv4 addresses; **AAAA** identifies IPv6 addresses; **CNAME** identifies an alias target.
- **MX** identifies mail exchangers; **NS** identifies authoritative name servers; **PTR** supports reverse name lookup.
- Conventional DNS uses **UDP 53 and TCP 53**. TCP is not limited to one special kind of query.
- A record's **TTL** is a cache lifetime in **seconds**, not an IP hop limit.
- A DNS answer does not prove that the destination application is reachable or healthy.
:::

IP forwarding works only with addresses, but people and applications use names. DNS is the distributed database that connects the two. A host asks a DNS server a question such as "what is the IPv4 address of `app.lab.example`?" and gets back a **record**, a piece of data stored under that name. The host then sends its packets to the returned address. DNS takes no further part, which is why a correct answer tells you nothing about the application behind it.

A **domain name** is a series of labels separated by dots, read from right to left: in `app.lab.example`, `example` is the top-level domain, `lab` is a domain inside it and `app` is a host. Above the top-level domains sits the unnamed **root**. An **FQDN**, or fully qualified domain name, is the complete name, as opposed to a short name such as `app` that a client completes with a configured suffix. In DNS tools a trailing dot, as in `app.lab.example.`, marks a name as already complete.

No single server holds every name. The namespace is divided into **zones**, each run by one organization. An **authoritative server** holds the records of its zone and answers from that data. A zone can **delegate** part of its namespace: the `example` zone can hand `lab.example` to other authoritative servers, which then answer for every name under it.

Three roles take part in a lookup. The **stub resolver** is the DNS client built into every operating system; it sends the question to the host's configured DNS server and waits. That server is a **recursive resolver**: it searches on the client's behalf, returns the final answer and caches what it learned. The authoritative servers answer the resolver's questions. One machine can fill more than one role. In this chapter's lab, DNS1 at 10.1.1.53 holds the `lab.example` records and is also the server that PC-A and R1 ask.

The stub resolver does a little work before it sends anything. It first checks the local **hosts file**, a short text list of names and addresses on the PC itself, and then its own cache of recent answers. Only if both miss does it build a query. If the user typed a short name such as `app`, it adds the host's configured DNS suffix and asks for `app.lab.example`. The query then goes to the first configured DNS server; a second server is tried only when the first does not answer at all. An answer of "this name does not exist" from the first server is final, so a second server never rescues a missing record.

A host usually learns its resolver address from DHCP option 6, the `dns-server` line in an IOS pool. The two services stay separate: a host can receive a correct address and gateway with the wrong resolver, in which case it works by address and fails by name. Changing the pool does not reach hosts that already hold a lease. They keep the old resolver until they renew, so check the host's actual setting before you retest.

**Try it.** (a) In `mail.branch.example`, which label is the top-level domain, and which is the host? (b) A PC is set to use `10.1.1.53`, which searches on its behalf and caches what it finds. Which of the three roles is the PC, and which is `10.1.1.53`? (c) A user types the short name `app`. What does the stub resolver do before it asks? (d) A PC's first DNS server answers that a name does not exist, and its second server holds the record. Does the lookup succeed? (e) You correct the `dns-server` line in a DHCP pool. One PC still fails by name. Why?

:::solution
(a) `example` is the top-level domain and `mail` is the host. Names are read from right to left.

(b) The PC is the stub resolver. `10.1.1.53` is the recursive resolver. The authoritative servers are the ones the resolver asks.

(c) It checks the hosts file and its own cache. On a miss it adds the configured DNS suffix and asks for `app.lab.example`.

(d) No. "This name does not exist" is a final answer. The second server is tried only when the first does not answer at all.

(e) The PC still holds its old lease, with the old resolver. It keeps that until it renews, so read its actual setting with `ipconfig /all`.
:::

## Follow a lookup and its cached answer

A recursive resolver finds an answer by working down the hierarchy from the root, one referral at a time. Suppose a client asks its resolver for the A record of `www.example.com` and the resolver has nothing cached. The resolver asks a root server. The root does not know the address, but it knows which servers handle `.com`, so it replies with a **referral** to them. A `.com` server in turn refers the resolver to the authoritative servers for `example.com`. One of those returns the address, and the resolver passes it back to the client.

```diagram
{"type":"sequence","title":"A simplified uncached recursive lookup","caption":"This example has no forwarding resolver or useful cached delegation; real lookups can omit stages because of caching or local policy.","actors":["Client","Recursive resolver","Root","TLD server","Authoritative server"],"steps":[{"from":0,"to":1,"label":"Ask for www.example.com A","accent":true},{"from":1,"to":2,"label":"Find the next authority"},{"from":2,"to":1,"label":"Referral toward .com"},{"from":1,"to":3,"label":"Find example.com authority"},{"from":3,"to":1,"label":"Referral for example.com"},{"from":1,"to":4,"label":"Query the required name/type"},{"from":4,"to":1,"label":"Address answer and TTL"},{"from":1,"to":0,"label":"Return the result","accent":true}]}
```

Two kinds of query appear in that exchange. The client's question is a **recursive query**: return the final answer, whatever work that takes. The resolver's questions to the other servers are **iterative queries**: each server replies with the best it has, either the answer or a referral, and the resolver follows the referrals itself.

Every DNS message, question or reply, has the same four parts after its header: the **question** (name, type and class, almost always `IN` for Internet), the **answer** section, the **authority** section, which carries NS records in a referral, and the **additional** section, which carries the addresses of those name servers. Two header flags matter here. **RD** (recursion desired) is set by a client that wants the full answer. **AA** (authoritative answer) is set only by a server answering from its own zone data.

### One lookup, query by query

Trace PC-A asking for `www.example.com` with every cache empty. For this walk-through, suppose its resolver at 10.1.1.53 also performs recursion for outside names, and that the `example.com` zone holds `www.example.com A 203.0.113.80` with a TTL of 3,600.

1. **Stub resolver.** PC-A finds nothing in its hosts file or cache. It sends one UDP datagram from a random high source port to 10.1.1.53, destination port 53, asking `www.example.com`, type A, class IN, with RD set.
2. **Recursive resolver.** DNS1 has nothing cached for the name, for `example.com` or for `com`. It starts from its **root hints**, a built-in list of the 13 root server names (`a.root-servers.net` to `m.root-servers.net`) and their addresses, and sends the same question to one of them.
3. **Root server.** The root holds no record for `www.example.com`. Its reply has an empty answer section, NS records for `com` in the authority section and the addresses of those `com` servers in the additional section. That is a referral.
4. **TLD server.** DNS1 asks a `com` server the same question. It replies with another referral: the NS records for `example.com` and, where the server names lie inside the zone, their glue addresses.
5. **Authoritative server.** DNS1 asks an `example.com` server. This reply has AA set and an answer section holding `www.example.com 3600 IN A 203.0.113.80`.
6. **Back to the client.** DNS1 caches the `com` NS records, the `example.com` NS records and the A record, each under its own TTL, then sends the A record to PC-A. That reply does not have AA set, because DNS1 is not authoritative for `example.com`.
7. **Application.** PC-A caches the answer and opens its web connection to 203.0.113.80. DNS plays no further part.

The client sent one query and received one reply. The resolver sent three. The names in the question never changed: every server is asked the full name, and each answers with the closest thing it knows.

### What the cache saves

Walking the hierarchy for every lookup would be slow, so resolvers and hosts cache what they learn. Every record carries a **TTL**, the number of seconds a cache may reuse it. If a resolver receives a record with a TTL of 3,600 and is asked for the same name 15 minutes later, it answers from its cache with 2,700 seconds remaining. At zero the entry is discarded and the next query goes back to the authoritative server.

The cache also shortens new lookups. Ten minutes after the trace above, PC-B asks the same resolver for `mail.example.com`. DNS1 has no record for that name, but it still holds the NS records for `example.com`, so it skips steps 2 to 4 and sends a single query straight to an `example.com` server. The upper levels of the tree are visited rarely because their NS records change rarely and carry long TTLs.

A resolver passes on the **remaining** TTL, not the original one. When DNS1 answers from its cache with 2,700 seconds left, the client caches the record for 2,700 seconds too, so the client's copy and the resolver's copy expire together.

Changing a record therefore does not change what caches already hold. If you move `app.lab.example` to a new address, resolvers that cached the old address keep giving it out until their copy expires.

**Try it.** `app.lab.example` has a TTL of 300. DNS1 cached it at 10:00:00 when PC-A asked. At 10:01:00 the administrator changes the A record. PC-A, restarted and with an empty cache, asks DNS1 again at 10:03:00, and PC-B asks for the first time at 10:04:30. Which address does each receive, and when is the new address first handed out?

:::solution
Both receive the old address. At 10:03:00 DNS1's copy has 120 seconds left; at 10:04:30 it has 30 seconds left, and PC-B caches the old address for those 30 seconds. The entry expires at 10:05:00, and the first query after that fetches the new record.
:::

The worst-case delay after a change is therefore one full TTL. Administrators who plan a move lower the TTL to a few minutes at least one old TTL period beforehand, make the change, then raise it again.

Failures are cached too. A resolver that is told a name does not exist remembers that negative answer for a time taken from the zone's **SOA (Start of Authority)** record, which holds the zone's administrative settings. A name created just after someone looked it up can stay "missing" through that resolver until the negative entry expires.

DNS servers listen on port 53 for both UDP and TCP. Most queries are small and use UDP. When a reply is too large for the UDP message, the server sets the **TC** (truncated) flag and the client repeats the query over TCP. Full zone transfers also use TCP, and RFC 7766 requires DNS implementations to support TCP for ordinary queries. In practice a firewall or ACL must permit both UDP 53 and TCP 53, because a path that passes only UDP fails for the large replies.

## Choose and verify the correct record type

A **resource record** has an owner name, a type, a TTL and data. A client always asks for one specific type, so the first question in any DNS fault is which type the application needs.

| Type | Example data | What to verify |
|---|---|---|
| A | `app.lab.example → 10.1.1.80` | Correct IPv4 address and reachable IPv4 service |
| AAAA | `app.lab.example → 2001:db8:25::80` | Correct IPv6 address and usable IPv6 path |
| CNAME | `www.lab.example → app.lab.example` | Correct alias target and resolution of the requested type |
| MX | `lab.example → preference 10, mail.lab.example` | Exchanger hostname, preference, and address records |
| NS | `lab.example → ns1.lab.example` | Correct authority/delegation and reachable name-server addresses |
| PTR | `80.1.1.10.in-addr.arpa → app.lab.example` | Reverse data for the particular address |
| SOA | `lab.example → ns1.lab.example, serial 2026092001` | One per zone; primary server, serial and timers |

All of these live together in the zone's data. Written in the standard zone-file format, the `lab.example` zone this chapter uses looks like this; a trailing dot marks each name as complete, and text after a semicolon is a comment:

```text
$TTL 3600                                   ; default TTL for records below
lab.example.       IN SOA   ns1.lab.example. hostmaster.lab.example. (
                            2026092001      ; serial
                            7200            ; refresh
                            900             ; retry
                            1209600         ; expire
                            300 )           ; minimum: negative-cache TTL
lab.example.       IN NS    ns1.lab.example.
lab.example.       IN MX    10 mail.lab.example.
ns1.lab.example.   IN A     10.1.1.53
app.lab.example.   IN A     10.1.1.80
app.lab.example.   IN AAAA  2001:db8:25::80
www.lab.example.   IN CNAME app.lab.example.
mail.lab.example.  IN A     10.1.1.25
```

Each line is one resource record: owner name, class, type, then the data. Read it as a set of answers waiting for questions. A query for `app.lab.example` type A matches one line; the same name with type AAAA matches another; type MX at `app.lab.example` matches nothing, which is the NODATA case later in the chapter.

An **A record** holds an IPv4 address and an **AAAA record** holds an IPv6 address. They are separate records: a name with an A record and no AAAA record works for an IPv4 client and gives an IPv6-only client no address.

A **CNAME** (canonical name) makes one name an alias of another. With `www.lab.example CNAME app.lab.example`, a client asking for the A record of `www` is told that the real name is `app`, and the lookup continues with `app`'s A record. The address is then kept in one place: change `app`'s A record and every alias follows. Two rules cause most CNAME faults. The chain has to end in a record of the requested type, so an alias whose target has no A record, or two aliases that point at each other, resolve to nothing. And a name that has a CNAME cannot hold any other ordinary record. You cannot add an A record beside it, and the top of a zone (`lab.example` itself), which must hold SOA and NS records, cannot be a CNAME.

An **MX record** tells sending mail servers where to deliver mail for a domain. Its data is a preference number and a hostname, as in `lab.example MX 10 mail.lab.example`. The lowest preference is tried first, so with MX 10 and MX 20 the second server is the backup; equal values share the load. The data is a hostname and never an address, so delivery takes two lookups: the domain's MX record, then the A or AAAA record of the exchanger it names. That hostname needs its own address record and must not be a CNAME. Mail and web use different records, so a working website tells you nothing about mail.

An **NS record** names an authoritative server for a zone. NS records make delegation work: the parent zone holds NS records for the child zone, and those are the referrals the resolver followed in the previous section. If the parent still names a retired server, resolvers are sent to a machine that cannot answer, and every name in the child zone fails even though the new server's records are correct. The resolver also needs the name server's address; when that server's name lies inside the zone it serves, the parent supplies the address with the referral as a **glue** record. Do not confuse an NS record with the DNS server address set on a PC. NS names the servers that hold a zone; the PC setting chooses the resolver the PC asks.

A **PTR record** maps an address back to a name. For IPv4 the octets are reversed and `in-addr.arpa` is added: the PTR for `10.1.1.80` is stored at `80.1.1.10.in-addr.arpa`. IPv6 uses its hexadecimal digits in reverse order under `ip6.arpa`. Forward and reverse records live in different zones and are created separately, so adding an A record does not create its PTR.

An **SOA record** (Start of Authority) heads every zone; there is exactly one, at the zone's top name. Its data names the zone's primary name server and the administrator's mailbox, written with a dot in place of the `@`, so `hostmaster.lab.example.` means `hostmaster@lab.example`. Then come five numbers. The **serial** is a version number that must increase with every change; secondary servers compare it to decide whether to copy the zone again. **Refresh**, **retry** and **expire** are the secondary servers' timers, in seconds: how often to check the serial, how soon to retry after a failed check, and how long to keep answering without reaching the primary. The last field, **minimum**, is now used as the TTL for negative answers, which is the negative caching described in the previous section. With the zone above, a resolver told that `nosuch.lab.example` does not exist remembers that for 300 seconds.

**Try it.** Answer from the `lab.example` zone file above. (a) A client asks for `www.lab.example` type A. Which records are used, and which address comes back? (b) A client asks for `mail.lab.example` type AAAA. What is the result? (c) A sending mail server has a message for `user@lab.example`. Which lookups does it make? (d) Under which name would the PTR record for `10.1.1.25` be stored, and is it in this zone? (e) An administrator wants `lab.example` itself to be an alias of `app.lab.example`. Why can a CNAME not do that?

:::solution
(a) The CNAME for `www` points to `app.lab.example`, and the A record of `app` supplies `10.1.1.80`.

(b) NODATA. The name exists, but it has an A record only, so an IPv6-only client gets no address.

(c) Two. The MX record of `lab.example` returns `mail.lab.example` with preference 10. The A record of `mail.lab.example` then returns `10.1.1.25`.

(d) At `25.1.1.10.in-addr.arpa`. It is not in this zone. Reverse records live in a separate zone and are created separately.

(e) The top of a zone must hold the SOA and NS records, and a name that has a CNAME cannot hold any other ordinary record.
:::

## Configure the router as a DNS client

A router touches DNS in three separate ways. It forwards users' DNS packets like any other traffic. It can hand out a resolver address through its DHCP pools. And it can be a DNS client itself, so that you can type `ping app.lab.example` at its prompt. The commands below configure only the third. They do not change what the PCs use, and they do not make the router a DNS server.

```ios R1
R1# configure terminal
R1(config)# ip domain-lookup
R1(config)# ip name-server 10.1.1.53
R1(config)# ip domain name lab.example
R1(config)# ip host localweb 10.1.1.80
R1(config)# end
R1# show hosts
R1# ping app.lab.example
```

- `ip domain-lookup` turns the router's DNS client on. It is on by default, so a configuration normally shows only its negative, `no ip domain-lookup`. Newer releases also accept `ip domain lookup`.
- `ip name-server` names the resolver the router asks. You can list more than one address.
- `ip domain name` sets the default suffix; older releases spell it `ip domain-name`, and Packet Tracer accepts both forms. A name typed with no dot, such as `app`, is looked up as `app.lab.example`.
- `ip host` creates a static name-to-address entry on the router. The router checks its own host table before it sends a query, so `ping localweb` works with no DNS server at all.

When you type a name, IOS works through a fixed order. It looks in its host table first, which holds both the static `ip host` entries and cached answers. On a miss, and only if lookup is on, it adds the default domain to a name that contains no dot, then queries the name servers in the order configured. The second server is asked only if the first does not reply. The router prints what it is doing:

```output R1 resolving a name before a ping
R1# ping app.lab.example
Translating "app.lab.example"...domain server (10.1.1.53) [OK]  ← query sent to 10.1.1.53, answer received

Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 10.1.1.80, timeout is 2 seconds:  ← the name became 10.1.1.80
!!!!!
```

A name found in the host table produces no `Translating` line, because no query is sent. With lookup off and no static entry, the ping stops at once with `% Unrecognized host or address, or protocol not running.`

`show hosts` displays the default domain, the name servers and the host table. Entries flagged `perm` are static `ip host` mappings; entries flagged `temp` are cached DNS answers, which age out. After the configuration above and one lookup, it reads:

```output R1# show hosts
Default domain is lab.example                         ← ip domain name
Name/address lookup uses domain service               ← ip domain-lookup is on
Name servers are 10.1.1.53                            ← ip name-server

Codes: UN - unknown, EX - expired, OK - OK, ?? - revalidate
       temp - temporary, perm - permanent
       NA - Not Applicable None - Not defined

Host                      Port  Flags      Age Type   Address(es)
localweb                  None  (perm, OK)  0   IP    10.1.1.80   ← static ip host entry
app.lab.example           None  (temp, OK)  0   IP    10.1.1.80   ← cached DNS answer
```

`Age` counts hours since the entry was last used. If the second line reads `Name/address lookup uses static mappings`, lookup is off and only `perm` entries can work. `clear host app.lab.example` removes one cached entry and `clear host *` removes them all, so the next lookup sends a new query. A static mapping is configuration, so remove it with `no ip host localweb`.

Many lab routers carry `no ip domain-lookup`. With lookup on, IOS treats an unrecognized word typed at the EXEC prompt as a hostname and tries to resolve it. With no name server configured it broadcasts the query to 255.255.255.255, and the prompt hangs until the attempts time out. Turning lookup off removes that delay and affects only the router's own lookups: users' DNS packets are still forwarded and `ip host` entries still work. The router can then resolve only static names, which is the first thing to check when it can ping an address but not a name.

:::trap A cached answer is still an answer
A successful name-based ping can use a static mapping or an earlier cached result. It does not prove that a new DNS query reached a server. Inspect `show hosts`, or query the server directly, before deciding which stage works.
:::

**Try it.** R1 has the configuration shown at the start of this section. (a) You type `ping app`. Which name does R1 look up? (b) You type `ping localweb`. Is a query sent, and how can you tell from the screen? (c) `show hosts` lists `app.lab.example` with the flags `(temp, OK)`. Where did the entry come from, and how do you make R1 ask again? (d) On a router with `no ip domain-lookup`, which names can still be pinged? (e) A lab router with no name server freezes for a long time after a mistyped command. Why, and which command prevents it?

:::solution
(a) `app.lab.example`. The name has no dot, so R1 adds the default domain.

(b) No. The static `ip host` entry answers from the host table, and no `Translating` line appears.

(c) It is a cached DNS answer. `clear host app.lab.example` removes it, and the next lookup sends a new query.

(d) Only the static `ip host` names, flagged `perm`. `show hosts` then reads `Name/address lookup uses static mappings`.

(e) With lookup on, IOS treats the unknown word as a hostname and broadcasts a query, then waits for the attempts to time out. `no ip domain-lookup` prevents it, and it affects only the router's own lookups.
:::

## Diagnose the failing stage

A connection by name has four stages, and each can fail on its own: the client chooses a resolver, the resolver replies, the reply holds the right data, and the application connects to the returned address. Find the first stage that fails. Fix exactly what you are testing (the full name, the record type and the server), query that server directly with `nslookup`, and read what comes back.

| Observed result | Meaning | Next useful check |
|---|---|---|
| Query timeout | No usable response arrived within the tool's wait | Resolver address, service, path, UDP/TCP policy |
| NXDOMAIN | Reply reports the queried name, or final alias target, absent | Spelling, intended zone, negative cache, server/view queried |
| Completed NODATA response | No data of the requested type at the name | Requested type and corresponding record |
| SERVFAIL | DNS service replied that it could not complete the lookup | Resolver/authority/delegation or validation evidence |
| Usable but wrong address | Resolution returned data inconsistent with the design | Record, alias chain, cache, split views or local override |
| Correct address, failed application | Resolution succeeded for the tested type | Address reachability, application port, server behavior |

A timeout means no reply at all, so the problem is reaching the resolver; the records are not yet in question. The next three rows are all replies. **NXDOMAIN** says the name does not exist, and it can come from the resolver's negative cache. **NODATA** is a reply with status `NOERROR` and an empty answer: the name exists but has no record of the requested type, as when you ask for AAAA at a name that has only an A record. **SERVFAIL** says the resolver tried and could not finish, which usually points upstream, at unreachable authoritative servers or a broken delegation.

A wrong address means the lookup worked and the data is bad: a mistaken record, a stale cache or a local override. Some organizations also run split DNS, in which internal and public servers deliberately return different answers for the same name, so always test through the resolver the affected client uses.

Testing by address splits the problem in half. If `http://10.1.1.80` loads and `http://app.lab.example` does not, the fault is in resolution. If neither loads, fix reachability or the service first. Match the test to the service: a ping proves that ICMP reaches the address, not that the web server answers on port 80.

When `ping` and `nslookup` disagree on a PC, they took different paths. `nslookup` always sends a query to a DNS server. `ping`, browsers and most applications use the operating system's resolver, which consults the local hosts file and its own cache first. On Windows, `ipconfig /displaydns` lists that cache and `ipconfig /flushdns` empties it. Flushing a PC's cache does not edit the hosts file or clear the resolver's cache.

### Isolate a failure that works by address and fails by name

This is the chapter's opening case, and the method below settles it in five checks. Each check either clears a stage or names the fault.

1. **Prove the path by address.** Ping the server's address, then open the application by address, such as `http://10.1.1.80`. If either fails, stop: DNS is not the problem yet.
2. **Read the client's resolver.** On Windows, `ipconfig /all` lists the `DNS Servers` the PC actually uses. Compare it with the design and with the DHCP pool's `dns-server` line.
3. **Ping the resolver.** A reply proves only that ICMP reaches it, but no reply on the local subnet usually means a wrong or dead address.
4. **Query the resolver directly.** `nslookup app.lab.example 10.1.1.53` bypasses the hosts file and the PC's cache. A timeout points at the resolver or the path on port 53; NXDOMAIN or a wrong address points at the record.
5. **Compare with the application's view.** If `nslookup` is right and the browser still fails by name, look at the local side: the hosts file, a stale entry in `ipconfig /displaydns`, or a short name completed with the wrong suffix.

Worked through for the opening report: the page loads at `http://10.1.1.80`, so step 1 clears the path and the server. `ipconfig /all` shows `DNS Servers . . . : 10.1.1.54`, an address where nothing answers, while the design says 10.1.1.53. Step 3 fails as predicted, and `nslookup app.lab.example 10.1.1.53` returns 10.1.1.80, which proves the record is correct. The fault is the resolver address the PC was given. Correct the DHCP pool, then run `ipconfig /renew` on the PC, because a changed pool reaches a host only when its lease renews.

| Symptom | Check | Likely cause |
|---|---|---|
| One PC fails by name, others work | `ipconfig /all` on that PC | Wrong static DNS server, or an old lease from a wrong pool |
| Every host fails by name, all by address work | `nslookup` to the resolver; ACLs on the path | Resolver down, or UDP 53 blocked |
| Small answers work, large ones fail | Permit lists for TCP 53 | Only UDP 53 permitted, so truncated replies cannot retry over TCP |
| One name returns NXDOMAIN | The record on the authoritative server; spelling | Record missing, typed into the wrong zone, or a negative cache entry |
| Old address returned after a change | TTL of the record; `clear host` or `ipconfig /flushdns` | Cached answer still within its TTL |
| PCs resolve, the router cannot | `show hosts` on the router | `no ip domain-lookup`, or no `ip name-server` |
| Router pings a name that DNS does not hold | `show hosts` for a `perm` entry | A static `ip host` mapping answers locally |

**Try it.** Name the stage that fails and the next check. (a) `http://10.1.1.80` loads and `http://app.lab.example` does not; `nslookup app.lab.example 10.1.1.53` returns `10.1.1.80`. (b) Neither the address nor the name loads the page. (c) `nslookup` on the PC returns the new address, but `ping` by name still goes to the old one. (d) Every host fails by name, and `nslookup` to the resolver times out. (e) A query for the MX record of `app.lab.example` returns status `NOERROR` and no answer.

:::solution
(a) The first stage: the client is not asking that resolver, or a local entry overrides it. Read `DNS Servers` in `ipconfig /all`, then the hosts file and `ipconfig /displaydns`.

(b) Not DNS. The path or the service fails. Ping the address, then check the server and its port.

(c) The PC's own cache or hosts file. `nslookup` always sends a query, and `ping` uses the operating system's resolver, which looks locally first. `ipconfig /flushdns` empties the cache.

(d) The resolver does not reply at all. Check that it is up, then the path and any ACL that blocks UDP 53.

(e) Nothing fails. This is NODATA: the name exists and has no MX record. Ask for the type the application needs, at the right name. Mail for the domain uses the MX record of `lab.example`.
:::

## Reading the output

 Labels and layout vary between tools and versions.

```output Client query: nslookup www.lab.example 10.1.1.53
Server:  ns1.lab.example  ← PTR name of the server queried
Address: 10.1.1.53  ← Server queried, not the web server

Name:    app.lab.example  ← Canonical name at the end of the alias chain
Address: 10.1.1.80  ← Returned application address
Aliases: www.lab.example  ← The name you typed, an alias of the canonical name
```

Read it in two blocks. The first block describes the DNS server, not the answer. nslookup learns the server's name by a reverse lookup of its address, so `ns1.lab.example` appears only because a PTR record exists for 10.1.1.53. `Server: UnKnown` means only that this PTR is missing; the query itself can still succeed. The second block is the answer. `Name` is the canonical name, `Address` is its A record and `Aliases` lists the CNAME you started from. A query for `app.lab.example` itself would show the same block without the `Aliases` line.

DNS1 is authoritative for `lab.example`, so its reply carries the AA flag. When you query a resolver that is not authoritative for the zone, such as the one in the trace earlier, nslookup adds a `Non-authoritative answer:` line above the second block. That line is normal: it says the answer came from the resolver's cache or recursion, not that it is wrong.

The two failures look different:

```output nslookup failures from PC-A
C:\> nslookup nosuch.lab.example 10.1.1.53
Server:  ns1.lab.example
Address: 10.1.1.53

*** ns1.lab.example can't find nosuch.lab.example: Non-existent domain  ← NXDOMAIN: the server replied

C:\> nslookup app.lab.example 10.1.1.54
DNS request timed out.  ← no reply at all
    timeout was 2 seconds.
Server:  UnKnown
Address: 10.1.1.54
```

`Non-existent domain` is a reply, so the resolver was reached and the question is the record. `DNS request timed out` is silence, so the question is the resolver address or the path. With `-type=MX`, the answer block reads `lab.example  MX preference = 10, mail exchanger = mail.lab.example`, followed by the exchanger's address if the server supplies it.

```output dig response excerpts
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 1001  ← A negative name result was received
;; ->>HEADER<<- opcode: QUERY, status: SERVFAIL, id: 1002  ← Failure response, not silence
```

With `nslookup`, request a type and server explicitly: `nslookup -type=MX lab.example 10.1.1.53`. With `dig`, the equivalent form is `dig @10.1.1.53 lab.example MX`; `dig -x 10.1.1.80` constructs the reverse lookup. Packet Tracer supports only part of this, so the lab handles the MX, NS, PTR and AAAA cases on paper.

After a repair, repeat the original test from the affected client: the same name through the same resolver, then the application itself.

**Try it.** Use the outputs above. (a) In the first output, which address is the DNS server and which is the application? (b) Why does the first block show the name `ns1.lab.example`, and what would `Server: UnKnown` mean there? (c) Which line shows the name that was typed, and which kind of record links it to `app.lab.example`? (d) nslookup prints `Non-authoritative answer:`. Is the answer wrong? (e) One query answers `Non-existent domain` and another answers `DNS request timed out`. Which query reached a DNS server, and what do you check in each case? (f) Write the nslookup command that asks `10.1.1.53` for the MX record of `lab.example`, and the dig command that does the same. (g) Which dig option builds a reverse lookup? (h) dig shows `status: SERVFAIL`. Did a server reply?

:::solution
(a) `10.1.1.53` is the DNS server that was queried. `10.1.1.80` is the application.

(b) nslookup makes a reverse lookup of the server's address, and a PTR record exists for `10.1.1.53`. `UnKnown` would mean only that the PTR record is missing; the query itself can still succeed.

(c) The `Aliases` line, `www.lab.example`. A CNAME record links it to the canonical name.

(d) No. The answer came from a resolver's cache or recursion, not from a server that is authoritative for the zone.

(e) `Non-existent domain` is a reply, so that query reached a server: check the name and its record. A timeout is silence: check the resolver address and the path to it.

(f) `nslookup -type=MX lab.example 10.1.1.53` and `dig @10.1.1.53 lab.example MX`.

(g) `-x`, as in `dig -x 10.1.1.80`.

(h) Yes. `SERVFAIL` is a failure response, not silence.
:::

## Exam focus

- Hosts learn their resolver from DHCP option 6 or static configuration.
- A stub resolver asks a recursive resolver, which follows referrals from the root to a TLD server to the authoritative server.
- DNS uses UDP 53 and TCP 53; a truncated (TC) reply is retried over TCP.
- A TTL is a cache lifetime in seconds. Caches, including negative caches, keep an old answer until it expires.
- A is IPv4, AAAA is IPv6, CNAME is an alias, MX is mail (lowest preference first), NS is zone authority, PTR is reverse lookup, SOA heads the zone and sets the negative-cache time.
- IOS checks its host table (static and cached entries) before querying, and adds the default domain only to names with no dot.
- On IOS: `ip name-server`, `ip domain name`, `ip host`, `ip domain-lookup` (on by default) and `show hosts`.
- Separate a timeout, NXDOMAIN, NODATA, SERVFAIL, a wrong answer and a failed application.
