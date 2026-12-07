---
id: ios-essentials
number: 8
title: Secure device access
subtitle: Local accounts, console and VTY lines, SSH, and a reliable way to verify access.
part: foundations
domain: services
minutes: { lesson: 95, lab: 50 }
summary: Build and verify local device access with named users and SSH. Distinguish session transport, authentication, privilege and saved configuration, then diagnose a failed login without losing console access.
objectives:
  v1: ["2.8", "4.8", "5.3"]
  v2: ["4.1"]
prereqs: [start-here, ipv4-addressing, tcp-udp-ports, ethernet-switching]
sectionIds:
  Why management access needs protection: why-device-access-comes-first
  Review the IOS workflow: modes-prompts-and-the-two-configurations
  Local accounts and privileged access: passwords-secrets-and-the-local-user-database
  Console and VTY line settings: lines-console-aux-and-vty
  Choose a management method: remote-access-telnet-ssh-http-https-and-the-management-menu
sources:
  - { title: "Cisco: Protecting secrets on network devices", url: "https://www.cisco.com/c/en/us/about/trust-center/resilient-infrastructure/protecting-secrets.html" }
  - { title: "Cisco: Configure SSH on routers", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html" }
  - { title: "IETF RFC 4253: SSH transport and legacy version compatibility", url: "https://www.rfc-editor.org/rfc/rfc4253.html" }
  - { title: "Cisco: Understand Cisco IOS password encryption", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/remote-authentication-dial-user-service-radius/107614-64.html" }
  - { title: "Cisco: Guide to harden Cisco IOS devices", url: "https://www.cisco.com/c/en/us/support/docs/ip/access-lists/13608-21.html" }
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
---

So far you have configured every device by clicking its CLI tab, which is the simulator's version of plugging a cable into the console port. A new router asks that console for no password at all, and it accepts no remote login. On a real network that leaves two problems: anyone who reaches the port has full control, and you have to walk to the device to change anything.

This chapter fixes both. It builds on the modes and saving from Start here, the addressing from Chapter 04 and the TCP ports from Chapter 06. By the end you will be able to create local user accounts, protect the console and the remote (VTY) lines, turn on SSH and shut out Telnet, verify the result from a second session, and work out which layer is at fault when a login fails.

## Why management access needs protection

The **management plane** is the part of a device used to administer and monitor it. Console sessions, remote command-line sessions and a device's web interface are management paths. Protecting these paths matters because a user who can change the configuration can also change forwarding, credentials and access controls.

Every remote login passes four gates in order, and each is configured in a different place. Can the client reach the device over IP? Does the line accept that protocol (Telnet or SSH)? Is the user authenticated? What privilege does the session get? When a login fails, find the first gate that is closed: a correct password cannot repair a broken IP path, and a running SSH server is no use if the VTY lines do not accept SSH.

For v1.1, this chapter covers management access methods, SSH configuration and local passwords. For v2.0, it supplies the local-user foundation for device management; [AAA: TACACS+ and RADIUS](#/chapter/aaa-tacacs-radius) adds centralized AAA configuration. Source-address filtering is developed in [Access control lists](#/chapter/acls), after wildcard masks and rule order are taught.

:::facts
- `login local` uses the local `username` database. With ordinary local authentication, a line's shared `password` is not its fallback.
- `enable secret` takes precedence over `enable password` for the same privilege level in the basic local configuration used here.
- SSH uses TCP `22`; Telnet uses TCP `23`. `transport input ssh` restricts the selected VTY lines to SSH.
- `show ip ssh` reports the SSH server configuration; `show ssh` reports SSH sessions; `show users` identifies active terminal lines and their users.
- A local account defaults to privilege `1`; `privilege 15` grants privileged EXEC access. These examples assume no AAA method lists or custom command authorization.
- Many devices have more VTY lines than the classic `0 4`; switches have `0 15`. Check with `line vty ?` and configure every line the device has.
:::

## Review the IOS workflow

Start here introduced prompts and configuration storage. Here, use that knowledge as an operating procedure: inspect, change, verify, and save. Know the mode before typing a command, especially when moving between interface configuration and line configuration.

| Prompt | Meaning | Typical action here |
|---|---|---|
| `R1>` | User EXEC | Basic monitoring; enter `enable` |
| `R1#` | Privileged EXEC | Inspect configuration, save, enter configuration mode |
| `R1(config)#` | Global configuration | Create a local user or enable SSHv2 |
| `R1(config-if)#` | Interface configuration | Configure the management-facing IP interface |
| `R1(config-line)#` | Line configuration | Set authentication, transport and idle timeout |

You move between the modes with a handful of commands. `enable` goes from `>` to `#`, and `disable` goes back. `configure terminal` enters global configuration. Entering a sub-mode command such as `interface gigabitethernet0/0` or `line vty 0 4` moves you down a level; `exit` goes up one level, and `end` or **Ctrl-Z** returns straight to privileged EXEC. From any configuration mode, `do` runs an EXEC command without leaving, as in `R1(config-line)# do show ip interface brief`. Putting `no` in front of a configuration command removes it: `no shutdown`, `no ip address`.

### Getting help from the CLI

You do not have to remember every command. IOS gives three kinds of help, and the position of the `?` decides which one you get:

| You type | You get |
|---|---|
| `?` | Every command available in the current mode |
| `sh?` (no space) | The commands that begin with `sh`, such as `show` |
| `show ?` (with a space) | The next words that `show` accepts |
| `show ip int` then **Tab** | IOS completes the word to `interface` |

Any unambiguous abbreviation works: `sh ip int br` is `show ip interface brief`, and `conf t` is `configure terminal`. The error messages tell you what went wrong:

| Message | Meaning | Example |
|---|---|---|
| `% Invalid input detected at '^' marker.` | The word under the `^` is wrong or not valid in this mode | `show running-config` typed in global configuration without `do` |
| `% Incomplete command.` | The command needs more words | `ip address` with no address |
| `% Ambiguous command` | The abbreviation matches more than one command | `s` could be `show`, `ssh` and others |

A useful set of keys: **Up arrow** or **Ctrl-P** recalls earlier commands (the history keeps the last 10 by default; `show history` lists them), **Ctrl-A** and **Ctrl-E** jump to the start and end of the line, and **Ctrl-Shift-6** interrupts a running ping or traceroute.

One classic trap: a mistyped word at an EXEC prompt, such as `shwo`, is taken as a host name to Telnet to. The router tries to look the name up with DNS and appears to freeze with `Translating "shwo"...domain server (255.255.255.255)` until the lookup times out. `no ip domain-lookup` in global configuration stops these lookups on a lab device.

**Try it.** Predict what IOS does in each case. (a) At `R1(config)#` you type `show ip interface brief`. (b) At `R1>` you type `configure terminal`. (c) At `R1#` you type `conf` and press **Tab**. (d) At `R1(config-line)#` you type `end`. (e) At `R1(config)#` you type `hostname` and press Enter.

:::solution
(a) `% Invalid input detected at '^' marker.`, because `show` is an EXEC command. `do show ip interface brief` runs it from where you are.

(b) The same message: user EXEC has no `configure` command, so enter `enable` first.

(c) IOS completes the word to `configure` and waits for the rest of the line.

(d) You return straight to `R1#`, however deep you were. `exit` would have gone up only one level, to `R1(config)#`.

(e) `% Incomplete command.`, because `hostname` needs a name after it.
:::

### Where the configuration lives

A Cisco device keeps different things in different kinds of memory, and knowing which is which explains what survives a reload:

| Memory | Holds | Survives a reload? |
|---|---|---|
| RAM | The **running configuration**, routing and ARP tables, packet buffers | No |
| NVRAM | The **startup configuration** | Yes |
| Flash | The IOS image file; on switches also `vlan.dat`, the VLAN database | Yes |
| ROM | The bootstrap program and ROMMON, a minimal recovery environment | Yes, read-only |

At power-on the device tests its hardware, the bootstrap loads IOS from flash into RAM, and IOS copies the startup configuration from NVRAM into RAM, where it becomes the running configuration. `show version` reports which image loaded, how long the device has been up and why it last restarted. `show flash:` lists the files in flash.

Configuration commands change the **running configuration** the moment you enter them. It is held in RAM and is lost at a reload. Saving copies it to the **startup configuration**, which is kept in NVRAM and is what the device loads when it boots. An access policy that works but was never saved disappears at the next power cut.

```ios R1
R1# show running-config
R1# configure terminal
R1(config)# hostname R1
R1(config)# end
R1# copy running-config startup-config
```

When the copy command asks `Destination filename [startup-config]?`, press Enter to accept the destination. That response is interactive input, not another IOS command. Saving a Packet Tracer project also preserves the simulator workspace; it is a separate action from saving the device configuration.

The older `write memory` (often typed `wr`) does the same save without the prompt. The reverse direction is not symmetrical: `copy startup-config running-config` **merges** the saved commands into the running configuration rather than replacing it, so a command you added since the last save stays in place.

To return a router to a blank configuration, erase the startup configuration and reload:

```ios R1
R1# erase startup-config
R1# reload
```

`erase startup-config` (or `write erase`) asks you to confirm, then empties NVRAM; the running configuration is untouched until the reload. When `reload` then asks `System configuration has been modified. Save? [yes/no]:`, answer **no**: yes would write the running configuration straight back. The device boots with no startup configuration and offers the initial configuration dialog; answer no to reach the CLI.

Output filters help you inspect the relevant configuration. `show running-config | section line vty` displays VTY sections on supporting images; `| include username` displays matching user lines. Packet Tracer supports these filters only partly; if a filter returns nothing, read the full output before you conclude that a setting is missing.

Start this chapter's lab on a new device instead of erasing an old one. `erase startup-config` is not a full factory reset: a switch's VLAN database is stored in `vlan.dat` in flash, and to clear it as well you also enter `delete flash:vlan.dat` before the reload.

**Try it.** R1 was saved a week ago with `hostname R1`. Today you change the hostname to `EDGE1` and add interface Loopback0, and you do not save. Say what R1 is running after each of these, taken separately. (a) A power cut. (b) `copy startup-config running-config`. (c) `erase startup-config` and nothing else. (d) `erase startup-config`, then `reload`, answering **yes** to the save question.

:::solution
(a) The saved configuration: hostname `R1` and no Loopback0. Both changes lived only in RAM.

(b) The hostname returns to `R1`, because the saved file contains that line and a device has one hostname. Loopback0 stays, because the copy is a merge and the saved file says nothing about it.

(c) Exactly what it was running before: `EDGE1` with Loopback0. Only NVRAM was emptied, and the loss shows at the next reload.

(d) `EDGE1` with Loopback0 again. Answering yes wrote the running configuration back into NVRAM, so the erase achieved nothing.
:::

## Local accounts and privileged access

A shared password tells you that someone knew the password; a named account tells you who logged in, and lets you remove one person without changing everyone's password. **Authentication** verifies an identity. **Privilege** determines the commands available to the resulting session. In this chapter, usernames stored on the device provide authentication, and each user's configured privilege sets the level the session starts at.

```ios R1
R1(config)# enable secret EnableLabSecret8
R1(config)# username admin privilege 15 secret AdminLabSecret8
R1(config)# username trainee secret TraineeLabSecret8
```

These are example lab credentials. `admin` starts at privilege 15 when the line uses the local database. `trainee` defaults to privilege 1 and enters privileged EXEC with `enable` and the enable secret. `show privilege` confirms the current level; the prompt alone is a useful clue, but the command is a direct check.

The `secret` keyword stores a password verifier rather than a cleartext password. A **hash** is a computed value used to check a password without storing the original text; it is not encryption that can be reversed with a decryption key. Always use `secret`, not `password`, for enable and user credentials. Packet Tracer and older IOS store secrets as type 5 (MD5); current IOS supports the stronger types 8 and 9. A hash still falls to guessing if the password is weak.

| Stored form | What to recognize | Practical implication |
|---|---|---|
| Type `0` | Cleartext password | Reading the configuration reveals the password |
| Type `7` | Reversible obfuscation | Does not provide strong protection for a stored credential |
| Type `5` | MD5-based password hash | Legacy verifier; prefer stronger supported types |
| Type `8` | PBKDF2-SHA-256 verifier | Availability and syntax depend on the image |
| Type `9` | scrypt verifier | Availability and syntax depend on the image |

`service password-encryption` converts the cleartext (type 0) passwords in the configuration to type 7. Type 7 is easily reversed, so it only stops someone reading a password over your shoulder. It does not change an enable secret, and it does nothing for a password crossing the network: a Telnet session still carries it in cleartext. Turning the command off again does not convert existing type 7 passwords back.

See the difference on R1. The console password from the next section, before and after the service is turned on:

```output R1# show running-config | section line con
line con 0
 password ConsoleLabPass8                          ← Type 0: anyone reading the configuration sees it
 login
```

After `service password-encryption`:

```output R1# show running-config | section line con
line con 0
 password 7 080243401A1609123E0A0E342B383770       ← Type 7: the same password, scrambled
 login
```

Type 7 is a fixed, published scrambling scheme with no secret key. The first two digits (`08`) say where to start in a public table, and each following pair of hex digits is one character of the password. Free tools turn the string back into `ConsoleLabPass8` instantly, so treat a configuration file with type 7 passwords as if it contained the passwords themselves.

The same reasoning explains why you use `enable secret` and not the older `enable password`. If both are configured, IOS ignores `enable password` and uses the secret, so the older command adds nothing but a weaker copy in the file.

:::trap Privileged access and login are separate
Setting `enable secret` does not create a local username or configure line authentication. Creating a local username does not make a line use it. Read the user, privilege and line settings together before deciding how a login will behave.
:::

**Try it.** (a) `admin` and `trainee` each log in on a line that uses the local database. At which privilege level does each start, and how does `trainee` reach privileged EXEC? (b) Which command confirms the level you are at now? (c) A configuration contains `password 7 080243401A1609123E0A0E342B383770`. How well is that password protected? (d) What does `service password-encryption` change about an `enable secret`? What does it change about a password typed during a Telnet login? (e) A router has both `enable password` and `enable secret` configured. Which one does IOS check?

:::solution
(a) `admin` starts at 15 and `trainee` at 1. `trainee` types `enable` and then the enable secret.

(b) `show privilege`.

(c) Hardly at all. Type 7 is a published scrambling with no secret key, and free tools turn the string back into the password at once.

(d) Nothing, in both cases. The command only converts cleartext passwords in the configuration to type 7. A secret is already stored as a hash, and Telnet still sends the typed password in cleartext.

(e) The secret. IOS ignores `enable password` when both exist.
:::

## Console and VTY line settings

IOS calls each way into the CLI a **line**, and each line carries its own login settings. The **console line** (`line console 0`) is the physical console port. The **VTY** lines, or virtual terminal lines, are the remote sessions that arrive over IP by Telnet or SSH; each concurrent remote session occupies one VTY. Some routers also have an auxiliary port. The default console settings are 9600 baud, 8 data bits, no parity and 1 stop bit.

The console does not need a working IP interface, which makes it the recovery path when remote access breaks. By default it asks for no password, so protect it as well.

| Line setting | Effect in the basic local configuration |
|---|---|
| `password` followed by `login` | Uses a shared line password |
| `login local` | Checks a named user in the local database |
| `exec-timeout 5 0` | Ends an idle EXEC session after five minutes |
| `logging synchronous` | Redisplays the prompt/input around unsolicited messages |
| `transport input ssh` | Accepts SSH as the incoming VTY transport |

The simplest protection is a shared line password, which needs two commands: `password` sets it and `login` tells the line to ask for it.

```ios R1
R1(config)# line console 0
R1(config-line)# password ConsoleLabPass8
R1(config-line)# login
```

On a VTY line, `login` with no `password` configured refuses every connection with "Password required, but none set". `login local` replaces the shared password with the username database, and it is what the rest of this chapter uses.

The two `exec-timeout` arguments are minutes and seconds. The default is 10 minutes. Setting both to zero disables the idle timeout; it does not disconnect a session immediately.

Create the account before you apply `login local`, or the line will have nothing to check a login against. Then keep your current session open and test a new login from a second session: the session you are already in proves nothing about the next one.

```ios R1
R1(config)# line console 0
R1(config-line)# login local
R1(config-line)# exec-timeout 5 0
R1(config-line)# logging synchronous
R1(config-line)# exit
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
```

The example covers VTY 0–4. Inspect `show line`, the VTY sections in `show running-config`, and `line vty ?` on your device. If it also has VTY 5–15, apply the same policy there. IOS keeps separate settings for each range, so a device that is SSH-only on lines 0–4 can still accept Telnet on lines 5–15.

**Try it.** R1 has an enable secret, the accounts `admin` (privilege 15) and `trainee` (default privilege), a console line with `password` and `login`, and VTY lines 0–4 with `login local` and `transport input ssh`. It has no other VTY lines. For each attempt, say what R1 asks for and which prompt the user reaches. (a) A laptop on the console port. (b) `trainee` over SSH. (c) `admin` over SSH. (d) Anyone over Telnet.

:::solution
(a) The console asks for the line password only, with no username, because `login` uses the line's shared password. The session starts at `R1>`, and `enable` with the enable secret leads to `R1#`.

(b) A username and password, checked against the local database. `trainee` is at privilege 1, so the prompt is `R1>` and `enable` is still needed.

(c) A username and password, then `R1#` directly, because the account starts at privilege 15.

(d) The connection is refused before any prompt, because the VTY lines accept SSH only. The accounts are never consulted.
:::

A banner displays a notice to anyone who connects; it does not authenticate anyone. `banner motd #Authorized lab users only#` sets one, where `#` is a delimiter you choose to mark the start and end of the text. On the console and Telnet it appears before the login prompt.

The delimiter can be any character that does not appear in the text. If you type `banner motd #` and press Enter, IOS waits for the text over several lines until it sees the next `#`. IOS has three banners, shown at different moments:

| Banner | When it appears | Typical use |
|---|---|---|
| `banner motd` | First, on connection | Short notice such as planned maintenance |
| `banner login` | After the MOTD, before the username prompt | Legal warning that access is restricted |
| `banner exec` | After a successful login | Information for administrators only |

The running configuration displays every banner with `^C` as the delimiter, whatever character you typed.

**Why `exec-timeout` and `logging synchronous`.** An administrator who walks away from a logged-in console leaves privileged access open to whoever sits down next; `exec-timeout 5 0` logs that session out after five idle minutes. `logging synchronous` solves a different annoyance: IOS prints status messages to the console as events happen, for example `%LINK-3-UPDOWN: Interface GigabitEthernet0/0, changed state to up`, and without it the message lands in the middle of the command you are typing. With it, IOS reprints your partial command on a fresh line after the message.

## Choose a management method

The exam expects you to recognize each way of managing a device and what it depends on. **In-band management** travels over the same network that carries user traffic, so it fails when that network fails. **Out-of-band management** uses a separate path, such as the console port or a dedicated management network. SSH can run over either. The console is the out-of-band path in this chapter's lab.

| Method | Role | What must be considered |
|---|---|---|
| Console | Local CLI access | Physical access, console settings and authentication |
| Telnet | Remote CLI over TCP 23 | Carries session data without SSH-style protection |
| SSH | Protected remote CLI over TCP 22 | IP reachability, server keys, compatible algorithms, line policy and credentials |
| HTTP / HTTPS | Web management, commonly TCP 80 / 443 | HTTPS uses TLS; enable only the required web service and validate its identity |
| TACACS+ / RADIUS | Central AAA services consulted by the device | These support access decisions; they do not replace the administrator's SSH session |
| Cloud management | Administration through a vendor service | Connectivity, identity, supported functions and fallback access vary by product |

SSH protects the authenticated session, but encryption alone does not prove that you reached the intended server. A **host key** supplies the server's cryptographic identity: the server keeps the private part of the key pair, while the client can check the public part. This is separate from the user's login password. A client asks you to accept the host key the first time it connects and remembers it afterwards. If a known device later presents a different key, find out why before you accept it.

A cloud-managed device, such as a Cisco Meraki switch or access point, is configured from the vendor's web dashboard instead of its own CLI. The device connects out to the cloud service over the Internet and fetches its configuration. For the CCNA, recognize this model and its dependency: the device must reach the Internet to be managed.

## Configure SSH step by step

SSH on IOS needs five things: an IP path, a hostname other than the default `Router`, a domain name, an RSA key pair, and VTY lines that accept SSH and know how to authenticate. IOS names the key pair from the hostname and the domain name, which is why both must exist before you generate it. No DNS server is involved.

```diagram
{"type":"topology","title":"Local and remote access to R1","caption":"The console remains available while the PC tests SSH over the directly connected subnet.","nodes":[{"id":"CON","kind":"laptop","label":"Console laptop","sub":"Serial console","x":2,"y":1},{"id":"PC","kind":"pc","label":"Admin PC","sub":"10.8.0.10/24","x":2,"y":5},{"id":"SW","kind":"switch","label":"SW1","sub":"Same LAN","x":6,"y":5},{"id":"R","kind":"router","label":"R1","sub":"Gi0/0 10.8.0.1/24","x":10,"y":3}],"links":[{"from":"CON","to":"R","label":"Console","style":"dashed"},{"from":"PC","to":"SW","label":"Ethernet"},{"from":"SW","to":"R","label":"SSH over IP","accent":true}],"trace":{"flows":[{"path":["PC","SW","R"],"back":true,"label":"ssh -l admin 10.8.0.1","tags":{"SW":"Same subnet · no routed hop","R":"SSHv2 · VTY login local · admin"}}],"chips":[{"node":"CON","text":"Console stays available"}]}}
```

First establish the IP path. R1's address is `10.8.0.1/24`; the PC is `10.8.0.10/24`. They share a subnet, so no routing is needed. A PC on another subnet would also need a routed path to R1 and back.

```ios R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.8.0.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# hostname R1
R1(config)# ip domain-name lab.test
R1(config)# crypto key generate rsa general-keys modulus 2048
R1(config)# ip ssh version 2
R1(config)# end
R1# show ip ssh
```

The local accounts and VTY settings from the previous sections complete this configuration. If your image rejects the full key command, enter `crypto key generate rsa` and type the modulus when it asks. SSHv2 needs a key of at least 768 bits; use 2048.

Each command has a reason, and the order matters:

| Step | Command | Why it is needed |
|---|---|---|
| 1 | `ip address` and `no shutdown` on Gi0/0 | SSH runs over TCP/IP; with no reachable address there is nothing to connect to |
| 2 | `hostname R1` | The key pair is named from the hostname; IOS refuses to generate keys while the name is still `Router` |
| 3 | `ip domain-name lab.test` | The key name is hostname plus domain, `R1.lab.test`; without a domain IOS refuses to generate the key |
| 4 | `crypto key generate rsa general-keys modulus 2048` | Creates the server's key pair, its identity for host-key checking; generating it also turns the SSH server on |
| 5 | `ip ssh version 2` | Refuses the older, flawed SSHv1 |
| 6 | `username admin privilege 15 secret …` | `login local` needs an account to check credentials against |
| 7 | `line vty 0 4`, `login local` | Makes the remote lines ask for a username and password from the local database |
| 8 | `transport input ssh` | Makes the remote lines refuse Telnet, so passwords never cross the network in cleartext |

When the key is generated, IOS confirms it and starts the server:

```output R1(config)# crypto key generate rsa general-keys modulus 2048
The name for the keys will be: R1.lab.test               ← Hostname plus domain name
% The key modulus size is 2048 bits
% Generating 2048 bit RSA keys, keys will be non-exportable...
[OK] (elapsed time was 2 seconds)
*Mar  1 00:12:31.457: %SSH-5-ENABLED: SSH 1.99 has been enabled   ← Server is on; 1.99 means v1 and v2 until ip ssh version 2
```

Steps 6 to 8 are the account and line settings you configured earlier. If step 8 is missing, SSH still works but Telnet is accepted too; if step 7 is missing, the line falls back to whatever login setting it had.

From a Packet Tracer PC, use the following command and enter the configured password when asked. A desktop SSH client may instead use `ssh admin@10.8.0.1`.

```text
ssh -l admin 10.8.0.1
```

**Try it.** (a) A router is still named `Router` and has no domain name. You enter `crypto key generate rsa`. What happens, and which two commands must come first? (b) After the key is generated, the log says `SSH 1.99 has been enabled`. What does 1.99 mean, and which command changes it? (c) SSH already works. What does `transport input ssh` on the VTY lines add, and why does it matter? (d) The configuration above is complete, and an admin PC on another subnet still cannot open an SSH session. What else does the session need? (e) What is the smallest key that SSHv2 accepts, and which size should you use?

:::solution
(a) IOS refuses to generate the key, because it names the key pair from the hostname and the domain name. Enter `hostname R1` and `ip domain-name lab.test` first.

(b) The server accepts both SSHv1 and SSHv2. `ip ssh version 2` makes it refuse version 1.

(c) It makes the remote lines refuse Telnet. Without it the lines can still accept a Telnet login, and Telnet carries the password across the network in cleartext.

(d) A routed path from the PC's subnet to R1 and back again.

(e) 768 bits. Use 2048.
:::

## Verify and troubleshoot

Check the four gates from the start of the chapter one at a time, beginning with the SSH server itself. Abbreviated output:

```output R1# show ip ssh
SSH Enabled - version 2.0  ← server is enabled for SSHv2
Authentication timeout: 120 secs; Authentication retries: 3
```

This proves the reported server state. It does not prove that the PC can reach R1, that all VTY lines accept SSH, or that the account is valid. Verify those conditions, then open a new session and run `show privilege` as each test user. `show users` identifies sessions and may show the client's address in its Location column; `show ssh` supplies SSH-session details.

On some older images, `SSH Enabled - version 1.99` denotes compatibility with both SSHv1 and SSHv2. It is not a third protocol version. `ip ssh version 2` restricts the server to SSHv2, and the output then reads 2.0.

### Reading the running configuration

The running configuration is the final check that every gate is configured as you intended. Here are the parts of R1's that this chapter built, with `service password-encryption` turned on. Lines you did not touch are left out.

```output R1# show running-config
Building configuration...
Current configuration : 1418 bytes                    ← Size of the running configuration
!
service password-encryption                           ← Line passwords are stored as type 7
!
hostname R1                                           ← Needed for the RSA key name
!
enable secret 5 $1$mERr$9cTjUIEqNGurQiFU.ZeCi1        ← Type 5 hash; never shown in cleartext
!
ip domain-name lab.test                               ← Second half of the key name
!
username admin privilege 15 secret 5 $1$Tx0p$zJ3n5mX8LvdzAqgVQkB8R.  ← Starts at privilege 15
username trainee secret 5 $1$9bWw$Eq1yLx2Q7rT0nKk1HfPq//             ← No privilege shown: default 1
!
ip ssh version 2                                      ← SSHv1 refused
!
interface GigabitEthernet0/0
 ip address 10.8.0.1 255.255.255.0                    ← The address SSH clients connect to
 duplex auto
 speed auto
!
banner motd ^CAuthorized lab users only^C             ← Shown with ^C whatever delimiter you typed
!
line con 0
 exec-timeout 5 0                                     ← Idle logout after 5 minutes
 password 7 080243401A1609123E0A0E342B383770          ← Left over, unused while login local is set
 logging synchronous
 login local                                          ← Console asks for a username
line aux 0
line vty 0 4
 exec-timeout 5 0
 login local                                          ← Remote lines use the local accounts
 transport input ssh                                  ← Telnet refused on lines 0 to 4
!
end
```

Read it in the order a login meets it. The interface has an address, so the PC can reach R1. The hostname, domain and `ip ssh version 2` show that the SSH server was set up. The VTY section shows which transport is accepted and how users are checked. The `username` lines show who can log in and at what level. Three details catch people out. The console still shows a `password` line: `login local` replaced the shared password but did not delete it, so remove it with `no password` if you want a tidy file. A line with only the defaults prints with no settings under it, as `line aux 0` does here. And settings that are at their defaults, such as a 10-minute `exec-timeout`, are not printed at all, so a missing line does not mean a missing setting.

On a switch the same sections appear, but the VTY lines are split as `line vty 0 4` and `line vty 5 15`. Check both: the most common SSH-only mistake is a switch that still accepts Telnet on lines 5 to 15.

| Observation | Next check | Why |
|---|---|---|
| Interface is administratively down | Interface configuration and `no shutdown` | Remote access needs a usable IP path |
| SSH server reports disabled | Image support, key configuration and SSH settings | A local account alone does not start the SSH service |
| SSH is enabled, but connection is refused | All VTY transport settings and access policy | Server state and accepted line transports are separate |
| Credentials are rejected | Exact username, secret and authentication method | `login local` needs a matching local account |
| Login succeeds at `>` instead of `#` | `show privilege` and user privilege | Authentication succeeded; authorization level is the separate issue |
| Access breaks after reload | Saved configuration and actual boot state | The verified running configuration may not have been saved |
| Telnet still connects to a switch configured for SSH only | `line vty 5 15` in the running configuration | Lines 5–15 keep their own transport setting |
| Key generation fails with a hostname or domain-name message | `hostname` and `ip domain-name` | The key is named from both, so both must exist first |

As Chapter 06 showed, a successful ping proves the IP path and nothing about TCP port 22, and a failed ping does not prove that SSH is unreachable. Test the service you intend to use, and change one thing at a time so you know which change had the effect.

**Try it.** For each report, name the first of the four gates that is closed and the command you would use to confirm it. (a) SSH from the PC times out, and `show ip interface brief` on R1 lists Gi0/0 as administratively down. (b) Ping works, SSH is refused at once, and Telnet from the same PC gets a login prompt. (c) SSH asks for a password and rejects it three times; the account was created on a different router. (d) `trainee` logs in over SSH and cannot enter `configure terminal`.

:::solution
(a) Gate 1, the IP path. `show ip interface brief` already shows it; `no shutdown` on Gi0/0 opens it.

(b) Gate 2, the protocol the lines accept. Telnet answering shows the VTY lines are reachable but are not set for SSH, or the SSH server has no key. Check `show ip ssh` and the `transport input` line under `line vty`.

(c) Gate 3, authentication. `show running-config | include username` shows whether the account exists on this device.

(d) Gate 4, privilege, and nothing is broken: `show privilege` reports 1. `trainee` enters `enable` and the enable secret, or is given a higher privilege if that is the intent.
:::

## Exam focus

- Move between the IOS modes, use `?`, Tab and abbreviations, and read the three CLI error messages.
- Say what RAM, NVRAM, flash and ROM hold, how to save, and how to erase a device back to a blank configuration.
- Distinguish console access, remote-session transport, authentication and privilege.
- Configure a local username and enable secret, then explain `login` versus `login local`.
- Configure the hostname/domain/key/SSHv2 workflow and restrict every intended VTY line to SSH.
- Verify the actual line range instead of assuming a fixed count by device family.
- Recognize the difference between a stored secret, type 7 obfuscation and session encryption, and explain why type 7 is easily reversed.
- Give the reason for each SSH configuration command, and read the VTY, console and username sections of `show running-config`.
- Use `show ip ssh`, `show ssh`, `show users` and `show privilege` for their different purposes.
- Test a new login before closing the working session; save the verified configuration.
- Recall the defaults: console 9600 baud 8-N-1, `exec-timeout` 10 minutes, local-user privilege 1, and no console password.

You should now be able to separate forwarding, session transport, login identity, privilege and persistence when a management test fails. The next chapter returns to the LAN itself: you will put access ports into distinct VLANs and prove their separation before adding trunks or routing.
