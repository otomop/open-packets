---
id: qos
number: 28
title: QoS
subtitle: How a device identifies traffic, allocates a busy link, and enforces a rate.
part: services
domain: none
minutes: { lesson: 100, lab: 55 }
summary: Explain classification, marking, queuing, congestion avoidance, policing and shaping, then trace their effects using packet fields, counters and a small optional marking experiment.
objectives:
  v1: ["4.7"]
  v2: []
prereqs: [tcp-udp-ports, ios-essentials, trunks-dtp]
sectionIds:
  "Why a busy link needs a policy": why-a-busy-link-needs-a-policy
  "Classification: identify the traffic": classification-deciding-what-a-packet-is
  "Marking: CoS, IP precedence and DSCP": marking-cos-ip-precedence-and-dscp
  "The trust boundary": the-trust-boundary
  "Queuing: decide what goes next": queuing-who-goes-next
  "Congestion avoidance: act before the queue fills": congestion-avoidance-dropping-on-purpose
  "Policing and shaping: enforce a rate": policing-and-shaping-enforcing-a-rate
  "Verify the behavior, not just the configuration": verify-and-troubleshoot
  "Exam focus": exam-focus
sources:
  - { title: "RFC 3550: RTP sequence numbers and timestamps", url: "https://www.rfc-editor.org/rfc/rfc3550.html" }
  - { title: "Cisco: 200-301 CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "RFC 2474: Differentiated Services field", url: "https://www.rfc-editor.org/rfc/rfc2474" }
  - { title: "RFC 2597: Assured Forwarding", url: "https://www.rfc-editor.org/rfc/rfc2597" }
  - { title: "RFC 3246: Expedited Forwarding", url: "https://www.rfc-editor.org/rfc/rfc3246" }
  - { title: "RFC 3168: Explicit Congestion Notification", url: "https://www.rfc-editor.org/rfc/rfc3168" }
  - { title: "RFC 4594: DiffServ service class guidelines", url: "https://www.rfc-editor.org/rfc/rfc4594" }
  - { title: "Cisco: Policing and shaping comparison", url: "https://www.cisco.com/c/en/us/support/docs/quality-of-service-qos/qos-policing/19645-policevsshape.html" }
  - { title: "Cisco: Bandwidth and priority commands", url: "https://www.cisco.com/c/en/us/support/docs/quality-of-service-qos/qos-packet-marking/10100-priorityvsbw.html" }
  - { title: "Cisco: Applying QoS with MQC", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/quality-of-service/quality-of-service/m_qos-apply.html" }
  - { title: "Cisco: DSCP classification and marking", url: "https://www.cisco.com/c/en/us/support/docs/quality-of-service-qos/qos-packet-marking/10103-dscpvalues.html" }
  - { title: "Cisco: Catalyst 2960 QoS, IOS 15.2(1)E", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-2_1_e/configuration/guide/2960_scg/swqos.html" }
  - { title: "Cisco: Branch voice quality planning", url: "https://www.cisco.com/c/en/us/td/docs/solutions/Enterprise/Branch/BRBranch/BRBranch/BRB_CH2.html" }
---

A branch has a fast LAN but a slower connection to its headquarters. During a backup, users hear gaps in telephone calls. The router may have working routes and error-free interfaces: the problem is that more traffic wants the output link than the link can carry at that moment.

**Quality of Service (QoS)** is the set of tools that decide which traffic gets the link first when not everything can go at once. Each router and switch on the path decides for itself, and the treatment one device gives a class of traffic is called its **per-hop behavior (PHB)**. You already know the fields these tools read: TCP and UDP ports from Chapter 6 and the 802.1Q tag from Chapter 10. By the end of this chapter you will be able to explain the six tools the exam names (classification, marking, queuing, congestion avoidance, policing and shaping), work out a DSCP value, and say where markings should be trusted.

## Why a busy link needs a policy

Start with the application's needs. A copied file must arrive intact, but finishing a little later may be acceptable. An interactive conversation needs samples in time for playback. A late voice packet may no longer be useful, even though the network eventually delivered it. Reliable transports can recover missing file data, but recovery still costs time and capacity.

:::facts
- **Bandwidth:** link capacity; **throughput:** the rate actually achieved.
- **Delay:** elapsed delivery time; specify one-way delay or round-trip time.
- **Jitter:** variation in packet delay.
- **Loss:** packets not delivered, including packets discarded by a queue or policy.
- QoS redistributes available service. It does not increase a circuit's physical capacity.
:::

Delay includes processing, waiting in queues, serialization onto a link, and propagation across the medium. Serialization is packet size in bits divided by bit rate. Ignoring framing overhead, 1,500 bytes take 12 ms at 1 Mb/s: `1,500 × 8 ÷ 1,000,000` seconds. A small voice packet arriving behind that transmission must wait for the transmission already in progress on ordinary, non-preemptive Ethernet. Priority scheduling can choose the next packet; it cannot recover time already spent.

A **codec** encodes and decodes media; G.711 is a voice codec used in the following example. **RTP (Real-time Transport Protocol)** commonly carries media over UDP and adds sequence numbers and timestamps. It does not itself guarantee timely delivery.

A useful voice calculation separates payload from overhead. Assume G.711 sends 160 payload bytes every 20 ms, with 20-byte IPv4, 8-byte UDP and 12-byte RTP headers. That is 200 bytes, 50 times a second, or **80,000 bits/s per direction at Layer 3**. Ethernet framing, other encapsulation and different packetization change the required link rate. Do not reserve capacity using the codec's 64 kb/s payload rate alone.

Cisco's planning limits for voice are 150 ms of one-way delay, 30 ms of jitter and 1% loss. Interactive video has similar limits and needs far more bandwidth. Streaming video and file transfers tolerate delay because they buffer or retransmit.

Put the four characteristics against three kinds of traffic and the reason QoS exists becomes clear: each application is hurt by a different one.

| Traffic | Bandwidth | Delay (one way) | Jitter | Loss |
|---|---|---|---|---|
| Voice call | Small and steady, about 80 kb/s per G.711 call | 150 ms or less | 30 ms or less | 1% or less |
| Interactive video | Large and bursty | 150 ms or less | 30 ms or less | 1% or less |
| File backup | As much as it can get | Tolerant | Tolerant | Recovered by TCP |

Voice needs little bandwidth but cannot wait; the backup is the opposite. Letting voice go first costs the backup a few milliseconds and saves the call.

Each limit comes from how a call is played out. Beyond about 150 ms one way, people talk over each other. Queues delay some packets more than others, so the 20 ms packets arrive unevenly. The receiving phone holds them in a **jitter buffer** and plays them out at a steady pace; the buffer absorbs variation up to its size, and that size adds to the delay. A packet that misses its playout time is discarded, so for voice a late packet is a lost one, and RTP over UDP never resends it. The codec hides an occasional missing packet; above about 1% loss the gaps are audible.

The rest of this chapter follows two packets through a branch: a 200-byte voice packet from an IP phone and a 1,500-byte backup packet from PC-A, which TCP can resend and which can afford to wait. Both are heading for the headquarters link.

**Try it.** (a) How long does a 1,500-byte packet take to serialize at 2 Mb/s, and at 512 kb/s? Ignore framing. (b) How much Layer 3 bandwidth do four G.711 calls need in one direction? (c) A call measures 180 ms of one-way delay, 12 ms of jitter and 0.4% loss. Which planning limit is broken? (d) A link is overloaded all day by backups. Does a QoS policy give it more capacity? (e) Why does jitter hurt a voice call and not a file backup?

:::solution
(a) The packet is `1,500 × 8 = 12,000` bits. At 2 Mb/s that is 6 ms. At 512 kb/s it is about 23 ms.

(b) `4 × 80 = 320` kb/s. Each call is 80 kb/s at Layer 3, not the codec's 64 kb/s.

(c) Delay. The limit is 150 ms one way. Jitter (12 ms against a limit of 30 ms) and loss (0.4% against 1%) are within their limits.

(d) No. QoS redistributes the service the link already has. It decides who waits and who is dropped.

(e) A voice packet that misses its playout time is discarded, and the jitter buffer absorbs only so much variation. A backup has no playout time: TCP delivers every byte in order, a little later.
:::

## Classification: identify the traffic

**Classification** places a packet into a category according to configured criteria. A router might examine source and destination addresses, transport protocol, TCP/UDP ports, an existing DSCP value or a supported application signature. Classification changes nothing in the packet and reserves nothing. Every other QoS tool depends on it, because a device cannot treat voice differently until it can tell which packets are voice.

Cisco's Modular QoS CLI, **MQC**, separates three tasks:

| Object | Question it answers | Example |
|---|---|---|
| Class map | Which packets belong together? | Packets marked DSCP EF |
| Policy map | What action applies to that class? | Mark, police or assign queue service |
| Service policy | Where and in which direction does the policy run? | Input on the LAN interface |

A `match-all` class requires every configured criterion; `match-any` accepts any one. If a rule requires “source is in the phone subnet AND DSCP is EF,” an EF-marked packet from another subnet fails that rule. Replacing AND with OR would accept it.

A policy map places a packet in the first class it matches, and anything unmatched falls into `class-default`. In the branch, a class matching DSCP EF catches the voice packet; the backup packet, DSCP 0, lands in `class-default`.

Application recognition, often called **NBAR** on Cisco platforms, can classify supported applications beyond simple port matching. Its capabilities depend on the image, signatures and visibility into traffic. Encryption or tunneling can limit what the classifier can observe.

## Marking: CoS, IP precedence and DSCP

Classifying by addresses and ports on every device would be slow and repetitive. **Marking** avoids that: the first trusted device classifies a packet once and writes the result into a header field, and every later device reads that field.

| Marking | Location | Size and range |
|---|---|---|
| CoS / priority code point (PCP) | IEEE 802.1Q tag | 3 bits, 0–7 |
| IP precedence | Older interpretation of the high-order IP service bits | 3 bits, 0–7 |
| DSCP | IPv4 DS field or IPv6 Traffic Class | 6 bits, 0–63 |

CoS lives in the 802.1Q tag, so it exists only on tagged links such as trunks, and it does not survive a routed hop unless the router writes it again. DSCP is in the IP header and travels with the packet from end to end unless a device rewrites it. That is why DSCP is the marking used across routed networks. The two are separate fields, and a switch converts between them with a mapping table.

In the four-byte 802.1Q tag, the 3 PCP bits sit in the same two bytes as the 12-bit VLAN ID, so an untagged frame on an access port has no CoS at all. An IP phone tags its frames in the voice VLAN, so its voice carries CoS on the access link: usually CoS 5 for media and CoS 3 for signaling.

The remaining two bits of the eight-bit IP service field are used for **ECN**, Explicit Congestion Notification. Thus DSCP is six bits, not the entire eight-bit field.

The same byte has been read three ways over the years, and the exam expects you to know all three. The original IPv4 header called it the **Type of Service (ToS)** byte and used its top three bits as **IP precedence**, 0 to 7. DiffServ (RFC 2474) renamed it the DS field and widened the marking to the top six bits:

```text
IPv4 ToS byte / DS field (most significant bit on the left)
Bit:         7 6 5 4 3 2 1 0
Precedence:  P P P . . . . .     3 bits, 0-7
DSCP:        D D D D D D . .     6 bits, 0-63
ECN:         . . . . . . E E     2 bits
EF   (46):   1 0 1 1 1 0 0 0
AF41 (34):   1 0 0 0 1 0 0 0
CS5  (40):   1 0 1 0 0 0 0 0     precedence 5
```

Because DSCP keeps precedence in its top three bits, an old device that reads only precedence still sees roughly the right class: EF and CS5 both read as precedence 5.

Read the six DSCP bits as two parts. The first three bits are the old IP precedence position, so they give the class. For AF values the next two bits give the drop precedence, and the last bit is 0. EF is binary `101110`: `32 + 8 + 4 + 2 = 46`. AF41 is `100010`: class 4 in the first three bits, drop precedence 1 in the next two, giving `32 + 2 = 34`. A class-selector value has zeros after the first three bits, so CS5 is `101000` = 40, and a router that understands only IP precedence reads it as precedence 5.

Recognize these common codepoints:

| Name | Decimal DSCP | Meaning to interpret |
|---|---:|---|
| Default / CS0 | 0 | Common best-effort marking |
| EF | 46 | Recommended marking for Expedited Forwarding |
| AF11 / AF12 / AF13 | 10 / 12 / 14 | AF class 1, increasing drop precedence |
| AF21 / AF22 / AF23 | 18 / 20 / 22 | AF class 2, increasing drop precedence |
| AF31 / AF32 / AF33 | 26 / 28 / 30 | AF class 3, increasing drop precedence |
| AF41 / AF42 / AF43 | 34 / 36 / 38 | AF class 4, increasing drop precedence |
| CSn | 8 × n | Class-selector codepoint; for example CS3 = 24 |

In AFxy, x is the class (1 to 4) and y is the drop precedence (1 to 3). The decimal value is `8x + 2y`, so AF32 is `24 + 4 = 28`. A higher y means the packet is discarded sooner when its class is congested: within class 1, AF13 is dropped before AF11. The class number is only a label. AF4 gets more bandwidth than AF2 only if a policy says so.

**Worked example 1: name to number.** Convert AF21 to decimal. The class x is 2 and the drop precedence y is 1, so `8 × 2 + 2 × 1 = 16 + 2 = 18`. In binary: class `010`, drop precedence `01`, last bit `0`, so `010010` = 18, the value the lab's marking experiment writes.

**Worked example 2: number to name.** A capture shows DSCP 30. Divide by 8: 30 = 8 × 3 + 6, so the class is 3 and the remainder 6 is `2y`, so y = 3. DSCP 30 is AF33, the class-3 traffic dropped first under congestion. A value whose remainder after dividing by 8 is 0 is a class selector instead: 24 = 8 × 3 is CS3. A value is AF only when the class is 1 to 4 and the remainder is 2, 4 or 6: 46 = 8 × 5 + 6 would be "AF53", but there is no AF class 5, so 46 is EF.

**Try it.** Convert AF23 and AF42 to decimal, name DSCP 26, and say what IP precedence an older router reads from CS3.

:::solution
AF23 is `8 × 2 + 2 × 3 = 22`. AF42 is `8 × 4 + 2 × 2 = 36`. DSCP 26 is `8 × 3 + 2`, so x = 3 and 2y = 2, y = 1: AF31. CS3 is `011000` = 24, whose top three bits `011` are precedence 3.
:::

Each group of markings names one of the four DiffServ per-hop behaviors from the introduction: **Default** (best effort), **EF** (low delay, jitter and loss, in practice a priority queue), **AF** (four classes, each with its own queue and three drop precedences) and **CS** (compatibility with IP precedence). A router delivers a PHB only if its own policy maps that marking to the matching queue.

EF (46) is the standard marking for voice media and the one value to know without calculating. Cisco designs commonly mark call signaling CS3 (older Cisco designs used AF31; RFC 4594 suggests CS5) and interactive video AF41, and leave ordinary data at 0. Signaling is the traffic that sets up and tears down a call; it is small and tolerates some delay, so it gets its own class rather than the voice priority queue. Routers mark their own routing protocol traffic CS6 (48). In the branch, the phone marks the voice packet CoS 5 and DSCP EF; PC-A sends the backup packet with DSCP 0 and, on an access port, no CoS.

:::trap A larger DSCP number is not a universal priority ranking
DSCP identifies a behavior aggregate. A receiver can map several codepoints to one queue, remark them at a boundary, or apply a different local policy. A packet marked EF has no automatic reservation across the Internet.
:::

## The trust boundary

A **trust boundary** is the point where the network decides whether to accept incoming markings as policy input. A managed phone may mark its own voice correctly. An ordinary PC can also set EF, so blindly trusting all endpoint markings allows unwanted traffic into preferred service.

The usual design puts the boundary at the access layer. Markings from an IP phone are trusted because the phone is managed. A PC plugged into the back of the phone is not trusted, and the phone resets the PC's frames to CoS 0 before passing them on. A PC connected directly to a switch port has its markings reset by the switch. Beyond the boundary every device trusts what it receives, so traffic is classified and marked once, as close to its source as possible.

Walk both frames through a desk with a phone and a PC on one switch port, the common Cisco layout where the PC plugs into the phone's second Ethernet port:

1. The phone marks its voice packet DSCP EF and sends it in the voice VLAN with an 802.1Q tag carrying CoS 5.
2. PC-A's user has marked a game's traffic EF. The frame leaves the PC untagged and enters the phone's PC port.
3. The switch has told the phone, through CDP or LLDP-MED (Chapter 12), not to trust its PC port. The phone resets any CoS the PC set to 0 and passes the frame on in the data VLAN; the DSCP still says EF.
4. The switch trusts the phone because it detects it through CDP, so it keeps CoS 5 and EF on the voice frame. The PC's untagged frame gets the untrusted treatment: DSCP EF is rewritten to 0.
5. Beyond the access switch every device trusts the markings, so voice is EF to the WAN and the game is best effort.

Trusting a port only while a phone is detected is called conditional trust: unplug the phone and connect a laptop, and the switch stops trusting the port.

The branch's backup packet takes the same path as the PC's game traffic and arrives at R1 as DSCP 0. On the trunk to R1 the voice frame still carries CoS 5. R1 routes the packet, which strips the Ethernet header and the CoS with it; DSCP 46 stays in the IP header for R1 to classify on.

A useful troubleshooting example comes from older Catalyst 2960 IOS software. With QoS disabled and other relevant settings at defaults, markings pass unchanged. Enabling `mls qos` with the remaining defaults classifies traffic as best effort and can rewrite DSCP to zero on untrusted ports. That is a **platform-specific example**, not a command to apply to every Cisco switch.

Similarly, a legacy default CoS-to-DSCP map of `0 8 16 24 32 40 48 56` maps CoS 5 to DSCP 40, not EF 46. The map's position starts at CoS 0. If preserving received IP DSCP is the design, trusting CoS with that map does something different. Inspect the actual platform's trust and mapping configuration.

**Try it.** (a) A PC sends an untagged frame into an access port. Which CoS does the frame carry? (b) A voice frame arrives at R1 on a trunk with CoS 5 and DSCP 46, and R1 routes it out of another interface. Which marking survives? (c) A PC plugged into a phone marks its game traffic EF. What does the phone do with it, and what does the switch do? (d) The phone is unplugged and a laptop is connected to the same port, which uses conditional trust. Are the laptop's markings accepted? (e) A switch trusts CoS and uses the legacy map `0 8 16 24 32 40 48 56`. Which DSCP does a CoS 5 frame receive, and is that EF?

:::solution
(a) None. CoS lives in the 802.1Q tag, and an untagged frame has no tag.

(b) DSCP 46. Routing removes the Ethernet header and the CoS with it. The DSCP is in the IP header and stays.

(c) The phone resets any CoS from the PC to 0 and passes the frame on in the data VLAN; the DSCP still says EF. The switch gives the PC's frame the untrusted treatment and rewrites the DSCP to 0.

(d) No. The switch trusts the port only while it detects a phone through CDP.

(e) DSCP 40, which is CS5. EF is 46, so voice trusted this way is not marked EF.
:::

## Queuing: decide what goes next

Queuing matters only during congestion. While the output link is free, each packet is sent as it arrives and no queuing policy has any effect. **Queuing** holds packets that cannot immediately transmit. A scheduler selects packets from those queues. Queue size and service order are separate decisions: adding buffer space can reduce short-burst drops but also allow more waiting time.

An interface first places packets in a small FIFO hardware queue, the **transmit ring**. The configured software queues fill only when that ring is full, which is what congestion means here.

A single FIFO queue serves packets in arrival order. Multiple classes permit differentiated service. **Class-based weighted fair queuing (CBWFQ)** can give classes minimum bandwidth under congestion while allowing them to use available excess capacity. A configured minimum is not necessarily a maximum.

**Low Latency Queuing (LLQ)** adds priority service for selected traffic. In the classic IOS `priority 128` example, the number is kilobits per second. During congestion, a built-in policer limits that priority class according to its configured rate and burst allowance, protecting other classes. Without that limit a busy priority queue would always be served first and the other queues would starve.

LLQ is the end of a line of schedulers, and each one fixed a weakness in the one before:

| Scheduler | How it picks the next packet | Strength | Weakness |
|---|---|---|---|
| FIFO | Arrival order, one queue | Simple, no configuration | Voice waits behind every queued data packet |
| Priority queuing (PQ) | Always empties the higher-priority queue first | Lowest delay for the top queue | Lower queues starve whenever the top queue is busy |
| Weighted fair queuing (WFQ) | Sorts traffic into flows automatically and shares the link among them, favouring low-volume flows | Fair without configuration | You cannot choose which application gets what |
| CBWFQ | Queues per configured class, each with a guaranteed minimum bandwidth, served round robin | You set the shares | No strict priority, so voice still waits its turn |
| LLQ | CBWFQ plus one strict-priority queue, policed to a configured rate | Voice goes first, and the policer prevents starvation | Voice above the priority rate is dropped during congestion |

**Round robin** means the scheduler visits each queue in turn, so under CBWFQ alone the voice queue waits while the others are served. A strict-priority queue is checked before every other pick, so voice never waits for more than the frame already on the wire; the price is starvation of everything else. LLQ keeps the strict priority and caps it with the policer, which is why Cisco recommends it for voice and video.

Compare `bandwidth 512` with `priority 128` in a supporting IOS policy. The first supplies a minimum share for the class during congestion; it does not cap it at 512 kb/s. The second adds priority scheduling with the classic congestion-time limit. Neither makes unused capacity unavailable to other traffic. Both need a feasible policy for the link.

Now follow the two branch packets out of R1 onto a 1 Mb/s headquarters link while the backup is running. The link is congested: backup packets already fill the `class-default` queue.

1. The voice packet matches the EF class and joins the priority queue. The backup packet joins the back of the `class-default` queue.
2. A 1,500-byte backup packet is already being serialized. The voice packet waits for it to finish, up to 12 ms at 1 Mb/s, because a frame in transmission is never interrupted.
3. The scheduler next takes the voice packet, ahead of every queued backup packet. Its 200 bytes take 1.6 ms to serialize.
4. The backup packet waits its turn in `class-default`, which gets the bandwidth the priority class leaves. If that queue is full when it arrives, it is dropped and TCP resends it.

On a single FIFO queue, the voice packet would instead wait behind every queued backup packet: ten of them add 120 ms at 1 Mb/s, most of the 150 ms budget at one hop, and the wait varies as the queue changes, which is jitter. With LLQ the wait is bounded by the one frame in transmission. Size the priority rate for the calls you carry, because during congestion voice beyond that rate is dropped.

The counters for this policy show which queue the drops came from:

```output R1# show policy-map interface Serial0/0/0
Serial0/0/0
  Service-policy output: WAN-OUT
    Class-map: VOICE (match-all)
      Match: dscp ef (46)
      Priority: 128 kbps, burst bytes 3200, b/w exceed drops: 0   ← no voice dropped by the priority policer
    Class-map: class-default (match-any)
      (queue depth/total drops/no-buffer drops) 0/37/0   ← backup packets dropped in this queue
```
```diagram
{"type":"sequence","title":"One output link, several traffic classes","actors":["Packets arriving","Classifier / queues","Output link"],"steps":[{"from":0,"to":1,"label":"Voice and file packets arrive","note":"Classify using the local policy"},{"from":1,"to":2,"label":"Finish the transmission already in progress"},{"from":1,"to":2,"label":"Select eligible priority traffic","note":"Within the configured priority allowance"},{"from":1,"to":2,"label":"Serve the other classes","note":"According to their scheduler and available capacity"}],"caption":"A conceptual scheduling example, not a fixed hardware pipeline or measured timeline."}
```

## Congestion avoidance: act before the queue fills

**Tail drop** discards an arriving packet when its queue has no room. If many TCP flows lose packets together, their congestion controls may reduce sending together, then increase together. This coordinated response can produce oscillating utilization. The effect is called **TCP global synchronization**.

Picture twenty TCP backups sharing the branch's WAN queue. The queue fills and all twenty lose a packet at the tail within milliseconds. Each sender cuts its window, typically by half, at the same moment, and the overloaded link is suddenly half empty. All twenty grow again together, refill the queue together and lose packets together again: utilization swings in a sawtooth, and average throughput stays well below the link rate.

**Random Early Detection (RED)** starts probabilistic action before a queue reaches its full limit, based on average queue depth. **WRED** can give different markings different thresholds or drop probabilities. This may spread congestion signals across flows instead of waiting for one large tail-drop event.

WRED uses three settings per marking. Below the **minimum threshold** of average queue depth, nothing is dropped. Between the minimum and **maximum threshold**, the drop probability rises steadily, up to 1 in 10 packets with a mark probability denominator of 10. Above the maximum threshold every new packet with that marking is dropped, which is tail drop again. Giving AF13 a lower minimum threshold than AF11 is how drop precedence takes effect: AF13 packets start being dropped first.

Congestion management (queuing and scheduling) decides which packet leaves next; congestion avoidance decides which packets are discarded as a queue grows. In the branch, WRED on `class-default` drops an occasional backup packet as the queue builds, so the backup's TCP sender slows down before the queue overflows, and other flows are hit at different times rather than all at once.

WRED does not determine which queue transmits next; that is scheduling. Nor does it guarantee loss-free service. Where supported and configured, ECN can mark congestion for capable transports rather than dropping selected packets. Persistent overload can still cause drops. WRED helps only traffic that slows down when it loses packets, which in practice means TCP. A voice stream over UDP keeps sending at the same rate, so WRED is not used on the voice queue.

**Try it.** (a) The output link is idle. Does an LLQ policy change the order in which packets leave? (b) Which scheduler in the table starves the lower queues, and how does LLQ avoid that? (c) A class has `bandwidth 512`. Can it send 800 kb/s while the rest of the link is free? (d) The priority class is set to `priority 128`, and during congestion voice arrives at 200 kb/s. What happens? (e) On a 1 Mb/s link with one FIFO queue, a voice packet arrives behind five queued 1,500-byte packets. How long does it wait? What is the longest wait with LLQ? (f) Twenty TCP flows rise and fall together on a link with tail drop. What is the effect called, and which tool spreads the drops out?

:::solution
(a) No. Queuing has an effect only during congestion. On a free link each packet is sent as it arrives.

(b) Priority queuing. LLQ keeps the strict-priority queue and polices it to its configured rate, so the other classes still get service.

(c) Yes. `bandwidth` is a minimum during congestion, not a cap.

(d) The built-in policer drops the voice above 128 kb/s, and every call in the class suffers. Size the priority rate for the calls you carry.

(e) `5 × 12 = 60` ms in the FIFO queue. With LLQ it waits for the one frame already in transmission, 12 ms at most.

(f) TCP global synchronization. WRED drops a few packets early, at random, so the flows slow down at different times.
:::

## Policing and shaping: enforce a rate

A **policer** measures traffic against a rate and burst allowance, then applies an action. Conforming traffic might transmit; excess traffic might be dropped or remarked and transmitted. A policer does not hold excess traffic in a queue to wait for permission to send.

A **shaper** delays traffic in a queue to regulate its departure rate. It still sends individual frames at the physical link rate, with waiting between transmissions as needed. Shaping therefore adds delay; it does not change a 100 Mb/s Ethernet interface into a 20 Mb/s physical interface.

| Question | Policing | Shaping |
|---|---|---|
| What happens to excess traffic? | Configured action, often drop or remark | Waits in a buffer, subject to limits |
| Can bursts be permitted? | Yes, according to rate/burst accounting | Yes, according to rate/burst accounting |
| Does it add a waiting queue for excess traffic? | No | Yes |
| Can it discard packets? | Yes, if the action says so | Yes, if its buffer fills |
| Can it re-mark instead of dropping? | Yes, for example to a higher AF drop precedence | No |
| Direction | Input or output | Output only |
| Added delay and jitter | None | Yes, while packets wait |
| Effect on TCP | Drops force retransmissions and window cuts | Delay slows TCP smoothly with fewer losses |
| Typical place | Provider edge, enforcing a customer's contract; ingress from untrusted sources | Customer edge, fitting traffic to the contract before the provider polices it |

**Worked scenario: a 100 Mb/s link on a 20 Mb/s contract.** The branch router connects to the provider over 100 Mb/s Ethernet, but the contract is 20 Mb/s, and the provider polices at 20 Mb/s on its side. The router's interface clocks every bit at 100 Mb/s; it cannot send a frame more slowly. Without any policy, a backup bursts at 100 Mb/s and the provider's policer drops most of the burst; TCP halves its window and the transfer stalls and recovers in a sawtooth.

With a shaper set to 20 Mb/s outbound, the router divides time into short intervals, Tc. Take Tc = 10 ms as an example. In each interval it may send `20,000,000 × 0.010 = 200,000` bits, the committed burst Bc. At 100 Mb/s those 200,000 bits leave in 2 ms; the shaper then holds the rest of the queue for the remaining 8 ms. Averaged over the interval, the line carries exactly 20 Mb/s, and the provider's policer sees nothing to drop. The backup now arrives a little later but intact, and TCP sees delay instead of loss. The cost is that queued packets wait up to 8 ms per interval, which is why a shaped link that carries voice still needs LLQ inside the shaper, so voice is sent first in each interval. If sustained demand stays above 20 Mb/s, the shaper's queue fills and drops too: shaping smooths bursts, it does not create capacity.

Both mechanisms commonly use token-bucket accounting. The tokens represent permission to transmit an amount of traffic; accumulated tokens permit a burst. Policing and shaping therefore have state.

A shaper needs an output queue, so it runs outbound; a policer can run in either direction. A provider usually polices at the contract rate, and the customer shapes to that rate so the policer finds nothing to drop.

On the 20 Mb/s contract, if R1 does not shape, the provider's policer may re-mark the excess to a lower class instead of dropping it, which delivers it now but leaves it first in line for discard further on. The 80 kb/s voice stream stays far inside the contract either way; what hurts it is waiting behind backup packets in the shaper's queue, so the voice priority queue has to apply to the shaped traffic.

**One packet through R1, in order.** The tools in this chapter run in a fixed sequence on a packet crossing one router, and many exam questions are really about this order:

1. **Ingress classification** by the input policy on the LAN interface.
2. **Ingress marking or policing:** write a DSCP, or drop or re-mark the excess. A trust boundary on a router acts here.
3. **Routing.** The Ethernet header, and any CoS with it, is discarded; DSCP stays.
4. **Egress classification** by the output policy, normally on the DSCP set earlier.
5. **Egress policing or shaping:** a shaper holds excess packets; a policer drops or re-marks them.
6. **Congestion avoidance:** WRED may discard the packet before it is queued.
7. **Queuing and scheduling:** the packet waits until the scheduler, LLQ for example, picks it.
8. **Transmission** at the physical link rate.

A policer or shaper in step 5 acts whenever traffic exceeds its rate, busy link or not. Steps 6 and 7 act only during congestion; on an idle link the packet goes straight from step 5 to the wire, carrying whatever DSCP the ingress policy wrote.

**Try it.** (a) The shaper in the worked scenario is changed to Tc = 25 ms. How many bits may it send in each interval, and how long do they take on the 100 Mb/s line? (b) Which of the two tools can run on input, and why not the other? (c) Which adds delay? Which can re-mark the excess? (d) The provider polices at 20 Mb/s. Who shapes, and what does that achieve? (e) A packet crosses R1 while the output link is idle. Which of the eight steps still act on it? (f) Why can R1's output policy not classify on the CoS the frame arrived with?

:::solution
(a) `20,000,000 × 0.025 = 500,000` bits. They leave in 5 ms, and the shaper holds the queue for the other 20 ms.

(b) The policer. A shaper needs an output queue to hold the excess, so it runs outbound only.

(c) The shaper adds delay, because packets wait. The policer can re-mark, for example to a higher AF drop precedence.

(d) The customer shapes to 20 Mb/s on its own router. The provider's policer then finds nothing to drop, and TCP sees delay where it would have seen loss.

(e) Steps 1 to 5 and step 8: classification, marking, routing, and any policer or shaper. WRED and queuing, steps 6 and 7, act only during congestion.

(f) Routing, step 3, discards the Ethernet header and the CoS with it. Only the DSCP is left to match.
:::

## Verify the behavior, not just the configuration

Begin with the path and direction. PC-to-server requests and server-to-PC replies enter different interfaces. An input policy on a LAN interface sees traffic entering from that LAN, not download traffic leaving toward it.

On supporting IOS images, read `show class-map`, `show policy-map` and `show policy-map interface`. Identify the attached policy, class criteria, matched packet counters, actions and queue or policer drops. Compare counter changes across a known test interval. A cumulative nonzero counter might come from earlier traffic.

The lab's marking policy, attached input on R1's LAN interface, reads like this (shortened):

```output R1# show policy-map interface GigabitEthernet0/0
GigabitEthernet0/0
  Service-policy input: MARK-IN          ← direction matters
    Class-map: DEFAULT-IP (match-all)
      12 packets, 1200 bytes             ← matched traffic, not a latency measurement
      Match: dscp default (0)
      QoS Set
        dscp af21                        ← configured action; inspect packets to verify the mark
```

A matching counter supports classification; an observed egress IP header supports marking. Queue drop counters support congestion-related loss at that queue; policer drop counters identify a different action. No drops in a short quiet test prove little about the busy period that users reported.

When a policy has zero matches, check attachment, direction and real packet fields before changing its rate. When a shaper queues heavily, compare sustained demand with the configured rate. When voice remains poor, inspect downstream treatment and endpoint behavior as well as the local router.

The exam asks you to explain these tools rather than configure them, so the points below are the ones to be able to state without notes.

## Exam focus

- Classification identifies traffic. Marking records the result in CoS (3 bits, 802.1Q tag) or DSCP (6 bits, IP header).
- EF is 46. AFxy is `8x + 2y`, and a higher y is dropped first. CSn is `8n`.
- Trust markings only from devices you manage; the trust boundary is normally the access switch or the IP phone.
- Queuing acts only during congestion. CBWFQ guarantees each class a minimum bandwidth; LLQ adds a policed strict-priority queue for voice.
- Congestion management (queuing, scheduling) picks what is sent next; congestion avoidance (WRED) picks what is dropped as a queue grows.
- Tail drop causes TCP global synchronization; WRED drops selected packets early to avoid it. Below the minimum threshold nothing is dropped; above the maximum, all packets of that marking are.
- Policing drops or remarks excess traffic. Shaping queues it, which adds delay. Shaping is outbound only; policing works in either direction.
- CoS is lost at a routed hop; DSCP survives it.
- PQ starves lower queues, WFQ shares by flow, CBWFQ by configured class; LLQ adds a policed strict-priority queue to CBWFQ.
- Voice media EF, call signaling CS3 (older AF31), interactive video AF41.
- Voice guidelines: 150 ms one-way delay, 30 ms jitter, 1% loss.

The v1.1 objective asks you to explain these per-hop behaviors, not to configure them. QoS is not separately listed in the announced v2.0 blueprint.
