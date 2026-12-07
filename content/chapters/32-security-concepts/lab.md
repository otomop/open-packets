---
title: Evaluate security controls and observe an optional login block
environment: mixed
devices: ["Required: paper policy worksheet", "Optional: 1 × 2911 router (R1)", "Optional: 1 × 2960 switch (SW1)", "Optional: 2 × PC-PT (Admin-PC, Test-PC)"]
minutes: 45
---
This chapter is about concepts, so the required lab, Steps 1–4, is a 45-minute paper exercise: you apply the lesson's vocabulary to an exposed backup, a set of attack descriptions, a weak password policy, and a security program with a login block. Steps 5–11 are an optional 55-minute device extension: you compare how IOS stores `enable password`, `enable secret` and line passwords, then watch `login block-for` put a router into quiet mode. The extension was built and run in Packet Tracer 9.0.1, and the output quoted in Steps 5–11 is what its router and PCs printed.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

For each decision, write the asset at risk, the evidence, a suitable control, how you would verify it, and what the control would not prove. Complete your answer before opening each solution. Public example passwords in the optional exercise belong only in this disposable lab.

## Topology

The following topology is needed only for the optional device extension, Steps 5–11. The required paper exercise needs no simulator.

```diagram
{"type":"topology","title":"Management LAN with a separate console path","caption":"Keep the console available while testing remote access; both PCs are controlled lab clients.","nodes":[{"id":"A","kind":"pc","label":"Admin-PC","sub":"10.0.0.10/24","x":1,"y":1},{"id":"T","kind":"pc","label":"Test-PC","sub":"10.0.0.66/24","x":1,"y":5},{"id":"S","kind":"switch","label":"SW1","x":5,"y":3},{"id":"R","kind":"router","label":"R1","sub":"10.0.0.1/24","x":10,"y":3}],"links":[{"from":"A","to":"S","toLabel":"Fa0/1"},{"from":"T","to":"S","toLabel":"Fa0/2"},{"from":"S","to":"R","fromLabel":"Fa0/24","toLabel":"Gi0/0"},{"from":"A","to":"R","label":"RS-232 to Console","style":"dashed"}]}
```

| Device/interface | IPv4 settings | Cable/port |
|---|---|---|
| R1 Gi0/0 | 10.0.0.1 / 255.255.255.0 | Straight-through to SW1 Fa0/24 |
| Admin-PC FastEthernet0 | 10.0.0.10 / 255.255.255.0; gateway .1 | Straight-through to SW1 Fa0/1 |
| Test-PC FastEthernet0 | 10.0.0.66 / 255.255.255.0; gateway .1 | Straight-through to SW1 Fa0/2 |
| Admin-PC RS-232 | Terminal defaults: 9600 baud, 8 data bits, no parity, 1 stop bit, no flow control | Console cable to R1 Console |

No DNS service, Internet connection, or AAA server is required. All Ethernet ports use VLAN 1. Both PCs and all login attempts belong to this isolated exercise.

## Step 1: Prioritize a documented exposure

A branch uses a router to reach its payroll service. The current configuration backup is readable by every employee. It contains a reversible type-7 management password that is still accepted. An unsuccessful login was logged from an unexpected address yesterday; its source has not been attributed. The backup is also needed for legitimate recovery.

Write four findings: the asset and security property at risk; the confirmed weakness; an appropriate immediate response; and a claim the login record does not support. Do not treat deletion of all backups as the only way to protect them. Explain why setting a new storage type without changing the exposed credential would be incomplete.

:::solution
The configuration and management credential require confidentiality, while continued legitimate recovery supports availability. Broad access to the backup and the still-valid reversible credential are confirmed exposures. Restrict backup access, preserve relevant evidence, replace the affected credential through an approved change, and verify legitimate access and recovery. Secure the retained backups as well as future copies.

The unsuccessful login does not identify a person or establish that this backup was used. Re-encoding or hashing the same exposed password does not make that password unknown again. Keep the confirmed exposure separate from the unproven explanation of the login.
:::

```state
{"status":"Paper: exposure findings","cabled":false,"addressed":false,"rows":[["Configuration backup","Readable by every employee"],["Stored password","Type 7 · still accepted"],["Failed login","Unexpected source · not attributed"],["Backup also needed for","Legitimate recovery"]]}
```

## Step 2: Recognize the attack and choose the control

Exam questions describe an incident in one or two sentences. For each incident below, write four things: the attack name, the CIA property it harms most, the layer or target it works on, and one control from the lesson that addresses it. Use the lesson's attack table only after you have written your own answers.

1. From one outside address, a ping sweep of 192.0.2.0/24 is followed by connection attempts to TCP ports 22, 23, 80 and 443 on every host that replied.
2. A web server's table of half-open TCP connections is full. The SYNs come from thousands of source addresses, none of which ever sends the final ACK.
3. A branch's Internet link is saturated by large DNS responses that nobody in the branch requested. Each response is about 40 times the size of a query.
4. Hosts in VLAN 10 start sending their off-subnet traffic to a laptop that has been sending ARP replies claiming the gateway's IP address.
5. One access port sends frames from 20,000 different source MAC addresses in a minute. Afterwards the switch floods traffic for known hosts out of every port in the VLAN.
6. Malicious code spreads from host to host through a flaw in an unpatched file-sharing service. No user opens anything.
7. An employee downloads a free "PDF converter". It works, and it also installs software that encrypts the shared drive and demands payment.
8. Staff type the correct name of the payroll site and land on a convincing copy. The office DNS server's cache holds a forged record for that name.
9. A specialist forum that the company's engineers read every day is compromised. Visitors' browsers are infected through it.
10. The VPN portal log shows one password, `Spring2026!`, tried once against each of 400 accounts within an hour.
11. The same portal later receives username and password pairs that match a breach of an unrelated shopping site.
12. A caller who knows a supervisor's name asks an employee to read out the code from their authenticator app.
13. A crafted, oversized request to a router's HTTP server makes the router reload.
14. A visitor follows an employee through a badge-controlled door into the equipment room.

:::solution Check the attack classification
| # | Attack | Property harmed most | Layer or target | Control |
|---|---|---|---|---|
| 1 | Reconnaissance (ping sweep and port scan) | Confidentiality, as preparation | L3–L4 | Disable unused services, filter with ACLs, log and alert on scans |
| 2 | SYN flood, a DoS (DDoS if many real sources) | Availability | L4 | SYN protection and rate limiting; upstream filtering by the provider |
| 3 | Reflection and amplification (DNS) | Availability | Network and UDP services | Anti-spoofing filters at network edges, closed open resolvers, provider filtering upstream |
| 4 | ARP poisoning, an on-path attack | Confidentiality and integrity | L2 | DHCP snooping with DAI; encrypted, authenticated protocols |
| 5 | MAC flooding | Confidentiality | L2 | Port security limiting MACs per port |
| 6 | Worm | Integrity and availability | Endpoint software | Patching, segmentation |
| 7 | Trojan that installs ransomware | Availability (and confidentiality if data is copied out) | Endpoint | Least privilege, endpoint protection, tested offline backups |
| 8 | Pharming | Confidentiality | Name resolution | Secured DNS servers; heed certificate warnings |
| 9 | Watering hole | Integrity of endpoints | Endpoint, through the web | Browser and endpoint patching, web filtering |
| 10 | Password spraying | Confidentiality | Authentication service | MFA, blocklist screening; per-account lockout alone does not see it |
| 11 | Credential stuffing | Confidentiality | Authentication service | MFA; unique passwords from a password manager |
| 12 | Vishing (and spear phishing, because it is targeted) | Confidentiality | People | Training and verification through an independently known contact |
| 13 | Buffer overflow | Availability | Device software | Patch IOS; disable the HTTP server if it is not needed |
| 14 | Tailgating | Confidentiality and integrity of equipment | Physical | Physical access control, escorts and visitor procedures |

Items 2 and 3 are both denial of service. Item 3 adds reflection, because third-party servers send the traffic, and amplification, because each reply is larger than its request. Items 10 and 11 are both online guessing; spraying invents the guesses, stuffing reuses pairs stolen elsewhere.
:::

```state
{"status":"Paper: attack recognition","cabled":false,"addressed":false,"rows":[["Incidents","14 short descriptions"],["For each","Attack · CIA property · layer · control"],["Grouping","DoS, L2, malware, people, passwords"],["Reference","Lesson attack table, after answering"]]}
```

## Step 3: Review a password and authentication policy

The proposed policy for a password-only administration portal is: “Use one shared administrator account, at least eight characters with three character classes, and change the password every 60 days. Anyone who forgets it can ask a colleague for the current value.” The portal can support named accounts, common/compromised-password screening, managed recovery, and an additional possession factor.

Write a replacement policy summary using the lesson's current NIST guidance. Separate password selection, accountability, recovery, and multifactor authentication. Identify one requirement that a router minimum-length command alone cannot implement. Then explain why a password plus a second secret question remains the same factor category.

Finish with the two alternatives the policy does not yet mention. (a) An attacker copies an administrator's VPN client certificate file but not its private key. Can the attacker log in with it, and what does the gateway check? (b) Administrators unlock their laptops with a fingerprint reader. Which factor category is that, what does the remote service actually verify, and why can a copied fingerprint not simply be replaced like a password?

:::solution
Use named accounts and unique secrets with managed recovery. For the stated password-only use under NIST SP 800-63B-4, require at least 15 characters and screen proposed values against an appropriate blocklist. Do not impose mandatory composition rules or routine expiry in the absence of evidence of compromise; require a change when compromise is indicated. An additional possession factor can make the authentication multifactor, depending on its implementation.

A length command does not implement screening, account lifecycle, secure recovery, or the whole MFA process. Passwords and secret-question answers are both knowledge factors. A longer shared password still fails to provide individual accountability, and colleagues should not distribute the active credential as a recovery process.

(a) No. A certificate is public: it binds a public key to an identity and carries the CA's signature. To log in, the client must sign a challenge with the matching private key. The gateway checks that signature, that a trusted CA issued the certificate, that it names the right identity and that it has not expired or been revoked. Without the private key the copy proves nothing.

(b) A fingerprint is something you are. The reader compares it with a template stored on the laptop and, on a match, unlocks a key held on that device; the service verifies the device's proof of that key, not the fingerprint. A fingerprint cannot be changed once copied, which is why it stays on the device.
:::

```state
{"status":"Paper: policy review","cabled":false,"addressed":false,"rows":[["Proposed","Shared admin · 8+ chars · 3 classes"],["Change and recovery","Every 60 days · ask a colleague"],["Portal supports","Named accounts · managed recovery"],["Also available","Screening · possession factor"]]}
```

## Step 4: Choose program actions and interpret a login control

Design three different actions for the branch: a brief reporting reminder for all staff, practice for help-desk staff who recover accounts, and protection of unattended console access. For each, specify one observable sign that it was implemented. A reminder being sent is evidence of delivery, not proof that every recipient can perform the recovery procedure.

Next, read the device evidence below, taken from the console of a router whose console uses local authentication that was tested earlier. Predict whether a new SSH attempt with the correct password should succeed during the displayed state, whether the console remains available, and what to verify after the remaining interval expires. Before the solution, write down the configured threshold, watch window and block interval that the output reveals. The output is supplied for reasoning; it is not a recorded simulator run.

```output R1# show login
     A login delay of 1 seconds is applied.
     No Quiet-Mode access list has been configured.

     Router enabled to watch for login Attacks.
     If more than 3 login failures occur in 60 seconds or less,
       logins will be disabled for 120 seconds.

     Router presently in Quiet-Mode.
     Will remain in Quiet-Mode for 87 seconds.
     Denying logins from all sources.
```

:::solution
A reporting reminder develops awareness; role-specific recovery practice develops the ability to perform the task; restricted physical access protects the console. Suitable evidence includes delivery records, a supervised recovery exercise, and an inspected access-control process. Each check has limits, and attendance alone does not prove practical competence.

The output encodes `login block-for 120 attempts 3 within 60`: a threshold of 3 failures, a 60-second watch window and a 120-second block. "No Quiet-Mode access list" means no source is exempt. On the documented IOS feature, the displayed quiet state restricts new remote logins even when the password is correct. Console access remains available. After expiry, inspect `show login` and test a fresh valid SSH session. Do not change a known-correct password to repair a temporary remote-login block. This output establishes a device state, not the identity or intent of whoever generated the failed attempts.
:::

At this point the required guided exercise is complete. Keep your findings and attempt the independent Challenge below. Steps 5–11 are optional device observation; leave their checkmarks incomplete if you did not execute them, and label any substituted worksheet results as predictions.

```state
{"status":"Paper: quiet-mode evidence","cabled":false,"addressed":false,"rows":[["Configured block","120 s · 3 fails within 60 s"],["Current state","Quiet-Mode · 87 s remain","warn"],["Quiet-mode exception","None"],["Console login","Local · previously verified"]]}
```

## Step 5: Extension: Prepare the supplied management LAN

Use fresh devices and the table's exact cables. Set the two PCs under Desktop → IP Configuration. Packet Tracer fills in the mask 255.0.0.0 as soon as you type a 10.x address, so replace it with 255.255.255.0 on both PCs. Open Admin-PC → Desktop → Terminal for R1 and click OK to accept the port settings; decline the initial configuration dialog if offered.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.0.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
```

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface range fastethernet0/1 - 2, fastethernet0/24
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 1
SW1(config-if-range)# no shutdown
SW1(config-if-range)# end
```

Wait for forwarding, then ping 10.0.0.1 from both PCs.

:::expected
`show ip interface brief` lists `GigabitEthernet0/0   10.0.0.1   YES manual up   up`. Each PC gets four lines like `Reply from 10.0.0.1: bytes=32 time<1ms TTL=255`. A successful ping tests addressing and ICMP reachability; it does not yet prove that remote management is configured.
:::

```state
{"status":"LAN up · pings work","tone":"ok","cabled":true,"addressed":true,"led":true,"focus":["S","R"],"flows":[{"path":["A","S","R"],"back":true,"label":"Admin-PC pings 10.0.0.1","tags":{"S":"VLAN 1 · Fa0/1 → Fa0/24","R":"Gi0/0 10.0.0.1 · up/up"}},{"path":["T","S","R"],"back":true,"label":"Test-PC pings 10.0.0.1"}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"R1#"},{"node":"S","text":"SW1#"}],"rows":[["R1 Gi0/0","10.0.0.1/24 · up/up","ok"],["SW1 Fa0/1, Fa0/2, Fa0/24","Access · VLAN 1"],["Pings to 10.0.0.1","Both PCs reply","ok"],["Remote management","Not proven by a ping","dim"]]}
```

## Step 6: Extension: Compare how IOS stores passwords

This step shows the storage types from the lesson on a live device. Use the console session on Admin-PC. Configure two privileged EXEC passwords with different values and a console line password:

```ios R1
R1# configure terminal
R1(config)# enable password Lab-Enable-Weak-1
R1(config)# enable secret Lab-Enable-Only-2026!
R1(config)# line console 0
R1(config-line)# password Console-Lab-1
R1(config-line)# login
R1(config-line)# end
R1# show running-config | include enable
R1# show running-config | include password
```

Predict before you test: which of the two values will `enable` accept? Then leave privileged EXEC with `disable`, type `enable`, and try `Lab-Enable-Weak-1` first, then `Lab-Enable-Only-2026!`.

:::expected
The running configuration shows `enable secret 5 $1$...`, a salted MD5 hash, and `enable password Lab-Enable-Weak-1` in clear text. The second filter also lists ` password Console-Lab-1` from the console line and the line `no service password-encryption`, which only reports that the service is off. `enable` refuses `Lab-Enable-Weak-1`: the router prints no error, only a second `Password:` prompt. It accepts `Lab-Enable-Only-2026!` there and returns the `R1#` prompt. When both exist, IOS uses the secret and ignores the password. IOS 15.1 on the 2911 stores `secret` as type 5; the type 8 and 9 forms in the lesson need a newer image.
:::

Now turn on the obfuscation service and read the configuration again. Predict which lines will change and which will not.

```ios R1
R1# configure terminal
R1(config)# service password-encryption
R1(config)# end
R1# show running-config | include enable
R1# show running-config | include password
```

Then turn the service off and look once more:

```ios R1
R1# configure terminal
R1(config)# no service password-encryption
R1(config)# no enable password
R1(config)# end
R1# show running-config | include password
```

:::expected
With the service on, `enable password 7 ...` and the console's `password 7 ...` appear as long hexadecimal strings, while `enable secret 5 $1$...` is unchanged. After `no service password-encryption`, the last command prints `no service password-encryption` and the console's ` password 7 ...` line: the console password stays in its type 7 form, and only new or re-entered passwords would be stored in clear text again. `no enable password` removes the unused, weaker value, so the configuration holds only the secret. Type 7 is reversible, so a configuration file containing it must be protected as if it held the password itself.
:::

```state
{"status":"Storage types compared","tone":"ok","focus":["A","R"],"flows":[{"path":["A","R"],"back":true,"label":"enable from the console","tags":{"R":"Secret accepted · password ignored"}}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"enable secret 5 · console password 7"}],"rows":[["enable secret","Type 5 hash · used by enable","ok"],["enable password","Ignored while a secret exists · removed"],["service password-encryption","Type 0 → type 7 · secret unchanged"],["Service turned off","Existing type 7 strings stay","warn"]]}
```

## Step 7: Extension: Establish and test local management access

The commands below repeat the local SSH setup from chapter 8, with one addition: `security passwords min-length 15` makes IOS reject any new password shorter than 15 characters. Predict what a successful ping, a successful fresh SSH login, and a successful fresh console login each demonstrate before running them.

Keep the console open. Configure length, local secrets, and SSH. Packet Tracer enforces the minimum. To see it, enter `enable secret Short-1` straight after the `security passwords` line: the router answers `% Password too short - must be at least 15 characters. Password not configured.` and keeps the secret from Step 6. Do not try it with a `username` command, because Packet Tracer then creates the account with no password. Both lab secrets below are longer than 15 characters. Use the basic `secret` form; as in Step 6, IOS 15.1 stores it as type 5.

```ios R1
R1# configure terminal
R1(config)# security passwords min-length 15
R1(config)# enable secret Lab-Enable-Only-2026!
R1(config)# username admin privilege 15 secret Lab-Admin-Only-2026!
R1(config)# ip domain-name lab.example
R1(config)# crypto key generate rsa general-keys modulus 2048
R1(config)# ip ssh version 2
R1(config)# line console 0
R1(config-line)# login local
R1(config-line)# exec-timeout 10 0
R1(config-line)# exit
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
R1# show running-config
R1# show ip ssh
```

The key command prints `The name for the keys will be: R1.lab.example` and then `%SSH-5-ENABLED: SSH 1.99 has been enabled`. `show ip ssh` reports `SSH Enabled - version 2.0` with `Authentication timeout: 120 secs; Authentication retries: 3`.

Inspect the full running configuration. A new 2911 in Packet Tracer has only `line vty 0 4`, so skip the next block there. Find out by reading the configuration, not by typing `line vty 5 15`: that command creates the lines if they do not exist, and new lines need the same controls. If a `line vty 5 15` block exists, as it does on many real routers, apply its controls too:

```ios R1
R1# configure terminal
R1(config)# line vty 5 15
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
```

Use this second block only when those lines exist on the selected image. Do not create a different range based on guesswork.

:::expected
A named privilege-15 account and enable secret exist, SSH version 2 is enabled, and every available VTY uses local login, SSH-only transport, and the five-minute timeout: under `line vty 0 4` the configuration lists `exec-timeout 5 0`, `login local` and `transport input ssh`. The console shows `login local` but no `exec-timeout` line, because ten minutes is the IOS default and the running configuration leaves default values out. Record any unsupported feature instead of treating it as configured.
:::

From Admin-PC Command Prompt:

```text
ssh -l admin 10.0.0.1
```

Enter `Lab-Admin-Only-2026!`. Verify the privilege with `show privilege`. Keep this tested SSH session open while you test the console. Close the Command Prompt panel with its X (the SSH session stays open behind it) and open Desktop → Terminal. Type `exit`, press Enter at `Press RETURN to get started.`, and log in as admin. Run `show users`. Then reopen Command Prompt and close the SSH session with `exit`; the console remains your control path.

On the console inspect `show running-config` and find the `username admin privilege 15 secret 5` line. Try Telnet from a PC only as a transport check using `telnet 10.0.0.1`; do not supply a credential if any unexpected Telnet prompt appears. Inspect all VTY ranges if Telnet remains available.

:::expected
A fresh SSH login succeeds: after the password the prompt is `R1#` at once, because the account has privilege 15, and `show privilege` prints `Current privilege level is 15`. The console asks for `Username:` and `Password:` under `User Access Verification` and also opens at `R1#`. `show users` then lists two lines for admin, `con 0` and `vty 0`, which proves both paths are open at the same time. Telnet prints `Trying 10.0.0.1 ...Open` and then `[Connection to 10.0.0.1 closed by foreign host]` with no login prompt: the VTY transport refuses it. The admin account is stored as a type 5 hash, like the enable secret.
:::

```state
{"status":"SSH and console verified","tone":"ok","focus":["A","R"],"flows":[{"path":["A","S","R"],"back":true,"label":"ssh -l admin 10.0.0.1","tags":{"R":"SSHv2 · admin · privilege 15"}},{"path":["A","R"],"back":true,"label":"Fresh console login as admin","tags":{"R":"Console login local · admin"}},{"path":["A","S","R"],"label":"telnet 10.0.0.1","stop":"R","stopText":"No Telnet · transport input ssh"}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"}],"rows":[["Fresh SSH as admin","Privilege 15","ok"],["Console re-login","admin accepted","ok"],["Telnet","Unavailable · VTY ssh only","ok"],["Timeouts","VTY 5 min · console 10 min"]]}
```

## Step 8: Extension: Configure remote-login observation

Enable the login block from the console. `login on-failure log` and `login on-success log` write a syslog message for each failed and successful login, and `logging buffered` keeps those messages where `show logging` can display them.

```ios R1
R1# configure terminal
R1(config)# login block-for 120 attempts 3 within 60
R1(config)# login on-failure log
R1(config)# login on-success log
R1(config)# logging buffered 16384
R1(config)# banner motd #Authorized lab access only. Activity may be logged.#
R1(config)# end
R1# show login
```

On current IOS you would usually add a level, as in `logging buffered 16384 informational`. Packet Tracer rejects the level with `% Invalid input detected` and accepts only the buffer size. It then prints `%SYS-5-LOG_CONFIG_CHANGE: Buffer logging: level debugging, xml disabled, filtering disabled, size (16384)`: the buffer keeps every severity level.

Before testing, predict the effect on a new valid remote login and on console access. Record the configured threshold, watch window, block interval, and whether a quiet-mode exception is shown. Save the working state to a separate project file `security-before-test.pkt` before inducing failures.

:::expected
`show login` prints `No Quiet-Mode access list has been configured.`, `All failed login is logged.` and `All successful login is logged.`, then the policy: `If more than 3 login failures occur in 60 seconds or less, logins will be disabled for 120 seconds.` It ends with `Router presently in Normal-Mode.` and `Total login failures: 0.` The words "more than 3" are only the output's wording: Step 9 shows the block starting at the third failure. The banner communicates policy but does not enforce authentication. Console access stays available during the later remote block.
:::

```state
{"status":"Login block on · normal","tone":"ok","focus":["R"],"flows":[{"event":["R"],"wait":1.2,"tags":{"R":"Block 120 s after 3 fails in 60 s"}}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"},{"node":"R","text":"Normal mode","tone":"ok","from":0}],"rows":[["Login block","120 s · 3 fails within 60 s"],["show login","Normal mode","ok"],["Quiet-mode exception","None configured"],["Saved first","security-before-test.pkt"]]}
```

## Step 9: Extension: Observe the bounded login block

From Test-PC's Command Prompt, run `ssh -l admin 10.0.0.1` and answer each `Password:` prompt with an intentionally wrong lab password, such as `Wrong-Lab-Pass-1`. One connection asks three times, and three failures inside the 60-second window are enough. Then run `ssh -l admin 10.0.0.1` once more from Test-PC, and inspect `show login` on the console. Stop as soon as Quiet-Mode appears. If it does not appear, stop testing and record the output; use the paper expectation rather than launching a guessing loop.

While Quiet-Mode is displayed, try one fresh SSH login from Admin-PC with the correct password. You have about two minutes, so open Admin-PC's Command Prompt promptly. Keep using the established console to collect `show login` and `show logging`.

:::expected
Test-PC prints `% Login invalid` after the first and second wrong passwords, and after the third `[Connection to 10.0.0.1 closed by foreign host]`. The console shows one line for each failure, like `%SEC_LOGIN-5-LOGIN_FAILED: Login failed [user: admin] [Source: 10.0.0.66] [localport: 22] [Reason: Login Authentication Failed]`, and with the third a line that begins `%SEC_LOGIN-1-QUIET_MODE_ON:` and names the same user and source.

`show login` now ends with `Router presently in Quiet-Mode.`, `Will remain in Quiet-Mode for 98 seconds.` and `Denying logins from all sources.` Your number of seconds will differ. Test-PC's next `ssh` command prints `% Connection refused by remote host`, and so does Admin-PC's attempt: the router refuses the connection before it asks for a password, so the correct password is never tested. The console still works. `show logging` lists the same messages under `Log Buffer (16384 bytes):`; Packet Tracer shows each one twice there, and the refused connections add no lines.

This demonstrates a remote block, not a per-user lockout, and not permanent failure of the password. With no quiet-mode exception, the block covers every source address.
:::

```state
{"status":"Quiet-Mode · remote blocked","tone":"warn","focus":["T","R"],"flows":[{"path":["T","S","R"],"label":"Bounded SSH attempts · wrong password","stop":"R","stopText":"Wrong password · each login fails"},{"event":["R"],"tags":{"R":"Threshold reached → Quiet-Mode"}},{"path":["A","S","R"],"label":"SSH as admin · correct password","stop":"R","stopText":"Quiet-Mode · new remote login blocked"},{"path":["A","R"],"back":true,"label":"show login on the console","backTags":{"A":"Console still usable"}}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"},{"node":"R","text":"Normal mode","tone":"ok","until":1},{"node":"R","text":"Quiet-Mode · no exception","tone":"warn","from":1}],"rows":[["Test-PC, 3 wrong passwords","% Login invalid · then Quiet-Mode"],["Admin-PC, right password","Connection refused","warn"],["Console","Still usable","ok"],["Effect","Remote block, not per-user lockout"]]}
```

## Step 10: Extension: Recover and verify separately

Allow the remaining block interval shown by `show login` to expire while retaining console access. Then run `show login` again and open a fresh successful Admin-PC SSH session. If an unexpectedly persistent experimental block requires rollback, use the console to remove the experimental policy:

```ios R1
R1# configure terminal
R1(config)# no login block-for
R1(config)# end
R1# show login
```

Reapply the Step 8 `login block-for 120 attempts 3 within 60` command only after normal access is verified. Do not change an otherwise correct password to repair quiet mode.

:::expected
Exactly 120 seconds after the block began, the console prints `%SEC_LOGIN-5-QUIET_MODE_OFF: Quiet Mode is OFF, because block period timed out`. `show login` reads `Router presently in Normal-Mode.` again, with `Login failures for current window: 0.` and `Total login failures: 3.` The valid SSH login from Admin-PC now succeeds. In Packet Tracer the banner text appears after the password, where a real router shows the MOTD banner before the login prompt. The console logs `%SEC_LOGIN-5-LOGIN_SUCCESS: Login Success [user: admin]`; Packet Tracer fills in `[Source: 0.0.0.0] [localport: 0]`, where a real router records the client's address and port 22.

If you use the rollback, `show login` ends with `Router NOT enabled to watch for login Attacks`, and `login on-failure log` and `login on-success log` stay in the configuration. Your notes distinguish waiting for the defined interval from removal of the experimental feature. No wrong credential was promoted to a valid one. Record whether the final configuration retains the login block or you removed it.
:::

```state
{"status":"Normal mode · SSH works","tone":"ok","focus":["A","R"],"flows":[{"event":["R"],"wait":1.2,"tags":{"R":"Interval expires · normal mode"}},{"path":["A","S","R"],"back":true,"label":"Fresh SSH as admin","tags":{"R":"Normal mode · valid login accepted"}}],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"},{"node":"R","text":"Normal mode","tone":"ok","from":0},{"node":"R","text":"Quiet-Mode · no exception","tone":"warn","until":0}],"rows":[["show login","Normal mode","ok"],["Fresh Admin-PC SSH","Succeeds","ok"],["Password","Unchanged"],["Rollback","no login block-for · only if stuck","dim"]]}
```

## Step 11: Extension: Record the final device state

Inspect all VTY ranges, actual secret types, SSH status, and login state. Verify a new admin session, then close unused remote sessions. On R1 and SW1 separately, save from privileged EXEC with `copy running-config startup-config`. Complete each `Destination filename [startup-config]?` prompt with Enter before moving to the next device, then save the project as `security-controls-complete.pkt`.

Add to the required worksheet two gaps this exercise does not implement, such as enterprise MFA, breached-password screening, protected centralized backup storage, or central command accounting. Assign each a suitable control or later chapter rather than declaring the router “fully secure.”

:::expected
Each `copy` prints `Building configuration...` and `[OK]`. The configuration matches the intended local lab design and no induced lockout remains. SSH and console have been tested with fresh sessions. The report distinguishes implemented controls from policy goals and simulator limits; no broad security guarantee is made.
:::

### Evidence to keep

- Your exposure assessment distinguishes confirmed facts, possible consequences, and unsupported attribution.
- Your attack table names each attack, the property it harms, its layer and a matching control.
- Your policy review addresses named access, password selection, recovery, and authentication factors without claiming that one IOS command implements them all.
- Your program plan connects awareness, practice, and physical control to observable evidence.
- If you executed the optional extension, retain the storage types you read in Step 6, the before/during/after login state, one fresh successful SSH result after recovery, a verified console result, and any unsupported features. Keep credentials out of shared evidence.

```state
{"status":"Final state saved","tone":"ok","focus":["R","S"],"chips":[{"node":"A","text":"Console to R1 open"},{"node":"R","text":"Saved · startup-config","tone":"ok"},{"node":"S","text":"Saved · startup-config","tone":"ok"}],"rows":[["R1 and SW1","copy running-config startup-config","ok"],["Login state","No induced block remains","ok"],["Fresh sessions","SSH and console tested","ok"],["Project","security-controls-complete.pkt"]]}
```

## Troubleshooting

- A broad proposal such as “make it secure” is not a control: name the asset, action, verification, and limitation.
- Do not infer credential theft or attacker identity from an unexplained login source. Preserve the observation and investigate attribution separately.
- In the optional lab, an SSH failure before a password prompt requires reachability, SSH status, keys, and VTY transport checks before an authentication diagnosis.
- A previously open console session does not prove future console authentication. Retest it while another verified access path remains open.
- If Quiet-Mode does not appear after the bounded attempts, check with `show login` that the block is configured and that the three failures fell inside one 60-second window. If it still does not appear, stop the induced attempts and use Step 4's evidence. Do not invent an observed quiet interval.
- `% Connection refused by remote host` with no password prompt during the test is Quiet-Mode, not a wrong password. Wait for the interval `show login` reports.

## Challenge

A different branch has named administrators with unique passwords and a second-factor authenticator. Its approved help-desk procedure never asks a user to reveal a password or one-time code. An employee receives a call from someone who knows their supervisor's name and requests the current one-time code to “complete a security update.” Meanwhile, a former employee's administrator account remains enabled, and the only recent configuration backup is stored on a routinely lost, unencrypted USB drive. The branch needs both reliable recovery and restricted access.

Write a short response plan that covers the suspicious request, the stale account, and the backup. For each, state one immediate action, one follow-up check, and one limit on what the evidence proves. Choose a relevant awareness or training action without replacing technical access controls with a reminder. This is an independent policy exercise; no devices or attack simulation are needed.

:::solution
Do not reveal the code. End the unverified contact and report or verify the request through the established help-desk channel obtained independently. Knowing a supervisor's name does not establish authorization, and the request conflicts with the approved procedure. A report supports investigation; the call alone does not identify the caller.

Disable the departed user's account through the approved process and review remaining sessions and access assignments. Confirm that fresh access with that account is denied and that legitimate administrators still have access. Account disablement limits future use; it does not establish whether the account was previously abused.

Protect and relocate the usable backup to approved access-controlled, protected storage, assess whether credentials or other sensitive data were exposed, and replace affected secrets where required. Verify that authorized staff can restore a suitable configuration and that unauthorized readers cannot retrieve it. Do not solve the confidentiality problem by destroying the only recovery copy before a protected replacement is verified.

Use an awareness reminder for recognizing and reporting code requests, and role-specific practice for help-desk recovery and administrator offboarding. These support, rather than replace, the account and backup controls. MFA is valuable but does not make a disclosed live code harmless.
:::
