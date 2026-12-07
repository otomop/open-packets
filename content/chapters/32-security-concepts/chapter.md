---
id: security-concepts
number: 32
title: Security concepts
subtitle: Connect threats and weaknesses to practical controls, policy, and authentication choices.
part: security
domain: none
minutes: { lesson: 100, lab: 45 }
summary: Distinguish security risks and attack mechanisms, explain security-program and password-policy elements, and evaluate local management controls without mistaking a lab feature for a complete security policy.
objectives:
  v1: ["5.1", "5.2", "5.4"]
  v2: []
prereqs: [network-models, ios-essentials, layer2-security, file-management]
sectionIds:
  "Protect confidentiality, integrity, and availability": why-a-network-engineer-owns-security
  "Threats, weaknesses, and risk": threat-vulnerability-exploit-mitigation
  "Interception, malware, and social engineering": man-in-the-middle-malware-and-the-human-layer
  "Apply and verify device controls": hardening-the-device-verify-and-troubleshoot
sources:
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "NIST: Security terminology", url: "https://csrc.nist.gov/glossary/term/security" }
  - { title: "NIST: Risk", url: "https://csrc.nist.gov/glossary/term/risk" }
  - { title: "NIST SP 800-63B-4: Digital authentication", url: "https://pages.nist.gov/800-63-4/sp800-63b.html" }
  - { title: "NIST SP 800-50 Rev. 1: Cybersecurity and privacy learning program", url: "https://csrc.nist.gov/pubs/sp/800/50/r1/final" }
  - { title: "Cisco: Protecting secrets on network devices", url: "https://www.cisco.com/c/en/us/about/trust-center/resilient-infrastructure/protecting-secrets.html" }
  - { title: "Cisco: IOS XE hardening guide", url: "https://sec.cloudapps.cisco.com/security/center/resources/IOS_XE_hardening" }
  - { title: "Cisco: IOS login enhancements", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_usr_cfg/configuration/15-mt/sec-usr-cfg-15-mt-book/sec-login-enhance.html" }
  - { title: "Cisco: Login enhancement command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/d1/sec-d1-cr-book/sec-cr-k1.html" }
  - { title: "CISA: UDP-based amplification attacks", url: "https://www.cisa.gov/ncas/alerts/ta14-017a" }
  - { title: "RFC 4987: TCP SYN flooding and mitigations", url: "https://www.rfc-editor.org/rfc/rfc4987.html" }
  - { title: "RFC 5280: Certificates and certificate revocation", url: "https://www.rfc-editor.org/rfc/rfc5280.html" }
---

So far you have built networks that work. This chapter is about people who want to read what crosses them, change it, or stop them working. An attacker who learns the enable password of one router can read its configuration, redirect traffic and lock you out, and the way in is as often a reused password or a convincing phone call as a software flaw. To defend a network you first need precise words for what can go wrong.

Earlier chapters gave you individual defences: SSH for management, and port security, DHCP snooping and DAI at the access layer. Here you learn the vocabulary that ties them together and that the exam tests directly: threat, vulnerability, exploit and mitigation; the common attack types; what a security program asks of people; and what goes into a password policy, including the alternatives to passwords. By the end you will be able to name the attack in a scenario, say which weakness it uses, and choose the control that answers it.

## Protect confidentiality, integrity, and availability

:::facts
- **Confidentiality** protects information from unauthorized disclosure; **integrity** protects against improper modification; **availability** supports timely, reliable access.
- A vulnerability is a weakness; a threat is a potential adverse event or circumstance; an exploit uses a weakness; a mitigation reduces risk.
- Authentication factors are knowledge, possession, and inherence. Two knowledge secrets do not make multifactor authentication.
- Cisco type 7 password storage is reversible obfuscation, not a strong password hash. Protect configuration backups even when they contain hashes.
- A password policy includes how credentials are chosen, used, stored, recovered, replaced, and removed, not just a character count.
:::

Every security measure protects at least one of three properties, known together as the **CIA triad**. A branch router connects staff to an accounting application. If someone reads salary records without permission, confidentiality is affected. If a payment destination is changed, integrity is affected. If staff cannot reach the application during business hours, availability is affected. One incident can affect all three; in an exam scenario, pick the property the described harm touches.

| Objective | Example control | Limitation to remember |
|---|---|---|
| Confidentiality | Authenticated encryption and restricted access | Encryption does not fix excessive permissions at an endpoint |
| Integrity | Authenticated messages, signatures, controlled changes | An untrusted replacement checksum does not prove authenticity |
| Availability | Redundant paths, capacity planning, recovery procedures | Redundancy does not prevent every shared failure |

A **control** is a measure intended to manage risk. Preventive controls try to stop an event; detective controls help identify it; corrective and recovery controls limit harm afterward. A door lock, an access log and a tested restoration procedure do those three different jobs.

This chapter covers v1.1 objectives 5.1, 5.2 and 5.4. You configured local SSH in chapter 8 and the Layer 2 defences in chapter 16; AAA follows in chapter 33.

## Threats, weaknesses, and risk

Four terms describe how harm happens, and the exam expects you to tell them apart. Consider an administrator account left active after its owner leaves. The account and unnecessary permissions are a **vulnerability**. Unauthorized use is a **threat**. Using a retained credential to log in is one way to **exploit** the weakness. Disabling the account, reviewing active sessions, and correcting account-removal procedures are **mitigations**.

A threat need not be a malicious person: fire, power loss, accidental deletion, or equipment failure can also harm a service. A **threat actor** is the person or organization behind an intentional threat. An open service port is a vulnerability only if the service is unnecessary, unpatched or poorly protected.

**Risk** combines the likelihood of an adverse event with its impact. Prioritize by the asset's importance, its exposure, the controls already in place and the consequences. A small probability of losing a critical service may justify more effort than frequent failures of an unused test device.

| Situation | Weakness or exposure | Appropriate first action |
|---|---|---|
| Default management credential is still accepted | Predictable authentication secret | Replace it and test legitimate access |
| Configuration backups are broadly readable | Unauthorized disclosure of secrets and network details | Restrict access, assess exposure, rotate affected credentials |
| Unnecessary remote service is reachable | Extra attack surface | Disable or restrict it after confirming dependencies |
| A vendor fixes an exploitable defect | Vulnerable installed software | Assess the advisory and plan a supported update |

Exam questions describe an incident in a sentence and ask which term fits. Ask four questions of the sentence. Does it describe a weakness that exists now, whether or not anyone uses it? That is a **vulnerability**. Does it describe something that could happen and cause harm? That is a **threat**. Does it describe the act or tool that uses a specific weakness? That is an **exploit**. Does it describe something done to lower the likelihood or the impact? That is a **mitigation**.

Two worked cases show the method. "Telnet is enabled on the VTY lines of R1, so passwords cross the LAN in cleartext." That is a condition that exists now: a vulnerability. "An attacker on the same LAN captures the Telnet session and reads the password from it." That is the act that uses the weakness: an exploit. Replacing Telnet with SSH (`transport input ssh`, chapter 8) is the mitigation, and someone on the LAN being able to capture management traffic is the threat.

**Try it.** Classify each incident as vulnerability, threat, exploit or mitigation. (1) A branch switch still accepts its factory-default administrator password. (2) A scanning script logs in to that switch with the default password. (3) A storm could cut the branch's mains power and stop its only router. (4) An uninterruptible power supply (UPS) is installed for the router and switch. (5) A router runs an IOS release with a published flaw in its HTTP server. (6) An attacker sends a crafted HTTP request that triggers that flaw and reloads the router.

:::solution
1. Vulnerability: a weakness that exists whether or not anyone uses it.
2. Exploit: the act that uses the default credential.
3. Threat: a possible event that would cause harm. Nobody has to act maliciously for it to count.
4. Mitigation: it lowers the impact of the power threat.
5. Vulnerability: unpatched software with a known flaw.
6. Exploit: the request is the method that uses the flaw. The result, a reloaded router, is a denial of service.
:::

:::trap A log is evidence, not the attacker's biography
A successful login from an unexpected address deserves investigation. It does not prove who used the account or how the credential was obtained. A weak leaked backup demonstrates exposure even before you can attribute the login. State those two findings separately.
:::

## Reconnaissance, spoofing and denial of service

Most attacks begin with **reconnaissance**: gathering information about the target, such as its address ranges, reachable services and software versions. Ping sweeps and port scans are the usual tools. Reconnaissance does no damage by itself, but it tells the attacker where the weaknesses are.

**Spoofing** means presenting a false identity: a forged source IP address, a forged source MAC address, or a false ARP reply. It works wherever a device trusts an address as proof of who is sending. An IP address only says where replies should go, so anything that needs to know who is talking must use an authenticated protocol.

A **denial-of-service (DoS)** attack makes a service unavailable to its legitimate users. A **distributed** DoS (DDoS) comes from many sources at once, typically a botnet of compromised machines, which makes it hard to filter. The classic example is the **SYN flood**. The attacker sends a stream of TCP SYNs and never completes the three-way handshake you learned in chapter 6. The server keeps a half-open connection for each one, and when its table of half-open connections is full it cannot accept real clients. Spoofed source addresses are common here, because the attacker does not need the replies.

Two further techniques make a flood bigger. In a **reflection** attack the attacker sends requests to third-party servers with the victim's address forged as the source, so the servers send their replies to the victim. **Amplification** means each reply is larger than the request that triggered it. DNS and NTP servers answering over UDP have often been abused for both at once.

```diagram
{"type":"sequence","title":"Reflection and amplification are different effects","caption":"The sizes are a hypothetical measured example, not a DNS default or a recommended test.","actors":["Sender forging victim source","UDP service","Victim"],"steps":[{"from":0,"to":1,"label":"Request: 80 bytes","note":"Source address claims to be the victim","accent":true},{"from":1,"to":2,"label":"Response: 800 bytes","note":"Reply follows the forged source address"},{"from":0,"to":1,"label":"Further forged requests"},{"from":1,"to":2,"label":"Further replies","note":"10× response/request byte ratio in this example"}]}
```

In the example the amplification factor is 800/80 = **10**: every byte the attacker sends costs the victim ten. The defences sit at three places. Networks that filter packets with forged source addresses at their edge stop spoofing at its origin. Operators of DNS and NTP servers stop answering queries from the whole Internet. And a victim whose access link is already full must get its provider to filter upstream, because filtering on its own router happens after the link is saturated.

**Try it.** (a) A scanner pings every address in a /24 and then probes TCP ports on the hosts that answer. Which stage of an attack is this, and has it done damage? (b) A server receives thousands of SYNs and no handshake is ever completed. What fills up on the server, and why can the attacker forge the source addresses freely? (c) An attacker sends 60-byte queries to open DNS servers with the victim's address as the source, and each reply is 3,000 bytes. Name the two techniques and work out the amplification factor. (d) That traffic fills the victim's access link. Why does an ACL on the victim's own router not restore service? (e) What separates a DDoS from a DoS? (f) Why is a source IP address poor proof of who sent a packet?

:::solution
(a) Reconnaissance. It does no damage by itself. It tells the attacker which hosts and services to go after.

(b) The table of half-open connections. When it is full, the server cannot accept real clients. The attacker does not need the replies, so a forged source costs nothing.

(c) Reflection, because the servers reply to the forged source, and amplification, because each reply is larger than its request. The factor is `3000 ÷ 60 = 50`.

(d) The ACL acts after the packets have crossed the link, so the link stays full. The provider has to filter upstream.

(e) A DDoS comes from many sources at once, typically a botnet, which makes it hard to filter.

(f) The address only says where replies should go, and a sender can write any value there. Use an authenticated protocol to know who is talking.
:::

## Interception, malware, and social engineering

In an **on-path attack**, also called man-in-the-middle, the attacker gets into the path between two parties and can read or alter what passes. On a LAN the usual method is ARP poisoning (ARP spoofing): the attacker sends ARP replies claiming that the gateway's IP address belongs to the attacker's MAC address, so hosts send their off-subnet traffic to the attacker, who forwards it on so nobody notices. A rogue DHCP server that hands out the attacker's address as the default gateway, or a fake wireless access point, achieves the same thing.

DAI and DHCP snooping stop those LAN methods. Encrypted, authenticated protocols such as SSH, TLS and IPsec protect the session even when someone is on the path, as long as the endpoints check each other's identity. Clicking through a changed SSH host key or an invalid certificate warning throws that protection away.

**Malware** is software written to do harm. A **virus** attaches itself to a program or file and runs when that is opened, so it needs a user to spread it. A **worm** spreads by itself across the network, exploiting the same flaw on host after host. A **Trojan** looks like useful software and does something else once installed. **Ransomware** encrypts the victim's data and demands payment for the key, and often steals a copy first to threaten publication. One incident can combine several: a Trojan that installs ransomware.

Worms and many remote attacks get in through a **buffer overflow**. A program sets aside a fixed area of memory, a buffer, for incoming data. If it does not check the length of what arrives, a longer input runs past the end of the buffer and overwrites the memory next to it. At best the program crashes, which is a denial of service; at worst the overwritten memory is the program's own instructions or return address, and the attacker's input runs as code. The fix is in the software: patch it, and turn off services you do not need so there is less code to attack.

Each defence covers a different part. Patching closes the flaws worms use; limited user privileges limit what malware can change; endpoint protection detects known malware; segmentation stops a worm reaching every subnet; tested offline backups let you restore encrypted data. Backups do not undo the theft of a copy, and patching a machine that is already infected does not remove the malware.

**Social engineering** manipulates people into granting access or revealing information. Phishing can arrive through several channels; spear phishing is targeted, whaling targets senior personnel, vishing uses voice, and smishing uses text messages. Pretexting uses a fabricated situation. Tailgating follows someone into a controlled area. These labels can overlap: a targeted voice call can be both spear phishing and vishing.

Two more attacks lure the victim to a place rather than sending a message. **Pharming** redirects users from a legitimate site to a fake one by corrupting name resolution, for example by poisoning a DNS server's cache or editing the hosts file on a PC. The user types the correct address and still lands on the attacker's copy, so "check the link" advice does not help; a certificate warning in the browser is often the only sign. A **watering hole** attack compromises a website that the target group already trusts and visits, such as an industry forum, and uses it to infect their machines. The attacker does not contact the victims at all.

A believable message can use correct names, good grammar, and current projects. Teach a trusted verification route rather than a checklist of superficial “bad email” clues. For example, verify an unexpected password-reset request through an independently known helpdesk contact, report the message, and never give a caller an authentication code merely because the caller knows your name.

The table gathers every attack type in this chapter with the layer or target it works on and the control that answers it. Read it by row in an exam scenario: recognise the attack from its description, then pick the control in the same row.

| Attack | Recognise it by | Layer or target | Control that addresses it |
|---|---|---|---|
| Reconnaissance | Ping sweeps, port scans, version probes | Network and transport (L3–L4) | Disable unused services, filter with ACLs, log and alert on scans |
| IP spoofing | Forged source IP address | Network (L3) | Source-address filtering at the network edge (ACLs, chapter 34) |
| MAC and ARP spoofing | Forged source MAC or ARP reply | Data link (L2) | Port security, DAI (chapter 16) |
| DoS and DDoS, SYN flood | One or many sources exhaust a link, table or CPU | L3–L4, or the service itself | Rate limiting, SYN protection, upstream filtering by the provider |
| Reflection and amplification | Replies from third-party servers to a forged source | Network and UDP services | Edge anti-spoofing filters, closing open DNS and NTP resolvers |
| On-path (man-in-the-middle) | Traffic diverted through the attacker | L2 on a LAN, or anywhere on the path | DHCP snooping, DAI, encrypted and authenticated protocols (SSH, TLS, IPsec) |
| Buffer overflow | Oversized input crashes or takes over a program | Application or device software | Patching, disabling unused services |
| Virus, worm, Trojan, ransomware | Harmful software on hosts | Endpoint | Patching, least privilege, endpoint protection, segmentation, offline backups |
| Phishing, spear phishing, whaling | Deceptive email, general or targeted | People | Awareness and training, email filtering, MFA |
| Vishing, smishing | Deceptive phone call or text message | People | Verification through a known contact, training |
| Pharming | Correct name leads to a fake site | Name resolution (DNS, hosts file) | Secured DNS servers, endpoint protection, heeding certificate warnings |
| Watering hole | A trusted website infects its visitors | Endpoint, through the web | Browser and endpoint patching, web filtering |
| Tailgating | Following someone through a controlled door | Physical | Physical access control, escort and visitor procedures |

**Try it.** Name the attack in each scenario and one control that answers it. (a) Hosts on a LAN receive ARP replies saying that the gateway's IP address is at a PC's MAC address. (b) A user types the bank's correct address and lands on a copy of the site, with a certificate warning. (c) The finance director receives an email written for her alone, naming a real supplier and a current project. (d) A caller who says he is from the help desk asks a user to read out an authentication code. (e) Malware moves from PC to PC overnight, and nobody opened a file. (f) A visitor without a badge walks in behind an employee who holds the door.

:::solution
(a) An on-path attack by ARP poisoning. DAI with DHCP snooping stops it on the LAN, and SSH, TLS or IPsec protect the session.

(b) Pharming. Secured DNS servers and endpoint protection, and a user who heeds the certificate warning.

(c) Whaling, which is spear phishing aimed at senior personnel. Awareness and training, email filtering and MFA.

(d) Vishing. Verify through an independently known help-desk contact, and never give a caller the code.

(e) A worm. Patching closes the flaw it uses, and segmentation keeps it from every subnet.

(f) Tailgating. Physical access control with escort and visitor procedures.
:::

## Password attacks and Layer 2 attacks

Password guessing can be online, through a login service, or offline against stolen verifier data. **Brute force** tries candidate combinations; a **dictionary attack** uses likely words or patterns. **Password spraying** tries a small set of candidates across many accounts. **Credential stuffing** tries username and password pairs stolen from another service, and works wherever a user reused the same password.

The defence depends on where the guessing happens. Online guessing goes through the login prompt, so rate limits and account lockouts slow it down; spraying exists precisely to stay under a per-account lockout threshold. Offline guessing works on password hashes taken from a stolen configuration or database, where no lockout applies. There the defences are a slow, salted hash and a long password.

The Layer 2 attacks from chapter 16 fit the same vocabulary. Each abuses something a switch trusts by default, and each has a matching control:

| LAN misuse | Relevant control | Important boundary |
|---|---|---|
| Rogue DHCP server replies | DHCP snooping with deliberate trust placement | Trust the legitimate server path, not every uplink automatically |
| Forged ARP bindings | DAI with valid bindings or authorized static policy | Check both dynamic and static endpoint requirements |
| Excess source MAC identities | Port security or suitable access policy | One permitted MAC can still be spoofed; it is not user authentication |
| Unwanted trunk negotiation | Explicit access mode and negotiation policy | Match the design and protect native-VLAN use |
| Unexpected BPDUs/root claims | BPDU guard or root guard in their intended roles | These do not inspect arbitrary user traffic |

The “excess source MAC” row is the **MAC flooding** attack. The attacker sends frames from thousands of invented source addresses until the switch's MAC address table is full. The switch can no longer learn real addresses, so it floods frames for them out of every port in the VLAN, where the attacker can capture them. Port security stops it by limiting how many addresses one port may present.

**Try it.** (a) An attacker tries one common password once against each of 4,000 accounts. Which attack is it, and why does a lockout after five failures on an account not stop it? (b) Usernames and passwords stolen from a shopping site are tried against the company VPN. Which attack is it, and which habit does it depend on? (c) An attacker copies a router's configuration and guesses at its hashes at home. Does a lockout help? What does? (d) A switch starts flooding unicast frames for known hosts, and its MAC address table is full of addresses learned on one port. Which attack is it, and which control answers it? (e) Port security allows one MAC address on a port. Does that prove who the user is? (f) Name the control for each: a rogue DHCP server, forged ARP replies, a PC that negotiates a trunk.

:::solution
(a) Password spraying. One attempt on each account stays under the per-account threshold.

(b) Credential stuffing. It works wherever a user reused the same password on another service.

(c) No. Offline guessing never touches the login prompt, so no lockout or rate limit applies. A slow, salted hash and a long password are the defences.

(d) MAC flooding. Port security, which limits how many addresses one port may present.

(e) No. The permitted address can be spoofed. Port security is not user authentication.

(f) DHCP snooping with the trust placed deliberately. DAI. An explicit access mode with negotiation turned off.
:::

## Password policy and its alternatives

A password policy is the written set of rules for how an organization's passwords are created, stored, changed and retired. The exam names three areas. **Management** covers the life of a credential: who owns each account, how passwords are stored and recovered, when they must be replaced, and how access is removed when someone leaves. **Complexity** covers what a password must look like: its minimum **length** and any required mix of character classes. The **alternatives** are the ways to add to or replace a password: multifactor authentication, certificates and biometrics.

You will also meet these traditional policy terms: **history** stops a user returning to a recent password, **expiry** (maximum age) forces a change after a set time, and **lockout** disables an account or delays logins after a number of failures.

Current guidance has moved away from some of these traditions. NIST SP 800-63B-4 requires at least **15 characters** for a password used on its own and at least **8** when the password is one factor of MFA. It requires checking new passwords against a blocklist of common and breached passwords, and it tells organizations to allow password managers and pasting. It drops two old rules: no required mix of character classes, and no forced change on a schedule, only when there is evidence the password was compromised. Length beats complexity: a long passphrase is harder to guess than a short string of mixed symbols, and users remember it. An exam question about policy elements still expects you to recognise length, complexity, history, expiry and lockout.

A **password manager** generates a long, different password for every account and remembers it, which ends password reuse and with it credential stuffing. A strong password still does nothing against a keylogger or a phishing page that captures it as it is typed, and a password-reset process that hands a new password to anyone who asks undoes the whole policy. Those gaps are why the alternatives exist.

**Multifactor authentication (MFA)** requires proof from two or more different factor categories:

- **Something you know:** a password or PIN.
- **Something you have:** a phone running an authenticator app, a hardware security key or a smart card.
- **Something you are:** a fingerprint, face or other biometric.

The categories must differ. A password plus a security question is two things you know, so it is not MFA. A username is not a factor at all; it only says who you claim to be. A stolen password alone no longer opens the account, because the attacker also needs the device. MFA methods differ in strength: a one-time code can still be typed into a phishing page and relayed, while a hardware security key signs a challenge bound to the real site's name and cannot be relayed that way.

**Try it.** For each login, name the factor category of each proof and say whether the login is MFA. (1) A password and a six-digit code from an authenticator app on the user's phone. (2) A password and the answer to "What was your first pet's name?" (3) A badge (smart card) tapped on a reader, then a PIN typed on the reader. (4) A fingerprint on a laptop's reader, nothing else. (5) A username and a password.

:::solution
1. Know plus have: MFA. The code proves possession of the phone that holds the app's secret.
2. Know plus know: not MFA. A security answer is another thing you know, and it is often findable online.
3. Have plus know: MFA. This is how most smart-card logins work.
4. Are, on its own: single-factor. It is stronger than a weak password but still one category.
5. Know only: single-factor. The username is an identity claim, not a factor.
:::

A **certificate** binds a public key to an identity, such as a user, a device or a website name, and carries the digital signature of a **certificate authority (CA)** that vouches for the binding. Chapter 29 used an SSH public key in the same way to identify a server, but without a CA. To authenticate with a certificate, the user or device proves it holds the matching private key by signing a challenge. The verifier checks the signature, that the certificate was issued by a CA it trusts, that it names the right identity and that it has not expired or been revoked. The certificate itself is public, so a copy proves nothing; only the private key's holder can sign the challenge. Certificates authenticate VPN users, 802.1X wireless clients and HTTPS servers without a typed password.

**Biometrics** authenticate by measuring a body characteristic and comparing it with a stored template. The comparison is never exact, so a system can wrongly accept someone (false match) or wrongly reject the right person (false non-match). Unlike a password, a fingerprint cannot be changed if it is copied. For that reason a biometric usually unlocks a key held on the user's own device, such as a phone or laptop, and the device then proves possession of the key to the service; the fingerprint never leaves the device.

## The security program: awareness, training, physical access

Technical controls fail if people hand over the keys, so a security program has three elements aimed at people and places: user awareness, user training and physical access control.

**User awareness** makes every user conscious of the threats and of their part in the defence: what a suspicious request looks like and where to report it. It is continuous and light, delivered through reminders, posters and simulated phishing emails. **User training** is formal instruction, usually required of everyone at intervals and tailored to the role, in which people learn and practise the organization's procedures. A monthly reminder about suspicious calls is awareness; a workshop where help-desk staff practise verifying a caller before a password reset is training.

**Physical access control** keeps unauthorized people away from rooms, racks, cabling and console ports. Locks and badge readers prevent entry, and a badge system also records who entered and lets access be withdrawn the day someone leaves. Cameras and entry logs detect and investigate. Visitor procedures and escorts address tailgating. It matters because anyone who can reach a router's console port can run password recovery and take the device over, whatever its remote-access controls.

Programs need owners and follow-through. Record who approves access, how leavers are removed, who reviews alerts, how incidents are reported, and whether restoration is tested. Measure useful outcomes such as reporting speed and correct procedure execution, not only attendance. A banner explains acceptable use; it does not authenticate users, filter packets, or replace consent and policy requirements.

## Apply and verify device controls

On an IOS device these ideas come down to two separate questions: how is the password stored in the configuration, and how is the login session protected? SSH protects the session from eavesdropping. A strong hash protects the stored password if someone gets hold of the configuration file. You need both.

The number IOS prints before a stored password tells you how it is stored:

| Cisco storage type | Meaning | Treatment |
|---|---|---|
| 0 | Cleartext | Protect and replace exposed credentials |
| 7 | Reversible obfuscation | Treat the configuration as revealing the secret |
| 5 | Salted MD5-based hash | Legacy; prefer supported stronger options |
| 8 | PBKDF2-SHA256 | Supported stronger password-verifier format |
| 9 | scrypt | Supported stronger password-verifier format |

A **salt** is a value included with a password when its verifier is derived. Different salts keep identical passwords from producing the same stored verifier under the same method and reduce reuse of precomputed guesses. The salt is stored with the verifier; it is not another secret password.

The `password` keyword stores cleartext (type 0), or type 7 once `service password-encryption` is enabled. The `secret` keyword stores a hash; which hash depends on the software. Current IOS XE lets you choose, as in `username admin algorithm-type scrypt secret ...`, while older images and Packet Tracer produce type 5. Read the number in the running configuration to see what you actually have.

The privileged EXEC password follows the same rules. `enable password` stores it as type 0, or type 7 once `service password-encryption` is on; `enable secret` stores a hash. If both are configured, IOS uses the secret and ignores the password, so configure only the secret. On images that support it, name the algorithm yourself:

```ios R1
R1# configure terminal
R1(config)# enable algorithm-type scrypt secret Lab-Enable-2026!
R1(config)# username admin privilege 15 algorithm-type sha256 secret Lab-Admin-Only-2026!
R1(config)# service password-encryption
R1(config)# line console 0
R1(config-line)# password Console-Lab-1
R1(config-line)# login
R1(config-line)# end
```

```output R1# show running-config
service password-encryption                     ← turns type 0 passwords into type 7
enable secret 9 $9$jBsME/demPQh8V$aqb.zKz5kQpeou4c3geTDu7N/vMkeLDKQkFZL2i9bx5   ← type 9: scrypt hash
username admin privilege 15 secret 8 $8$ulhqHgMsXhye.a$PU.9FPDCXWVyqSVrFa/dnavO1C6ZkO3vUMkAqH9UWle   ← type 8: PBKDF2 with SHA-256
line con 0
 password 7 02250B55180903240162081B4846        ← type 7: reversible
 login
```

Each hash starts with its type and a salt between `$` signs, then the hash itself; the device never stores the password. Type 5 lines look the same with `$1$`, the MD5-crypt format, which modern hardware can guess against quickly. The type 7 line is different in kind. Type 7 is not a hash but a fixed, published XOR scheme: the first two digits pick a starting point in a constant key, and anyone with a free decoder turns `02250B55180903240162081B4846` back into `Console-Lab-1` in a second. That is why the configuration of a type 7 device is as secret as the passwords themselves.

`service password-encryption` is therefore a defence against someone glancing at your screen, nothing more. It converts every type 0 `password` (line passwords, `enable password`, `username ... password`) to type 7, leaves `secret` hashes alone, and `no service password-encryption` does not turn existing type 7 strings back into cleartext. Use it, but use `secret` for anything that matters.

```ios
R1# configure terminal
R1(config)# username admin privilege 15 secret Lab-Admin-Only-2026!
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
```

This assumes the SSH keys from chapter 8 already exist. Many switches have VTY lines 5–15 as well; apply the same commands to them or they remain a way in. Privilege 15 is full administrative access, so give it only to administrators who need it.

During a login block, `show login` reports:

```output show login excerpt
Router presently in Quiet-Mode.
Will remain in Quiet-Mode for 87 seconds.  ← remaining block interval
No Quiet-Mode access list has been configured.  ← no configured source exception
```

This is IOS's defence against online password guessing. `login block-for 120 attempts 3 within 60` means: if three logins fail within 60 seconds, refuse all new Telnet and SSH logins for 120 seconds. That refusal period is **quiet mode**, and it applies to everyone, including an administrator with the right password. The console is not affected, so keep a console session available when you test it. An ACL named with `login quiet-mode access-class` lets chosen source addresses keep logging in during quiet mode; they still need valid credentials.

**Try it.** (a) What do the storage types 0, 7, 5, 8 and 9 mean, and which of them give the password away to anyone who reads the configuration? (b) A router has both `enable password` and `enable secret`. Which one does IOS use? (c) What does `service password-encryption` convert, and what does it leave alone? Does `no service password-encryption` turn type 7 strings back into cleartext? (d) With `login block-for 120 attempts 3 within 60`, three logins fail in 30 seconds. What happens, for how long, and to whom? (e) How can an administrator still get in during quiet mode? (f) A configuration with type 7 passwords was pasted into a public forum. What do you do?

:::solution
(a) 0 is cleartext, 7 is reversible obfuscation, 5 is a salted MD5-based hash, 8 is PBKDF2 with SHA-256 and 9 is scrypt. Types 0 and 7 give the password away. Types 5, 8 and 9 are hashes that can only be guessed against, and type 5 quickly.

(b) The secret. The password is ignored, so configure only the secret.

(c) It converts every type 0 `password` to type 7 and leaves `secret` hashes alone. No. Existing type 7 strings stay as they are.

(d) The router enters quiet mode and refuses all new Telnet and SSH logins for 120 seconds. That applies to everyone, including an administrator with the right password.

(e) Through the console, which is not affected. Or from a source address permitted by the ACL named with `login quiet-mode access-class`, still with valid credentials.

(f) Treat every one of those passwords as exposed and replace them. Type 7 is decoded in a second.
:::

## Exam focus

- Vulnerability is the weakness, threat is what could go wrong, exploit is the method that uses the weakness, mitigation is what reduces the risk.
- CIA: disclosure harms confidentiality, modification harms integrity, an outage harms availability.
- Recognize each attack from a description: reconnaissance, spoofing, DoS and DDoS, SYN flood, reflection and amplification, on-path, buffer overflow, the malware types, the social-engineering types, pharming and watering hole, and name the control for each.
- Password attacks: brute force, dictionary, spraying (few passwords, many accounts), credential stuffing (stolen pairs reused).
- Security program elements: user awareness, user training, physical access control.
- Password policy elements: management, complexity, and the alternatives. MFA needs two different factor categories (know, have, are); a certificate login proves possession of a private key; a biometric is something you are.
- Type 7 passwords are reversible; `secret` stores a hash (types 5 MD5, 8 PBKDF2-SHA-256, 9 scrypt). `enable secret` overrides `enable password`. `service password-encryption` only turns type 0 into type 7.
