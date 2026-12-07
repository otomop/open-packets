---
id: stp-protection
number: 15
title: STP protection
subtitle: Configure edge ports and protect the topology against unexpected BPDUs and missing BPDUs.
part: switching
domain: switching
minutes: { lesson: 105, lab: 45 }
summary: Choose PortFast, BPDU guard, root guard, and loop guard according to a port's purpose. Read their failure states, correct the cause, and restore service safely; distinguish the two BPDU-filter forms for v1.1.
objectives:
  v1: ["2.5.c", "2.5.d"]
  v2: ["2.5.c", "2.5.d"]
prereqs: [spanning-tree]
sectionIds:
  Match protection to the port's purpose: the-tree-believes-every-port
  PortFast and operational edge status: portfast-declaring-an-edge
  BPDU guard and errdisable recovery: bpdu-guard-a-bpdu-on-an-edge-port-is-a-violation
  Root guard and root-placement boundaries: root-guard-the-root-stays-where-you-put-it
  Loop guard and missing BPDUs: loop-guard-silence-is-not-consent
  "BPDU filter: distinguish the two forms": bpdu-filter-switching-the-protocol-off-v1-1-only
sources:
  - { title: "Cisco: Catalyst 9300 optional spanning-tree features", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/lyr2/b_1712_lyr2_9300_cg/configuring_optional_spanning_tree_features.html" }
  - { title: "Cisco: Understand PortFast and BPDU guard", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10586-65.html" }
  - { title: "Cisco: Enhance STP with root guard", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10588-74.html" }
  - { title: "Cisco: Understand STP loop guard and UDLD", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol-stp-8021d/218321-configure-stp-with-loop-guard-and-bpdu-s.html" }
  - { title: "Cisco: Recover errdisable port state on IOS", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/69980-errdisable-recovery.html" }
  - { title: "Cisco: Catalyst 3850 errdisable recovery command reference", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3850/software/release/16-12/command_reference/b_1612_3850_cr/interface_and_hardware_commands.html" }
  - { title: "Cisco: Understand Rapid Spanning Tree Protocol", url: "https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24062-146.html" }
  - { title: "Cisco: Catalyst 2960 optional spanning-tree configuration", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960/software/release/15-0_1_se/configuration/guide/scg2960/swstpopt.html" }
---

Someone in a meeting room plugs a cheap desktop switch into a wall port. A training-lab switch arrives with a bridge priority of 0. Spanning tree treats both as ordinary neighbours, and it will elect the lab switch as root and pull the campus's traffic through it. A quieter failure is an uplink that stays up but stops delivering BPDUs: the switch at the far end decides the path is clear and unblocks the port that was preventing a loop.

The last chapter showed how STP elects a root and chooses port roles from the BPDUs it hears. This chapter gives you the tools that tell a switch what each port is supposed to hear: PortFast, BPDU guard, root guard and loop guard, plus BPDU filter for the v1.1 exam. By the end you can choose the right one for a port, recognise the state each one leaves behind, and bring the port back safely.

## Match protection to the port's purpose

Spanning tree builds its topology from the BPDUs it receives. It does not know which switch you meant to be root, or which ports should only ever see a PC. Each protection feature supplies one of those missing expectations, so start by asking what belongs behind the port:

- **An end device.** No BPDU should ever arrive. Use PortFast so the device connects quickly, and BPDU guard to shut the port if a switch appears.
- **A downstream switch that must never supply the root.** BPDUs are welcome, but not ones better than the real root's. Use root guard.
- **An uplink toward the root.** BPDUs must keep arriving. Use loop guard so that silence does not unblock the port.

An access port is not automatically an edge port: it can still lead to another switch that carries one VLAN. What matters is the device at the other end.

| Intended connection | Appropriate feature | What it accomplishes |
|---|---|---|
| End device with no Layer 2 transit path | PortFast plus BPDU guard | Immediate forwarding; received BPDUs trigger shutdown |
| Downstream switch outside the root-placement boundary | Root guard | Blocks superior information from taking over that boundary |
| Point-to-point root or alternate path | Loop guard | Prevents missing BPDUs from making the port designated |
| A specialized BPDU-suppression requirement | BPDU filter | Suppresses BPDUs; not a replacement for protection |

```diagram
{"type":"topology","title":"Fig 15.1 — Place the policy at the correct boundary","caption":"The access switch expects BPDUs on its uplink, rejects a superior root from the downstream lab, and rejects any BPDU from the host port.","nodes":[{"id":"CORE","kind":"switch","label":"CORE · intended root","x":1,"y":3,"highlight":true},{"id":"ACCESS","kind":"switch","label":"ACCESS","x":5,"y":3},{"id":"PC","kind":"pc","label":"PC","x":10,"y":1},{"id":"LAB","kind":"switch","label":"LAB switch","x":10,"y":5}],"links":[{"from":"CORE","to":"ACCESS","label":"ACCESS: loop guard","toBadge":"RP"},{"from":"ACCESS","to":"PC","label":"PortFast + BPDU guard","fromBadge":"Edge"},{"from":"ACCESS","to":"LAB","label":"ACCESS: root guard","fromBadge":"DP"}],"trace":{"flows":[{"path":["CORE","ACCESS"],"label":"BPDU from the intended root","tags":{"ACCESS":"Loop guard · BPDUs expected"}},{"path":["LAB","ACCESS"],"label":"Superior BPDU from the lab","tags":{"LAB":"Advertises a superior root"},"stop":"ACCESS","stopText":"Root guard · superior root rejected"}]}}
```

In Fig 15.1, ACCESS uses all three ideas: loop guard on the uplink where CORE's BPDUs are expected, root guard on the port toward the lab switch, and PortFast with BPDU guard on the PC port. The lab triggers each feature in turn on three switches, so you see the state it leaves and practise the recovery.

**Worked placement on the lab topology.** The lab is a line: SW2 (root, priority `24576`) connects to SW1 over Fa0/24, SW1 connects to the downstream SW3 over Gi0/1, and PC-A and PC-B hang off Fa0/5 on SW1 and SW2. Take each port, ask what is behind it and what role chapter 14's election gives it, then pick the feature:

| Port | Behind it | STP role | Feature |
|---|---|---|---|
| SW1 Fa0/5, SW2 Fa0/5 | A PC | Designated, edge | PortFast + BPDU guard |
| SW1 Gi0/1 | SW3, which must never become root | Designated | Root guard |
| SW3 Gi0/1 | SW1, its path to the root | Root | Loop guard |
| SW1 Fa0/24 | SW2, the root | Root | Loop guard, if you want it here as well |
| SW2 Fa0/24 | SW1 | Designated, on the root | Root guard if SW1 must never become root |

The role column is the check: root guard only ever goes on designated ports, and loop guard only ever on root or alternate ports. A port that needs both is a sign that you have misread what is behind it.

**Try it.** Pick the feature for each port, and say which STP role you expect on it. (a) A port to a receptionist's PC. (b) A port on your distribution switch toward a customer's switch, which must never be root. (c) An access switch's uplink toward the root. (d) The same access switch's second uplink, which is blocked. (e) An access port in VLAN 30 that leads to a small switch of yours in a meeting room.

:::solution
(a) PortFast and BPDU guard. The port is designated and edge.

(b) Root guard. The port is designated, and the guard keeps it that way.

(c) Loop guard. It is the root port, where BPDUs must keep arriving.

(d) Loop guard again. An alternate port stays blocked only while it hears BPDUs.

(e) Not PortFast and not BPDU guard. It is an access port, but a switch is behind it, so it is an interswitch link and BPDUs belong there. Expect the designated role on your port. Add root guard if the meeting-room switch must never be root.
:::

## PortFast and operational edge status

:::facts
- PortFast permits immediate forwarding on an end-device port; it does not disable STP.
- Interface BPDU guard reacts to any received BPDU, regardless of PortFast. Global BPDU guard applies to operational PortFast ports.
- Root guard reacts to superior BPDUs; loop guard reacts to missing expected BPDUs on applicable root/alternate ports.
- Root- and loop-inconsistent conditions recover automatically when their triggering condition ends. BPDU-guard errdisable requires manual recovery or an enabled recovery timer.
- On the IOS platforms discussed here, the errdisable recovery interval defaults to `300` seconds; automatic recovery for the cause must be enabled separately.
:::

**PortFast** tells the switch that a port connects to an end device, so the port can forward as soon as the link comes up. Without it, classic STP holds a new port in listening and then learning for `15` seconds each. A PC waits 30 seconds, long enough for some DHCP clients to give up. RSTP is fast between switches because they exchange a proposal and an agreement, but a PC cannot answer a proposal, so an RSTP port that is not marked as an edge falls back to the same timers.

PortFast does not turn STP off. The port still sends BPDUs and still listens for them; it only skips the wait. If a host on a PortFast port still cannot reach the network, check its VLAN and IP settings next.

PortFast also keeps the rest of the network calm. In RSTP, a non-edge port moving to forwarding is a topology change: switches flush learned MAC addresses and flood frames until they relearn them. An edge port going up or down is not a topology change, so a user plugging in a laptop does not disturb every MAC table in the VLAN.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/5
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
SW1(config-if)# spanning-tree portfast
SW1(config-if)# end
SW1# show spanning-tree interface fastethernet0/5 detail
```

The command sets the configured state. **Operational edge status** is what the port is doing now. If a PortFast port receives a BPDU, it loses operational edge status and becomes a normal spanning-tree port, even though `spanning-tree portfast` is still in the configuration. That is the safety net when BPDU guard is absent. When BPDU guard is enabled, the port is shut down instead.

When you enter `spanning-tree portfast`, IOS prints a warning that PortFast belongs only on ports connected to a single host, and that hubs, switches or bridges on such a port can cause temporary bridging loops. If the port is currently a trunk, a second message says the setting takes effect only when the interface is in non-trunking mode. Both are reminders, not errors: the command is accepted.

The `detail` form shows what the port is really doing. With PC-A on SW1 Fa0/5 and SW2 as root, as in the lab, and chapter 14's illustrative MAC addresses, the useful lines are these:

```output SW1# show spanning-tree interface fastethernet0/5 detail
 Port 5 (FastEthernet0/5) of VLAN0010 is designated forwarding  ← role and state now
   Port path cost 19, Port priority 128, Port Identifier 128.5.
   Designated root has priority 24586, address 0002.0002.0002
   Designated bridge has priority 32778, address 0001.0001.0001  ← SW1 itself
   Designated port id is 128.5, designated path cost 19
   Timers: message age 0, forward delay 0, hold 0
   Number of transitions to forwarding state: 1  ← went straight to forwarding
   The port is in the portfast mode  ← operational edge
   Link type is point-to-point by default
   Bpdu guard is enabled
   BPDU: sent 412, received 0  ← an edge port should receive none
```

A host port sends BPDUs (here 412, one every two seconds) and receives none. A rising `received` count on a host port means something behind it speaks STP. In the summary view, `show spanning-tree vlan 10` shows the same port with Type `P2p Edge`.

| IOS configuration | Scope |
|---|---|
| `spanning-tree portfast` | Current interface while operationally nontrunking |
| `spanning-tree portfast trunk` | Current trunk to an appropriate end device |
| `spanning-tree portfast default` | Global default for nontrunking ports |
| `spanning-tree portfast disable` | Interface exception to a global default |

Plain `spanning-tree portfast` has no effect while the port is trunking. A server or hypervisor that needs several tagged VLANs is still an end device, so its port uses the `trunk` form. Never use that form on a link to another switch: skipping the wait there can open a temporary loop. Current Catalyst IOS XE adds the word `edge` to these commands, as in `spanning-tree portfast edge trunk`. The labs use the 2960-style commands shown above.

**Try it.** (a) Does a PortFast port stop sending BPDUs? (b) A PortFast port with no BPDU guard receives a BPDU. What happens to the port, and to the line in the configuration? (c) The `detail` output for a host port reads `BPDU: sent 900, received 37`. What do you conclude? (d) A hypervisor on Fa0/8 needs VLANs 10 and 20 tagged. Which PortFast command does the port need? (e) A user plugs a laptop into an edge port. Why are the MAC address tables in the VLAN not flushed?

:::solution
(a) No. It still sends BPDUs and listens for them. PortFast only skips the wait before forwarding.

(b) The port loses operational edge status and behaves as a normal spanning-tree port. `spanning-tree portfast` stays in the configuration.

(c) Something behind the port speaks spanning tree, most likely a switch. A host port should receive none.

(d) `spanning-tree portfast trunk`. The plain form has no effect while the port is trunking.

(e) An edge port going up or down is not a topology change. Only a non-edge port moving to forwarding is one.
:::

## BPDU guard and errdisable recovery

**BPDU guard** enforces the rule that an edge port never hears a BPDU. Any BPDU triggers it; the BPDU does not have to advertise a better root. Suppose someone connects a switch with the default priority 32768 to a guarded port on SW1. That switch could never win the root election, but SW1 shuts the port anyway, because any switch on a host port can create a loop.

You can enable BPDU guard at two scopes:

- `spanning-tree bpduguard enable` is an interface command. It protects that port whether or not PortFast is on.
- `spanning-tree portfast bpduguard default` is a global command. It protects every port in the operational PortFast state and no others, so a trunk that is not PortFast is not covered.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/5
SW1(config-if)# spanning-tree bpduguard enable
SW1(config-if)# end
SW1# show interfaces status
```

A violation puts the interface into the **err-disabled** state. The whole port stops, for every VLAN it carries, and the switch logs the reason:

```output SW1 log after a BPDU arrives on Fa0/5
%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port FastEthernet0/5 with BPDU Guard enabled. Disabling port.
%PM-4-ERR_DISABLE: bpduguard error detected on Fa0/5, putting Fa0/5 in err-disable state
```

Read the two lines in order. The first, severity 2 (critical), comes from spanning tree and says why: a BPDU arrived on a port with BPDU guard. The second, from the port manager (`PM`), says what happened to the port. `show interfaces fastethernet0/5` then reports `FastEthernet0/5 is down, line protocol is down (err-disabled)`, and `show interfaces status err-disabled` lists every err-disabled port with its reason.

Read the log before you act. Several features use err-disable (port security in the next chapter is one), and only the message naming `bpduguard` tells you which one fired. Then remove the switch that sent the BPDU, or the violation repeats as soon as the port comes up. Finally, bounce the port: an err-disabled port stays down until you enter `shutdown` followed by `no shutdown`.

Manual recovery is always the same five steps:

1. `show interfaces status` finds the port in `err-disabled`.
2. `show logging` (or `show interfaces status err-disabled`) names the cause: `bpduguard`.
3. Remove the cause: unplug the switch, or move it to a properly configured interswitch port.
4. `shutdown`, then `no shutdown` on the interface.
5. `show interfaces status` shows `connected`, and the host can pass traffic again.

```ios SW1
SW1# configure terminal
SW1(config)# interface fastethernet0/5
SW1(config-if)# shutdown
SW1(config-if)# no shutdown
SW1(config-if)# end
SW1# show interfaces status
```

The alternative is automatic recovery, which takes two separate settings. `errdisable recovery cause bpduguard` tells the switch to re-enable ports that BPDU guard disabled once the recovery interval passes. `errdisable recovery interval 60` changes that interval for all causes; the range is `30`–`86400` seconds and the default is `300`. Recovery is off for every cause by default, and changing the interval does not turn it on. `show errdisable recovery` lists each cause as Enabled or Disabled.

```output SW1# show errdisable recovery
ErrDisable Reason            Timer Status
-----------------            --------------
arp-inspection               Disabled
bpduguard                    Enabled  ← automatic recovery on for this cause only
...
psecure-violation            Disabled  ← port security still needs manual recovery

Timer interval: 60 seconds  ← applies to every enabled cause

Interfaces that will be enabled at the next timeout:

Interface       Errdisable reason       Time left(sec)
---------       -----------------       --------------
Fa0/5           bpduguard                     41  ← retry in 41 seconds
```

When the timer expires the switch logs `%PM-4-ERR_RECOVER: Attempting to recover from bpduguard err-disable state on Fa0/5` and brings the port up. If the offending switch is still connected, its next BPDU err-disables the port again, so a port that flaps between up and err-disabled every interval tells you the cause is still there.

:::trap Restoring the port is not correcting the cause
Bouncing the port again, or shortening the recovery timer, does not make a prohibited switch acceptable on a host port. Remove the switch, or redesign the connection as an authorized interswitch link with the correct VLAN and STP policy.
:::

**Try it.** (a) A switch with priority `61440` is plugged into a port with BPDU guard. It could never become root. Does the guard act? (b) Gi0/2 is a trunk without PortFast, and the only protection configured is `spanning-tree portfast bpduguard default`. Is Gi0/2 covered? (c) `errdisable recovery interval 60` is configured and nothing else. BPDU guard disables Fa0/5. Does the port come back by itself? (d) With recovery enabled for `bpduguard`, Fa0/5 comes up and is disabled again about once a minute. What does that tell you? (e) Fa0/5 is `err-disabled`. How do you find out which feature did it, and why is that worth checking?

:::solution
(a) Yes. Any BPDU triggers BPDU guard, whatever it advertises.

(b) No. The global form covers ports in the operational PortFast state only.

(c) No. The interval sets the timer for every cause, but recovery has to be enabled for the cause with `errdisable recovery cause bpduguard`.

(d) The device that sends BPDUs is still connected. Each time the port comes up, the next BPDU disables it again. Remove the device.

(e) `show logging`, or `show interfaces status err-disabled`. Several features use err-disable, port security among them, and each has its own cause to remove before you bounce the port.
:::

## Root guard and root-placement boundaries

**Root guard** lets a downstream switch take part in spanning tree but never lets it become the root, or the path to the root, through the guarded port. You place it on the ports of your own switches that face switches which must stay subordinate. In Fig 15.1 that is ACCESS's port toward the lab switch. It never goes on ACCESS's uplink toward CORE, because that port must accept CORE's superior BPDUs.

```ios SW1
SW1# configure terminal
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# spanning-tree guard root
SW1(config-if)# end
SW1# show spanning-tree inconsistentports
```

Suppose the intended root has priority `24576` for VLAN 10 and a training switch arrives with priority `0`. Its BPDUs are superior. Without root guard, every switch would turn its root port toward the training room. With root guard, the guarded port becomes **root-inconsistent** for VLAN 10: the link stays up, the port blocks that VLAN, and the switch logs `%SPANTREE-2-ROOTGUARD_BLOCK`. The rest of the network keeps the real root. The training switch still believes it is root of its own small island, because root guard does not change the other switch's configuration.

Root guard acts per VLAN. In Rapid PVST+, if the training switch has priority 0 only in VLAN 10, VLAN 20 keeps forwarding on the same trunk. "VLAN 10 fails while VLAN 20 works" is therefore a root-guard clue, and it rules out BPDU guard, which takes down the whole port. In `show spanning-tree vlan 10` the port appears as `BKN*` with the type `*ROOT_Inc`.

The log names the port and the VLAN, once when the guard blocks and once when it releases:

```output SW1 log when SW3 claims root in VLAN 10
%SPANTREE-2-ROOTGUARD_BLOCK: Root guard blocking port GigabitEthernet0/1 on VLAN0010.
```

```output SW1# show spanning-tree vlan 10 (excerpt)
Interface           Role Sts Cost      Prio.Nbr Type
------------------- ---- --- --------- -------- --------------------------------
Fa0/5               Desg FWD 19        128.5    P2p Edge
Fa0/24              Root FWD 19        128.24   P2p
Gi0/1               Desg BKN*4         128.25   P2p *ROOT_Inc  ← blocked by root guard, link still up
```

The role stays `Desg`: root guard keeps the port in the role you designed and refuses to let it become a root port. `BKN` means broken, and the asterisk points you to the reason in the Type column.

Recovery is automatic. Once the superior BPDUs stop, the port leaves the root-inconsistent state, the switch logs `%SPANTREE-2-ROOTGUARD_UNBLOCK: Root guard unblocking port GigabitEthernet0/1 on VLAN0010.`, and STP returns the port to forwarding with no `shutdown` and `no shutdown`. The fix therefore belongs on the downstream switch: correct its priority or its cabling, and leave the guard in place. Root guard only reacts to BPDUs that arrive. BPDUs that go missing are loop guard's job.

**Try it.** SW1 Gi0/1 has root guard and faces SW3. The root, SW2, has priority `24576` in VLANs 10 and 20. (a) SW3 is given priority `4096` in VLAN 10 only. What happens on SW1 Gi0/1 in VLAN 10, and in VLAN 20? (b) What does `show interfaces status` report for Gi0/1 meanwhile? (c) How does `show spanning-tree vlan 10` list the port? (d) SW3's priority is put back to `32768`. What do you have to do on SW1? (e) Suppose instead that SW3 had been given `28672` in VLAN 10. Does root guard act?

:::solution
(a) In VLAN 10 the port becomes root-inconsistent and blocks. VLAN 20 keeps forwarding, because root guard acts per VLAN.

(b) `connected`. The link stays up; only the VLAN is blocked.

(c) As `Desg BKN*`, with `*ROOT_Inc` in the Type column.

(d) Nothing. When the superior BPDUs stop, SW1 logs `ROOTGUARD_UNBLOCK` and the port returns to forwarding by itself.

(e) No. `28682` is worse than the root's `24586`, so SW3's BPDUs are not superior, and root guard reacts to superior BPDUs only.
:::

## Loop guard and missing BPDUs

A blocked port stays blocked only because it keeps hearing a better BPDU from the other side of the link. If those BPDUs stop while the link stays up, STP assumes the neighbour has gone, makes the port designated and moves it to forwarding. If the neighbour is in fact still there and still forwarding, the loop that the port was preventing is now open. The classic cause is a one-way fibre fault: one strand fails, so a switch can still send on the link but no longer hears anything.

**Loop guard** stops that. On a point-to-point root or alternate port, when the expected BPDUs stop arriving, the port becomes **loop-inconsistent** instead of designated. It blocks that VLAN, logs `%SPANTREE-2-LOOPGUARD_BLOCK`, and returns to its normal role automatically when BPDUs resume.

Step by step on the lab line, with loop guard on SW3 Gi0/1, SW3's root port toward SW1:

1. SW1 stops sending BPDUs on Gi0/1, but the link stays up.
2. SW3 keeps the last BPDU for three hello intervals, about `6` seconds in Rapid PVST+, then discards it.
3. Without loop guard, SW3 would now make Gi0/1 designated and forward. With loop guard, Gi0/1 becomes loop-inconsistent and blocks VLAN 10 instead.
4. When SW1's BPDUs arrive again, the inconsistency clears and Gi0/1 returns to root forwarding.

```output SW3 log during and after the fault
%SPANTREE-2-LOOPGUARD_BLOCK: Loop guard blocking port GigabitEthernet0/1 on VLAN0010.
%SPANTREE-2-LOOPGUARD_UNBLOCK: Loop guard unblocking port GigabitEthernet0/1 on VLAN0010.
```

In `show spanning-tree vlan 10` the port shows `BKN*` with the type `*LOOP_Inc`, the loop-guard counterpart of root guard's `*ROOT_Inc`.

Loop guard tells you that BPDUs are missing, not why. The cause can be a one-way link, a neighbour that stopped sending, or a BPDU filter on the neighbour's port. Unplugging the cable does not test loop guard, because that takes the link down and STP reconverges in the normal way.

```ios SW3
SW3# configure terminal
SW3(config)# interface gigabitethernet0/1
SW3(config-if)# spanning-tree guard loop
SW3(config-if)# end
SW3# show spanning-tree inconsistentports
```

The global form is `spanning-tree loopguard default`, which enables loop guard on every point-to-point link. It does not disturb host ports: a port that never receives BPDUs is a designated port, and loop guard acts only on root and alternate ports that were receiving them. For the same reason it cannot catch a link that was one-way from the moment it came up.

Root guard and loop guard cannot both be active on one port; enabling one replaces the other. Root guard is for ports that should stay designated, and loop guard is for root and alternate ports. In Fig 15.1 they sit on different ports of ACCESS.

The lab creates the missing-BPDU condition with a BPDU filter, on a line of switches with no redundant link, so no loop can form. Packet Tracer does not accept `spanning-tree guard loop`, so that step needs CML or real switches, and it also has a paper version.

## BPDU filter: distinguish the two forms

BPDU filter is named in the v1.1 protection objective and not in the v2.0 one. Unlike the guards, it protects nothing: it stops a port from sending BPDUs and, in one form, from listening to them. The two forms behave very differently.

The interface command `spanning-tree bpdufilter enable` is unconditional. The port sends no BPDUs and ignores any it receives, whether or not PortFast is on. Spanning tree is in effect switched off on that port, so if the port ever joins a redundant path to another switch, nothing blocks the loop.

The global command `spanning-tree portfast bpdufilter default` applies only to operational PortFast ports. Such a port sends a few BPDUs at link-up and then stops sending. If it receives a BPDU, it loses PortFast status, filtering ends and normal STP runs on the port. A switch plugged into that port is still detected, which makes the global form the safer of the two.

Do not add the interface filter to a host-port template that also has BPDU guard. The filter wins: BPDUs are dropped before BPDU guard sees them, so the port never err-disables. And when BPDUs seem to be missing on a link, which is loop guard's symptom, look for a filter on the sending switch and remove it.

**Try it.** (a) Loop guard is on SW3 Gi0/1, and someone unplugs the cable to SW1. Does loop guard act? (b) `spanning-tree loopguard default` is entered globally. Host ports never hear BPDUs. Do they become loop-inconsistent? (c) A port has `spanning-tree guard loop`, and you add `spanning-tree guard root`. Which is active? (d) A host port has both `spanning-tree bpdufilter enable` and `spanning-tree bpduguard enable`, and a user plugs in a switch. What happens? (e) Which form of BPDU filter still notices a switch on a PortFast port, and how?

:::solution
(a) No. The link goes down, and spanning tree reconverges in the normal way. Loop guard is for BPDUs that stop while the link stays up.

(b) No. A host port is designated. Loop guard acts on root and alternate ports that were receiving BPDUs.

(c) Root guard only. The two cannot be active on one port, and enabling one replaces the other.

(d) Nothing visible. The filter drops the BPDUs before BPDU guard sees them, so the port stays up. Spanning tree is in effect off on that port, and a loop through it would not be blocked.

(e) The global form, `spanning-tree portfast bpdufilter default`. When such a port receives a BPDU it loses PortFast status, the filtering ends and normal spanning tree runs on it.
:::

## Verify and troubleshoot

The first question is whether the whole port is down or one VLAN is blocked. These two outputs show the difference.

```output SW1# show interfaces status
Port      Name               Status       Vlan       Duplex  Speed Type
Fa0/5                        err-disabled 10           auto   auto 10/100BaseTX  ← whole interface disabled; inspect the cause
```

```output SW1# show spanning-tree inconsistentports
Name                 Interface                Inconsistency
-------------------- ------------------------ ------------------
VLAN0010             GigabitEthernet0/1        Root Inconsistent  ← superior information at a guarded boundary
Number of inconsistent ports (segments) in the system : 1
```

| Feature | Trigger | Result | Recovery |
|---|---|---|---|
| BPDU guard | Any BPDU received | Port err-disabled, all VLANs | `shutdown` and `no shutdown`, or errdisable recovery if enabled |
| Root guard | Superior BPDU received | Root-inconsistent, that VLAN | Automatic when the superior BPDUs stop |
| Loop guard | BPDUs stop on a root or alternate port | Loop-inconsistent, that VLAN | Automatic when BPDUs resume |

Work through the evidence in this order:

1. `show interfaces status` separates `err-disabled` from `notconnect` (no link), `disabled` (administratively shut down) and `connected`.
2. If the port is err-disabled, `show logging` displays the switch's stored log messages; find the one that names the port and the cause. An err-disabled port also drops out of `show spanning-tree` output. Its configuration is still there.
3. If the port is connected but a VLAN fails, use `show spanning-tree inconsistentports` and `show spanning-tree vlan 10`. For Root Inconsistent, find the downstream switch that is sending superior BPDUs. For Loop Inconsistent, find out why BPDUs stopped: check the neighbour's port for a BPDU filter, then the link itself.
4. `show spanning-tree summary` shows which global defaults are on (PortFast, BPDU guard, BPDU filter, loop guard). `show spanning-tree interface fastethernet0/5 detail` shows what applies to one active port.

| Symptom | Check | Cause and fix |
|---|---|---|
| Host port `err-disabled`; log names `bpduguard` | `show logging`, then what is plugged in | A switch, or a PC bridging two NICs, sent BPDUs. Remove it, then `shutdown` / `no shutdown` |
| Port comes back every 5 minutes, then err-disables again | `show errdisable recovery` | Timed recovery is on but the BPDU source is still connected |
| Trunk up, one VLAN fails across it; `*ROOT_Inc` | `show spanning-tree inconsistentports` on the guarding switch | Downstream switch has a better priority in that VLAN. Raise its priority; keep root guard |
| Trunk up, VLAN blocked; `*LOOP_Inc` | `show spanning-tree inconsistentports`, then the neighbor's port configuration | BPDUs stopped: interface BPDU filter on the neighbor, or a one-way link |
| Host waits about 30 seconds for the network after link-up | Type column lacks `Edge` | PortFast missing, or the port is trunking without the `trunk` form |
| PortFast configured, but Type no longer shows `Edge` | `BPDU: received` count in the `detail` output | A BPDU arrived and removed operational edge status; find the switch behind the port |
| BPDU guard configured, a switch is connected, yet nothing happens | Running configuration of the port | Interface BPDU filter drops the BPDUs before BPDU guard sees them, or the device sends no BPDUs, as many unmanaged switches do |

**Worked diagnosis 1.** A user on SW1 Fa0/5 reports no network. `show interfaces status` shows Fa0/5 `err-disabled`; the log shows `%SPANTREE-2-BLOCK_BPDUGUARD ... FastEthernet0/5`. The whole port is down, so this is BPDU guard, not a VLAN problem. Under the desk you find a small switch the user added for a second PC. Remove it (or have the port reconfigured as an authorized uplink), then bounce Fa0/5 and confirm `connected`.

**Worked diagnosis 2.** PC-A on SW1 reaches PC-B on SW2, but not SW3's SVI `10.0.10.3`. SW1 Gi0/1 is `connected`, so no port is err-disabled. `show spanning-tree inconsistentports` on SW1 lists `VLAN0010 GigabitEthernet0/1 Root Inconsistent`, and `show spanning-tree vlan 10` on SW3 says `This bridge is the root`. SW3 has a lower priority than SW2 in VLAN 10. Root guard has done its job; the fix is `spanning-tree vlan 10 priority 28672` on SW3, after which SW1 logs `ROOTGUARD_UNBLOCK` with no action on SW1.

**Try it.** SW3 Gi0/1 is `connected`. On SW3, `show spanning-tree inconsistentports` lists `VLAN0010 GigabitEthernet0/1 Loop Inconsistent`, and SW1's running configuration shows `spanning-tree bpdufilter enable` under Gi0/1. Which feature acted, where is the fault, and what restores service?

:::solution
Loop guard on SW3 acted, because SW3 stopped receiving BPDUs on its root port. The fault is on SW1: its interface BPDU filter stops it sending BPDUs. Remove it with `no spanning-tree bpdufilter` on SW1 Gi0/1; BPDUs resume and SW3 unblocks automatically. Nothing on SW3 needs to change, and no port needs bouncing.
:::

After recovery, check two things: the root bridge and port roles are the ones you intended, and users can pass traffic. A port that is up again proves neither. Save the corrected configuration only, with any test settings removed. The exam points below sum up what to recall without the outputs in front of you.

## Exam focus

- PortFast gives an edge port immediate forwarding. STP still runs, and a received BPDU removes operational edge status even though the command stays configured.
- Interface BPDU guard works with or without PortFast; the global default covers operational PortFast ports only.
- Any received BPDU triggers BPDU guard; a superior BPDU triggers root guard; missing BPDUs trigger loop guard.
- BPDU guard err-disables the whole port. Root and loop inconsistency block one VLAN's instance in Rapid PVST+ and clear automatically.
- Remove the cause before manual or automatic errdisable recovery. The interval defaults to 300 seconds, and recovery is off until you enable the cause.
- Put root guard on designated ports facing switches that must not become root, and loop guard on point-to-point root and alternate ports.
- Root guard and loop guard are mutually exclusive on one interface.
- Recognise the logs: `BLOCK_BPDUGUARD` with `PM-4-ERR_DISABLE`, `ROOTGUARD_BLOCK`, `LOOPGUARD_BLOCK`, and `PM-4-ERR_RECOVER` for timed recovery.
- For v1.1, the global BPDU filter stops when a BPDU arrives; the interface BPDU filter never does.
