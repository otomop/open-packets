---
id: ntp-syslog-snmp
number: 27
title: NTP, syslog and SNMP
subtitle: Synchronize clocks, interpret events, and read management data with the right context.
part: services
domain: aiops
minutes: { lesson: 135, lab: 55 }
summary: Configure NTP client and server roles, interpret syslog content and thresholds, and explain how SNMP polling, notifications and security support network operations.
objectives:
  v1: ["4.2", "4.4", "4.5"]
  v2: ["5.4", "5.6"]
prereqs: [ios-essentials, tcp-udp-ports, nat-pat]
sectionIds:
  Time, events and measurements: why-time-logs-and-counters-belong-together
  Understand NTP sources and stratum: ntp-stratum-and-the-time-hierarchy
  Configure and verify NTP: configuring-and-verifying-ntp-on-ios
  Read syslog messages: syslog-severity-facility-and-the-anatomy-of-a-message
  Select logging destinations and thresholds: where-messages-go-the-four-logging-destinations
  Understand SNMP operations and security: snmp-managers-agents-and-the-mib
sources:
  - { title: "Cisco: SNMP community source restriction and v3 protections", url: "https://www.cisco.com/c/en/us/support/docs/ip/simple-network-management-protocol-snmp/20370-snmpsecurity-20370.html" }
  - { title: "Cisco IOS XE 17: Network Time Protocol", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/syst-mgmt/b-system-management/m_bsm-time-calendar-set.html" }
  - { title: "Cisco: Verify NTP associations", url: "https://www.cisco.com/c/en/us/support/docs/technical-details/220303-verify-ntp-status-with-the-show-ntp-asso.html" }
  - { title: "Cisco: NTP command reference", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/bsm/command/bsm-cr-book/bsm-cr-n1.html" }
  - { title: "Cisco Catalyst 9300, 17.12: System message logs", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/sys_mgmt/b_1712_sys_mgmt_9300_cg/configuring_system_message_logs.html" }
  - { title: "Cisco: Secure SNMP", url: "https://www.cisco.com/c/en/us/support/docs/ip/simple-network-management-protocol-snmp/20370-snmpsecurity-20370.html" }
  - { title: "RFC 5905: NTPv4", url: "https://www.rfc-editor.org/rfc/rfc5905.html" }
  - { title: "RFC 9109: NTP client port randomization", url: "https://www.rfc-editor.org/rfc/rfc9109.html" }
  - { title: "RFC 5424: Syslog protocol", url: "https://www.rfc-editor.org/rfc/rfc5424.html" }
  - { title: "RFC 3416: SNMP operations", url: "https://www.rfc-editor.org/rfc/rfc3416.html" }
  - { title: "RFC 3417: SNMP transport mappings", url: "https://www.rfc-editor.org/rfc/rfc3417.html" }
  - { title: "RFC 3418: SNMP management information", url: "https://www.rfc-editor.org/rfc/rfc3418.html" }
---

A branch loses its WAN link at 09:15 and recovers a minute later. Afterwards you are asked what happened. The router's log holds a link-down message, but its clock says 1 March 1993. The monitoring system shows the interface up at 09:15 and up again at 09:16. Every record is true, and none can be placed against the others, so you cannot say what happened first.

Three management services solve this. NTP gives every device the same clock. Syslog records events as they happen, each with a severity. SNMP lets a monitoring station read counters and state from a device and receive alerts from it. Building on the device access from Chapter 8 and the UDP ports from Chapter 6, you will configure NTP in client and server roles, read any syslog message and predict where it is sent, and explain what SNMP's versions and messages do.

## Time, events and measurements

:::facts
- **NTP** synchronizes time; its server service uses UDP 123. Cisco associations commonly use port 123 at both ends, but other client implementations can randomize their source port.
- **Syslog** reports events. Conventional UDP syslog uses destination port 514. Severity values run from 0, most severe, through 7, debugging.
- **SNMP** reads or changes exposed management objects and sends notifications. Common UDP destinations are 161 for agent requests and 162 for notification receivers.
- A working ping confirms that particular ICMP exchange. It does not establish NTP, syslog or SNMP service availability.
- Compare clocks and time zones before correlating records from different devices.
:::

Take the 09:15 outage again. **NTP**, the Network Time Protocol, keeps device clocks in step, so that a timestamp on one device means the same moment on another. It explains nothing by itself, but without it the other two services cannot be compared.

**Syslog** is the device's own account of events: an interface changed state, a neighbor went down, someone changed the configuration. **SNMP**, the Simple Network Management Protocol, works the other way round: a management station asks the device for values such as interface counters, usually every few minutes, and builds trends from them. The two complement each other. A poll every minute can miss a link that dropped for 15 seconds, and the syslog message catches it. The log message does not say how much traffic the link was carrying, and the counters do.

For the v1.1 exam you configure and verify NTP in client and server mode, explain SNMP, and describe syslog facilities and severity levels. The v2.0 exam keeps SNMP and asks you to interpret syslog messages.

## Understand NTP sources and stratum

An NTP client sends its server a small UDP packet stamped with the client's time, and the server returns it with its own timestamps added. From those times the client works out its **offset** from the server and the delay on the path, then adjusts its clock gradually. It repeats this at every poll interval and needs several good exchanges before it declares itself synchronized, so a new association takes a few minutes to settle.

**Stratum** says how many NTP steps a device is from a reference clock. The reference itself, such as an atomic clock or GPS receiver, is stratum 0 and is not on the network. A server attached directly to it is stratum 1. Every device that synchronizes to a server reports that server's stratum plus one. Usable values run from 1 to 15, and 16 means unsynchronized.

| Example | Reported stratum | Interpretation |
|---|---:|---|
| Server directly using the stated reference | 1 | First network time source in this hierarchy |
| R1 synchronized to that server | 2 | One NTP association further downstream |
| R2 synchronized to R1 | 3 | Another association downstream |
| Device without usable synchronization | 16 | Not a valid synchronized source for a client |

```diagram
{"type":"topology","title":"A synchronized NTP hierarchy","caption":"These are NTP associations, not counts of routers along the IP path. A device can receive time and serve downstream clients.","nodes":[{"id":"S","kind":"server","label":"Reference server","sub":"stratum 1","x":2,"y":3},{"id":"R1","kind":"router","label":"R1","sub":"stratum 2","x":6,"y":3},{"id":"R2","kind":"router","label":"R2","sub":"stratum 3","x":10,"y":3}],"links":[{"from":"S","to":"R1","label":"NTP","accent":true},{"from":"R1","to":"R2","label":"NTP"}]}
```

Stratum counts NTP associations, not routers on the path: a client ten router hops from a stratum 1 server is still stratum 2. When a client has several servers configured, it prefers the lowest stratum among those it judges trustworthy. A clock set by hand can also show the right time without being synchronized to anything, so read the synchronization state and the selected source instead of judging by the displayed time.

An IOS device takes part in NTP in one of three roles, and each is set by a different command:

| Role | Command | What happens |
|---|---|---|
| Client | `ntp server 10.60.0.1` | This device takes time from 10.60.0.1 and never gives time back to it |
| Server | None beyond being synchronized, or `ntp master` | Any synchronized device answers clients that ask it |
| Peer | `ntp peer 10.60.0.3` | Two devices at a similar level exchange time, and either can synchronize the other |

Peers suit two core routers that each have their own upstream servers: if one router loses its upstream, it can take time from the other. A client is one-way by design, so a faulty client can never pull its server off the right time.

**Try it.** (a) R1 synchronizes to a stratum 2 server, and R2 synchronizes to R1. What stratum does each report? (b) R3 is eight router hops from a stratum 1 server and synchronizes to it directly. What is R3's stratum? (c) A router reports stratum 16. What does that say, and can a client synchronize to it? (d) A clock was set by hand and shows the right time. Is the router synchronized? (e) Two core routers each have their own upstream server and should back each other up. Which command links them, and why not `ntp server` in both directions?

:::solution
(a) R1 reports 3 and R2 reports 4. Each device reports its server's stratum plus one.

(b) 2. Stratum counts NTP associations, not routers on the path.

(c) It is unsynchronized. A client cannot use it as a source.

(d) No. A clock set by hand is not synchronized to anything. Read the synchronization state and the selected source, not the displayed time.

(e) `ntp peer`, with the other router's address. Peers exchange time, and either can synchronize the other. A client takes time and never gives any back.
:::

## Configure and verify NTP

`ntp server` makes a router an NTP client of the address you name:

```ios R2
R2# configure terminal
R2(config)# ntp server 10.60.0.1
R2(config)# end
R2# show ntp status
R2# show ntp associations
R2# show clock detail
```

That one command also covers the server role. An IOS device that is synchronized answers NTP requests from other devices automatically, so R2 becomes a server for anything that points `ntp server` at it. This is what the objective means by client and server mode: the same router is a client of its upstream source and a server to the devices downstream.

`ntp master` is for the top of the hierarchy when no external source exists, as in an isolated lab. It tells the router to trust its own clock and serve it. Set the clock first:

```ios R1
R1# clock set 12:00:00 20 Sep 2026
R1# configure terminal
R1(config)# ntp master 8
R1(config)# end
R1# show ntp status
```

`ntp master 8` serves the local clock at stratum 8, so a client synchronized to it reports 9. With no number the default is also 8. The high number is deliberate: if a real source becomes reachable, its lower stratum is preferred. The command does not make the clock accurate. It serves whatever time you typed, so it is not a repair for a router that has lost its real source.

Output for the stated local-master lab:

```output R2 NTP verification (excerpts)
Clock is synchronized, stratum 9, reference is 10.60.0.1  ← local device's state

  address         ref clock       st   when   poll reach  delay  offset   disp
*~10.60.0.1       127.127.1.1      8     28     64   377  1.000   0.200   0.230
 * sys.peer, ~ configured
```

`show ntp status` describes this router: synchronized or not, its own stratum and the server it follows. `show ntp associations` describes the servers. The `st` column is the server's stratum, `*` marks the server currently selected and `~` marks one that was configured by hand. `ref clock` is where that server gets its time; `127.127.1.1` is how IOS names a router's own clock and is not an address to ping.

The full `show ntp status` on R2 has more lines. Three answer the exam's questions and the rest describe clock quality:

```output R2# show ntp status
Clock is synchronized, stratum 9, reference is 10.60.0.1  ← state, own stratum, selected server
nominal freq is 250.0000 Hz, actual freq is 250.0000 Hz, precision is 2**10
ntp uptime is 150000 (1/100 of seconds), resolution is 4000
reference time is EE5A4E12.3D70A3D7 (12:20:34.240 UTC Sun Sep 20 2026)  ← last update from the server
clock offset is 0.2000 msec, root delay is 1.00 msec  ← offset: how far R2 differs from the server
root dispersion is 3.50 msec, peer dispersion is 0.23 msec
loopfilter state is 'CTRL' (Normal Controlled Loop), drift is 0.000000000 s/s
system poll interval is 64, last update was 28 sec ago.  ← poll interval in seconds
```

The first line is the one to read first. An unsynchronized router shows `Clock is unsynchronized, stratum 16, no reference clock`. **Offset** is the measured difference between R2's clock and its server, and **root delay** is the round-trip delay all the way to the reference at the top of the hierarchy. Both should be small, a few milliseconds on a LAN.

The association line reads left to right:

| Field | Value above | Meaning |
|---|---|---|
| Tally code | `*~` | `*` selected server (sys.peer), `~` configured by hand. IOS also prints `#` selected, `+` candidate, `-` outlier and `x` falseticker, a server whose time disagrees with the others |
| `address` | `10.60.0.1` | The server or peer |
| `ref clock` | `127.127.1.1` | Where that server gets its time |
| `st` | `8` | The server's stratum, not this router's |
| `when` | `28` | Seconds since the last reply |
| `poll` | `64` | Seconds between polls; IOS raises it from 64 towards 1024 as the clock settles |
| `reach` | `377` | The last eight polls, in octal |
| `delay`, `offset`, `disp` | `1.000 0.200 0.230` | Round-trip delay, clock difference and estimated error, in milliseconds |

`reach` records the last eight polls as eight bits, a 1 for each reply and a 0 for each miss, and displays them in octal. Eight replies in a row are `11111111`, which is octal `377`. A new association climbs through `1, 3, 7, 17, 37, 77, 177, 377` as replies arrive, and `0` means none of the last eight polls was answered. `poll` is the current interval in seconds.

To decode a value, write each octal digit as bits (the first digit has two bits, the others three), then read the rightmost bit as the newest poll:

- **`376`**: `3 7 6` → `11 111 110`. Seven older polls answered, the newest one missed. One lost packet, or the server has just stopped answering; check again in one poll interval.
- **`357`**: `3 5 7` → `11 101 111`. The newest four polls answered, the one before them missed, and the three oldest answered. A single loss in the past, now recovered.

**Try it.** An association shows `reach 17` five minutes after you entered `ntp server`. What does it mean, and is anything wrong?

:::solution
`17` is `00 001 111`: the four newest polls were answered and nothing is recorded before them. This is a new association that has received four replies, not a fault. If the value were `360`, `11 110 000`, the four newest polls failed after four good ones: the server or the path has just broken.
:::

:::trap Reachability and synchronization are different
A nonzero reach means replies are arriving. It does not mean the server has been selected: look for the `*` and for `Clock is synchronized`. A reach of zero when ping works means ICMP gets through and NTP does not. Check that the server is itself synchronized, that UDP 123 is permitted, and that the association has had time to converge.
:::

Three optional commands appear in real configurations. `ntp source loopback0` sends NTP packets from a stable loopback address. `ntp authenticate`, with `ntp authentication-key` and `ntp trusted-key`, makes a client accept time only from servers that share a key; it does not encrypt the exchange. `ntp update-calendar` copies NTP time to the hardware clock on platforms that have one.

Authentication protects the client from a false time source. An attacker who could feed R2 a wrong clock would make its logs and certificates useless. With a shared key, each side adds a hash computed from the packet and the key, and the receiver accepts only packets whose hash it can reproduce. The key itself never crosses the network. The configuration takes four lines on the client and two on the server:

```ios R1
R1(config)# ntp authentication-key 1 md5 NtpLab27
R1(config)# ntp trusted-key 1
```

```ios R2
R2(config)# ntp authentication-key 1 md5 NtpLab27
R2(config)# ntp trusted-key 1
R2(config)# ntp authenticate
R2(config)# ntp server 10.60.0.1 key 1
```

`ntp authentication-key 1 md5 NtpLab27` defines key number 1 and its secret; the number and the secret must match on both routers. `ntp trusted-key 1` says which defined keys this router accepts. `ntp authenticate` switches checking on; without it the keys are defined but ignored. `key 1` on the `ntp server` line tells R2 which key to use with that server. R1 trusts the key too: Cisco's examples configure it on both devices, and in Packet Tracer the server rejects every keyed request without it.

The classic fault is a key number or secret that differs by one character. The server cannot verify the client's request, so it answers with a **crypto-NAK**, a reply that carries no usable time and says only that authentication failed, and the client discards it. Reach stays at 0, the association never gets its `*`, and the `ref clock` column of `show ntp associations` reads `.AUTH.`, although ping and UDP 123 both work.

`show clock detail` confirms the result from the clock's side:

```output R2# show clock detail
12:20:34.240 UTC Sun Sep 20 2026
Time source is NTP  ← set by NTP, not by hand
```

After `clock set` alone the second line reads `Time source is user configuration`, and a router that has never been set shows `No time source` with an asterisk before the time.

## Read syslog messages

Every IOS log message has the same shape: an optional sequence number, a timestamp, then `%FACILITY-SEVERITY-MNEMONIC: description`. Once you can pick out those fields you can read any message, including ones you have never seen.

```output IOS event
000045: Sep 20 12:07:41.123 UTC: %SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.60.0.60)
```

`SYS` is the facility, the part of IOS that generated the message. `5` is the severity. `CONFIG_I` is the mnemonic, a short code for the event. The description says that someone left configuration mode: here `admin`, on line vty0 from 10.60.0.60, which is a remote session even though the fixed wording says “from console”. The message records that a configuration session ended, not which commands were entered.

| Field | In the example | Where it comes from |
|---|---|---|
| Sequence number | `000045:` | Present only with `service sequence-numbers`; a gap shows that messages were lost or filtered |
| Timestamp | `Sep 20 12:07:41.123 UTC:` | `service timestamps log`; accurate only if the clock is, which is NTP's job |
| Facility | `SYS` | The IOS component that raised the event, such as `LINK`, `LINEPROTO`, `OSPF` |
| Severity | `5` | 0 to 7, fixed for each message type |
| Mnemonic | `CONFIG_I` | A code that names the event within the facility |
| Description | `Configured from console by …` | Free text with the details: interface, neighbor, user, address |

Two more messages, read the same way:

- `%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down`: facility LINK, severity 3 (errors), mnemonic UPDOWN. The physical link on Gi0/1 went down.
- `%OSPF-5-ADJCHG: Process 1, Nbr 10.0.0.2 on GigabitEthernet0/0 from FULL to DOWN, Neighbor Down: Dead timer expired`: facility OSPF, severity 5 (notifications), mnemonic ADJCHG. An OSPF adjacency was lost because no Hello arrived within the dead interval, the timer Chapter 21 explained.

| Level | IOS keyword | Meaning |
|---|---|---|
| 0 | emergencies | System unusable |
| 1 | alerts | Immediate action required |
| 2 | critical | Critical condition |
| 3 | errors | Error condition |
| 4 | warnings | Warning condition |
| 5 | notifications | Normal but significant condition |
| 6 | informational | Informational message |
| 7 | debugging | Debug-level detail |

Lower numbers are more severe, and you need all eight names in order. A common memory aid is “Every Awesome Cisco Engineer Will Need Ice cream Daily”. The severity is fixed by the message type, not by the damage done: `%LINEPROTO-5-UPDOWN` is level 5 whether the interface is a test loopback or the only WAN link.

An asterisk before a timestamp, as in `*Mar  1 00:04:12`, means the router does not consider its clock authoritative because the time has not been set or synchronized. Treat such timestamps as unreliable and check `show clock detail`. `service timestamps log datetime msec` only changes how the time is printed, adding the date and milliseconds. The alternative, `service timestamps log uptime`, prints the time since the last reload, such as `1d02h:`, which cannot be compared between devices. Add `localtime` to print the zone set by `clock timezone` instead of UTC, and `show-timezone` to print the zone's name after the time, so that a reader in another region knows which clock the message used.

The word **facility** has a second meaning. When a message is sent to a syslog server, the packet carries a numeric syslog facility that the server uses to sort messages, and this is separate from the `SYS` or `LINK` in the text. Cisco devices send as `local7` (facility 23) unless `logging facility` changes it. The packet combines both numbers into one priority value, `facility × 8 + severity`, so a severity 5 message sent as local7 arrives marked `<189>`: `23 × 8 + 5 = 189`.

Here are three more messages for you to read on your own, two from R2's log and one from R3's:

```output Log excerpts
R2  000112: Sep 20 14:02:09.412 UTC: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to down
R2  000115: Sep 20 14:02:31.870 UTC: %SYS-5-CONFIG_I: Configured from console by admin on vty0 (10.60.0.60)
R3  *Mar  1 00:04:12.006: %LINK-3-UPDOWN: Interface GigabitEthernet0/2, changed state to up
```

**Try it.** For the messages above: (a) Name the facility, the severity number with its keyword, and the mnemonic of the first message. (b) R2's sequence numbers jump from `000112` to `000115`. What does the gap tell you? (c) What does the asterisk before R3's timestamp mean? (d) Suppose the link behind the first message is the site's only WAN link. Does that make the message more severe than level 5? (e) R3's message is sent to the server as `local7`. Which priority value does the packet carry?

:::solution
(a) Facility `LINEPROTO`, severity 5 (notifications), mnemonic `UPDOWN`.

(b) Messages `000113` and `000114` were generated and are missing here: lost or filtered.

(c) R3 does not consider its clock authoritative. The time has not been set or synchronized, so the timestamp cannot be compared with R2's. Check `show clock detail` on R3.

(d) No. The severity is fixed by the message type, not by the damage done.

(e) It is a level 3 message, so `23 × 8 + 3 = 187`, shown as `<187>`.
:::

## Select logging destinations and thresholds

IOS can send each message to four places, and each has its own on/off setting and severity threshold. `show logging` lists all four.

| Destination | Typical controls | What to verify |
|---|---|---|
| Console | `logging console` | Enabled state and threshold |
| Remote terminal session | `logging monitor`; `terminal monitor` | Global threshold and this session's subscription |
| Memory buffer | `logging buffered`; `show logging` | Size, threshold, retained interval |
| Remote collector | `logging host`; `logging trap` | Destination, transport, threshold and actual reception |

A threshold names the least severe level a destination accepts; that level and everything more severe get through. `logging trap warnings` therefore sends levels 0–4 to the server and holds back 5–7. It does not mean “only warnings”. Despite its name, `logging trap` sets the threshold for the syslog server and has nothing to do with SNMP traps.

The defaults explain most surprises. Console, monitor and buffer default to level 7, debugging, so they show everything. The syslog server defaults to level 6, informational, so debug output is never sent to it unless you lower the threshold to `debugging`. Console logging is on by default; a remote session sees messages only after `terminal monitor`; the server receives nothing until a `logging host` line exists.

Work two thresholds through. With `logging trap warnings` (4), which of `%LINK-3-UPDOWN`, `%SEC_LOGIN-4-LOGIN_FAILED` and `%LINEPROTO-5-UPDOWN` reach the server? Levels 3 and 4 are at or below 4, so the first two are sent and the level 5 message is not. Now set `logging console errors` (3) and shut an interface: the console no longer shows `%LINK-5-CHANGED`, because 5 is above 3, while `%LINK-3-UPDOWN` for a failed cable would still appear. The rule in one line: a message passes when its number is less than or equal to the threshold's number.

```ios R2
R2# configure terminal
R2(config)# service timestamps log datetime msec
R2(config)# service sequence-numbers
R2(config)# logging buffered 16384 informational
R2(config)# logging host 10.60.0.50
R2(config)# logging trap informational
R2(config)# logging monitor informational
R2(config)# end
R2# show logging
```

`show logging` confirms every destination at once:

```output R2# show logging (start)
Syslog logging: enabled (0 messages dropped, 0 messages rate-limited, 0 flushes, 0 overruns, xml disabled, filtering disabled)
    Console logging: level debugging, 42 messages logged, xml disabled,  ← console threshold
                     filtering disabled
    Monitor logging: level informational, 0 messages logged, xml disabled,  ← vty threshold; 0 until a session runs terminal monitor
                     filtering disabled
    Buffer logging:  level informational, 12 messages logged, xml disabled,  ← RAM buffer threshold
                    filtering disabled
    Trap logging: level informational, 15 message lines logged  ← syslog server threshold
        Logging to 10.60.0.50  (udp port 514, audit disabled,  ← server address and transport
              link up),
              15 message lines logged,
              0 message lines rate-limited,
              0 message lines dropped-by-MD,
              xml disabled, sequence number disabled

Log Buffer (16384 bytes):  ← buffer size; the stored messages follow
```

Read the level on each destination line against your intent: here the console still shows everything, while the buffer, the vty sessions and the server take levels 0 to 6. `message lines logged` under the host counts messages the router sent, not messages the server received.

Console messages appear on the console port automatically. An SSH or Telnet session shows nothing until you type `terminal monitor` in that session, which is why a remote engineer can miss messages that a console user sees; `terminal no monitor` turns the display off again. `logging synchronous`, a line command, reprints the command you were typing after a message interrupts it. It does not change what is logged.

The buffer lives in RAM. It has a fixed size, so new messages overwrite the oldest, and a reload empties it. A syslog server keeps messages off the device, which is the reason to configure one. Messages travel to it over UDP 514 with no acknowledgment, so the router cannot tell whether they arrived. Check on the server.

**Try it.** (a) With `logging trap errors`, which of a level 2, a level 3 and a level 5 message reach the server? (b) No `logging trap` line is configured, and you run a `debug` command. Do the debug messages reach the server? (c) You are connected by SSH, shut an interface, and see no message. A colleague on the console sees it. What is missing? (d) After a reload, yesterday's messages are gone from `show logging`. Why, and where should they have been kept? (e) `show logging` reports `15 message lines logged` under the host. Does that prove the server holds 15 messages?

:::solution
(a) Levels 2 and 3. `errors` is level 3, and a message passes when its number is 3 or lower.

(b) No. The server's default threshold is 6, informational, and debug messages are level 7. `logging trap debugging` would send them.

(c) `terminal monitor` in your session. Console messages appear automatically; a remote session has to ask for them.

(d) The buffer is in RAM and a reload empties it. A syslog server keeps messages off the device.

(e) No. It counts what the router sent. Syslog over UDP 514 has no acknowledgment, so check on the server.
:::

## Understand SNMP operations and security

Syslog tells you what a device chose to report. SNMP lets a monitoring station ask. The station is the **manager**, often called an NMS (network management station), and software on each device, the **agent**, answers it. What can be asked is defined by the **Management Information Base (MIB)**, a catalogue of the variables a device exposes, such as its name, uptime and per-interface counters. Each variable is named by an **object identifier (OID)**, a dotted string of numbers such as `1.3.6.1.2.1.1.5.0` for the device name. Single values end in `.0`. Values in a table, such as interface counters, end in a row index, which is not necessarily the port number.

| Operation | Purpose | Common UDP direction |
|---|---|---|
| Get | Read requested object instances | Manager to agent destination 161 |
| GetNext | Read the next instance lexicographically | Manager to agent destination 161 |
| GetBulk | Retrieve successive values efficiently | Manager to agent destination 161 |
| Set | Request a permitted change to writable objects | Manager to agent destination 161 |
| Response | Return values, status or an error | Back to the requester's source endpoint |
| Trap | Send a notification without protocol acknowledgment | Agent to receiver destination 162 |
| Inform | Send a notification that expects a Response | Sender to receiver destination 162 |

The first four rows are polling: the manager asks and the agent answers. Trap and Inform run the other way and let the agent report an event without waiting to be asked. A Trap is sent once and never acknowledged, so a lost Trap goes unnoticed. An Inform is acknowledged with a Response and is sent again if none arrives. An agent sends only the notifications it has been configured to send.

Follow one poll and one notification in this chapter's lab. PC1 (10.60.0.60) is the manager and R2 (10.60.0.2) the agent.

1. PC1 sends a Get to 10.60.0.2, UDP port 161, naming OID `1.3.6.1.2.1.1.5.0` and carrying the community `LABREAD`.
2. R2 checks the community and the ACL attached to it, finds the object in its MIB and sends a Response back to PC1's source port: `1.3.6.1.2.1.1.5.0 = R2`.
3. PC1 sends a GetNext for the same OID. R2 returns the next object in OID order, `1.3.6.1.2.1.1.6.0`, sysLocation, with the value `Training rack`. Repeated GetNext requests walk a whole branch of the MIB without the manager knowing every OID in advance; a "MIB walk" works this way.
4. Later Loopback99 on R2 is shut down. If R2 has been told to send traps to PC1, it sends a Trap to 10.60.0.60, UDP port 162, at once, without waiting for the next poll. PC1 sends nothing back.

The number `1.3.6.1.2.1` is the standard MIB-2 branch that every agent supports; `.1` under it is the `system` group, and `.5.0` is the single instance of sysName. Vendors add their own objects under `1.3.6.1.4.1`, the private enterprises branch, followed by the vendor's number, `9` for Cisco.

The versions differ mainly in security. **SNMPv1 and v2c** authenticate with a **community string**, a shared password sent in clear text in every packet. A read-only (`ro`) community allows the read operations; a read-write (`rw`) community also allows Set. Anyone who captures the string can use it. v2c adds GetBulk, Inform and 64-bit counters to v1 and keeps the same weak security.

**SNMPv3** replaces communities with users and adds two protections. **Authentication** proves who sent a message and that it was not altered. **Privacy** encrypts the contents. Three security levels combine them:

| Level | Authentication | Privacy/encryption |
|---|---|---|
| noAuthNoPriv | No cryptographic message authentication | No |
| authNoPriv | Yes | No |
| authPriv | Yes | Yes |

SNMPv3 encrypts only at `authPriv`; “v3 is always encrypted” is a common wrong answer. Groups and views then define which objects a user may read or write.

| | SNMPv1 | SNMPv2c | SNMPv3 |
|---|---|---|---|
| Identifies the manager by | Community string | Community string | Username |
| Authentication | Community only, in clear text | Community only, in clear text | HMAC with SHA or MD5 at authNoPriv and authPriv |
| Encryption | None | None | AES or DES at authPriv only |
| Added operations | Get, GetNext, Set, Trap | GetBulk, Inform | Same operations as v2c |
| Counters | 32-bit | 32-bit and 64-bit | 32-bit and 64-bit |

On IOS, v3 is configured as a group that fixes the security level and a user that belongs to it:

```ios R2
R2(config)# snmp-server group NMS-RO v3 priv
R2(config)# snmp-server user nmsadmin NMS-RO v3 auth sha AuthLab27! priv aes 128 PrivLab27!
```

The keyword at the end of the group line sets the level: `noauth` for noAuthNoPriv, `auth` for authNoPriv and `priv` for authPriv. The user line supplies the matching secrets: `auth sha` for authentication and `priv aes 128` for encryption. A user whose secrets do not meet the group's level is refused, so a manager configured for authNoPriv cannot use a `priv` group.

The following is a read-only demonstration for the isolated lab. ACL 10 permits just the manager address; as a standard source ACL it uses the selector idea introduced in chapter 26. In `permit host 10.60.0.60`, `host` means exactly one source address. Other sources reach the list's implicit deny. In `snmp-server community LABREAD ro 10`, `ro` grants read-only access and the final `10` attaches that source list to this community. Merely creating the ACL would not restrict the community. Chapter 34 teaches full ACL policy.

```ios R2
R2# configure terminal
R2(config)# access-list 10 permit host 10.60.0.60
R2(config)# snmp-server community LABREAD ro 10
R2(config)# snmp-server location Training rack
R2(config)# end
R2# show snmp
```

When a query fails, check the agent's address, the SNMP version, the community string, the ACL attached to the community and the path on UDP 161. `show snmp` counts the requests that arrived with an unknown community.

Notifications need two commands: one says what to send and one says where.

```ios R2
R2(config)# snmp-server enable traps
R2(config)# snmp-server host 10.60.0.60 version 2c LABTRAP
```

`snmp-server enable traps` turns on the notification types the image supports. `snmp-server host` names the receiver, the version and the community carried in each Trap. Add `informs` after the address, as in `snmp-server host 10.60.0.60 informs version 2c LABTRAP`, to send acknowledged Informs instead. Without a host line, no notification leaves the router, however many types are enabled.

**Try it.** (a) A manager reads a counter from an agent. Which operation is it, and which destination port does the request use? (b) An agent reports a link failure without being asked and expects no reply. Which operation and which destination port? (c) The same report has to be acknowledged. Which operation, and which version first offered it? (d) A manager is set to authNoPriv and the group on the router ends in `priv`. What happens? (e) "SNMPv3 is always encrypted." What is wrong with that sentence? (f) A manager at `10.60.0.99` sends a Get with the community `LABREAD` to R2 as configured above. Is it answered?

:::solution
(a) Get, to UDP 161 on the agent.

(b) Trap, to UDP 162 on the receiver.

(c) Inform, added in SNMPv2c. The receiver answers with a Response, and the sender repeats the Inform if none arrives.

(d) The manager is refused. The group demands authentication and encryption, and the manager offers authentication only.

(e) Version 3 encrypts at authPriv only. At noAuthNoPriv and authNoPriv the contents travel unencrypted.

(f) No. The community is right, but ACL 10 on it permits `10.60.0.60` only, and every other source reaches the implicit deny.
:::

The classic faults across the three services:

| Symptom | Check | Likely cause |
|---|---|---|
| NTP reach 0, ping works | ACLs on the path; `ntp server` address | UDP 123 blocked, wrong server address, or key mismatch |
| Reach 377 but no `*`, client stratum 16 | `show ntp status` on the server | The server is itself unsynchronized (stratum 16) |
| Log timestamps disagree between devices | `show ntp status`, `show clock detail` and the `service timestamps log` line on each | One device not synchronized, or `localtime` timestamps with different `clock timezone` settings (or `localtime` on one device only) |
| No messages on an SSH session | `terminal monitor` in that session | Session not subscribed to monitor logging |
| Server receives severity 0–4 only | `show logging`, Trap logging line | `logging trap warnings` set |
| SNMP Get times out | Community, version, ACL on the community, UDP 161 | Wrong community or the manager's address not permitted |
| Polling works, no traps arrive | `snmp-server host` and `snmp-server enable traps` | No host line, or UDP 162 blocked |

**Try it.** Name the likely cause and the check. (a) R2 pings its NTP server, but the association shows reach 0. (b) Reach is 377, no association has a `*`, and R2 stays at stratum 16. (c) The same outage is logged at 09:15 on one router and 10:15 on another. (d) The syslog server holds R2's level 3 messages and none of its level 5 messages. (e) The manager polls R2 without trouble, but no trap arrived when an interface went down.

:::solution
(a) NTP itself does not get through: UDP 123 blocked, a wrong server address, or an authentication key that does not match. Check the ACLs on the path and the `ntp server` line.

(b) Replies arrive, but the server is itself unsynchronized. Run `show ntp status` on the server.

(c) An exact hour points to time zones, not to drift: the routers print local time (`localtime` on the `service timestamps log` line) with different `clock timezone` settings, or only one of them prints local time. A gap that is not a whole hour would mean one router is not synchronized. Compare `show ntp status`, `show clock detail` and the `service timestamps log` line on both.

(d) A `logging trap` threshold of 3 or 4, such as `logging trap warnings`. The Trap logging line of `show logging` shows the level.

(e) No `snmp-server host` line, traps not enabled, or UDP 162 blocked on the path. Polling proves only port 161.
:::

## Reading the output

Separate a recorded event from the proposed explanation. A `LINK` message can report a link transition without identifying the failed cable or person responsible. `administratively down` identifies an administrative state; nearby login records alone do not attribute the exact command. Interface events and their severities differ by image, including simulator behavior.

For SNMP rate calculations, compare the same counter instance at two known times. If octets rise from `1,000,000,000` to `1,037,500,000` over 30 seconds, the average is `37,500,000 × 8 / 30 = 10,000,000 bit/s`, or 10 Mbit/s. On a 100 Mbit/s interface that is 10% in the measured direction. This assumes no counter reset or wrap and does not give peak utilization or user goodput. Counter64 reduces wrap frequency; it does not eliminate resets or poor sampling.

For a missing record, verify generation, local policy, transport and receiver processing in that order. Compare new events after a change; a more permissive threshold does not automatically replay the old memory buffer. Correlate device-source timestamps with collector receipt times, and preserve relevant records before clearing anything.

## Exam focus

- NTP uses UDP 123. `ntp server` makes a client, a synchronized router also serves, and `ntp master` serves the local clock (default stratum 8).
- A client's stratum is its server's plus one; 16 means unsynchronized. `ntp peer` makes two devices synchronize each other.
- NTP authentication needs `ntp authentication-key`, `ntp trusted-key`, `ntp authenticate` and `key` on the `ntp server` line; it authenticates, it does not encrypt.
- Console, monitor and buffer default to debugging (7); the syslog server defaults to informational (6).
- `show ntp status` shows the router's own state. `show ntp associations` shows the servers: `*` is the selected one and reach `377` means eight answered polls.
- A message reads `%FACILITY-SEVERITY-MNEMONIC`. Severities run from 0 emergencies to 7 debugging; lower is more severe.
- A logging threshold passes its own level and every more severe level. The destinations are console, monitor (`terminal monitor`), buffer and server (`logging host`, `logging trap`, UDP 514).
- The SNMP manager polls the agent on UDP 161 with Get, GetNext, GetBulk and Set. The agent sends Trap (unacknowledged) or Inform (acknowledged) to UDP 162. A MIB defines the objects and an OID names one.
- SNMPv1 and v2c use clear-text communities; v3 offers noAuthNoPriv, authNoPriv and authPriv.
