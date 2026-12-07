---
id: spanning-tree
number: 14
title: Spanning tree
subtitle: Build a redundant LAN and predict its root, forwarding paths, and standby ports.
part: switching
domain: switching
minutes: { lesson: 135, lab: 60 }
summary: Learn how Rapid PVST+ prevents Ethernet loops, compare bridge IDs and path costs, select port roles, and verify a deliberate primary and secondary root design.
objectives:
  v1: ["2.5", "2.5.a", "2.5.b"]
  v2: ["2.5", "2.5.a", "2.5.b"]
prereqs: [ethernet-switching, vlans-and-access-ports, trunks-dtp]
sectionIds:
  Why redundant Ethernet needs spanning tree: why-redundancy-needs-a-referee
  Port roles and path selection: port-roles-root-designated-alternate-backup
  Configure the root and path preferences: configuring-rapid-pvst
sources:
  - { title: "Cisco: Catalyst 9400 documented short path-cost table", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9400/software/release/16-11/configuration_guide/lyr2/b_1611_lyr2_9400_cg/configuring_spanning___tree_protocol.html" }
  - { title: "Cisco: Understand Rapid Spanning Tree Protocol", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24062-146.html" }
  - { title: "Cisco: Catalyst 2960 STP configuration and defaults", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_1_se/configuration/guide/scg2960/swstp.html" }
  - { title: "Cisco: Catalyst 9300 spanning-tree configuration", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/lyr2/b_1712_lyr2_9300_cg/configuring_spanning_tree_protocol.html" }
  - { title: "Cisco: Catalyst 2960 spanning-tree command reference", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_2_se/command/reference/cr2960/cli3.html" }
  - { title: "Cisco: Root guard and the limits of priority zero", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10588-74.html" }
---

Chapter 13 bundled parallel links so that they act as one. Networks also need redundant paths between different switches: an access switch with uplinks to two distribution switches, or three switches cabled in a triangle. That redundancy is a loop, and Ethernet has no defense against one. A single broadcast circulates until the links are saturated, and the VLAN is unusable within seconds. Spanning tree lets you keep the spare cables plugged in by blocking just enough ports to leave one loop-free path.

This chapter uses the switching logic from chapter 7 and the trunks from chapter 10. You will work out, from bridge IDs and port costs alone, which switch becomes the root, which ports forward and which port blocks, and then check your answer against `show spanning-tree`. By the end you can predict the tree for a small topology, place the root where you want it, and read the roles and states that Rapid PVST+ displays.

## Why redundant Ethernet needs spanning tree

You already know that a switch learns a frame's source MAC address and forwards according to its destination MAC address within a VLAN. Now connect three switches in a triangle. A broadcast entering one switch can leave through both interswitch links, return through the third switch, and be flooded again. Ethernet has no hop limit to expire that circulating frame. The TTL inside an IPv4 packet does not help because ordinary Layer 2 switching does not decrement it.

Follow one frame through the chapter's triangle (Figure 14.1 below and the lab): SW1 connects to SW2 over Fa0/24 and to SW3 over Gi0/1, and SW2 connects to SW3. Suppose no port blocks, and PC-A on SW1 sends one ARP request, a broadcast.

1. SW1 floods the broadcast out every port in VLAN 10 except the one it arrived on: one copy goes to SW2 over Fa0/24, another to SW3 over Gi0/1.
2. SW2 floods its copy to PC-B and to SW3. SW3 floods its copy to SW2. Each switch has now received the frame twice, from two directions.
3. SW3 floods the copy it got from SW2 back to SW1, and SW2 floods the copy it got from SW3 back to SW1. SW1 floods both again, and the cycle repeats in both directions around the triangle, without end.

Every new broadcast from any host joins the circulating copies until the links and switch CPUs are saturated. This is a **broadcast storm**, the first of three symptoms. PC-B receives the same ARP request many times, which is **duplicate frame delivery**. And SW1 sees PC-A's source MAC arrive on Fa0/5, then on Fa0/24, then on Gi0/1, rewriting its MAC table entry each time; that is **MAC address table instability**: the switch keeps updating an otherwise valid source entry because copies arrive through different paths, so unicast frames for PC-A are sent the wrong way. Unknown unicasts circulate too, because each switch floods them exactly like broadcasts. A loop does not need a large original traffic load to become disruptive, and a switch does not correct it merely by learning more MAC addresses.

**Spanning Tree Protocol (STP)** permits physical redundancy while selecting a loop-free forwarding topology. A redundant port can remain operational at the physical layer yet discard user frames for a particular VLAN. It still participates in the control protocol, allowing a standby path to become useful after a failure. Do not interpret an intentionally blocked port as a faulty cable or administratively shut interface.

The historical **802.1D STP** used timer-based transitions. **RSTP**, introduced as 802.1w, adds new port roles and handshakes that allow faster transitions. Cisco's **Rapid PVST+** runs a rapid spanning-tree instance per VLAN; **PVST+** uses the classic behavior. The CCNA tests Rapid PVST+: determine the root, calculate paths, and interpret roles and states. Classic STP appears here as the comparison that explains why the rapid version exists.

**Try it.** (a) Why does the TTL in an IPv4 packet not stop a Layer 2 loop? (b) In the triangle with no port blocking, PC-A sends one ARP request. To which switches does SW1 send a copy first, and over which ports? (c) Name the three symptoms of a Layer 2 loop. (d) SW1 learns PC-A's MAC address on Fa0/5, then on Fa0/24, then on Gi0/1. Which symptom is that, and what goes wrong for unicast frames to PC-A? (e) Do unknown unicast frames circulate as well? Why? (f) Spanning tree leaves a redundant port up, but the port passes no user frames in VLAN 10. Is the cable faulty? (g) Does a blocked port still take part in spanning tree? (h) Which spanning-tree version does the CCNA test, and what did RSTP add to the original 802.1D?

:::solution
(a) An Ethernet frame has no hop limit, and a Layer 2 switch does not decrement the TTL inside a packet. An ARP request carries no IP packet at all.

(b) To SW2 over Fa0/24 and to SW3 over Gi0/1.

(c) A broadcast storm, duplicate frame delivery and MAC address table instability.

(d) MAC address table instability. SW1 keeps rewriting the entry, so unicast frames for PC-A are sent the wrong way.

(e) Yes. Each switch floods an unknown unicast exactly as it floods a broadcast.

(f) No. Spanning tree is blocking the port for that VLAN on purpose. It is not a faulty cable or a shut down interface.

(g) Yes. It still takes part in the control protocol, so the standby path can take over after a failure.

(h) Rapid PVST+. RSTP added new port roles and handshakes that allow faster transitions; the original relied on timers.
:::

## Bridge IDs and the root election

:::facts
- Lowest bridge ID wins: compare priority plus extended system ID, then MAC address.
- Configurable priority defaults to `32768`; legal values are `0`–`61440` in steps of `4096`. VLAN 10 adds `10` to the displayed priority.
- A root bridge has root path cost `0` and no root port. Each other connected switch selects one root port per instance.
- Short path costs: 10 Mbps `100`, 100 Mbps `19`, 1 Gbps `4`, 10 Gbps `2`. Long path costs: `2000000`, `200000`, `20000`, `2000`.
- RSTP states are discarding, learning, forwarding. Default hello/max-age/forward-delay timers are `2/20/15` seconds.
:::

A **Bridge Protocol Data Unit (BPDU)** carries the root identity, the sender's path cost to that root, the sender's identity, and a sending port identifier. Switches compare this information with what they currently know. A newly started, isolated switch initially identifies itself as root. After exchanges with its neighbors, it selects the best root it can hear about and advertises information consistent with that decision. Host IP addresses and default gateways do not participate in this election.

The **bridge ID (BID)** contains a two-byte priority/system-ID field and a six-byte bridge MAC address. In a per-VLAN instance, the field includes the configurable priority and the VLAN ID as the **extended system ID**. With priority `32768`, VLAN 10 displays `32778`; VLAN 20 displays `32788`. Compare switches within the same VLAN. Differences between VLAN instances do not cause VLAN 10 to defeat VLAN 20 in an election.

The extended system ID explains the odd priority rules. The original 802.1D priority was a 16-bit number. To run one instance per VLAN while giving each instance a unique bridge ID, the standard split those 16 bits: the top 4 bits remain the configurable priority, and the low 12 bits carry the VLAN ID (12 bits is exactly enough for VLANs 1–4094). Because the priority now lives only in the top 4 bits, it can change only in multiples of the lowest of them, `4096`. That gives 16 legal values, `0`, `4096`, `8192` … `61440`. IOS rejects anything else, such as `spanning-tree vlan 10 priority 1000`, and lists the accepted values.

| Bits | Contents | Example for VLAN 10 at default |
|---|---|---|
| 4 bits | Configurable priority | `32768` |
| 12 bits | Extended system ID, the VLAN number | `10` |
| 48 bits | Switch MAC address | `0001.0001.0001` |

`show spanning-tree vlan 10` prints both halves: `Priority 32778 (priority 32768 sys-id-ext 10)`. The displayed sum is what the election compares. Every switch adds the same VLAN number in one instance, so in practice the configured priority decides first and the MAC address breaks ties.

The election itself needs no configuration. When a switch starts, it assumes it is the root and sends BPDUs naming itself as root. When it receives a BPDU naming a lower root BID than the one it is advertising, it stops claiming, records the better root, and from then on advertises that root on its designated ports with its own cost added. Within a few BPDU exchanges every switch in the VLAN names the same root: the one with the lowest BID. Only the root originates fresh root information; in Rapid PVST+ every switch still sends BPDUs on its designated ports every hello time (`2` seconds), which also serves as a keepalive.

The lesson's examples use illustrative MAC addresses that make the comparison easy to read: SW1 `0001.0001.0001`, SW2 `0002.0002.0002`, SW3 `0003.0003.0003`. Your lab switches have real burned-in addresses, so repeat the comparison with those.

For example, SW1 advertises `32778` with MAC `0001.0001.0001`, while SW2 advertises `24586` with MAC `0002.0002.0002`. SW2 wins VLAN 10 because the priority field is compared first, even though SW1's MAC is lower. If both advertise `24586`, their MAC addresses decide and SW1 wins. A priority of zero is the lowest configurable value, but another priority-zero switch with a lower MAC can still win. Likewise, `61440` can win if every competing BID is higher or no other switch participates.

Set root placement deliberately near the intended traffic paths. The root is the reference point used to construct the tree; it is not a requirement that every frame travel through that switch. Once the tree is established, normal destination-MAC forwarding still applies. Two hosts on the same access switch can communicate locally without sending their traffic to the root first.

The classic mistake is leaving every priority at `32768`. The lowest MAC then wins, which is often the oldest, slowest access switch, and the fast links that should carry the load are blocked. Set the priority on the intended root and backup root in every VLAN.

**Try it.** (a) `show spanning-tree vlan 20` prints `Priority 4116`. Which priority was configured? (b) Which of `8192`, `10000`, `61440` and `65536` can be configured as a priority? (c) In VLAN 10, SW-A shows `32778` with MAC `00aa.0000.0009`, SW-B shows `32778` with `00aa.0000.0002`, and SW-C shows `28682` with `00ff.0000.0001`. Which is root? (d) SW-C is switched off. Which is root now? (e) SW-C was given its priority for VLAN 10 only. Is it also the root for VLAN 20?

:::solution
(a) `4096`. The display adds the VLAN number: `4096 + 20`.

(b) `8192` and `61440`. `10000` is not a multiple of `4096`, and `65536` is above the highest value, `61440`.

(c) SW-C. Its priority is the lowest, so the MAC addresses are never compared.

(d) SW-B. The two priorities tie, and SW-B has the lower MAC address.

(e) Not for that reason. VLAN 20 is a separate instance with its own priorities. If all three are at the default there, SW-B wins on its MAC address.
:::

## Port roles and path selection

Calculate the topology in order: elect the root, select each non-root switch's root port, then select a designated port on each segment. A **root port** offers the best received path toward the root. A **designated port** advertises the best path onto its segment. These are related decisions, but they compare costs from different viewpoints.

For a root-port candidate, add the neighbor's advertised root path cost to the cost of the local port receiving that information. If SW3 hears cost `0` from SW2 on a Gigabit port with cost `4`, SW3's total is `4`. SW1 hearing SW3's advertised `4` on another cost-`4` port obtains `8`. SW1's direct FastEthernet path to SW2 costs `0 + 19 = 19`; the two-link Gigabit route wins even though it has more hops.

```diagram
{"type":"topology","title":"Fig 14.1 — Calculate the received cost","caption":"SW1 selects 8 through SW3 instead of 19 directly to SW2. SW2 remains designated on the direct link.","nodes":[{"id":"SW2","kind":"switch","label":"SW2 · root","sub":"priority 24576 · cost 0","x":2,"y":3,"highlight":true},{"id":"SW1","kind":"switch","label":"SW1","sub":"priority 32768 · cost 8","x":10,"y":1},{"id":"SW3","kind":"switch","label":"SW3","sub":"priority 28672 · cost 4","x":10,"y":5}],"links":[{"from":"SW2","to":"SW1","label":"19 at each end","fromLabel":"Fa0/24","toLabel":"Fa0/24","fromBadge":"DP","toBadge":"ALT","style":"blocked"},{"from":"SW2","to":"SW3","label":"4 at each end","fromLabel":"Gi0/1","toLabel":"Gi0/2","fromBadge":"DP","toBadge":"RP"},{"from":"SW3","to":"SW1","label":"4 at each end","fromLabel":"Gi0/1","toLabel":"Gi0/1","fromBadge":"DP","toBadge":"RP","accent":true}],"trace":{"flows":[{"path":["SW2","SW3"],"label":"BPDU advertising cost 0","tags":{"SW3":"Root port Gi0/2 · 0 + 4 = 4"}},{"path":["SW3","SW1"],"label":"BPDU advertising cost 4","tags":{"SW1":"Root port Gi0/1 · 4 + 4 = 8"}},{"path":["SW2","SW1"],"label":"BPDU advertising cost 0","tags":{"SW1":"Fa0/24 · 0 + 19 = 19 · alternate"}}]}}
```

Every STP decision runs down the same ladder, and you stop at the first rung that differs. Lower always wins.

1. **Lowest root BID.** Which root does this information describe? (Settled once the election is over.)
2. **Lowest root path cost.** For a root port: the neighbor's advertised cost plus the local receiving port's cost. For a designated port: the cost each switch advertises onto the segment.
3. **Lowest sender bridge ID.** The BID of the neighbor that sent the BPDU (for a designated port, the BID of the switch that would own the port).
4. **Lowest sender port ID.** The port priority and number on the neighbor's side.
5. **Lowest local port ID.** Only when two local ports hear the same sender through a shared segment, which is unusual on direct switch links.

Rung 3 is the one people forget: two equal-cost paths through two different neighbors are decided by the neighbors' BIDs. Never pick the lowest local interface number before comparing what the neighbors advertised.

A **port ID** combines port priority and port number. Default port priority is `128`; configurable values are `0`–`240` in steps of `16`. In `128.25`, `128` is the priority and `25` is the platform's STP port number. It need not match the final digit in an interface name. A common 2960 reports `Gi0/1` as port `25`; use the displayed number instead of assuming a mapping across models.

Suppose SW1 has two equal-cost links to the same root switch. SW1's `Gi0/1` hears sender port ID `128.26`, and its `Gi0/2` hears `128.25`. The second local interface wins. Changing the root switch's sending port priority to `64` on the first link would reverse that tie. Changing SW1's receiving port priority would not override an already different sending port ID.

For the designated-port decision, compare the information each switch would advertise onto the segment: root ID, advertised root path cost, sender BID, then sender port ID. Do not add the cost of crossing that segment to both advertisements. In Figure 14.1, SW2 advertises `0` and SW1 advertises `8` on the direct link, so SW2's end is designated. Between two non-root switches with equal root cost, their BIDs decide the designated end.

| Role | What it provides | Stable data state |
|---|---|---|
| Root | Best path toward the root on a non-root switch | Forwarding |
| Designated | Best advertised path on that segment | Forwarding |
| Alternate | Another path toward the root through another bridge | Discarding |
| Backup | Redundant attachment to the same segment as this bridge's own designated port | Discarding |

An **alternate port** can replace a failed root path. A **backup port** is different: imagine two ports of the same switch attached to one hub, receiving that switch's own BPDUs. One can back up the other designated port's attachment to that shared segment. Two separate cables between two switches ordinarily create root/alternate roles downstream, not a backup role. On normal point-to-point links the root's active ports are designated; shared or self-connected arrangements explain why that statement is not universal.

Two counting rules check any answer. Every link between two switches has exactly one designated port, so the triangle's three links give three designated interswitch ports. Every non-root switch has exactly one root port per VLAN. Whatever is left over is alternate (or backup), and in a triangle that is exactly one port, which breaks the loop.

### Worked election 1: all priorities at default

Use the chapter triangle with its real link speeds: SW1–SW2 over Fa0/24 (100 Mbps, cost `19`), SW1–SW3 over Gi0/1 (cost `4`), SW2 Gi0/1 to SW3 Gi0/2 (cost `4`). Every switch keeps priority `32768`, so each shows `32778` in VLAN 10.

1. **Root.** The priorities tie, so the MAC decides. SW1's `0001.0001.0001` is lowest: SW1 is root, cost `0`, and all its interswitch ports are designated.
2. **SW3's root port.** Direct on Gi0/1: `0 + 4 = 4`. Any path through SW2 on Gi0/2 crosses at least two links, so it costs more than `4`. Gi0/1 wins with cost `4`.
3. **SW2's root port.** Direct on Fa0/24: `0 + 19 = 19`. Through SW3 on Gi0/1: SW3 advertises `4`, so `4 + 4 = 8`. Gi0/1 wins with cost `8`, even though it is two hops.
4. **Designated ports.** SW1–SW3: SW1 advertises `0`, so SW1 Gi0/1 is designated. SW2–SW3: SW3 advertises `4`, SW2 advertises `8`, so SW3 Gi0/2 is designated (SW2 Gi0/1 is already its root port). SW1–SW2: SW1 advertises `0`, SW2 `8`, so SW1 Fa0/24 is designated.
5. **Leftover.** SW2 Fa0/24 is neither root nor designated: it is the alternate port and discards.

| Switch | Root cost | Root port | Designated | Alternate |
|---|---|---|---|---|
| SW1 (root) | 0 | none | Fa0/24, Gi0/1 | none |
| SW2 | 8 | Gi0/1 | none | Fa0/24 |
| SW3 | 4 | Gi0/1 | Gi0/2 | none |

The tree is loop-free, but its center was chosen by MAC address. Replace SW1 with a new switch whose MAC is higher and the root moves without anyone touching a configuration. The lab's Step 1 is in this state: work the same steps with your switches' real MACs.

### Worked election 2: a cost tie decided by sender bridge ID

Now apply the chapter's intended design: SW2 priority `24576` (shown `24586`), SW3 `28672` (`28682`), SW1 `32768` (`32778`). To force a tie, an administrator has also set SW1 Fa0/24 to `spanning-tree vlan 10 cost 8`.

1. **Root.** SW2 has the lowest priority, so SW2 is root whatever the MACs.
2. **SW3's root port.** Direct on Gi0/2: `0 + 4 = 4`. Gi0/2 is root port, cost `4`.
3. **SW1's root port.** Direct on Fa0/24: SW2 advertises `0`, plus the configured `8`, total `8`. Through SW3 on Gi0/1: SW3 advertises `4`, plus `4`, total `8`. The costs tie, so go to rung 3, the sender BID. Fa0/24 hears SW2 (`24586`); Gi0/1 hears SW3 (`28682`). SW2 is lower, so **Fa0/24 is the root port**, cost `8`. The interface numbers never entered the decision.
4. **Designated ports.** SW2 is root, so both its ports are designated. On SW1–SW3, SW1 advertises `8` and SW3 advertises `4`: SW3 Gi0/1 is designated.
5. **Leftover.** SW1 Gi0/1 is the alternate port.

| Switch | Root cost | Root port | Designated | Alternate |
|---|---|---|---|---|
| SW2 (root) | 0 | none | Fa0/24, Gi0/1 | none |
| SW3 | 4 | Gi0/2 | Gi0/1 | none |
| SW1 | 8 | Fa0/24 | none | Gi0/1 |

Compare this with Figure 14.1, where Fa0/24 keeps its default cost `19`: there SW1 uses Gi0/1 and blocks Fa0/24. One cost command moved the blocked port to the other end of the triangle, which is why a leftover cost override is the first thing to look for when the tree is not what you designed.

### Try it

Start from the intended design with default costs (`19`, `4`, `4`), then give SW3 priority `4096` for VLAN 10. Work out the root, each switch's root port and cost, and which port is alternate.

:::solution
SW3 (`4106`) becomes root. SW1's root port is Gi0/1, cost `0 + 4 = 4`, against `4 + 19 = 23` through SW2. SW2's root port is Gi0/1, cost `4`. On SW1–SW2 both switches advertise `4`: the costs tie, so the sender BID decides. SW2 (`24586`) beats SW1 (`32778`), so SW2 Fa0/24 is designated and **SW1 Fa0/24 is the alternate port**. SW3's two ports are designated.
:::

## Port states and convergence

A **role** describes the port's job; a **state** describes what it currently does. A newly selected designated port may still be discarding while the protocol establishes that forwarding is safe. A blocked alternate is therefore normal, but a designated role does not prove that the port already forwards. Read both columns in operational output.

Classic 802.1D had one leftover role, the non-designated (blocking) port. RSTP splits it into the alternate and backup roles in the table above, displayed as `Altn` and `Back`, so the output tells you what the blocked port would replace.

| RSTP state | 802.1D STP equivalent | Learns source MAC addresses? | Forwards user frames? |
|---|---|---|---|
| Discarding | Disabled, blocking, listening | No | No |
| Learning | Learning | Yes | No |
| Forwarding | Forwarding | Yes | Yes |

Classic STP separates blocking and listening from learning and forwarding; disabled interfaces do not participate. RSTP groups the nonforwarding, nonlearning behavior under discarding. Cisco displays stable rapid alternate ports as `Altn BLK`, even though discarding is the RSTP state name. A healthy blocked port can process BPDUs: blocking user traffic does not mean blocking the protocol that maintains the tree.

Classic STP moves a port to forwarding on timers. The port spends one forward delay (`15` seconds) listening and another learning, so a new link takes `30` seconds to forward. After an indirect failure, a switch first waits for the stored BPDU to expire at max age (`20` seconds), which gives the classic worst case of `50` seconds. Max age applies to stored BPDU information, not to how long a port may block: a healthy alternate port stays blocked indefinitely.

RSTP uses **proposal/agreement** on point-to-point links to confirm a safe transition. A receiver synchronizes other relevant non-edge forwarding ports before agreeing, preventing a temporary loop while the topology changes. Full-duplex links are considered point-to-point by default; half-duplex links are considered shared. An agreement is not a TCP acknowledgment: these are spanning-tree control messages between bridges.

RSTP also uses periodic BPDUs to detect neighbor loss. Three missed hellos at the default two-second interval correspond to about six seconds; a physical link-down event can be detected earlier. Once the failure is detected, the proposal/agreement handshake usually restores forwarding within a few seconds, against 30 to 50 seconds for classic STP.

The handshake works link by link, one step at a time:

1. A port that has just become designated starts in discarding and sends a BPDU with the **proposal** flag set: "I want to forward on this link."
2. The neighbor checks that the proposal carries better root information than it has. If so, it makes the receiving port its root port and **synchronizes**: it puts its other non-edge designated ports into discarding, so no loop can form through it during the change.
3. The neighbor answers with an **agreement**. The proposing port moves straight to forwarding, without waiting for timers.
4. The neighbor's own designated ports, now discarding, send their own proposals downstream, and the wave moves outward from the root one link at a time.

Edge ports are not synchronized, so hosts keep forwarding throughout. The whole sequence takes as long as the BPDUs take to cross the links, well under a second per hop.

**Worked convergence: SW3 loses its root port.** Start from the intended design (Figure 14.1: SW2 root, SW1 blocks Fa0/24). The SW2–SW3 link fails, as in lab Step 7.

1. SW3 sees Gi0/2 go down. It has no alternate port, so it has no stored path to SW2. It briefly claims to be root itself and sends BPDUs naming `28682` as root out Gi0/1.
2. SW1 receives that BPDU on Gi0/1, its root port. It is worse than the SW2 information SW1 holds on its alternate Fa0/24, which is still arriving every two seconds. SW1 promotes Fa0/24 to root port at once (cost `19`) and makes Gi0/1 designated.
3. SW1 Gi0/1 sends a proposal carrying SW2 as root with cost `19`. SW3 accepts, makes Gi0/1 its root port (cost `19 + 4 = 23`) and agrees.

PC-A's traffic now runs SW1 → SW2 directly, and SW3's users reach SW2 through SW1. A ping or two is lost; classic STP would have needed up to `50` seconds for the same change.

Proposal/agreement needs a full-duplex **point-to-point** link, shown as `P2p` in the Type column. On a half-duplex port the link type is **shared** (`Shr`), and RSTP falls back to the slower timer-based transition on that port.

When a non-edge port moves to forwarding, the switch has detected a **topology change**. It flushes the MAC addresses it learned on its non-edge ports and sends BPDUs with the topology change (TC) flag, so other switches flush theirs. For a few seconds frames for flushed addresses are flooded as unknown unicasts until the MAC tables are relearned along the new paths.

**Edge ports**, configured using PortFast, can forward immediately when connected to end devices. A PC cannot answer a proposal, so without PortFast an RSTP host port waits through discarding and learning on the forward-delay timer, about `30` seconds, before the PC can send traffic. With PortFast the port shows Type `P2p Edge` and forwards as soon as the link comes up. Receiving a BPDU removes operational edge status unless another feature, such as BPDU guard, shuts the port down. RSTP detects topology changes when non-edge ports enter forwarding; an edge port's ordinary link transitions do not create those changes. Chapter 15 explains safe edge configuration and protection. A legacy PVST+ neighbor can also cause classic interoperability behavior on the connecting port.

**Try it.** The timers are at their defaults. (a) In classic STP, a new link between two switches comes up. How long is it before the port forwards, and where does the time go? (b) In classic STP, what is the longest wait after an indirect failure? (c) An RSTP switch stops hearing BPDUs from a neighbor while the link stays up. After how long does it treat the neighbor as lost? (d) A port between two RSTP switches shows `Shr` in the Type column. What does that mean for convergence? (e) A PC is connected to an RSTP port without PortFast. How long does it wait, and why does the handshake not help?

:::solution
(a) `30` seconds: `15` in listening and `15` in learning.

(b) `50` seconds: max age of `20`, then the same `30`.

(c) About six seconds, which is three missed hellos at two seconds each.

(d) The link type is shared, normally because the port is half duplex. Proposal/agreement is not used on it, and the port moves to forwarding on the timers.

(e) About `30` seconds. A PC cannot answer a proposal, so the port waits out the forward delay in discarding and again in learning. PortFast makes it an edge port, which forwards as soon as the link comes up.
:::

## Configure the root and path preferences

Configure Rapid PVST+ explicitly when building the lab rather than relying on a platform default. Cisco documents PVST+ as the older 2960 default and Rapid PVST+ on current Catalyst 9300 software. The operational mode in `show spanning-tree summary` is the useful evidence. All switches in the example use VLAN 10, matching trunks, and known priorities.

```ios SW2
SW2# configure terminal
SW2(config)# spanning-tree mode rapid-pvst
SW2(config)# spanning-tree vlan 10 root primary
SW2(config)# end
SW2# show spanning-tree vlan 10
```

The `root primary` command is a configuration macro, not a permanent election privilege. It uses `24576` when that makes the switch root; for an already lower current root priority, it attempts a value `4096` lower. Verify the resulting priority and root identity, especially near priority zero where no lower value exists. It does not keep lowering its priority if another switch arrives later. `root secondary` sets `28672`, which is useful behind a primary at `24576` when other switches use `32768`; it does not reserve second place against arbitrary configurations.

```ios SW3
SW3# configure terminal
SW3(config)# spanning-tree mode rapid-pvst
SW3(config)# spanning-tree vlan 10 root secondary
SW3(config)# end
```

For deterministic exercises, explicit priorities make the intended ordering visible. Per-interface cost changes tune a local candidate path; if that changes the switch's root cost, the new advertised cost can affect downstream switches too. Port-priority changes appear in transmitted BPDUs and primarily influence a neighbor's equal-cost choice. Neither setting changes the physical speed of the link.

```ios SW1
SW1# configure terminal
SW1(config)# spanning-tree vlan 10 priority 32768
SW1(config)# interface fastethernet0/24
SW1(config-if)# spanning-tree vlan 10 cost 2
SW1(config-if)# end
SW1# show spanning-tree vlan 10
```

For a separate equal-cost example, suppose two links from SW1 lead to the same root SW2. Both candidates have equal root path cost, and both SW2 ports initially use priority 128. Lowering the sending port's priority on SW2 makes its port ID preferable after the earlier ties:

```ios SW2
SW2# configure terminal
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# spanning-tree vlan 10 port-priority 64
SW2(config-if)# end
SW2# show spanning-tree vlan 10
```

Verify the transmitted port ID and SW1's chosen root port. This does not override a better path cost or a better sender bridge ID. It is a separate exercise from changing SW1's local cost in the triangle above.

STP has two cost scales. The **short** method is the original 16-bit scale and the default on the Catalyst 2960 used in the labs. It runs out of room above 10 Gbps, so a **long** 32-bit method was added; the global command `spanning-tree pathcost method long` selects it. `show spanning-tree summary` reports which method is in use. Use the same method on every switch.

| Link speed | Short cost | Long cost |
|---|---|---|
| 10 Mbps | 100 | 2,000,000 |
| 100 Mbps | 19 | 200,000 |
| 1 Gbps | 4 | 20,000 |
| 10 Gbps | 2 | 2,000 |

The arithmetic is the same with either scale. With long costs, SW1 in Figure 14.1 would compare 20,000 + 20,000 = 40,000 through SW3 with 200,000 on the direct FastEthernet link and still choose the Gigabit path. Read the displayed costs before you calculate, and never mix the two tables.

**Try it.** Use the Figure 14.1 design, with SW2 as root and short costs. (a) SW1 has the `cost 2` line on Fa0/24 shown above. Work out SW1's two path costs. Which port is its root port now? (b) After that change, which port in the triangle is blocked? (c) The current root of VLAN 10 has priority `8192`, and you enter `spanning-tree vlan 10 root primary` on another switch. Which priority does it take? (d) SW1 has two parallel links of equal cost to the root SW2. SW2 sends port priority `64` on Gi0/1 and `128` on Gi0/2. Which link does SW1 choose, and on which rung of the ladder? (e) In (d), would lowering the port priority on SW1's own ports have had the same effect?

:::solution
(a) Direct to SW2: `0 + 2 = 2`. Through SW3: `4 + 4 = 8`. Fa0/24 is the root port, with a root cost of `2`.

(b) SW3 Gi0/1. On the SW1–SW3 link SW1 now advertises `2` and SW3 advertises `4`, so SW1 is designated. SW3 keeps Gi0/2 as its root port (`4` against `2 + 4 = 6`), which leaves its Gi0/1 as the alternate. One override on SW1 moved the blocked port to another switch.

(c) `4096`. The macro's usual `24576` would not win against `8192`, so it goes `4096` below the current root. Check the result with `show spanning-tree vlan 10`.

(d) The link to SW2 Gi0/1. Root, cost and sender bridge ID are all equal, so rung 4, the sender port ID, decides, and `64` is lower than `128`.

(e) No. SW1's own port ID is rung 5. It is consulted only when the sender port IDs are also equal, and here they differ.
:::

## Reading the output

The output below is from a 2960 in the Figure 14.1 design, using the lesson's illustrative MAC addresses; yours will show real ones. The block has three parts: the root the switch believes in, the switch's own identity, and one line per port in the VLAN.

```output SW1# show spanning-tree vlan 10
VLAN0010  ← one instance per VLAN; VLAN0001 and VLAN0999 have their own
  Spanning tree enabled protocol rstp  ← Rapid PVST+; "ieee" means classic PVST+
  Root ID    Priority    24586  ← root's priority + VLAN 10
             Address     0002.0002.0002  ← root's MAC: SW2
             Cost        8  ← total root path cost, not just Gi0/1 cost
             Port        25 (GigabitEthernet0/1)  ← the root port
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec  ← timers the root advertises

  Bridge ID  Priority    32778  (priority 32768 sys-id-ext 10)  ← this switch
             Address     0001.0001.0001  ← local bridge; differs from Root ID
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  300 sec  ← MAC table aging for this VLAN

Interface           Role Sts Cost      Prio.Nbr Type
------------------- ---- --- --------- -------- --------------------------------
Fa0/5               Desg FWD 19        128.5    P2p  ← PC-A's port, no PortFast yet
Fa0/24              Altn BLK 19        128.24   P2p  ← intended standby path
Gi0/1               Root FWD 4         128.25   P2p  ← best path to SW2: 4 + 4
```

The interface table has six columns:

| Column | Meaning |
|---|---|
| Interface | Every port active in this VLAN, including trunks that allow it. A shut or err-disabled port is missing. |
| Role | `Root`, `Desg`, `Altn`, `Back` |
| Sts | State: `FWD` forwarding, `BLK` blocking/discarding, `LRN` learning. Classic PVST+ also shows `LIS` listening. `BKN` means broken, for example blocked by a guard (chapter 15). |
| Cost | This port's own cost, not the total to the root |
| Prio.Nbr | Port ID: port priority, then port number |
| Type | Link type: `P2p` or `Shr`, plus `Edge` for a PortFast port. `P2p Peer(STP)` means the neighbor runs classic PVST+. |

The root's own view is shorter. It has no Cost or Port line under Root ID, and it says so in words:

```output SW2# show spanning-tree vlan 10
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     0002.0002.0002
             This bridge is the root  ← Root ID equals Bridge ID
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    24586  (priority 24576 sys-id-ext 10)
             Address     0002.0002.0002
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  300 sec

Interface           Role Sts Cost      Prio.Nbr Type
------------------- ---- --- --------- -------- --------------------------------
Fa0/5               Desg FWD 19        128.5    P2p
Fa0/24              Desg FWD 19        128.24   P2p  ← toward SW1, whose end blocks
Gi0/1               Desg FWD 4         128.25   P2p  ← toward SW3
```

Read the VLAN and protocol first, compare Root ID with Bridge ID, then inspect root cost and root port. Matching IDs and the message `This bridge is the root` identify the local root. The priority `24586` proves a configurable value of `24576` plus VLAN 10; it does not prove whether someone used a macro or an explicit priority command.

Here is SW3's view of the same design, without notes, for you to read:

```output SW3# show spanning-tree vlan 10
VLAN0010
  Spanning tree enabled protocol rstp
  Root ID    Priority    24586
             Address     0002.0002.0002
             Cost        4
             Port        26 (GigabitEthernet0/2)
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec

  Bridge ID  Priority    28682  (priority 28672 sys-id-ext 10)
             Address     0003.0003.0003
             Hello Time   2 sec  Max Age 20 sec  Forward Delay 15 sec
             Aging Time  300 sec

Interface           Role Sts Cost      Prio.Nbr Type
------------------- ---- --- --------- -------- --------------------------------
Gi0/1               Desg FWD 4         128.25   P2p
Gi0/2               Root FWD 4         128.26   P2p
```

**Try it.** For SW3's output above: (a) Is SW3 the root? Give two signs. (b) Which priority is configured on SW3? (c) The root cost is `4`, and so is the cost of Gi0/2. What does that tell you about where the root is? (d) Gi0/1 leads to SW1. Why is SW3 the designated end of that link? (e) No port on SW3 is blocking. Is that a fault?

:::solution
(a) No. The Root ID address is not SW3's own address, and the Root ID part has Cost and Port lines where a root prints `This bridge is the root`.

(b) `28672`, the displayed `28682` less VLAN 10. That is the value `root secondary` sets, but the output cannot tell you which command was typed.

(c) The root is the neighbor on Gi0/2. The total equals the port's own cost, so the neighbor advertised a cost of `0`, and only the root does that.

(d) SW3 advertises a root cost of `4` onto that link. SW1's best cost is `8`, and it reaches that through this very link, so SW1's end is its root port.

(e) No. A triangle needs one blocked port, and it is SW1 Fa0/24. A switch can have every port forwarding.
:::

:::trap A blocked path is not automatically a fault
Check whether an alternate forwarding path exists before changing STP. If every redundant port were forced to forward, the original Ethernet loop would return. Diagnose the intended root and cost calculation before treating `Altn BLK` as the cause of an outage.
:::

Use `show spanning-tree root` for a per-VLAN root summary and `show spanning-tree interface gigabitethernet0/1 detail` for received/sent BPDU and designated information. A missing VLAN may indicate a VLAN or trunk problem rather than an election error. Compare `show interfaces trunk`, `show vlan brief`, interface status, and the running configuration before changing priorities. Save a confirmed baseline so the next fault exercise starts from known evidence.

| Symptom | Check | Likely cause |
|---|---|---|
| Wrong switch is root | `show spanning-tree vlan 10` on each switch: Root ID priority and MAC | Priorities left at `32768`, so the lowest MAC won; or the priority was set for another VLAN |
| Root is right, but the blocked port is at the wrong place | The Cost column and the running configuration of each interswitch port | A leftover `spanning-tree vlan … cost` override, or one switch using the long cost method |
| VLAN missing from `show spanning-tree` | `show vlan brief`, `show interfaces trunk` | VLAN not created, not allowed on the trunk, or no active port in it |
| Different roles on one trunk in two VLANs | `show spanning-tree vlan 10` and `vlan 20` | Normal in Rapid PVST+: each VLAN has its own root and costs |
| PCs take about 30 seconds to get a connection | Type column on the host port shows `P2p`, not `P2p Edge` | No PortFast on the host port (chapter 15) |
| Port shows `BKN` | `show spanning-tree inconsistentports` | A guard has blocked it (chapter 15), or the two ends disagree, such as a native VLAN mismatch on a trunk (`*PVID_Inc`) |

**Try it.** Name the likely cause and the check. (a) SW2 has `root primary` for VLAN 10 and is root there, but an old access switch is root for VLAN 20. (b) SW2 is root, yet SW3 blocks Gi0/1 and SW1 Fa0/24 forwards. (c) VLAN 30 is absent from `show spanning-tree` on SW1. (d) SW1 Gi0/1 is `Root` in VLAN 10 and `Altn` in VLAN 20. (e) A colleague sees `Altn BLK` on SW1 Fa0/24 and proposes turning spanning tree off for VLAN 10 so that the port forwards.

:::solution
(a) The priority was set for VLAN 10 only. VLAN 20 is still at `32768` everywhere, so the lowest MAC address won. Compare the Root ID in `show spanning-tree vlan 20` on each switch.

(b) A cost override, such as a leftover `spanning-tree vlan 10 cost 2` on SW1 Fa0/24, or one switch using the long method. Read the Cost column on each interswitch port and the running configuration of those interfaces.

(c) VLAN 30 does not exist on SW1, is not allowed on the trunk, or has no active port. `show vlan brief` and `show interfaces trunk` separate the three.

(d) Nothing is wrong. Each VLAN has its own root and costs in Rapid PVST+, so one trunk can have a different role in each.

(e) The blocked port is the protocol working. With every port in the triangle forwarding, the loop returns and broadcasts circulate without end. Leave it, and check the root and the costs if the blocked port is in the wrong place.
:::

The last two rows of the table lead into chapter 15: once the tree is where you want it, the next job is to stop unexpected devices and failures from moving it.

## Exam focus

- Compare BIDs within one instance: priority/system ID, then MAC. Priority zero still has a MAC tie-breaker.
- Add the receiving port cost for root-port candidates; compare advertised costs for designated-port selection.
- Break equal-cost root-port ties using sender BID, sender port ID, then receiving port ID.
- Know why priority moves in steps of `4096`: the low 12 bits of the old priority field now carry the VLAN ID.
- Check an answer by counting: one root port per non-root switch, one designated port per link, the rest alternate.
- Distinguish root, designated, alternate, and backup roles from discarding, learning, and forwarding states.
- Know default `32768`, increments `4096`, short costs `100/19/4/2`, and timers `2/20/15` in context.
- Explain why Rapid PVST+ can converge quickly without assigning every failure the same duration.
- Configure and verify a primary/secondary design; the macros do not guarantee permanent election positions.
- Use the root ID, local bridge ID, total cost, and interface role/state together to justify a conclusion.
