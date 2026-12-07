---
id: vpns-ipsec
number: 35
title: VPNs & IPsec
subtitle: Understand which endpoints are protected, how peers establish trust, and what VPN evidence can prove.
part: security
domain: services
minutes: { lesson: 70, lab: 60 }
summary: Describe site-to-site and remote-access IPsec, compare ESP and AH, distinguish tunnel and transport modes, explain IKEv2 and NAT traversal, and separate successful negotiation from working application traffic.
objectives:
  v1: ["5.5"]
  v2: ["4.5"]
prereqs: [tcp-udp-ports, static-routing-ipv4, acls, nat-pat, security-concepts]
sectionIds:
  "What an IPsec VPN protects": why-traffic-needs-a-tunnel
  "Site-to-site and remote access": site-to-site-versus-remote-access
  "IPsec services, ESP and AH": what-ipsec-provides-and-which-protocol-provides-it
  "Tunnel mode and transport mode": tunnel-mode-versus-transport-mode
  "IKE and security associations": ike-how-two-peers-agree-on-keys
  "Traffic selection and tunnel interfaces": gre-over-ipsec-vti-dmvpn-and-flexvpn
  "Verify the path, negotiation and data": verify-and-troubleshoot
  "Exam focus": exam-focus
sources:
  - { title: "Cisco CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "RFC 4301: Security Architecture for the Internet Protocol", url: "https://www.rfc-editor.org/rfc/rfc4301.html" }
  - { title: "RFC 4302: IP Authentication Header", url: "https://www.rfc-editor.org/rfc/rfc4302.html" }
  - { title: "RFC 4303: IP Encapsulating Security Payload", url: "https://www.rfc-editor.org/rfc/rfc4303.html" }
  - { title: "RFC 7296: Internet Key Exchange Protocol Version 2", url: "https://www.rfc-editor.org/rfc/rfc7296.html" }
  - { title: "RFC 3948: UDP Encapsulation of IPsec ESP Packets", url: "https://www.rfc-editor.org/rfc/rfc3948.html" }
  - { title: "RFC 9395: Deprecation of IKEv1", url: "https://www.rfc-editor.org/rfc/rfc9395.html" }
  - { title: "IANA: IP Protocol Numbers", url: "https://www.iana.org/assignments/protocol-numbers/protocol-numbers.xhtml" }
  - { title: "Cisco: Configuring Internet Key Exchange Version 2", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/security-vpn/security-vpn/m_sec-cfg-ikev2-flex.html" }
  - { title: "Cisco: Configuring Security for VPNs with IPsec", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/security-vpn/security-vpn/m_sec-cfg-vpn-ipsec-0.html" }
  - { title: "Cisco: Crypto maps and virtual tunnel interfaces on IOS XE", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/ipsec-negotiation-ike-protocols/214728-configure-multi-sa-virtual-tunnel-interf.html" }
  - { title: "Cisco Secure Client 5.1: Configure AnyConnect VPN", url: "https://www.cisco.com/c/en/us/td/docs/security/vpn_client/anyconnect/Cisco-Secure-Client-5/admin/guide/b-cisco-secure-client-admin-guide-5-1/m_configure_vpn_access-noth.html" }
  - { title: "Cisco: IKEv2 encryption command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/d1/sec-d1-cr-book/sec-cr-e1.html" }
  - { title: "Cisco: Next Generation Cryptography", url: "https://sec.cloudapps.cisco.com/security/center/resources/next_generation_cryptography" }
---

A branch office needs to reach servers at headquarters, and the only link between them is the Internet. Every packet crosses routers you do not own, where it can be read or changed. Renting a private circuit for each branch avoids that but costs far more. A **VPN (virtual private network)** built with **IPsec (Internet Protocol Security)** solves the problem on the link you already have: the two ends prove who they are, encrypt each packet before it leaves, and check each packet that arrives.

This chapter uses what you already know. Static routing gets packets to the far gateway, an ACL chooses which traffic to protect, and NAT explains why some VPN traffic has to ride inside UDP. By the end you will be able to describe site-to-site and remote-access VPNs, say what ESP, AH and IKE each do, tell tunnel mode from transport mode, and read the output that shows whether a VPN is carrying traffic.

## What an IPsec VPN protects

:::facts
- A site-to-site IPsec VPN normally terminates on two gateways acting for their networks. A remote-access IPsec VPN terminates on a user's device and a VPN gateway.
- ESP is IP protocol `50`; AH is IP protocol `51`. These are IP protocol numbers, not TCP or UDP ports.
- IKE uses UDP `500`. With NAT traversal, IKE and UDP-encapsulated ESP both move to UDP `4500`.
- ESP provides encryption, integrity, data-origin authentication and anti-replay protection. AH provides integrity, authentication and anti-replay, but no encryption.
- ESP tunnel mode protects the complete original IP packet inside a new outer IP header. Transport mode retains the original IP header for routing and protects the carried payload.
- IKEv2 establishes authenticated negotiation and IPsec security associations. IKEv1 is legacy and deprecated; its phase names still appear in older material and simulator examples.
- The CCNA verb is **describe**. Full VPN configuration is optional implementation practice, not a requirement to memorize a long crypto template.
:::

A VPN is a private connection built across a network that someone else runs. “Private” does not always mean encrypted. A provider's MPLS VPN, a private WAN service, keeps each customer's routes separate but carries the packets unencrypted. An IPsec VPN is private because of cryptography: only the two endpoints hold the keys.

Follow one packet from branch PC `10.1.1.10` to headquarters server `10.2.2.20`. The PC sends it to its default gateway, R-BR, as usual. R-BR sees that the packet is bound for the headquarters LAN, encrypts it, and sends it across the Internet to R-HQ. R-HQ decrypts it and forwards the original packet to the server. The protection covers the path between the two gateways only. On each LAN the packet travels as the application sent it, so plain HTTP is readable there and HTTPS is still worth using.

IPsec does not replace routing. The two gateways must already be able to reach each other's public addresses, and anyone on the path can still drop the packets. What an observer cannot do is read them, and the receiving gateway rejects any packet that was altered or did not come from its peer.

**Try it.** (a) Is every VPN encrypted? Give an example. (b) PC `10.1.1.10` sends a plain HTTP request to server `10.2.2.20` through the site-to-site VPN. On which parts of the path can the request be read? (c) Why is HTTPS still worth using when the VPN is in place? (d) Give the IP protocol numbers of ESP and AH. Which of the two encrypts? (e) Someone says that ESP uses port 50. What is wrong with that? (f) Does IPsec guarantee that a packet arrives? What can an observer on the path still do, and what can it not do? (g) What is the difference between ESP tunnel mode and transport mode? (h) Where does a site-to-site VPN terminate, and where does a remote-access VPN terminate?

:::solution
(a) No. A provider's MPLS VPN keeps each customer's routes separate but carries the packets unencrypted.

(b) On the branch LAN between the PC and R-BR, and on the headquarters LAN between R-HQ and the server. It cannot be read between the two gateways.

(c) The VPN protects only the path between the two gateways. On each LAN the packet travels as the application sent it.

(d) ESP is 50 and AH is 51. ESP encrypts; AH does not.

(e) ESP has no port. 50 is an IP protocol number, not a TCP or UDP port. IKE is the part that uses a port, UDP 500.

(f) No. Anyone on the path can still drop the packets. An observer cannot read them, and the receiving gateway rejects a packet that was altered or did not come from its peer.

(g) Tunnel mode protects the complete original IP packet inside a new outer IP header. Transport mode keeps the original IP header for routing and protects the payload.

(h) A site-to-site VPN terminates on two gateways that act for their networks. A remote-access VPN terminates on the user's device and a VPN gateway.
:::

## Site-to-site and remote access

IPsec VPNs come in two shapes, and the difference is what sits at each end of the tunnel.

A **site-to-site VPN** joins two networks. A router or firewall at each location does the IPsec work for every host behind it, so a branch PC needs no VPN software: it sends packets to its default gateway, and the gateway protects the ones bound for the other site. It is a standing arrangement between two known gateways, which bring the tunnel up whenever traffic needs it without any action from users.

A **remote-access VPN** joins one device to a network. VPN client software on a laptop or phone is the endpoint, and the user connects on demand from home, a hotel or anywhere else. The user, and often the device, authenticates to the corporate VPN gateway, commonly with multifactor authentication. The gateway then gives the client an internal IP address, routes and DNS settings. Being connected does not mean the user can reach everything: the gateway still applies access policy.

| Question | Site-to-site IPsec | Remote-access IPsec |
|---|---|---|
| Where does IPsec terminate? | At the two gateways | At the user device and gateway |
| Who sends the original traffic? | Hosts behind the gateways | Applications on the connected device |
| Is a host VPN client required? | Normally no | A client or supported built-in VPN implementation is required |
| Typical identity | Gateway identity | Device and/or user identity |
| Typical purpose | Connect branch and headquarters networks | Give a remote user approved network access |

A remote-access policy also decides how much of the client's traffic uses the VPN. **Full tunneling** sends all of it through the VPN gateway, web browsing included, so corporate security tools see everything. **Split tunneling** sends only corporate destinations through the VPN. The rest goes straight out of the local connection, which saves bandwidth at the gateway but leaves that traffic outside the VPN's protection.

Remote access is not always IPsec. Cisco Secure Client (formerly AnyConnect) can build its tunnel with IKEv2/IPsec or with **TLS**, the protocol that secures HTTPS, and many deployments choose TLS because TCP 443 is open almost everywhere. A clientless TLS VPN goes further and gives access to selected applications through a web browser alone. The exam objective names IPsec, so know IPsec for both VPN types and TLS as the common remote-access alternative.

**SSL** is the older name for TLS; every SSL version is now deprecated, but products and exam questions still say "SSL VPN". A TLS VPN works differently from IPsec at the packet level. IPsec protects IP packets below the transport layer, so any application can use the tunnel without knowing it exists. TLS runs on top of TCP, so the VPN is a TLS session to the gateway on TCP 443, and the client's packets travel inside that session. Cisco Secure Client can also use DTLS, the datagram version of TLS, over UDP 443 for better performance with real-time traffic. Because the gateway authenticates with a certificate, the same trust model as an HTTPS website applies: the client checks that the gateway's certificate was signed by a trusted certificate authority.

| | IPsec remote access | TLS remote access | Clientless TLS |
|---|---|---|---|
| Client software | VPN client or built-in OS client | VPN client such as Cisco Secure Client | Web browser only |
| Transport to the gateway | UDP 500/4500, ESP | TCP 443 (DTLS on UDP 443 optional) | TCP 443 |
| What the user reaches | Any permitted IP application | Any permitted IP application | Only applications the gateway publishes in its web portal |

```diagram
{ "type": "topology", "title": "Identify the VPN endpoints", "caption": "The branch path is gateway to gateway. The remote user's device is itself an endpoint. Plaintext can exist beyond the IPsec termination unless another layer protects it.", "nodes": [ { "id": "P", "kind": "pc", "label": "Branch PC", "x": 1, "y": 1 }, { "id": "B", "kind": "router", "label": "R-BR", "sub": "198.51.100.1", "x": 3, "y": 1 }, { "id": "I", "kind": "cloud", "label": "Internet", "x": 6, "y": 3 }, { "id": "H", "kind": "router", "label": "R-HQ", "sub": "203.0.113.1", "x": 9, "y": 1 }, { "id": "S", "kind": "server", "label": "HQ server", "x": 11, "y": 1 }, { "id": "L", "kind": "laptop", "label": "Remote user", "sub": "VPN client", "x": 3, "y": 5 } ], "links": [ { "from": "P", "to": "B" }, { "from": "B", "to": "I", "label": "site-to-site IPsec", "accent": true }, { "from": "I", "to": "H", "accent": true }, { "from": "H", "to": "S" }, { "from": "L", "to": "I", "label": "remote-access IPsec", "style": "dashed" } ],"trace":{"flows":[{"path":["P","B","I","H","S"],"label":"Branch PC to HQ server","tags":{"P":"Sends via its default gateway","B":"Encrypts · outer to 203.0.113.1","I":"Routes on the outer destination","H":"Decrypts · inner packet to server","S":"Readable on LAN unless app encrypts"}}],"chips":[{"node":"B","text":"Site-to-site endpoint"},{"node":"H","text":"Site-to-site endpoint"},{"node":"L","text":"Remote-access endpoint"}]} }
```

**Try it.** Choose the VPN for each need. (a) Forty staff at a branch must reach headquarters servers all day, and nothing may be installed on their PCs. (b) An engineer works from hotels and needs SSH to the switches. (c) A contractor on a PC the company does not manage needs only the timesheet web application. (d) The security team must be able to inspect all web traffic from laptops that are connected remotely.

:::solution
(a) A site-to-site IPsec VPN between the branch gateway and the headquarters gateway. The PCs send to their default gateway as usual.

(b) A remote-access VPN with client software, over IPsec or TLS, with the engineer authenticating to the gateway. SSH is an ordinary IP application, so it needs a full client and not a web portal.

(c) A clientless TLS VPN: a browser session to the gateway on TCP 443 that publishes that one application.

(d) Full tunneling, so that everything the laptop sends goes through the VPN gateway. With split tunneling the web traffic would leave by the local connection, unseen.
:::

## IPsec services, ESP and AH

IPsec is a framework of protocols that together give a packet four protections. Learn what each protection is before learning which protocol supplies it.

**Confidentiality** stops an observer reading the packet. IPsec encrypts with a **symmetric** algorithm such as AES: both peers hold the same secret key, one encrypts with it and the other decrypts. Nobody types that key. IKE generates it, as a later section shows.

**Integrity** detects any change to the packet in transit. The sender computes a keyed hash (an HMAC, for example with SHA-256) over the packet and attaches the result. The receiver repeats the calculation and drops the packet if the values differ. Because only the peer holds the key, a correct hash also proves where the packet came from: that is **data-origin authentication**. It identifies the peer gateway, not the person whose traffic the gateway carries.

**Anti-replay** stops an attacker capturing a valid packet and sending it again later. Every protected packet carries a sequence number, and the receiver drops duplicates and packets older than its receive window.

Two protocols can carry the protected packets. **ESP (Encapsulating Security Payload)**, IP protocol 50, provides all four services: it encrypts the packet and adds the integrity check and the sequence number. Almost every IPsec VPN uses ESP.

**AH (Authentication Header)**, IP protocol 51, provides integrity, origin authentication and anti-replay but never encrypts, so the payload stays readable. AH's integrity check also covers the IP addresses in the outer header, so a NAT device that rewrites an address breaks it. For both reasons AH is rare. Remember it for one comparison: AH authenticates; ESP authenticates and encrypts.

| Service | ESP | AH |
|---|---|---|
| Confidentiality (encryption) | Yes | No |
| Integrity and origin authentication | Yes | Yes |
| Anti-replay | Yes | Yes |
| IP protocol number | 50 | 51 |
| Works through NAT | Yes, with NAT traversal | No |

Each service comes from a particular kind of algorithm, and the exam often asks which algorithm supplies which part of CIA (confidentiality, integrity, authentication):

| Algorithm | Kind | What it provides | Notes |
|---|---|---|---|
| AES (128, 192, 256-bit keys) | Symmetric encryption | Confidentiality | The current choice. DES and 3DES are legacy and weak |
| SHA-256, SHA-384 (as HMAC) | Keyed hash | Integrity and data-origin authentication | MD5 and SHA-1 are legacy |
| AES-GCM | Combined mode | Confidentiality and integrity in one algorithm | No separate integrity algorithm is configured with it |
| Diffie-Hellman groups (for example 19, 20, 21 elliptic-curve; 14 at 2048 bits) | Key exchange | A shared secret key, never sent across the network | Provides no authentication on its own |
| Pre-shared key, RSA signatures with certificates | Peer authentication | Proof of which gateway is at the other end | Used by IKE, not on each data packet |

Read the table as a division of labor: encryption hides the content, the HMAC proves it was not changed and came from the peer, Diffie-Hellman creates the keys both of those use, and the PSK or certificate proves the peer is who it claims to be before any key is trusted.

ESP and AH protect packets, but neither creates the keys they need. Other mechanisms complete the framework:

| Function | Relevant mechanism |
|---|---|
| Protect user packets | ESP (or AH, without encryption) |
| Authenticate peers and negotiate keying material | IKE |
| Let ordinary NAT/PAT carry ESP using UDP | NAT traversal |
| Identify the receiving IPsec SA | Security Parameter Index (SPI) and associated SA context |

ESP has a NAT problem of its own. PAT tells conversations apart by TCP or UDP port, and ESP has no ports. **NAT traversal (NAT-T)** fixes this. During negotiation IKE detects whether a NAT device sits between the peers. If one does, both peers switch to UDP port 4500 and wrap every ESP packet in a UDP header. PAT can then translate the flow like any other, and the ESP packet inside is untouched.

:::trap Protocol 50 is not port 50
An ACL line `permit udp any any eq 50` does not pass ESP. ESP is IP protocol 50, written `permit esp` in an ACL, and it has no port number at all. A firewall in front of a VPN gateway must allow UDP 500 for IKE, plus ESP when there is no NAT on the path or UDP 4500 when NAT-T is in use.
:::

**Try it.** (a) An attacker records a valid ESP packet and sends it again an hour later. Which service stops it, and how? (b) From the algorithm table, name one algorithm that gives confidentiality and one that gives integrity. (c) A firewall in front of a gateway allows UDP 500 and UDP 4500 and nothing else. There is no NAT between the peers. What works and what fails? (d) Why can AH not cross a NAT device?

:::solution
(a) Anti-replay. The packet carries a sequence number that the receiver has already seen or that is older than its receive window, so it is dropped.

(b) AES for confidentiality and an HMAC with SHA-256 or SHA-384 for integrity. AES-GCM supplies both at once.

(c) IKE negotiates on UDP 500, so the SAs form. With no NAT detected the peers send ESP as IP protocol 50, which the firewall drops, so no user data crosses. The firewall also needs to permit ESP.

(d) AH's integrity check covers the addresses in the outer IP header. NAT rewrites an address, so the check fails at the receiver.
:::

## Tunnel mode and transport mode

The two modes differ in how much of the original packet is protected and whose addresses the transit network sees.

In **tunnel mode**, the gateway encrypts the entire original packet (IP header, transport header and data) and puts a new outer IP header in front of it. The outer header carries the gateways' addresses. In the branch example the outer packet goes from `198.51.100.1` to `203.0.113.1`, and the inner packet, still addressed from `10.1.1.10` to `10.2.2.20`, is hidden inside. Internet routers forward on the outer destination, so they never need a route to the private `10.2.2.0/24` network. Site-to-site and remote-access VPNs use tunnel mode.

An observer still sees the outer addresses, the size and timing of the packets, and the ESP header with its SPI and sequence number. Everything from the original packet is encrypted.

In **transport mode**, ESP keeps the original IP header and encrypts only what follows it. No second header is added, so the packet is smaller, but the original addresses stay visible and the two IPsec endpoints must be the packet's own source and destination. The simple case is two hosts protecting their own conversation. The other common case is a **GRE (Generic Routing Encapsulation)** tunnel between two routers. GRE wraps a packet in a new IP header but does not encrypt it. Because GRE has already added the router-to-router header, IPsec can protect the GRE packet in transport mode without adding another.

| ESP with encryption | Tunnel mode | Transport mode |
|---|---|---|
| Additional outer IP header supplied by IPsec | Yes | No |
| Original IP header | Inside encrypted content | Remains outside ESP encryption |
| Typical simple example | Gateway-to-gateway protection for LAN hosts | Host-to-host protection |
| Can transit routers read the original IP header? | No | Yes |

```output Simplified ESP packet layouts
Tunnel:
Outer IP (gateway A -> gateway B) | ESP header | encrypted {original IP + transport + data + ESP trailer} | authentication data

Transport:
Original IP (IPsec endpoint A -> B) | ESP header | encrypted {transport + data + ESP trailer} | authentication data
```

AH can use either mode too, but the mode never adds encryption: AH in tunnel mode still sends a readable packet.

**Try it.** PC `10.1.1.10` sends to server `10.2.2.20` through ESP in tunnel mode between `198.51.100.1` and `203.0.113.1`. (a) Which source and destination addresses does an Internet router see? (b) Can that router tell which headquarters host is being contacted? (c) What can it still learn? (d) What would it see instead if two hosts with public addresses protected their own conversation in transport mode?

:::solution
(a) `198.51.100.1` and `203.0.113.1`, the two gateways.

(b) No. The original IP header, with `10.2.2.20` in it, is inside the encrypted part.

(c) That the two gateways are exchanging ESP, how much and when, and the SPI and sequence number of each packet.

(d) The hosts' own addresses, because transport mode keeps the original IP header in front of ESP. The transport header and the data are still encrypted, so the ports and the content stay hidden.
:::

## IKE and security associations

Before two gateways can protect a packet they must agree on algorithms and share keys, and they must do it across the same untrusted network. The result of that agreement is a **security association (SA)**: one peer's record of the protocol, algorithms, keys and lifetime to use with the other. An IPsec SA works in one direction only, so two-way traffic needs a pair, one outbound and one inbound. Each ESP packet carries a **Security Parameter Index (SPI)**, a number that tells the receiver which SA, and so which key, to use.

**IKE (Internet Key Exchange)** builds the SAs automatically, over UDP 500. It works in two stages. First the peers build one SA to protect their own negotiation. Then, inside that protected channel, they negotiate the IPsec SAs that will carry user data. In **IKEv2** the first stage is the `IKE_SA_INIT` exchange, which agrees algorithms and runs Diffie-Hellman. The second is `IKE_AUTH`, which authenticates the peers and creates the first **CHILD_SA**, IKEv2's name for a pair of IPsec SAs. Each exchange is one request and one reply: four messages in all.

Negotiation succeeds only if the peers have a set of algorithms in common. Each side sends **proposals**: an encryption algorithm, an integrity algorithm and a Diffie-Hellman group. If R-BR offers only `AES-CBC-256` and R-HQ offers only `AES-CBC-128`, nothing matches and IKE fails, even though both use AES; the number is the key length in bits. The names given to proposals on each router are local and do not have to match.

**Diffie-Hellman (DH)** is how both peers arrive at the same secret key without ever sending it. Each sends the other a public value, and each combines the value it receives with a private value of its own to compute the same result. An eavesdropper who sees both public values cannot compute it. DH does not prove who the other side is, so IKE also authenticates the peer. A **pre-shared key (PSK)** is the same secret typed into both gateways; it is simple and suits a handful of tunnels. A **digital certificate** binds a public key to an identity and is signed by a certificate authority that both peers trust. Certificates scale to many peers because no secret has to be shared between them.

SAs do not last for ever. Each has a lifetime, and IKE negotiates fresh keys before it expires (**rekeying**) without interrupting traffic. Unlike the one-way IPsec SAs, the IKE SA is a single two-way SA, and one IKE SA can manage several pairs of IPsec SAs.

The older **IKEv1** has the same two stages under different names, and you will still meet them in study material and in Packet Tracer. **Phase 1** builds the ISAKMP SA that protects negotiation, using main mode (six messages) or the shorter aggressive mode (three messages, which exposes more of the peer identity). In phase 1 the peers agree five things: the encryption algorithm, the hash algorithm, the authentication method (PSK or RSA signatures), the Diffie-Hellman group and the SA lifetime. Then they run Diffie-Hellman and authenticate each other. **Phase 2**, called quick mode (three messages), runs inside the phase 1 SA and builds the IPsec SAs. It agrees the **transform set**: ESP or AH, the encryption and integrity algorithms, and tunnel or transport mode. It can also run a fresh Diffie-Hellman exchange, called perfect forward secrecy (PFS), so the data keys do not depend on the phase 1 keys. `show crypto isakmp sa` displays the phase 1 SA, and its healthy state is `QM_IDLE`.

| Stage | IKEv1 name | IKEv2 exchange | What it produces |
|---|---|---|---|
| Protect the negotiation | Phase 1 (main or aggressive mode) | `IKE_SA_INIT` (2 messages) | One bidirectional IKE SA |
| Authenticate and build data SAs | Phase 1 authentication, then phase 2 (quick mode) | `IKE_AUTH` (2 messages) | A pair of one-way IPsec SAs (IKEv2: the first CHILD_SA) |

IKEv1 and IKEv2 do not interoperate, and RFC 9395 deprecates IKEv1, so new VPNs use IKEv2.

**Try it.** (a) Two gateways protect traffic in both directions with ESP. How many IPsec SAs is that, and how does the receiver know which SA a packet belongs to? (b) Which transport and port does IKE use? (c) R-BR offers only `AES-CBC-256` and R-HQ offers only `AES-CBC-128`. Both are AES. Does IKE succeed? (d) What does Diffie-Hellman give the two peers, and what does it not prove? (e) Name the two IKEv2 exchanges in order. How many messages do they take in all? (f) In IKEv1, which phase agrees the transform set? What does `QM_IDLE` in `show crypto isakmp sa` tell you? (g) A design has 200 branch gateways. Would you authenticate them with a pre-shared key or with certificates, and why?

:::solution
(a) Two, one for each direction. Each ESP packet carries an SPI, which tells the receiver which SA, and so which key, to use.

(b) UDP port 500. With NAT traversal, IKE moves to UDP port 4500.

(c) No. The proposals have no encryption algorithm in common, because the key length is part of what must match.

(d) The same secret key at both ends, without the key ever crossing the network. It does not prove who the other side is, so IKE authenticates the peer as well.

(e) `IKE_SA_INIT`, then `IKE_AUTH`. Four messages: one request and one reply each.

(f) Phase 2, quick mode. `QM_IDLE` is the healthy state of the phase 1 SA.

(g) Certificates. No secret has to be shared between each pair of gateways, so they scale to many peers. A pre-shared key suits a handful of tunnels.
:::

## Traffic selection and tunnel interfaces

A gateway does not encrypt everything it forwards. Something must tell it which packets belong in the VPN, and IOS has two ways to say so.

A **policy-based VPN** uses an ACL. A **crypto map** applied to the WAN interface names the peer, the algorithms and a **crypto ACL**. In a crypto ACL, `permit` means “encrypt this” and `deny` means “do not encrypt this”. Unlike an ACL applied with `ip access-group`, it is not a filter: a packet that does not match is forwarded normally, unencrypted, if a route exists.

On R-BR the crypto ACL permits source `10.1.1.0/24` to destination `10.2.2.0/24`. R-HQ needs the mirror image, `10.2.2.0/24` to `10.1.1.0/24`; if the two ACLs are not mirror images, the IPsec SAs can fail to form, so keep them exact mirrors. The ACL also sets a trap when you test. A plain `ping 10.2.2.20` from R-BR is sourced from its WAN address `198.51.100.1`, which the ACL does not match, so the packet is never encrypted. Test from the branch PC (PC-BR, `10.1.1.10`), or use `ping 10.2.2.20 source 10.1.1.1`.

A **route-based VPN** uses the routing table instead. The gateway has a logical **tunnel interface** (on IOS, a virtual tunnel interface or VTI), and every packet routed out of that interface is encrypted. A static route or a routing protocol decides what enters the tunnel, with no crypto ACL to maintain. IKE and the IPsec SAs work exactly as before.

**GRE**, IP protocol 47, is a tunnel without security. It wraps any packet in a new IP header, including the multicast packets that routing protocols such as OSPF send, but it encrypts nothing. IPsec with crypto maps carries only unicast IP, so older designs run GRE between the routers for the routing protocol and then protect the GRE packets with IPsec. That design is **GRE over IPsec**. A GRE tunnel interface that shows up/up says nothing about encryption.

Follow one packet through GRE over IPsec to see every header appear and disappear. A user on PC-BR `10.1.1.10` opens `https://10.2.2.20`. R-BR has a GRE tunnel interface to R-HQ, protected by IPsec in transport mode, and a route sending `10.2.2.0/24` into that tunnel.

```output One packet through GRE over IPsec, branch to headquarters
1. Branch LAN (PC-BR to R-BR):
   [IP 10.1.1.10 → 10.2.2.20, protocol 6] [TCP 51000 → 443] [data]

2. R-BR routes 10.2.2.0/24 into the GRE tunnel and adds GRE:
   [IP 198.51.100.1 → 203.0.113.1, protocol 47] [GRE] [IP 10.1.1.10 → 10.2.2.20] [TCP] [data]

3. IPsec protects the GRE packet in transport mode:
   [IP 198.51.100.1 → 203.0.113.1, protocol 50] [ESP: SPI, sequence]
   [encrypted: GRE | IP 10.1.1.10 → 10.2.2.20 | TCP | data | ESP trailer, next header 47] [ICV]

4. Internet routers forward on the outer destination 203.0.113.1 and see protocol 50 only.

5. R-HQ uses the SPI to find the inbound SA, checks the ICV and the sequence number,
   decrypts, removes ESP, then removes GRE:
   [IP 10.1.1.10 → 10.2.2.20, protocol 6] [TCP 51000 → 443] [data]

6. Headquarters LAN (R-HQ to server): the original packet, exactly as PC-BR sent it.
```

Three details in that walk are worth knowing exactly. At step 2 the outer IP header's protocol field is 47, meaning "GRE follows". At step 3 IPsec inserts the ESP header after that outer header and changes the protocol field to 50; the value 47 moves into the encrypted ESP trailer's next-header field, so the receiver knows GRE is inside. In plain tunnel mode without GRE, that next-header value is 4, meaning "an IPv4 packet follows". Finally, each layer adds bytes: GRE adds a 20-byte IP header and a 4-byte GRE header, and ESP adds its header, trailer and ICV. A 1500-byte packet from the PC no longer fits a 1500-byte Internet link, which is why tunnel interfaces are commonly given a smaller IP MTU, such as 1400 bytes.

GRE over IPsec builds one tunnel per pair of sites, which becomes unmanageable with dozens of branches that also need to reach each other. **DMVPN (Dynamic Multipoint VPN)** is Cisco's answer. The hub has a single multipoint GRE (mGRE) tunnel interface that serves every spoke, and each spoke is configured only with the hub's address. The spokes register their public addresses with the hub using **NHRP (Next Hop Resolution Protocol)**. When one spoke needs to reach another, it asks the hub through NHRP for the other spoke's public address and builds a direct spoke-to-spoke tunnel on demand, protected by IPsec. Adding a branch means configuring only that branch. At CCNA level, know DMVPN as a hub-and-spoke design with dynamic spoke-to-spoke tunnels built from mGRE, NHRP and IPsec.

**Try it.** (a) In a crypto ACL, what do `permit` and `deny` mean, and what happens to a packet that matches no entry? (b) R-BR's crypto ACL permits `10.1.1.0/24` to `10.2.2.0/24`. What must R-HQ's crypto ACL permit, and what happens if it does not? (c) `ping 10.2.2.20` typed on R-BR is not encrypted, while the same ping from PC-BR is. Why, and how do you test from the router? (d) How does a route-based VPN decide which packets to encrypt? (e) Why do older designs run GRE inside IPsec instead of using IPsec alone? (f) In the walk above, what is the outer header's protocol number at step 2 and at step 3, and where does the 47 go? (g) Name the three building blocks of DMVPN, and say what NHRP does.

:::solution
(a) `permit` means encrypt and `deny` means do not encrypt. A packet that matches nothing is forwarded normally, unencrypted, if a route exists. A crypto ACL chooses what to encrypt; it is not a filter.

(b) The mirror image, `10.2.2.0/24` to `10.1.1.0/24`. If the two lists are not mirror images, the IPsec SAs can fail to form.

(c) The router sources the ping from its WAN address, `198.51.100.1`, which the crypto ACL does not match. Use `ping 10.2.2.20 source 10.1.1.1`.

(d) By routing. Every packet routed out of the tunnel interface is encrypted, so a static route or a routing protocol decides what enters the tunnel. There is no crypto ACL.

(e) IPsec with crypto maps carries only unicast IP. GRE also carries the multicast packets that a routing protocol such as OSPF sends, and IPsec then protects the GRE packets.

(f) 47, GRE, at step 2. 50, ESP, at step 3. The 47 moves into the next-header field of the encrypted ESP trailer, so the receiver knows GRE is inside.

(g) mGRE, NHRP and IPsec. Each spoke registers its public address with the hub through NHRP, and asks the hub for another spoke's public address when it needs a direct tunnel to it.
:::

## Verify the path, negotiation and data

A VPN comes up in a fixed order, so check it in that order: the path between the gateways, then IKE, then the IPsec SAs, then the application. Each step can work while the next one fails.

1. **Path.** The WAN interface is up and there is a route to the peer's public address. A ping to that address proves IP reachability only: a firewall on the path can pass ICMP and still block UDP 500, UDP 4500 or ESP.
2. **IKE.** `show crypto ikev2 sa` lists the IKE SA with status `READY`. For IKEv1, `show crypto isakmp sa` shows `QM_IDLE`. An empty table means that negotiation failed or that no traffic has yet matched the crypto ACL to start it.
3. **IPsec.** `show crypto ipsec sa` lists the data SAs with their packet counters.
4. **Application.** Test the real service from a host on the protected LAN.

```ios R-BR
R-BR# show ip interface brief
R-BR# show ip route 203.0.113.1
R-BR# show crypto ikev2 sa
R-BR# show crypto ipsec sa
```

The counters in `show crypto ipsec sa` are the best evidence. `#pkts encaps` counts packets this router encrypted and sent. `#pkts decaps` counts packets it received and decrypted. Both are running totals, so read them before and after a test and compare. The excerpt below is simplified.

```output IPsec counters for the same SA before and after a test
                         Before        After
#pkts encaps                100          104
#pkts decaps                100          100
```

Here R-BR encrypted four more packets and decrypted none. Its own side is working: the pings matched the crypto ACL and left encrypted. Nothing protected came back, so look outward. A filter on the path may be dropping ESP, R-HQ may be rejecting the packets, or the HQ host's reply may not be routed back into the tunnel. The same counters on R-HQ narrow it down: if its decaps did not rise, the packets never arrived.

If both counters rise on both routers, the tunnel is carrying traffic in both directions. A failure beyond that point is an application, DNS or permission problem, not a VPN problem. The one VPN-specific exception is packet size: the extra headers make every packet larger, so a small ping can succeed while full-size packets exceed the path MTU.

When IKE itself fails, the usual causes are proposals with no algorithms in common, a mismatched pre-shared key, a wrong peer address, or a filter blocking UDP 500. Packet Tracer does not support the IKEv2 commands, so the lab builds the same tunnel with IKEv1 and verifies it with `show crypto isakmp sa` and `show crypto ipsec sa`.

On the exam you will not troubleshoot a live tunnel, but this order of checks is also the best way to remember what each part of the framework does, and that is what the exam asks you to describe.

**Try it.** Say what each observation on R-BR means and what you would do next. (a) You enter `ping 10.2.2.20` at R-BR's own prompt; it fails, and `#pkts encaps` does not move. (b) During a ping from PC-BR, encaps and decaps both rise by four, yet large file downloads stall. (c) `show crypto ikev2 sa` is empty, and nobody at the branch has sent anything to headquarters today. (d) The IKE SA never reaches `READY`; R-BR proposes `AES-CBC-256` and R-HQ proposes `AES-CBC-128`.

:::solution
(a) The ping left from the WAN address `198.51.100.1`, which the crypto ACL does not match, so it was never encrypted. Test from PC-BR, or use `ping 10.2.2.20 source 10.1.1.1`.

(b) The tunnel works in both directions. Small packets fit and full-size ones, with the extra headers, exceed the path MTU. This is a packet-size problem, not a negotiation problem.

(c) Nothing is wrong yet. A policy-based tunnel is built when traffic first matches the crypto ACL, so send traffic from the LAN and look again.

(d) The proposals have no algorithm in common, so IKE fails. Make the key length the same on both gateways.
:::

## Exam focus

Both exam versions ask you to **describe** IPsec VPNs, not to configure them. V1.1 asks you to describe IPsec remote access and site-to-site VPNs; v2.0 additionally names protocols and transport modes. Be ready to:

- say where each VPN type terminates: site-to-site at two gateways, remote access at the user's device and a gateway;
- define the four services: confidentiality, integrity, data-origin authentication and anti-replay;
- compare ESP (protocol 50, encrypts) with AH (protocol 51, never encrypts, breaks through NAT);
- recall the numbers: IKE on UDP 500, NAT-T on UDP 4500, GRE as IP protocol 47;
- tell tunnel mode (whole packet encrypted, new outer header) from transport mode (original header kept);
- match algorithms to services: AES for confidentiality, SHA HMAC for integrity, Diffie-Hellman for key exchange, PSK or certificates for peer authentication;
- explain what IKE and an SA are, and recognize IKEv1's phase 1 (protects negotiation, one bidirectional SA) and phase 2 (quick mode, one-way IPsec SAs);
- describe GRE (no encryption, carries multicast), GRE over IPsec, DMVPN (mGRE, NHRP, dynamic spoke-to-spoke tunnels) and TLS VPNs (TCP 443, client or browser);
- read the `show crypto ipsec sa` counters to decide whether traffic is protected in both directions.
