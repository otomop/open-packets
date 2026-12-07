---
id: aaa-tacacs-radius
number: 33
title: AAA with TACACS+ and RADIUS
subtitle: Configure management authentication, interpret policy decisions, and retain a tested recovery path.
part: security
domain: services
minutes: { lesson: 105, lab: 55 }
summary: Compare authentication, authorization, and accounting; configure IOS TACACS+ and RADIUS management clients; and distinguish a rejected login from an unavailable authentication method.
objectives:
  v1: ["5.8"]
  v2: ["4.1"]
prereqs: [ios-essentials, security-concepts, troubleshooting-toolkit]
sectionIds:
  "Separate identity, permission, and records": three-questions-three-answers
  "Enable AAA with a tested recovery path": aaa-new-model-and-staying-out-of-the-lock-out
  "Build and apply method lists": method-lists-authentication-authorization-accounting
sources:
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Configuring authentication", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_usr_aaa/configuration/15-mt/sec-usr-aaa-15-mt-book/configuring_authentication.html" }
  - { title: "Cisco: Configure basic AAA", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/terminal-access-controller-access-control-system-tacacs-/10384-security.html" }
  - { title: "Cisco: AAA local and TACACS+ method order", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/terminal-access-controller-access-control-system-tacacs-/200606-aaa-authentication-login-default-local.html" }
  - { title: "Cisco IOS XE 17.18: Configuring TACACS+", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-18/configuration_guide/sec/b_1718_sec_9600_cg/configuring_tacacs_.html" }
  - { title: "Cisco IOS XE 17.18: Configuring RADIUS", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-18/configuration_guide/sec/b_1718_sec_9300_cg/configuring_radius.html" }
  - { title: "Cisco: Configuring authorization", url: "https://www.cisco.com/en/US/docs/ios-xml/ios/sec_usr_aaa/configuration/15-0sy/sec-config-auth.html" }
  - { title: "Cisco: AAA and TACACS+ exploration on CML IOL", url: "https://blogs.cisco.com/learning/exploring-aaa-tacacs-configuration-with-cml" }
  - { title: "Cisco: Test AAA command platform restrictions", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/s1/sec-s1-cr-book/sec-cr-t1.html" }
  - { title: "RFC 8907: TACACS+", url: "https://www.rfc-editor.org/rfc/rfc8907.html" }
  - { title: "RFC 2865: RADIUS authentication", url: "https://www.rfc-editor.org/rfc/rfc2865.html" }
  - { title: "RFC 2866: RADIUS accounting", url: "https://www.rfc-editor.org/rfc/rfc2866.html" }
  - { title: "Cisco: TACACS+ and RADIUS comparison", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/remote-authentication-dial-user-service-radius/13838-10.html" }
  - { title: "Cisco: Protecting device secrets", url: "https://www.cisco.com/c/en/us/about/trust-center/resilient-infrastructure/protecting-secrets.html" }
---

In chapter 8 you gave one router a local username and told its VTY lines to use it. Now picture forty routers and switches, each with its own copy of every administrator's account. When someone joins, leaves or changes a password, you edit forty devices. Everyone has the same full access, and nothing records who changed what. Local accounts do not scale.

The answer is to keep the accounts on a central server and have every device ask that server when someone logs in. This chapter explains the three jobs such a server does (authentication, authorization and accounting), compares the two protocols a device can use to reach it (TACACS+ and RADIUS), and shows the IOS configuration. By the end you will be able to configure a router as a TACACS+ or RADIUS client, predict when it falls back to its local accounts, and keep a console path that still works when the server is down.

## Separate identity, permission, and records

:::facts
- **Authentication** checks who you are; **authorization** decides what you may do; **accounting** records what you did.
- **TACACS+** uses TCP **49** and runs authentication, authorization and accounting as separate exchanges.
- **RADIUS** uses UDP **1812** for authentication and authorization together and UDP **1813** for accounting. Older servers use **1645/1646**.
- The router is an SSH server to the administrator and an AAA client to the server.
- In a login method list, a server's rejection (**FAIL**) ends the login. Only a server that does not answer (**ERROR**) sends IOS on to the next method.
- Keep a local account and a console path that works before you point logins at a server.
:::

AAA is three separate questions. **Authentication** asks who you are, and checks it with a username and password. **Authorization** asks what you are allowed to do: whether you get a shell, at which privilege level, and which commands you may run. **Accounting** records what you did: when you logged in and out and, if configured, each command.

A single login shows all three. An administrator's SSH username and password are accepted by R1, but when the administrator types `configure terminal` the server refuses it. Authentication succeeded and authorization denied the command. The server's record of the login, the refused command and the logout is accounting. Each stage is a separate decision: a correct password does not by itself give privilege 15.

Follow one complete session to see each stage at work. The administrator `netadmin` opens SSH from Admin-PC (10.0.0.50) to R1, which uses a TACACS+ server at 10.0.0.100:

| Stage | Question | What happens in this session |
|---|---|---|
| Authentication | Who are you? | R1 prompts for a username and password and sends them to the server. The server knows `netadmin`, the password matches, and it answers PASS. |
| Authorization | What may you do? | R1 asks whether `netadmin` may have a shell. The server answers yes, at privilege 15. Later `netadmin` types `reload`; R1 asks again, the server's policy forbids it, and R1 prints `Command authorization failed.` instead of reloading. |
| Accounting | What did you do? | R1 sends a start record at login, one record for each privilege-15 command (`configure terminal`, `interface gigabitethernet0/1`, `shutdown`), and a stop record with the session's length at logout. |

A week later someone asks why Gi0/1 went down. The accounting records answer it: `netadmin`, from 10.0.0.50, at a stated time. With one shared local account you would know only that "admin" did it.

The v1.1 objective asks you to compare the three. The v2.0 objective adds configuring a device with local usernames and as a TACACS+ or RADIUS client. A working central login depends on a chain of six links, and the rest of this chapter builds them in order: SSH to the device, IP reachability from the device to the server, the server's record of the device and their shared key, the server definition and group on the device, the method list, and the line that uses the list.

**Try it.** Say which of the three A's each event belongs to. (a) R1 sends `netadmin`'s username and password to the server, and the server answers PASS. (b) The server tells R1 that `netadmin` gets a shell at privilege 15. (c) R1 prints `Command authorization failed.` after `reload`. (d) The server stores a record that the session lasted 14 minutes. (e) A user logs in without trouble and is refused `configure terminal`. Which stage worked, and which said no?

:::solution
(a) Authentication. It settles who the user is.

(b) Authorization. It settles what the user may do, here a shell and its privilege level.

(c) Authorization again, this time for one command.

(d) Accounting, the stop record sent at logout.

(e) Authentication succeeded, and authorization denied the command. They are separate questions with separate answers.
:::

## Local accounts versus a central server

A local `username` entry holds a secret and a privilege level, so a device can authenticate and authorize by itself:

```ios
R1(config)# username admin privilege 15 secret Lab-Admin-Only-2026!
R1(config)# line vty 0 4
R1(config-line)# login local
```

That is enough for a small lab, and every device should keep one local account for recovery. Beyond that, each account change must be repeated on every device, shared accounts hide who did what, and the device keeps no central record of what anyone did.

A **central AAA server** holds the accounts and policies in one place and collects the accounting records. Add an administrator once on the server and every device accepts the login; remove the account and access ends everywhere at once. Cisco ISE (Identity Services Engine) is Cisco's AAA server and speaks both RADIUS and TACACS+.

| | Local usernames | Central AAA server |
|---|---|---|
| Where accounts live | In each device's configuration | On the server |
| Adding or removing a user | Repeat on every device | Once |
| Per-command control | Privilege levels only | Per-command authorization (TACACS+) |
| Record of activity | Local log buffer, if any | Accounting records in one place |
| When the server is unreachable | Not affected | Needs a local fallback |

The network device is called the **NAS**, network access server, in AAA terminology. It sends each AAA request from one of its own IP addresses, which is not the administrator's address. The server keeps a list of its clients, each with an IP address and a **shared key**. It ignores requests from an address it does not know, and it cannot read requests sent with the wrong key, so either mistake makes logins fail. The shared key protects the conversation between device and server; it is not any user's password.

```diagram
{"type":"sequence","title":"Two client/server relationships","caption":"The administrator authenticates through R1; the AAA server recognizes R1 as its client.","actors":["Admin-PC 10.0.0.50","R1 10.0.0.1","AAA 10.0.0.100"],"steps":[{"from":0,"to":1,"label":"SSH management connection","note":"PC is SSH client; R1 is SSH server","accent":true},{"from":1,"to":2,"label":"AAA authentication request","note":"R1 is AAA client; server checks its source/key"},{"from":2,"to":1,"label":"Authentication result or challenge"},{"from":1,"to":0,"label":"Continue or reject this login"}]}
```

Plan for the day the server is unreachable. Keep one local account with a strong `secret` on every device, make sure it works from the console, and use it only when the server cannot be reached. Later in the chapter you will see that IOS enforces this: the local account is tried only when no server answers.

**Try it.** (a) Forty devices use local usernames only, and an administrator leaves the company. What has to be done? What would it take with a central AAA server? (b) Three engineers share one local account. What can the logs no longer tell you? (c) What is the NAS in AAA terminology? Which source address does the server see on an AAA request, the administrator's PC or the device? (d) A new router points at the AAA server, but every login through the server fails. Name two mistakes in the pairing of router and server that cause this. (e) Is the shared key a user's password? What does it protect? (f) Why does every device keep one local account? (g) Which Cisco product is an AAA server, and which two protocols does it speak? (h) With local usernames only, what is the only control over which commands a user may run?

:::solution
(a) Remove the account on each of the forty devices. With a central server you remove it once, and access ends everywhere.

(b) Who did what.

(c) The network device itself, the network access server. The server sees one of the device's own IP addresses, not the administrator's.

(d) The server has no client entry for the router's address, so it ignores the requests. Or the shared key differs, so the server cannot read them.

(e) No. It protects the conversation between the device and the server.

(f) For recovery on the day the server cannot be reached. Use it only then.

(g) Cisco ISE. It speaks RADIUS and TACACS+.

(h) Privilege levels.
:::

## TACACS+ versus RADIUS

A device can talk to the AAA server with either of two protocols. The exam expects you to know each row of this comparison.

| Property | TACACS+ | RADIUS |
|---|---|---|
| Origin | Developed by Cisco; now documented in RFC 8907 | Open IETF standard (RFC 2865, 2866) |
| Transport and ports | TCP 49 | UDP 1812 (authentication and authorization), 1813 (accounting); legacy 1645/1646 |
| What is encrypted | The whole packet body; only the header is readable | Only the password; username and attributes are in clear text |
| Authentication and authorization | Separate exchanges | Combined in one exchange; accounting separate |
| Per-command authorization | Yes | No |
| How a dead server shows | TCP connection to port 49 refused or never completed | No reply after the timeout and retransmissions |
| Typical use | Device administration (logins to routers and switches) | Network access (802.1X, wireless, VPN users) |

**TACACS+ keeps the three A's separate.** After the authentication dialogue, the device sends a separate authorization request whenever it needs a decision, and separate accounting records. Because authorization is its own exchange, the device can ask the server about each command an administrator types. That is why TACACS+ is the usual choice for administering network devices. Because it runs over TCP, delivery is reliable, and a server that is down shows up as a TCP connection to port 49 that is refused or never completes.

**RADIUS combines authentication and authorization.** The device sends an **Access-Request** and the server answers with **Access-Accept**, **Access-Reject** or **Access-Challenge** (a request for more information). The authorization, such as a VLAN or a privilege level, rides inside the Access-Accept as attributes, so there is no later per-command check. Accounting is separate and uses its own port. Because UDP has no connection, the device detects a dead server only by waiting: by default IOS waits 5 seconds for a RADIUS reply and retransmits 3 times before it gives up on that server. RADIUS is the usual choice for network access: 802.1X on switch ports and wireless LANs, and VPN logins.

**They protect different amounts of the packet.** The traditional comparison, and the one the exam uses, is that TACACS+ encrypts the entire body of each packet, leaving only the header readable, while RADIUS encrypts only the password and sends the username and other attributes in clear text. Neither is strong by modern standards: RFC 8907 calls the TACACS+ mechanism *obfuscation* because it is built on MD5. Run both over a protected management network.

**The ports must match the server.** RADIUS was first deployed on UDP 1645 and 1646 and later assigned 1812 and 1813. The legacy IOS `radius-server host` command still defaults to 1645/1646, while most current servers listen on 1812/1813, so state the ports explicitly. A mismatch looks exactly like an unreachable server: the request times out.

**802.1X is RADIUS at the network edge.** Everything so far protects logins *to* the device. IEEE 802.1X protects access *through* it: a switch port or a wireless network stays closed until the user or device behind it authenticates. Chapter 16 noted that port security checks only a MAC address that anyone can copy; 802.1X checks a credential. It has three roles:

| Role | Who plays it | What it does |
|---|---|---|
| Supplicant | Software on the endpoint (a PC's 802.1X client) | Presents the credential |
| Authenticator | The switch (or a wireless LAN controller) | Relays messages and opens or keeps closed the port |
| Authentication server | A RADIUS server, such as Cisco ISE | Checks the credential and decides |

The messages use **EAP** (Extensible Authentication Protocol), a framework that carries many login methods. Between the supplicant and the switch EAP travels directly in Ethernet frames, called EAP over LAN (**EAPoL**); between the switch and the server it travels inside RADIUS packets. The switch never judges the credential itself.

Walk one login. A PC plugs into SW1 Fa0/5, a port configured for 802.1X:

1. The port starts **unauthorized**: it passes only EAPoL frames (and the switch's own CDP and STP traffic), so the PC cannot send DHCP, ARP or any other traffic yet.
2. SW1 sends an EAP Request/Identity; the PC answers with its identity, for example `netadmin`.
3. SW1 places that answer in a RADIUS **Access-Request** to the server. The server replies with **Access-Challenge** messages that SW1 passes to the PC as EAP requests, and the two exchange the rest of the method (a password or a certificate check) through SW1.
4. The server sends **Access-Accept**, which can carry authorization attributes such as the VLAN for this user. SW1 sends the PC an EAP Success and moves the port to **authorized**.
5. Now the PC sends normal traffic and gets an address by DHCP. Had the server sent Access-Reject, SW1 would send EAP Failure and the port would stay closed.

That is why RADIUS, not TACACS+, is the protocol of network access: EAP rides in RADIUS, and the server's answer can carry the VLAN or other attributes the switch needs.

**Try it.** (a) A firewall sits between your routers and the TACACS+ server. Which protocol and port must it permit? (b) A RADIUS server listens on 1812 and 1813, and a router uses the legacy `radius-server host` command with no ports. What happens? (c) A capture of an AAA exchange shows the username in clear text and the password hidden. Which protocol is it? (d) The design calls for the server to approve each command an administrator types. Which protocol, and why not the other? (e) In 802.1X, a PC connects to a switch that uses Cisco ISE. Name the three roles. (f) Can that PC obtain a DHCP address before it has authenticated?

:::solution
(a) TCP 49, from each router's source address to the server.

(b) The router sends to 1645 and 1646, where nothing listens. The requests time out, exactly as if the server were unreachable. State the ports on the router.

(c) RADIUS. It encrypts only the password. TACACS+ encrypts the whole body of the packet.

(d) TACACS+. Its authorization is a separate exchange, so the device can ask about each command. RADIUS delivers authorization once, inside the Access-Accept.

(e) The PC's client is the supplicant, the switch is the authenticator, and ISE is the authentication server.

(f) No. An unauthorized port passes only EAPoL frames from the PC. DHCP works after the server's Access-Accept.
:::

## Enable AAA with a tested recovery path

`aaa new-model` switches a device from the simple line commands (`login`, `login local`) to the AAA framework, where **method lists** decide how each line authenticates. It takes effect at once. With no lists defined, the VTY lines fall back to the local username database, so a device with no local user can lock you out the moment you enter the command. Decide what the console and the VTY lines should use, and configure both explicitly.

Here is what changes, step by step, when you enter the command:

1. Any `login` or `login local` already on the lines stops being used; IOS now asks the method lists instead.
2. A line with no list of its own uses the list named `default`.
3. If there is no `default` list either, VTY logins check the local username database. A device with no local username now refuses every SSH login.

So do the preparation first. Create the local recovery account and an `enable secret`, check that SSH works with it, save a copy of the working configuration, and keep a console session open while you change anything. The lab walks through each step. Then enable AAA and make every list explicit, with a local default and separate lists for the console and the VTY lines:

```ios
R1# configure terminal
R1(config)# aaa new-model
R1(config)# aaa authentication login default local
R1(config)# aaa authentication login CONSOLE local
R1(config)# aaa authentication login VTY-AUTH local
R1(config)# line console 0
R1(config-line)# login authentication CONSOLE
R1(config-line)# exit
R1(config)# line vty 0 4
R1(config-line)# login authentication VTY-AUTH
R1(config-line)# transport input ssh
R1(config-line)# end
```

A method list is an ordered list of places to check a login. Read `aaa authentication login VTY-AUTH local` in three parts: `login` says the list is for logins to lines, `VTY-AUTH` is the list's name, and everything after the name is the methods in the order IOS tries them. The common methods are `local` (the username database), `group tacacs+` or `group radius` (every server of that protocol), `group <name>` (a server group you define), and `none` (no authentication at all, which you should never put on a VTY list).

The list named `default` applies to every line that has no other list bound to it. A **named** list, such as `CONSOLE` or `VTY-AUTH` here, applies only to the lines where `login authentication <name>` selects it. Defining a named list does nothing until a line uses it. Many devices have VTY lines beyond 0–4, often `line vty 5 15`; bind the list on those as well.

Then test with new sessions. Open a fresh SSH login, and keep it open while you log out of the console and back in. A session that was already open before the change proves nothing, because it authenticated under the old rules. If the console login fails, the open SSH session lets you fix it.

**Try it.** (a) A router has a local user and `login local` on its VTY lines. You enter `aaa new-model` and define no lists. Can that user still log in by SSH? (b) The same command is entered on a router with no local username. What happens to SSH logins? (c) You define `aaa authentication login MGMT local` and bind it to no line. What does it change? (d) Lines `vty 5 15` have no `login authentication` command. Which list do they use? (e) After the change, the SSH session you already had open still works. Does that prove the new configuration?

:::solution
(a) Yes. With no `default` list, VTY logins check the local username database, and the user is in it.

(b) Every SSH login is refused. The lines check a local database that is empty. This is the lock-out, and the console is the way back in.

(c) Nothing. A named list has no effect until a line selects it with `login authentication MGMT`.

(d) The `default` list. Bind every VTY range you use, or make sure the default is the policy you want.

(e) No. That session authenticated under the old rules. Open a new SSH session, and keep the old one open until the new login works.
:::

## Servers and server groups

Pointing the device at the server takes two objects. A **server definition** gives the server's address, the shared key and, for RADIUS, the ports. A **server group** collects one or more definitions under a name that a method list can refer to. On current IOS and IOS XE, the TACACS+ form is:

```ios
R1# configure terminal
R1(config)# tacacs server TAC1
R1(config-server-tacacs)# address ipv4 10.0.0.100
R1(config-server-tacacs)# key Lab-Tacacs-Key-2026!
R1(config-server-tacacs)# exit
R1(config)# aaa group server tacacs+ MGMT-TAC
R1(config-sg-tacacs+)# server name TAC1
R1(config-sg-tacacs+)# exit
R1(config)# end
```

A RADIUS definition and group use their corresponding modes:

```ios
R1# configure terminal
R1(config)# radius server RAD1
R1(config-radius-server)# address ipv4 10.0.0.100 auth-port 1812 acct-port 1813
R1(config-radius-server)# key Lab-Radius-Key-2026!
R1(config-radius-server)# exit
R1(config)# aaa group server radius MGMT-RAD
R1(config-sg-radius)# server name RAD1
R1(config-sg-radius)# exit
R1(config)# end
```

You normally configure one protocol, not both; the two blocks show the matching syntax side by side. The names link the pieces together: the server definition is named `TAC1`, the group lists `server name TAC1`, and in the next section a method list will name the group `MGMT-TAC`. Neither block changes how anyone logs in yet, because no method list uses the group.

Older IOS, Packet Tracer and many exam exhibits use the one-line legacy forms, which define the server and its key together:

```ios
R1(config)# tacacs-server host 10.0.0.100 key Lab-Tacacs-Key-2026!
R1(config)# radius-server host 10.0.0.100 auth-port 1812 acct-port 1813 key Lab-Radius-Key-2026!
```

Every server defined either way also belongs to a built-in group, `tacacs+` or `radius`, so a method list can say `group tacacs+` without your defining a group. A named group is useful when you have several servers and want a list to use only some of them.

The key on the device must match, character for character, the key entered for this device on the server. A mismatched key produces no clear error on the device: neither side can read what the other sends, so every central login fails, and the server's own log is where you find the cause. IOS counts the unreadable reply as ERROR, not FAIL, so a list that ends in `local` then accepts local accounts. A device on which only the local accounts still work may therefore have a wrong key, not a dead server. Packet Tracer does not copy this: with a wrong key it refuses local accounts too, and the lab shows both results.

The device sends AAA requests from the address of the interface it uses to reach the server, here R1's `10.0.0.1`. On a router with several interfaces that address can change when routing changes, and the server will not recognize it. `ip tacacs source-interface Loopback0` or `ip radius source-interface Loopback0` fixes the source to one address, which you then register on the server.

A group can hold several servers. If the first does not answer, the device tries the next one. If a server answers with a rejection, that answer is final and no other server is asked.

**Try it.** (a) A method list says `group tacacs+`, and the configuration has no `aaa group server` block. Is the list valid? (b) The key on R1 differs from the server's by one character. What does R1 report, and where do you find the cause? (c) The server knows R1 as `10.0.0.1`. After a routing change, R1's requests leave from another interface. What happens, and which command prevents it? (d) A group holds TAC1 and TAC2. TAC1 answers that the password is wrong. Is TAC2 asked? (e) A group lists `server name TAC-1`, and the definition is `tacacs server TAC1`. What is wrong?

:::solution
(a) Yes. Every defined TACACS+ server belongs to the built-in group `tacacs+`.

(b) No clear error. Neither side can read the other's packets, so every central login fails. The server's own log names the cause.

(c) The server does not recognize the new source address and ignores the requests, so logins fall to the next method. `ip tacacs source-interface Loopback0` fixes the source address, and the server must list that address.

(d) No. A rejection is an answer, and it is final. The next server is tried only when the first does not answer.

(e) The names do not match, so the group has no usable member. The names are what link the definition, the group and the method list.
:::

## Build and apply method lists

The VTY lines already use `VTY-AUTH`, so pointing them at the server takes one command. Entering a list name again replaces its methods:

```ios
R1# configure terminal
R1(config)# aaa authentication login VTY-AUTH group MGMT-TAC local
R1(config)# end
```

The console keeps its `CONSOLE local` list, so a server outage or a mistake in the server policy can never lock you out of the console. With the built-in group and the default list instead, the same policy for every line would be `aaa authentication login default group tacacs+ local`, and for RADIUS `group radius local`.

The order of methods is the policy, and the rule for moving from one method to the next is the most tested point in this chapter. `group MGMT-TAC local` asks the TACACS+ group first. The device moves on to `local` **only if the group gives no answer at all**, which IOS calls ERROR: the servers are unreachable, time out, or cannot process the request. If a server answers and rejects the login (FAIL), because the password is wrong or the user is unknown to it, authentication stops there and `local` is never consulted.

| Current method result | Next action in this login list |
|---|---|
| PASS | Authentication succeeds; other configured stages still apply |
| FAIL | Deny this attempt; do not try `local` |
| ERROR | Try the next method if one is configured |
| No successful method remains | Deny authentication |

Work through three SSH logins to R1 with `VTY-AUTH group MGMT-TAC local`, where the server knows the user `netadmin` and R1's local database holds only `admin`:

1. The server is up and `netadmin` types the right password. The server answers PASS and the login succeeds. The local database is never read.
2. The server is up and `admin` logs in. The server does not know `admin` and answers FAIL. The login is refused, even though `admin` exists locally with that exact password.
3. The server is down, or R1 cannot reach it. The TACACS+ connection times out, IOS records ERROR and moves to `local`. Now `admin` logs in, and `netadmin`, who has no local account, cannot.

:::trap The recovery account is not a rejection override
Case 2 is the one people get wrong. While the server is answering, a local-only account cannot log in over SSH through this list. The console, bound to `CONSOLE local`, still accepts it. That is the design working, not a broken fallback.
:::

A second worked example adds a server to the group. Suppose `MGMT-TAC` holds two servers, TAC1 (10.0.0.100) and TAC2 (10.0.0.101), and the list is still `group MGMT-TAC local`. Read left to right, then top to bottom inside the group:

1. TAC1 is down and TAC2 is up. R1's connection to TAC1 fails, so it tries TAC2, the next server in the same group. TAC2 answers. If it says PASS the login succeeds; if it says FAIL the login is refused. Either way `local` is never reached, because a server answered.
2. Both servers are down. Each attempt fails, the whole group returns ERROR, and only then does R1 try `local`.

So `local` is a last resort for "no server could answer at all", never for "a server said no".

**Try it.** R1 has no named lists, only `aaa authentication login default group tacacs+ local`, and one TACACS+ server. The local database holds `recovery`; the server knows only `netadmin`. Predict each login. (1) The server is down; `recovery` logs in over SSH with the right local password. (2) The server is up; `recovery` logs in over SSH with the right local password. (3) The server is up; `netadmin` logs in over SSH with a wrong password. (4) The server is up; `recovery` logs in at the console.

:::solution
1. Accepted. No server answers, the group returns ERROR, and `local` accepts `recovery`.
2. Refused. The server answers FAIL because it does not know `recovery`, and a FAIL ends the list.
3. Refused by the server (FAIL). `local` is not tried, and would not help: `netadmin` has no local account.
4. Refused, the same as case 2. With no named list on the console, the `default` list applies to it too, so the console also asks the server first. This is why the lesson binds the console to its own `CONSOLE local` list.
:::

**Authorization** is a separate list. `aaa authorization exec` decides whether a user who has authenticated gets an EXEC shell, and at which privilege level:

```ios
R1(config)# aaa authorization exec default group MGMT-TAC local
R1(config)# aaa authorization commands 15 default group MGMT-TAC local
```

The first line asks the server whether to start a shell and with what privilege level; the server can send privilege 15 to an administrator and privilege 1 to a help-desk user. A user can therefore pass authentication and still be disconnected, because EXEC authorization said no. The same fallback rule applies: `local` is used only when the server does not answer, and then the privilege level comes from the local `username` entry.

With no `aaa authorization exec` list at all, logins still work but nobody is given a privilege level. Once `aaa new-model` is on, a user whose local entry says `privilege 15` logs in and stops at the `R1>` prompt, at privilege 1, and must type `enable` and the enable secret to go further. The lab shows the change: before AAA the recovery account opens at `R1#`, and after `aaa new-model` the same account opens at `R1>`. This is why the preparation includes an `enable secret`. Adding `aaa authorization exec default local` makes IOS read the level from the local entry again for VTY sessions.

The second line is TACACS+ **command authorization**. Before running each privilege-15 command, R1 sends the command to the server and runs it only if the server permits it. RADIUS cannot do this, which is the main reason TACACS+ is chosen for device administration. Authorization applies to VTY sessions; IOS does not authorize console sessions unless you add `aaa authorization console`, which keeps the console usable when the server policy is wrong.

**Accounting** sends records to the server:

```ios
R1(config)# aaa accounting exec default start-stop group MGMT-TAC
R1(config)# aaa accounting commands 15 default start-stop group MGMT-TAC
```

`exec` accounting records each session: `start-stop` sends a record when the session starts and another when it ends, and `stop-only` sends just the end record, with the session's duration. `commands 15` accounting records every privilege-15 command with the user who typed it, which answers the question from the start of the chapter: who changed what, and when. Command accounting is a TACACS+ feature.

## Verify and troubleshoot

Read the chain from the line backward. `show running-config | section line vty` shows which list each line uses; `show running-config | section aaa` shows the lists, their methods and the server groups; `show running-config | section tacacs` shows the server, its address and its key (as type 7 or hidden). Check that the names match at each link: line → list → group → server.

```output R1# show running-config | section aaa
aaa new-model                                                   ← AAA framework on; line login commands now ignored
aaa group server tacacs+ MGMT-TAC
 server name TAC1                                               ← the group's only member; must match tacacs server TAC1
aaa authentication login default local                          ← any line without its own list
aaa authentication login CONSOLE local                          ← console never depends on the server
aaa authentication login VTY-AUTH group MGMT-TAC local          ← server first, local only on ERROR
aaa authorization exec default group MGMT-TAC local             ← shell and privilege level from the server
aaa authorization commands 15 default group MGMT-TAC local      ← each privilege-15 command checked
aaa accounting exec default start-stop group MGMT-TAC           ← session start and stop records
aaa accounting commands 15 default start-stop group MGMT-TAC    ← one record per privilege-15 command
aaa session-id common                                           ← added by IOS; not something you typed
```

The output shows the lists but not which line uses each one. `show running-config | section line` completes the picture: look for `login authentication VTY-AUTH` under every VTY range and `login authentication CONSOLE` under `line con 0`.

Then log in again over SSH in a new session and watch the server's counters. `show tacacs` prints one block per TACACS+ server:

```output R1# show tacacs (excerpt)
Tacacs+ Server -  public  :
               Server name: TAC1
            Server address: 10.0.0.100  ← the server R1 is using
               Server port: 49
              Socket opens:          6  ← one TCP connection per AAA exchange
             Socket closes:          6
           Socket Timeouts:          0  ← rises when the server does not answer
   Failed Connect Attempts:          0  ← rises when port 49 is unreachable
        Total Packets Sent:         18
        Total Packets Recv:         18  ← replies arrived; the server is answering
```

Read it in this order. If the counters do not move when you log in, the line is not using this server: check the list on the line and the group in the list. If **Failed Connect Attempts** or **Socket Timeouts** rise, R1 cannot reach the server: check routing to 10.0.0.100, any ACL blocking TCP 49, and the source address. If packets are sent and received but the login is refused, the server is answering. Either it answered FAIL, and its log shows an unknown user or a wrong password, or the shared key differs, so R1 cannot read the replies and IOS counts each one as ERROR. For RADIUS, `show aaa servers` gives the same picture per server: its state (UP or DEAD), and counts of requests, timeouts, accepts and rejects.

On real IOS, `test aaa group MGMT-RAD netadmin <password> legacy` sends one authentication to the RADIUS group and prints whether it was accepted, without opening a session; some platforms do not support it for TACACS+. It tests the server and the key, not the line binding, and it puts the password on the command line, so use a lab account.

If login succeeds but the session closes at once, authentication passed and EXEC authorization refused the shell: check the user's authorization on the server. `debug aaa authentication` shows each method IOS tries and its result; turn it off with `undebug all` when you have what you need.

The classic faults, from the most damaging down:

| Symptom | Check | Cause |
|---|---|---|
| Every SSH login refused right after `aaa new-model` | `show running-config \| section aaa`, `show running-config \| include username` | No method list and no local username: VTY lines fell back to an empty local database (the lock-out) |
| Local `recovery` refused over SSH while the server is up | Server log for the login | Expected: the server answered FAIL, which ends the list |
| Console login also asks the server | `show running-config \| section line con` | No `login authentication CONSOLE`, so the console uses the `default` list |
| `show tacacs` counters do not move during a login | `show running-config \| section line vty` | The line uses another list, or the list names another group |
| Failed Connect Attempts or Socket Timeouts rise | Ping the server, ACLs on the path, source interface | Server unreachable, TCP 49 blocked, or the request comes from an address the server does not know |
| Packets sent and received, every central user refused | Server log, key on both sides | Shared key mismatch, so the replies cannot be read, or the server rejects these users |
| A `privilege 15` local user logs in but stops at `R1>` | `show running-config \| section aaa` | No `aaa authorization exec` list, so no privilege level is applied; use `enable` or add the list |
| RADIUS requests time out though the server answers pings | `show running-config \| section radius`, server's listening ports | Port mismatch, such as 1645 on R1 and 1812 on the server |
| Login accepted, then the session closes at once | Server's authorization policy | EXEC authorization denied the shell |

The lock-out in the first row is the reason for the order this chapter uses: local account first, tested console second, server last. If it happens anyway, the console is your way back in; if the console is bound to the same broken list, only password recovery or a reload without the saved change will help, which is why you save only after the four tests pass.

The change is finished when four tests pass in new sessions: a server account logs in over SSH, a wrong password is refused, a local account logs in over SSH while the server is unreachable, and the console accepts the local account. Save the configuration only then.

**Try it.** Name the likely cause and the check. (a) A local user with `privilege 15` logs in and lands at `R1>`. (b) The counters in `show tacacs` do not move while someone logs in by SSH. (c) Failed Connect Attempts rises with every login. (d) Packets Sent and Packets Recv rise together, and every central user is refused. (e) A login is accepted, and the session closes at once.

:::solution
(a) No `aaa authorization exec` list, so no privilege level is applied. `show running-config | section aaa` shows the gap. Add the list, or use `enable`.

(b) The line is not using this server. Check the list on the line with `show running-config | section line vty`, then the group in that list.

(c) R1 cannot open TCP 49 to the server. Ping the server, then check ACLs on the path and the source interface.

(d) Replies are arriving, yet no central login succeeds. Either the shared key differs, so R1 cannot read the replies (an ERROR, not a rejection), or the server is rejecting these users. Read the server's log and compare the key on both sides.

(e) Authentication passed, and EXEC authorization refused the shell. Check the user's authorization policy on the server.
:::

## Exam focus

- Authentication: who you are. Authorization: what you may do. Accounting: what you did.
- TACACS+: Cisco-developed, TCP 49, separates authentication, authorization and accounting, encrypts the whole packet body, supports per-command authorization, used for device administration.
- RADIUS: open standard, UDP 1812 (authentication and authorization together) and 1813 (accounting), legacy 1645/1646, encrypts only the password, used for network access such as 802.1X.
- 802.1X roles: supplicant (endpoint), authenticator (switch or WLC), authentication server (RADIUS). EAPoL runs between supplicant and switch, EAP inside RADIUS between switch and server; the port passes only EAPoL until Access-Accept.
- The router or switch is the AAA client (NAS). Its shared key with the server is not a user password.
- `aaa new-model` enables AAA. A method list is built with `aaa authentication login` and bound to a line with `login authentication`.
- In `group tacacs+ local`, the local database is used only when no server answers. A rejection from the server is final.
- `aaa authorization exec` controls the shell and privilege level; `aaa authorization commands 15` and `aaa accounting commands 15` check and record each command, which only TACACS+ supports.
- Verify with `show tacacs` or `show aaa servers`: counters that do not move mean the line is not using the server; timeouts mean the server is unreachable.
