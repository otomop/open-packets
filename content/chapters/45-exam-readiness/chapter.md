---
id: exam-readiness
number: 45
title: Exam readiness
subtitle: Check your skills against the right blueprint, rehearse unfamiliar tasks, and prepare for the appointment.
part: capstone
domain: none
minutes: { lesson: 95, lab: 150 }
summary: Build an evidence-based revision plan, practice timed configuration and interpretation, and check the official exam and delivery requirements.
objectives:
  v1: []
  v2: []
prereqs: [capstone-branch-network, wireless-security-config, ansible-terraform, ai-in-network-operations]
sectionIds:
  Confirm the appointment requirements: what-you-are-walking-into
  Choose the correct blueprint: two-blueprints-one-exam-number
  Work through items deliberately: pacing-and-question-attack
  Measure readiness with evidence: rate-yourself-by-domain
  Review rules with their conditions: the-numbers-to-memorise
  Where Packet Tracer and real IOS disagree: packet-tracer-versus-real-ios
  Plan the final revision period: the-final-two-weeks
  Exam day and next steps: exam-day-and-after
  Numbers to know: numbers-to-know
sources:
  - { title: "Cisco: CCNA 200-301 exam", url: "https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html" }
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco: Stay on track before the CCNA refresh", url: "https://blogs.cisco.com/learning/stay-on-track-get-certified-before-the-ccna-refresh" }
  - { title: "Cisco: Performance-based exam items", url: "https://blogs.cisco.com/learning/new-performance-based-lab-exam-items-build-opportunities" }
  - { title: "Cisco: Exam and certification policies", url: "https://www.cisco.com/site/us/en/learn/training-certifications/exams/policies.html" }
  - { title: "Cisco: Recertification policy", url: "https://www.cisco.com/site/us/en/learn/training-certifications/certifications/recertification/index.html" }
  - { title: "Pearson VUE: Cisco OnVUE requirements", url: "https://www.pearsonvue.com/us/en/cisco/onvue.html" }
---
You have finished the lessons and the capstone. The exam will not ask whether you finished. It will show you a routing table, a topology or a broken configuration you have never seen, and it will expect a decision against the clock. Being ready means you can apply what you know when the addresses, outputs and requirements change.

This chapter turns the whole course into an exam-day plan. You will confirm the practical details of your appointment, pick the blueprint that applies on your exam date, learn how the real exam behaves and how to pace and read its questions, apply this course's readiness test, and lay out the final four weeks down to the last day. The checkpoint questions sample every part of the course; they are practice, not a prediction of your score.

## Confirm the appointment requirements

:::facts
- As checked on **6 December 2026**, Cisco lists CCNA **200-301 v1.1** at **120 minutes**, in English or Japanese, with a listed price of **US$300**. Confirm the amount, applicable taxes, eligibility and allotted time when booking.
- Cisco announces **v2.0 for 3 February 2027**; v1.1 remains the published track through **2 February 2027**.
- Cisco does not publish a fixed passing score. Course percentages and completion badges are not Cisco scores.
- Prepare to interpret, configure and troubleshoot according to your selected blueprint. Do not base pacing on a promised item count or a fixed number of labs.
:::

Use the [official exam page](https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html) to reach scheduling. Check the appointment's exam, date, time zone, language and delivery method. Resolve profile or identification discrepancies before exam day. Keep the confirmation and the instructions that apply to that appointment; rescheduling deadlines can differ by delivery method, so an old blanket “24-hour rule” is not a sufficient reference.

For a test center, Cisco's published policy calls for two forms of identification with signatures, including a government-issued photo ID. Read the appointment's country-specific admission instructions. Online delivery has its own ID and equipment rules, so read the set that matches your booking.

For OnVUE, run the [Cisco program's system test](https://www.pearsonvue.com/us/en/cisco/onvue.html) on the actual computer and connection you intend to use. Its current rules require an approved single-screen setup, camera, microphone and speakers, and prohibit VPNs and virtual machines. It provides a digital whiteboard; ordinary paper notes are not allowed. Follow the current program page for exceptions and accommodations. Passing the system test checks your equipment; you still close all other software before check-in.

Keep appointment logistics on a separate checklist from technical revision, and check it early: a subnetting exercise will not uncover an expired ID, a wrong time zone or an unsupported laptop.

## Choose the correct blueprint

An **exam blueprint** states the skill areas and their relative weights. The verbs matter: “describe” calls for an explanation, “interpret” for reading evidence, and “configure” or “troubleshoot” for practical work.

The two versions share the exam number but group the domains differently; the rows below are separate lists, not equivalents:

| v1.1 domain | Weight | v2.0 domain | Weight |
|---|---:|---|---:|
| Network Fundamentals | 20% | Network Infrastructure and Connectivity | 25% |
| Network Access | 20% | Switching and Network Access | 25% |
| IP Connectivity | 25% | IP Routing | 20% |
| IP Services | 10% | Network Services and Security | 20% |
| Security Fundamentals | 15% | AI, and Network Operations and Management | 10% |
| Automation and Programmability | 10% | — | — |

Read the actual [v1.1](https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf) or [v2.0](https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf) topic list. V2.0 adds or deepens OSPFv3, secure file transfer, DNS diagnosis, Ansible command execution and AI-assisted operations, and drops some older objectives, such as the v1.1 WLAN GUI configuration task. Revision priorities follow the list for your exam date.

The site's track selection and Blueprint map show the lessons and practice for each objective. One tagged question tests one aspect of an objective, so answer several, and do the lab, before you rate yourself on it.

```diagram
{"type":"sequence","title":"Fig 45.1 — From objective to evidence","actors":["Blueprint","Practice","Review"],"steps":[{"from":0,"to":1,"label":"Choose the verb and topic","note":"For example: configure an IPv4 ACL"},{"from":1,"to":2,"label":"Record a new attempt","note":"Configuration plus allowed and denied traffic tests","accent":true},{"from":2,"to":1,"label":"Change the scenario and repeat","note":"Different subnet, direction or service"}],"caption":"A repeatable result on a changed scenario is stronger evidence than recognizing an answer you have memorized."}
```

**Try it.** (a) Which v1.1 domain carries the most weight? Which two v2.0 domains do? (b) An objective begins "Configure and verify". Is rereading the lesson enough evidence for it? (c) Until which date is v1.1 the published track, and when does v2.0 begin? (d) Does Cisco publish a passing score or a fixed number of items? (e) You answered one tagged question on an objective and got it right. Is the objective covered?

:::solution
(a) In v1.1, IP Connectivity at 25%. In v2.0, Network Infrastructure and Connectivity, and Switching and Network Access, at 25% each.

(b) No. "Configure and verify" calls for a built configuration with its state inspected. Rereading suits a "describe" objective at most.

(c) v1.1 through 2 February 2027. v2.0 from 3 February 2027.

(d) Neither. Plan with the 120 minutes and the blueprint, and take no percentage as a promise.

(e) Not yet. One question tests one aspect. Answer several, and do the lab, before you rate yourself.
:::

## Work through items deliberately

Cisco publishes only a few facts about how the exam behaves, and you should plan with those alone. The appointment is 120 minutes. Cisco's exam tutorial shows the item formats: multiple choice with one answer or several, drag-and-drop, fill-in-the-blank, testlets (several questions about one scenario), simlets (questions you answer by running `show` commands on a simulated network) and simulations (configuration tasks). Cisco's introduction to performance-based items states that you cannot go back to an item once you move on. Cisco does not publish the number of items, the order of labs, the passing score or how partial credit works. Rules change, so read the current [exam page](https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html) and the exam tutorial in the week before your appointment.

You can rehearse most of these formats in this course. The Practice page has multiple-choice questions with one answer or several, and matching questions, which ask for the same pairing or ordering of items that a drag-and-drop item does. The Command drill has you type the command from memory, and the labs and the capstone are the practice for simlets and simulations.

Because you cannot go back, decide before you advance. An unanswered item cannot score, so answer every one. If you are still unsure after eliminating what you can, pick the best-supported answer and move on; time spent on one item comes out of the rest.

For a configuration task, read the requirements, topology and restrictions before changing anything. Check which device you are on and which mode, look at the existing state, make the change, then verify that it does what was asked: IOS accepts plenty of commands that produce the wrong behavior. Save the configuration when the task says to.

```ios R1
R1# show ip interface brief
R1# show ip route
```

Start with the commands that show the state the task is about: these two for a routing task, `show vlan brief` and `show interfaces trunk` for a VLAN task. In this abbreviated routing table, read the destination and prefix length of each entry before you compare anything else:

```output R1 routing entries
S* 0.0.0.0/0 [1/0] via 203.0.113.1
O  10.1.0.0/16 [110/20] via 10.9.9.1
S  10.1.3.0/24 [1/0] via 10.9.9.2
>> O  10.1.3.64/26 [110/30] via 10.9.9.3  ← destination 10.1.3.77 matches this most-specific prefix
C  10.9.9.0/24 is directly connected, GigabitEthernet0/0/0
```

For ordinary destination-based forwarding, `/26` wins over `/24`, `/16` and the default for `10.1.3.77`. Administrative distance helps choose route sources for the same prefix; it does not let a less-specific static route override that installed `/26`. A forwarding decision also does not prove the remote host has a return path.

### Reading a question

A question you knew but misread costs as much as one you did not know. Read every multiple-choice item in the same four moves:

1. **Find the requirement.** Read the final sentence first: is it asking for a next hop, a command, a cause or a result?
2. **Mark the constraint words.** *First*, *best*, *most specific*, *least*, *not*, and *choose two* change which true statement is the answer. Scope words such as *on R2* or *inbound* do the same.
3. **Read the exhibit for the facts that requirement needs**, not for everything in it.
4. **Eliminate.** Strike options that are false, then options that are true but answer a different question, then options that break a constraint. For *choose two*, each answer must be right on its own.

**Worked example 1.** *A PC shows `169.254.10.20` and reaches nothing. What should you check first?* Options: the DNS server address, the default gateway address, whether the PC's DHCP requests reach a server, the ACL on the remote web server. The constraint is *first*. A `169.254` address means no lease arrived, so the PC has no DHCP-supplied DNS server or gateway to check yet, and its traffic never reaches the remote ACL. The answer is the DHCP path: access VLAN, trunk, pool or relay.

**Worked example 2.** *Using the routing table above, which two statements are true? (Choose two.)* A: a packet to `10.1.3.77` goes to `10.9.9.3`. B: a packet to `10.1.3.77` goes to `10.9.9.2` because a static route's AD of 1 beats OSPF's 110. C: a packet to `10.1.4.9` goes to `10.9.9.1`. D: a packet to `10.1.4.9` uses the default route. The requirement is two forwarding results. A is the longest match, as shown. B uses AD across different prefixes, which the lookup never does. `10.1.4.9` is outside `10.1.3.0/24` and `10.1.3.64/26` but inside `10.1.0.0/16`, so C is true and D is false, because a default is used only when nothing more specific matches. The answer is A and C.

**Try it.** *Which command best verifies that the trunk between SW1 and SW2 is carrying VLAN 20 right now?* The options are `show vlan brief`, `show interfaces trunk`, `show ip interface brief` and `show running-config`.

:::solution
The requirement is operational proof; the constraint is *best*. `show vlan brief` lists access ports per VLAN, not trunks. `show ip interface brief` shows Layer 3 interface state. `show running-config` shows the configured allowed list, not whether VLAN 20 is active and forwarding. `show interfaces trunk` lists, per trunk, the VLANs allowed, those allowed and active, and those in spanning tree forwarding state, so it is the answer.
:::

:::trap A correct answer for the wrong reason
If you chose the `/26` because “OSPF beats static,” record a learning gap even though you selected the right next hop. A different prefix arrangement will expose that misunderstanding. During practice, explain why the closest competing choice fails.
:::

### Pacing

The Practice page's **Exam simulation** gives 60 questions in 120 minutes: 2 minutes per question. Turn that into checkpoints rather than watching every second: question 15 answered by minute 30, question 30 by minute 60, question 45 by minute 90. More than five minutes behind at a checkpoint means stalled questions are eating your time.

Use a stall rule: when a question has had about 2 minutes and you are not converging, eliminate what you can, choose the best remaining option and move on. The simulation lets you click back to earlier questions; do not. Answer in order, as the real exam requires.

On the real exam Cisco does not publish the item count, so pace with **remaining time divided by remaining items** whenever the screen shows both. For example, 60 minutes for 40 items averages 90 seconds each. That is a check, not a per-item budget: a one-fact question takes seconds and a lab several minutes.

**Try it.** (a) In an Exam simulation you finish question 20 at minute 48. Are you ahead or behind, and by how much? (b) On the real exam the screen shows 50 minutes and 30 items left. What is the average per item? (c) A question has had 2 minutes, and you are still torn between two options. What does the stall rule tell you to do? (d) May you leave an item blank and come back to it? (e) Use the routing table in the previous section. Which entry forwards a packet to `10.1.3.130`? To `10.1.200.1`? To `8.8.8.8`?

:::solution
(a) Behind by 8 minutes. At 2 minutes a question, question 20 is due at minute 40. That is more than the five-minute margin, so shorten your stalls.

(b) 100 seconds: `50 × 60 ÷ 30`.

(c) Eliminate what you can, choose the better-supported option and move on.

(d) No. You cannot go back, and an unanswered item cannot score. Answer every item before you advance.

(e) `10.1.3.130` uses the static `/24` through `10.9.9.2`: the `/26` covers only `.64` to `.127`. `10.1.200.1` uses the OSPF `/16` through `10.9.9.1`. `8.8.8.8` matches only the default route, through `203.0.113.1`.
:::

## Measure readiness with evidence

Cisco does not publish its passing score, so no percentage can promise a pass. The 85% bar below is this course's own standard, not a Cisco figure. You are ready to book or keep the appointment when all three of these hold:

| Test | Pass condition | Where to check |
|---|---|---|
| Two exam simulations | 85% or better on **two consecutive** Exam simulations (60 questions, 120 minutes, weighted by domain), made of questions you had not seen before | Practice page, Previous sessions |
| No weak objective | Every objective on your track attempted, and none showing an amber or red accuracy bar (below 80%) | Blueprint map |
| Capstone rebuilt | The chapter 44 branch rebuilt from its specification without the lab instructions, every acceptance test passing | Your own project and record |

*Consecutive* matters: one 85% followed by a 72% is not a pass, because a single good result can be luck with the questions drawn. *Not seen before* matters too: the Practice page serves unseen and missed questions first, but if you recognize many questions in a simulation, its score measures memory and overstates your readiness. A simulation is also harder than a Quick 10. It takes about one question in five from the bank's hardest level, for as long as each domain has hard questions you have not seen. A Quick 10 takes questions as they come, and about one in eleven is that hard. When a simulation has to reuse questions, its results screen says how many. The capstone test covers what multiple-choice questions cannot: that you can configure and verify under your own direction.

If a simulation falls short, its results screen lists the chapters to revisit; work through them, then sit the next simulation on a different day.

Between simulations, keep a small **evidence ledger** per objective: task, date, result, help used and next action. “Read Chapter 21” describes activity; “built an OSPF adjacency, found a passive-link fault, then verified the remote prefix” describes demonstrated work. Mark a **failed** check (attempted, did not pass) apart from an **unperformed** one (not tried yet): the first needs revision, the second an attempt.

| Level | Evidence for the objective's stated verb |
|---|---|
| 0 | Cannot explain or attempt it yet |
| 1 | Can complete it with notes, worked examples or hints |
| 2 | Can complete a familiar variation independently and explain the result |
| 3 | Can handle a changed scenario, verify it and explain plausible wrong alternatives |

Match the evidence to the verb: a "describe" objective needs an explanation, a "configure" objective a built configuration with its state inspected, a "troubleshoot" objective a symptom traced through evidence to its cause.

A weighted summary, `sum(domain weight × level / 3)`, gives one planning number: v2.0 levels `2, 2, 3, 2, 1` give `(25×2 + 25×2 + 20×3 + 20×2 + 10×1)/3 = 70%`. It is **not a probability of passing**, and a good average can hide one skill you have never practiced. To decide what to study first, rank by `domain weight × (3 − level)`: a 25% domain at level 1 scores 50, a 10% domain at level 2 scores 10, so the first deserves about five times the attention.

Keep first attempts separate from repeats. A high score straight after reading the explanation measures short-term memory; wait a day or more, then try a changed example.

**Try it.** (a) Four simulations in a row score 88%, 72%, 86% and 90%. After which one is the first condition met? (b) A v1.1 candidate rates the six domains, in the order of the blueprint table, at levels 3, 2, 2, 1, 2 and 1. Work out the weighted summary. (c) Is that number the chance of passing? (d) Which level is each: "built OSPF with the lab open beside me" and "solved a changed scenario, verified it and explained why the other answers were wrong"? (e) You score 95% on a set straight after reading its explanations. What has that measured?

:::solution
(a) After the fourth. 86% and 90% are the first two consecutive results of 85% or better. The 88% was followed by 72%, so it does not count.

(b) `(20×3 + 20×2 + 25×2 + 10×1 + 15×2 + 10×1) ÷ 3 = 200 ÷ 3`, about 67%.

(c) No. It is a planning number, and it can hide a skill you have never practiced. To choose what to study first, rank by weight × (3 − level): IP Connectivity scores 25, and Network Access, IP Services and Automation score 20 each.

(d) Level 1, because the notes were open. Level 3.

(e) Short-term memory. Wait a day or more and try a changed example.
:::

## Review rules with their conditions

Three of the site's pages are built for this stage. **Key facts** collects every lesson's fact box on one printable page for your track; print it and annotate it with your own errors. **Glossary** defines the course's terms, for the moment a question's wording stops you. **Mistakes** on the Practice page serves only the questions you last got wrong, until you answer each correctly. Keep the condition next to every number you note: “OSPF broadcast default hello/dead 10/40 seconds” is useful; “OSPF is 10/40” hides other network types and configurable intervals. When a short fact needs explanation, the earlier chapter is the authority.

The mixed checkpoint draws on the whole course, including skills the IPv4 capstone did not use. Each review area below links to the chapter that teaches it. If you guessed an answer, go back to that lesson or lab before you count it.

| Review area | Useful self-check | Course reference |
|---|---|---|
| Physical links and clients | Separate duplex/counter evidence from address or gateway faults | [Cabling and interfaces](#/chapter/cabling-and-interfaces), [Client troubleshooting](#/chapter/client-os-troubleshooting) |
| IPv4 and IPv6 | Derive a range, choose a route, distinguish prefix from interface identifier | [Subnetting](#/chapter/subnetting-vlsm), [IPv6](#/chapter/ipv6-addressing) |
| Switching | Trace VLAN tags and calculate a root path using the stated costs | [Trunks](#/chapter/trunks-dtp), [Spanning tree](#/chapter/spanning-tree) |
| Routing | Explain neighbor state separately from route installation and return reachability | [OSPFv2](#/chapter/ospfv2), [OSPFv3](#/chapter/ospfv3), [FHRP](#/chapter/fhrp-hsrp-vrrp) |
| Services | Distinguish lease, name resolution, time synchronization and translation evidence | [DHCP](#/chapter/dhcp), [DNS](#/chapter/dns), [NAT/PAT](#/chapter/nat-pat) |
| Security | Evaluate both directions of a flow; distinguish authentication from authorization | [ACLs](#/chapter/acls), [AAA](#/chapter/aaa-tacacs-radius), [VPNs](#/chapter/vpns-ipsec) |
| Access and file protection | Check port-security state, snooping/ARP bindings and the identity of a file-transfer peer | [Layer 2 security](#/chapter/layer2-security), [File management](#/chapter/file-management) |
| Wireless | Separate radio selection, security negotiation and IP configuration | [Wireless principles](#/chapter/wireless-principles), [WLAN security](#/chapter/wireless-security-config) |
| Virtualization and management | Identify the kernel boundary, route context, plane and API participants | [Virtualization](#/chapter/virtualization), [Network management](#/chapter/network-management-and-sdn) |
| Automation | Interpret structured data, target a command safely and evaluate generated advice | [REST/JSON](#/chapter/rest-apis-json), [Ansible](#/chapter/ansible-terraform), [AI](#/chapter/ai-in-network-operations) |

For each missed rule, create one changed example. After misreading an ACL wildcard, calculate a different block and test its first and last matching addresses. After confusing a NAT selector with a filter, trace a packet that does not match the selector. Spend the final review on the values and mechanisms the published objectives use, not on obscure defaults, and read output whose spacing, counters and interface names differ from the examples you studied.

## Where Packet Tracer and real IOS disagree

:::facts
- A **duplex mismatch** leaves a real link up/up and slow: late collisions on the half-duplex end, CRC errors and runts on the full-duplex end. Packet Tracer takes the link down.
- A port on **auto** facing a hard-set 100 Mb/s full-duplex port falls back to **half duplex**. Packet Tracer shows full.
- When the far end of a direct Ethernet link is shut down, the near end is **down/down**. Packet Tracer shows up/down.
- A mismatched **TACACS+ key** is ERROR, not FAIL, so a method list ending in `local` still accepts local accounts. Packet Tracer refuses them.
- **Dynamic ARP inspection** drops ARP on untrusted ports unless a DHCP snooping binding or an ARP ACL matches. Packet Tracer drops nothing.
- IOS adds the **default domain** to a name that has no dot before it queries DNS. Packet Tracer does not.
- A real host answers from its **DNS cache** until the entry expires or you run `ipconfig /flushdns`. A Packet Tracer PC keeps no cache.
:::

The exam is written for real Cisco IOS, and you practiced in a simulator. Packet Tracer copies most of IOS faithfully, but the lab runs behind this course met a small number of places where it gives a different result, and a longer list of features it leaves out. Review both lists before the exam, because in these places your hands have practiced something the exam does not expect.

The first table matters most. In each row, the left-hand result is what the lab devices did in Packet Tracer 9.0.1, and the right-hand result is what the lesson teaches for real equipment and what an exam answer should say.

| Situation | What Packet Tracer did | Real IOS, and the answer to give | Ch. |
|---|---|---|---|
| One end of a link is hard-set to full duplex and the other to half | Took the link down | The link stays up/up and performs badly: late collisions on the half-duplex end, CRC errors and runts on the full-duplex end | [31](#/chapter/troubleshooting-toolkit) |
| A port on auto faces a port hard-set to 100 Mb/s full duplex | Showed full duplex on the auto port | The auto port senses the speed, receives no duplex information and falls back to half duplex, which creates the mismatch above | [31](#/chapter/troubleshooting-toolkit) |
| The far end of a router-to-router Ethernet link is shut down | The near end showed `up` / `down` | The near end loses the signal and shows `down` / `down` | [31](#/chapter/troubleshooting-toolkit) |
| The TACACS+ key on the router differs from the server's | Refused every login, local accounts included | The method returns ERROR, so a list that ends in `local` still accepts local accounts | [33](#/chapter/aaa-tacacs-radius) |
| Dynamic ARP inspection is enabled on a VLAN | Accepted the commands, dropped nothing, and left every counter at 0 | ARP arriving on an untrusted port is dropped unless it matches a DHCP snooping binding or an ARP ACL | [16](#/chapter/layer2-security) |
| A router looks up a name with no dot, such as `ping app`, with `ip domain name` set | Sent the name as typed, and the lookup failed | IOS adds the default domain first and looks up `app.lab.example` | [25](#/chapter/dns) |
| A DNS record is changed and a PC asks for the name again | Returned the new address at once; the PC keeps no cache | A real host answers from its resolver cache until the entry expires or you run `ipconfig /flushdns` | [25](#/chapter/dns), [30](#/chapter/client-os-troubleshooting) |

The second table lists what the lab devices refused. A refusal in Packet Tracer does not mean a command is wrong on real IOS, and the exam can still show or ask about every item here. Each lab tells you what to type in its place; learn the real form from the lesson.

| Area | Not available on the Packet Tracer lab devices | Ch. |
|---|---|---|
| Spanning tree protection | `spanning-tree guard loop`, `errdisable recovery cause` and `show errdisable recovery` | [15](#/chapter/stp-protection) |
| Layer 2 security | `arp access-list`, IPv6 RA guard policies, and storm control for anything except broadcast or with a falling threshold | [16](#/chapter/layer2-security) |
| Static routing | An administrative distance after an exit interface and next hop together; `ping` with `source` on one line (the extended `ping` dialog works) | [18](#/chapter/static-routing-ipv4) |
| First-hop redundancy | `track` objects, and a decrement value on `standby track` (it is always 10) | [23](#/chapter/fhrp-hsrp-vrrp) |
| DHCP | `lease` in a pool, and `show ip dhcp server statistics` | [24](#/chapter/dhcp) |
| Syslog and SNMP | Any `logging trap` level except `debugging`, a level on `logging buffered`, and every `snmp-server` command except `community` | [27](#/chapter/ntp-syslog-snmp) |
| QoS | `police`, policies nested inside policies, and the short forms `match dscp` and `set dscp` (type `match ip dscp` and `set ip dscp`) | [28](#/chapter/qos) |
| File management | SCP and SFTP, `verify /md5`, `configure replace`, and a one-line copy to a named file in flash | [29](#/chapter/file-management) |
| AAA | `tacacs server` and `aaa group server`, command authorization and command accounting, `show aaa servers` and `show tacacs` | [33](#/chapter/aaa-tacacs-radius) |
| ACLs | `ip access-list resequence` | [34](#/chapter/acls) |
| VPNs | The IKEv2 commands, and `clear crypto sa` | [35](#/chapter/vpns-ipsec) |
| Reading a configuration | `show running-config interface`, filters such as `\| include` on `show startup-config`, and `terminal length 0` | [08](#/chapter/ios-essentials) |

For each row of the first table, say the real-IOS result aloud without looking. For each row of the second, write the real command from memory, then check it against the lesson. These lists come from the labs that were run for this course on Packet Tracer 9.0.1; another version or device model may accept more or less, and the `?` key always shows what your own device offers.

**Try it.** Give the real-IOS answer, the one the exam expects. (a) One end of a link is hard-set to full duplex and the other to half. What state is the link in, and which errors appear at each end? (b) A port on auto faces a port hard-set to 100 Mb/s full duplex. Which duplex does the auto port use? (c) The far end of a direct router-to-router Ethernet link is shut down. What does the near end show? (d) The TACACS+ key on a router is wrong, and the method list ends in `local`. Can a local account log in? (e) Packet Tracer refused `spanning-tree guard loop` in your lab. Is the command wrong?

:::solution
(a) Up/up and slow. Late collisions on the half-duplex end, CRC errors and runts on the full-duplex end.

(b) Half duplex. It senses the speed, receives no duplex information and falls back to half, which creates the mismatch in (a).

(c) `down` / `down`. It loses the signal.

(d) Yes. A key mismatch returns ERROR, not FAIL, so IOS moves on to `local`.

(e) No. A refusal in Packet Tracer says only that the simulator lacks the command. The exam can still show it or ask about it.
:::

## Plan the final revision period

Plan backwards from the appointment. Four weeks gives time to find weak domains, rebuild them and prove the readiness test twice; the last week is for confirming, not learning.

| Week before the appointment | Main work | Done when |
|---|---|---|
| 4 | Sit a first Exam simulation cold. Check the Blueprint map and fill the evidence ledger. | You have a list of weak objectives, ranked by weight × (3 − level) |
| 3 | Rebuild the two or three highest-ranked domains: reread the lesson, redo its lab with changed values, then a Focused 20 on each objective | Each rebuilt objective shows a green bar on the Blueprint map |
| 2 | Rebuild the chapter 44 capstone from its specification without the lab; do the lab below; sit a second simulation | Capstone acceptance tests pass; the simulation is 85% or better |
| 1 | The day-by-day plan below | The readiness test passes, or you have moved the appointment |

If whole configuration objectives are still unpracticed two weeks out, move the appointment rather than repeating the same question bank. Check the rescheduling deadline in your appointment confirmation first.

The final week, day by day:

| Day | Work | Stop when |
|---|---|---|
| 7 | Exam simulation under real conditions: one sitting, no notes, questions answered in order | Score and per-domain result recorded |
| 6 | Mistakes mode until it is empty; reread the lesson behind each repeated miss | Every miss explained in one sentence |
| 5 | Labs for the weakest objective; one fault-finding ticket | One changed scenario solved without help |
| 4 | The last full Exam simulation. With day 7, this is your consecutive pair | Two consecutive results of 85% or better, or a decision to reschedule |
| 3 | Key facts page and the Numbers to know below; a 20-minute subnetting drill | No new topics from here on |
| 2 | Light review of your own error notes; run the OnVUE system test or plan the route to the test center; check ID names against the booking | Logistics checklist complete |
| 1 | Brief retrieval only, then stop by early evening; prepare ID and confirmation | Rest |

Day 4 is the last simulation on purpose. A poor result two days before the exam leaves time only for worry; a poor result on day 4 still leaves time to reschedule.

Stop and analyze a mistake the second time you make it: one failure you can explain, followed by a changed example you get right, teaches more than twenty near-identical questions.

The lab below is a small independent build with a checklist and a separate reference solution. Attempt the specification before you open the solution and record how long it took. Wireless, IPv6 and automation are not in its topology, so they need their own evidence.

**Try it.** (a) Four weeks before the appointment, what do you sit first, and what should you have when the week ends? (b) Which two simulations form the consecutive pair, and which score must both reach? (c) Why is day 4 the last full simulation, and not day 2? (d) Two weeks out, whole configuration objectives are still unpracticed. What do you do, and what do you check first? (e) You make the same mistake a second time. What do you do? (f) What do you do on the day before the exam? (g) The lab below passes its checklist. Which three areas still need their own evidence?

:::solution
(a) A first Exam simulation, cold. By the end of the week you have a list of weak objectives, ranked by weight × (3 − level).

(b) The simulations on day 7 and day 4. Both must reach 85% or better.

(c) A poor result two days before the exam leaves time only for worry. A poor result on day 4 still leaves time to reschedule.

(d) Move the appointment; do not keep repeating the same question bank. Check the rescheduling deadline in your appointment confirmation first.

(e) Stop and analyze it. Explain the failure, then solve a changed example correctly.

(f) Brief retrieval only, and stop by early evening. Prepare your ID and the confirmation, then rest.

(g) Wireless, IPv6 and automation, which are not in its topology.
:::

## Exam day and next steps

Review your appointment instructions before leaving or beginning check-in. At a test center, check-in includes the ID check and storing your personal belongings, so arrive as early as your confirmation asks. For online delivery, Pearson currently asks candidates to start check-in 30 minutes early. Follow the proctor's rules, and check the appointment instructions before you plan on any break. If the exam computer or connection misbehaves, report it through the help channel straight away instead of spending exam time on it.

Cisco provides a score report showing your performance by domain. Use it to plan revision; it does not reveal a passing score. If unsuccessful, identify the weakest objectives and repeat relevant work with new evidence. Cisco's current policy requires five calendar days of waiting, counted from the day after a failed associate attempt; a passed exam with the same number has a 180-day minimum retake interval.

CCNA is valid for three years. To recertify, do one of two things before it expires: pass the current CCNA exam or any higher-level Cisco certification exam, or earn 30 Continuing Education credits from approved training. Cisco does not grant extensions. The exams and activities that count are listed in the [current recertification policy](https://www.cisco.com/site/us/en/learn/training-certifications/certifications/recertification/index.html); check it before you book, then confirm the new expiry date in your Cisco account afterwards.

Cisco's confidentiality rules forbid sharing actual exam content. The course's questions are original teaching exercises, not recalled exam items.

## Numbers to know

Each value states its condition; the chapter column leads back to the lesson that teaches it.

**Ports and protocol numbers**

| Service | Transport and number | Ch |
|---|---|---|
| FTP control / active data | TCP 21 / TCP 20 | 06, 29 |
| SSH, SCP, SFTP / Telnet | TCP 22 / TCP 23 | 06, 08, 29 |
| SMTP | TCP 25 | 06 |
| TACACS+ | TCP 49 | 06, 33 |
| DNS | UDP and TCP 53 | 06, 25 |
| DHCPv4 server / client | UDP 67 / UDP 68 | 06, 24 |
| TFTP | UDP 69 | 06, 29 |
| HTTP / HTTPS | TCP 80 / TCP 443 | 06 |
| NTP | UDP 123 | 06, 27 |
| SNMP agent / notifications | UDP 161 / UDP 162 | 06, 27 |
| Syslog | UDP 514 | 06, 27 |
| RADIUS auth / accounting (legacy) | UDP 1812 / 1813 (1645 / 1646) | 33 |
| HSRP | UDP 1985 | 23 |
| OSPFv2 / OSPFv3 | IP protocol 89 / Next Header 89 | 21, 22 |
| VRRP | IP protocol 112 | 23 |
| ESP / AH / GRE | IP protocol 50 / 51 / 47 | 35 |
| Port ranges | well-known 0–1023, registered 1024–49151, dynamic 49152–65535 | 06 |

**IPv4 ranges**

| Range | Meaning | Ch |
|---|---|---|
| 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 | RFC 1918 private | 05, 26 |
| 127.0.0.0/8 | Loopback | 05 |
| 169.254.0.0/16 | Link-local; no DHCP lease (APIPA) | 05, 24, 30 |
| 100.64.0.0/10 | Shared space for provider NAT | 05 |
| 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 | Documentation | 05 |
| 224.0.0.0/4 | Multicast | 05 |
| /31, /32 | Point-to-point pair; one host | 04 |

**IPv6**

| Prefix or address | Meaning | Ch |
|---|---|---|
| 2000::/3 | Global unicast | 19 |
| 2001:db8::/32 | Documentation | 19 |
| fc00::/7 (in use: fd00::/8) | Unique local | 19 |
| fe80::/10 | Link-local | 19 |
| ff00::/8 | Multicast | 19 |
| ::1/128, ::/128 | Loopback, unspecified | 19 |
| ::/0, /128, /64 | Default route, host route, SLAAC LAN | 19, 20 |
| ff02::1, ff02::2 | All nodes, all routers | 19 |
| ff02::1:ff00:0/104 | Solicited-node, plus the last 24 bits | 19 |
| ff02::5, ff02::6 | OSPFv3 routers, DR/BDR | 22 |
| RS 133, RA 134, NS 135, NA 136 | ICMPv6 types | 19 |

**Administrative distance (Ch 17, 18, 24)**

| Connected | Static | eBGP | EIGRP | OSPF | RIP | External EIGRP | iBGP | DHCP default | Never installed |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 1 | 20 | 90 | 110 | 120 | 170 | 200 | 254 | 255 |

**Spanning tree (Ch 14, 15)**

| Item | Value |
|---|---|
| Priority | Default 32768, range 0–61440 in steps of 4096, plus VLAN ID |
| Short cost | 10 Mbps 100, 100 Mbps 19, 1 Gbps 4, 10 Gbps 2 |
| Long cost | 2,000,000 / 200,000 / 20,000 / 2,000 |
| Timers | Hello 2, max age 20, forward delay 15 seconds |
| 802.1D states | Blocking, listening, learning, forwarding (plus disabled) |
| RSTP states | Discarding, learning, forwarding |
| Roles | Root, designated (forwarding); alternate, backup (discarding) |
| Errdisable recovery | Interval 300 seconds (30–86400); every cause off by default |

**VLANs, trunks and EtherChannel**

| Item | Value | Ch |
|---|---|---|
| Normal / extended range | 1–1005 / 1006–4094; 0 and 4095 reserved | 09, 10 |
| Default VLANs | 1 and 1002–1005, cannot be deleted | 09 |
| 802.1Q | 4-byte tag, 12-bit VID, native VLAN 1 untagged | 10 |
| DTP default (2960) | dynamic auto | 10 |
| LACP / PAgP | active–passive / desirable–auto; `on` is static | 13 |
| Bundle | At most 8 active members | 13 |
| CDP / LLDP | On, 60/180 s / off, 30/120 s | 12 |

**OSPF (Ch 21, 22)**

| Item | Value |
|---|---|
| Hello / dead | 10 / 40 seconds on broadcast and point-to-point |
| Multicast | 224.0.0.5 all routers, 224.0.0.6 DR/BDR |
| Interface priority | 1; 0 never DR/BDR; highest wins |
| Reference bandwidth | 100 Mbps; cost = reference ÷ interface bandwidth, minimum 1 |
| Router ID | `router-id`, then highest loopback, then highest other interface |

**First-hop redundancy (Ch 23)**

| | HSRP | VRRP |
|---|---|---|
| Priority | 100 | 100 (owner 255) |
| Timers | Hello 3 s, hold 10 s | Advertisement 1 s |
| Preemption | Off | On |
| Multicast | 224.0.0.2 (v1), 224.0.0.102 (v2) | 224.0.0.18 |
| Virtual MAC | 0000.0c07.acXX (v1), 0000.0c9f.fXXX (v2) | 0000.5e00.01XX |
| Groups | 0–255 (v1), 0–4095 (v2) | |
| Tracking decrement | 10 by default | |

**Services**

| Item | Value | Ch |
|---|---|---|
| DHCP renew / rebind | T1 50%, T2 87.5% of lease; IOS lease 1 day | 24 |
| NAT terms | Inside local, inside global (translated host), outside local, outside global | 26 |
| NTP stratum | `ntp master` default 8; client = server + 1; 16 unsynchronized | 27 |
| SNMP | v1/v2c communities; v3 noAuthNoPriv, authNoPriv, authPriv | 27 |

**Syslog severity (Ch 27, 31)**

| 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| emergencies | alerts | critical | errors | warnings | notifications | informational | debugging |

**Security**

| Item | Value | Ch |
|---|---|---|
| Port security | Off; when on: maximum 1, violation shutdown, aging 0, sticky off | 16 |
| DAI untrusted rate | 15 ARP packets/s; DHCP snooping unlimited until set | 16 |
| Snooping and DAI trust | All ports untrusted by default | 16 |
| Standard / extended ACL numbers | 1–99, 1300–1999 / 100–199, 2000–2699 | 34 |
| IKE / NAT-T | UDP 500 / UDP 4500 | 35 |

**Wireless (Ch 36, 37, 38)**

| Item | Value |
|---|---|
| 2.4 GHz only | 802.11b, 802.11g |
| 5 GHz only | 802.11a, 802.11ac (Wi-Fi 5) |
| Both | 802.11n (Wi-Fi 4), 802.11ax (Wi-Fi 6; 6 GHz as 6E) |
| Non-overlapping 2.4 GHz | Channels 1, 6, 11 |
| CAPWAP | UDP 5246 control (DTLS), UDP 5247 data |
| Ciphers | WEP RC4, WPA TKIP, WPA2 AES-CCMP, WPA3 SAE with PMF |
| PSK length | ASCII 8–63 characters, or 64 hex digits |

**PoE and cabling (Ch 02, 03, 09)**

| Item | Value |
|---|---|
| 802.3af / 802.3at | 15.4 W / 30 W at the port (12.95 W / 25.5 W at the device) |
| 802.3bt Type 3 / Type 4 | 60 W / 90 W at the port |
| Twisted pair | 100 m; 10GBASE-T needs Cat6A (Cat6 about 55 m) |
| Pairs | 100BASE-TX 2, 1000BASE-T 4 |
| Fiber | 1000BASE-SX MMF up to 550 m; LX/LH and 10GBASE-LR SMF 10 km |

**Management and automation (Ch 08, 29, 40, 41)**

| Item | Value |
|---|---|
| SSH / Telnet | TCP 22 / TCP 23 |
| NETCONF | XML over SSH, TCP 830 |
| RESTCONF | HTTPS (TCP 443), JSON or XML |
| VXLAN | UDP 4789, 24-bit VNI, 50 bytes overhead |
| HTTP status | 2xx success, 4xx client error, 5xx server error |
| Specific codes | 202 accepted, 401 authentication, 403 authorization, 404 not found |

## Exam focus

- Choose the blueprint for the actual appointment date and use its objective verbs.
- Demonstrate the requested skill with fresh evidence; reading completion and repeated-question scores have limits.
- Read the whole task, inspect the existing state, make the required change and verify it.
- Pace from the current instructions and remaining work, not a promised lab order or question count; in the simulation, about 2 minutes per question.
- Read the requirement first, mark the constraint words, then eliminate.
- Book or keep the appointment when the course's readiness test passes: two consecutive simulations at 85% or better, no weak objective, and the capstone rebuilt alone.
- Review the reasoning behind correct guesses as well as wrong answers.
- Use official appointment and policy pages for logistics; the networking facts in this chapter's mixed practice link back to their teaching chapters.
