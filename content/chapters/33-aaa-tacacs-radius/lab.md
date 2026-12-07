---
title: Configure and test TACACS+ and RADIUS management clients
environment: mixed
devices: ["1 × 2911 router (R1)", "1 × 2960 switch (SW1)", "1 × PC-PT (Admin-PC)", "1 × Server-PT (AAA)", "Modern IOS/IOS XE syntax worksheet"]
minutes: 55
---
You will give R1 a local account and a console login that never depends on a server, then make its SSH logins use a central AAA server: first with TACACS+, then, in a second copy of the project, with RADIUS. **Steps 1–8 are the core and take about 55 minutes:** local SSH, explicit AAA lists, a TACACS+ client tested against the Server-PT AAA service and a restored, saved working copy (Steps 1–7), then a paper step that reads authorization and accounting records and places 802.1X (Step 8). **Steps 9–14 are an optional 50-minute extension:** a shared-key fault (Step 9), the same tests with RADIUS (Steps 10–13) and a translation to current IOS named-server syntax (Step 14). For each protocol you test the three outcomes the lesson describes: the server accepts the login, the server rejects it (no fallback), and the server does not answer (fallback to local). Packet Tracer uses the older `tacacs-server host` and `radius-server host` commands, so the last step translates the configuration to the named-server syntax of current IOS. Steps 1–7 and 9–13 were built and run in Packet Tracer 9.0.1, and the results quoted in them are what its devices printed. Packet Tracer differs from real IOS in one result, the shared-key fault in Step 9, and that step gives both. Steps 8 and 14 are paper steps.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

The LAN and SSH commands are given to you. Your task is to follow each **new** login through the chain: line → method list → server group → server → result. Before each login test, write down what you expect; afterwards record the username, whether the server was on, and the outcome.

## Topology

```diagram
{"type":"topology","title":"A single management subnet","caption":"R1 sources AAA requests from 10.0.0.1; Admin-PC has an independent console cable.","nodes":[{"id":"P","kind":"pc","label":"Admin-PC","sub":"10.0.0.50/24","x":1,"y":3},{"id":"S","kind":"switch","label":"SW1","x":5,"y":3},{"id":"R","kind":"router","label":"R1","sub":"Gi0/0 10.0.0.1/24","x":10,"y":1},{"id":"A","kind":"server","label":"AAA","sub":"10.0.0.100/24","x":10,"y":5}],"links":[{"from":"P","to":"S","toLabel":"Fa0/1"},{"from":"S","to":"R","fromLabel":"Gi0/1","toLabel":"Gi0/0"},{"from":"S","to":"A","fromLabel":"Fa0/2"},{"from":"P","to":"R","label":"Console","style":"dashed"}]}
```

| Device/interface | Address and mask | Cable/port |
|---|---|---|
| R1 Gi0/0 | 10.0.0.1, 255.255.255.0 | Straight-through to SW1 Gi0/1 |
| Admin-PC FastEthernet0 | 10.0.0.50, 255.255.255.0; gateway .1 | Straight-through to SW1 Fa0/1 |
| AAA FastEthernet0 | 10.0.0.100, 255.255.255.0; gateway .1 | Straight-through to SW1 Fa0/2 |
| Admin-PC RS-232 | 9600 baud, 8 data bits, no parity, 1 stop bit, no flow control | Console cable to R1 Console |

No DNS or Internet connection is needed. All used switch ports are access ports in VLAN 1. Use these public credentials only in the disposable lab:

| Purpose | Username or identifier | Lab value |
|---|---|---|
| Local recovery user | recovery | Lab-Recovery-2026! |
| Privileged EXEC secret | enable | Lab-Enable-2026! |
| Central user, absent locally | morgan | Lab-Morgan-2026! |
| TACACS+ device/server key | R1 client entry | Lab-Tacacs-Key-2026! |
| RADIUS device/server key | R1 client entry | Lab-Radius-Key-2026! |

## Step 1: Cable and address the fresh devices

Create the listed models, use the exact table, and set PC/server IP values in Desktop → IP Configuration. Packet Tracer may fill in the classful mask 255.0.0.0 when you type a 10.x address; check the mask on both hosts and set 255.255.255.0. Open the router through Admin-PC Terminal and keep that console available throughout. Decline the setup dialog if offered.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.0.0.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
```

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# interface range fastethernet0/1 - 2
SW1(config-if-range)# switchport mode access
SW1(config-if-range)# switchport access vlan 1
SW1(config-if-range)# no shutdown
SW1(config-if-range)# exit
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 1
SW1(config-if)# no shutdown
SW1(config-if)# end
```

The switch ports stay amber for about 30 seconds after cabling. Once they are green, ping .1 and .100 from Admin-PC and ping .100 from R1.

:::expected
All intended local addresses are reachable and R1 Gi0/0 is up/up. Admin-PC prints lines like `Reply from 10.0.0.1: bytes=32 time<1ms TTL=255`; the server's replies carry `TTL=128`. R1's first ping to .100 prints `.!!!!` (80 percent): the first echo is lost while ARP resolves the address. These tests establish IP/ICMP reachability; the AAA service and accounts have not yet been tested.
:::

```state
{"status":"LAN reachable","tone":"ok","cabled":true,"addressed":true,"led":true,"focus":["P","R","A"],"chips":[{"node":"P","text":"Terminal → R1 console"}],"flows":[{"path":["P","S","R"],"back":true,"label":"Admin-PC pings 10.0.0.1","tags":{"S":"VLAN 1 · Fa0/1 → Gi0/1"},"backTags":{"R":"Gi0/0 10.0.0.1 · up/up"}},{"path":["P","S","A"],"back":true,"label":"Admin-PC pings 10.0.0.100","tags":{"S":"VLAN 1 · Fa0/1 → Fa0/2"}},{"path":["R","S","A"],"back":true,"label":"R1 pings 10.0.0.100","tags":{"S":"VLAN 1 · Gi0/1 → Fa0/2"}}],"rows":[["Admin-PC to .1 and .100","Replies","ok"],["R1 to .100","Replies","ok"],["R1 Gi0/0","10.0.0.1/24 · up/up","ok"],["AAA service and accounts","Not yet tested","dim"]]}
```

## Step 2: Build and verify local SSH before AAA

```ios R1
R1# configure terminal
R1(config)# username recovery privilege 15 secret Lab-Recovery-2026!
R1(config)# enable secret Lab-Enable-2026!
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

Inspect the complete VTY configuration by reading `show running-config`; typing `line vty 5 15` to check would create those lines. A 2911 in Packet Tracer has only `line vty 0 4`. If the image also has `line vty 5 15`, apply `login local`, `transport input ssh`, and `exec-timeout 5 0` to that existing range in line configuration mode too.

From Admin-PC Command Prompt run:

```text
ssh -l recovery 10.0.0.1
```

Enter the recovery password and run `show privilege`. Keep that tested SSH session open while exiting and reopening the console and verifying its local login. Return to privileged EXEC on the console, then close the SSH session with `exit`.

:::expected
The key command ends with `%SSH-5-ENABLED: SSH 1.99 has been enabled`. Both fresh access paths authenticate recovery. The SSH session opens directly at `R1#`, and `show privilege` reports `Current privilege level is 15`, taken from the local account. While both sessions are open, `show users` lists `con 0` and `vty 0`. A legacy secret-storage type is a simulator limitation, not a modern password-storage recommendation. Record any unsupported SSH setup instead of proceeding to remote AAA with no tested recovery.
:::

```state
{"status":"Local SSH and console work","tone":"ok","focus":["P","R"],"chips":[{"node":"R","text":"SSHv2 · login local","tone":"ok"}],"flows":[{"path":["P","S","R"],"back":true,"label":"ssh -l recovery 10.0.0.1","backTags":{"R":"VTY login local · privilege 15"}},{"path":["P","R"],"back":true,"label":"Console reopened, local login","backTags":{"R":"Console login local · recovery"}}],"rows":[["recovery","Accepted on both paths","ok"],["show privilege","15","ok"],["VTY 0 4","login local · ssh · timeout 5 0"],["Console 0","login local · timeout 10 0"]]}
```

## Step 3: Enable explicit local AAA lists and save recovery

Before applying this block, identify which list will protect the console, which list the VTY lines will select, and which database each currently uses. Predict whether enabling a central server later should change the CONSOLE list automatically.

```ios R1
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

Once `aaa new-model` is on, a line refuses `login local`. Packet Tracer answers `% You can only use the command "[no] login authentication ..." when aaa is enabled.`, so every line binding from here on uses `login authentication` and a list name.

If an additional VTY range was found, bind it to the same named list now:

```ios R1
R1# configure terminal
R1(config)# line vty 5 15
R1(config-line)# login authentication VTY-AUTH
R1(config-line)# transport input ssh
R1(config-line)# end
```

Use the second block only for an existing range. Repeat a fresh recovery SSH login, keep it open while verifying a new console login again, and return to the console. Both logins now stop at `R1>`, and `show privilege` reports 1. With `aaa new-model` on and no EXEC authorization list, IOS no longer applies the `privilege 15` stored with the local account. Type `enable` and the enable secret to reach `R1#`; this is why Step 2 set one. Inspect the lists and line bindings in `show running-config`. Do not add EXEC or command authorization in this baseline.

Save R1 and SW1 with `copy running-config startup-config` and save the project as `aaa-local-baseline.pkt`. Use Save As `aaa-tacacs-work.pkt` before the next step.

:::expected
Both local-only lists work through their actual line bindings, and each login needs `enable` to reach privileged EXEC. In the running configuration `line con 0` shows `login authentication CONSOLE`, and `line vty 0 4` shows `exec-timeout 5 0`, `login authentication VTY-AUTH` and `transport input ssh`. The console's `exec-timeout 10 0` is the default and is not printed. Recovery remains available independently of the future central server. The separately saved baseline contains no remote-server dependency.
:::

```state
{"status":"Local AAA lists saved","tone":"ok","focus":["R"],"chips":[{"node":"R","text":"aaa new-model · lists local","tone":"ok"}],"flows":[{"path":["P","S","R"],"back":true,"label":"Fresh recovery SSH","backTags":{"R":"VTY-AUTH → local · recovery"}},{"path":["P","R"],"back":true,"label":"Fresh console login","backTags":{"R":"CONSOLE → local · recovery"}}],"rows":[["line vty 0 4","login authentication VTY-AUTH"],["line console 0","login authentication CONSOLE"],["default, CONSOLE, VTY-AUTH","local only","ok"],["recovery after aaa new-model","Stops at R1> · enable needed"],["Saved","aaa-local-baseline.pkt","ok"]]}
```

## Step 4: Configure the TACACS+ server and client

First fill in the prediction column below for a VTY list that tries the central group and then local. A displayed FAIL and ERROR are different supplied method results; do not treat every unsuccessful connection as one or the other. Keep these predictions for Steps 5–7 and use a separate copy for the RADIUS tests.

| New login case | Predicted next method/outcome | Later observed result and evidence |
|---|---|---|
| Morgan, correct central secret, central method PASS | Write before testing | Record after testing |
| Recovery exists locally; central method explicitly FAIL | Write before testing | Record the actual result or paper substitution |
| Recovery exists locally; central method ERROR | Write before testing | Record after the controlled outage |
| Morgan is absent locally; central method ERROR | Write before testing | Record after the controlled outage |
| Recovery on the separately bound console | Write before testing | Verify a fresh console session |

On AAA → Services → AAA, set Service On. Add a network client named R1 with Client IP `10.0.0.1`, Secret `Lab-Tacacs-Key-2026!`, and `Tacacs` chosen in the ServerType list, which starts on `Radius`. Click the Add button beside the client table. Under User Setup, type central user `morgan` with password `Lab-Morgan-2026!` and click that table's Add button. Do not add `recovery` to the central service. Inspect the resulting client/user rows before configuring R1: if the R1 row is missing, fill in the fields and click Add again.

The following uses classic IOS server syntax, which is the form Packet Tracer accepts:

```ios R1
R1# configure terminal
R1(config)# tacacs-server host 10.0.0.100 key Lab-Tacacs-Key-2026!
R1(config)# aaa authentication login VTY-AUTH group tacacs+ local
R1(config)# end
R1# show running-config
```

Current IOS and IOS XE define the server as a named `tacacs server` object inside an `aaa group server tacacs+` group. Packet Tracer has neither command; Step 14 shows that form on paper.

:::expected
The running configuration shows `aaa authentication login VTY-AUTH group tacacs+ local` and `tacacs-server host 10.0.0.100 key Lab-Tacacs-Key-2026!`, with the key in clear text. The VTY list now selects the one defined TACACS+ server before local. The default and CONSOLE lists remain local-only. R1 is the server's client at .1; .50 is the SSH user endpoint and would be the wrong client IP for the AAA server entry.
:::

```state
{"status":"TACACS+ client configured","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: tacacs+ → local"},{"node":"A","text":"Service On · TACACS+ client .1","tone":"ok"}],"rows":[["VTY-AUTH","group tacacs+, then local"],["default and CONSOLE","Still local only"],["Server's client entry","R1 at 10.0.0.1, not .50"],["Central user","morgan · recovery not added"]]}
```

## Step 5: Verify central success and an explicit rejection

On the console, run `debug aaa authentication` so that R1 reports which list each login selects. Then open a new SSH session as `morgan` and enter the central password. Inspect the resulting prompt and `show privilege` where allowed, then close the session. This lab configures login authentication only; do not require privilege 15 from the server. On a simple server that returns no privilege attributes, user EXEC is the expected starting point; the enable secret permits the deliberately configured lab elevation.

With the server On, attempt one Morgan login with a wrong password and one recovery login with its correct local password. Predict each result from the FAIL and ERROR rule before you try.

:::expected
Morgan's login with the central password succeeds and lands at `R1>`; `show privilege` reports `Current privilege level is 1`. Morgan's wrong password is refused with `% Login invalid`: the server answers FAIL, and IOS does not try `local`. The connection asks three times and then prints `[Connection to 10.0.0.1 closed by foreign host]`. The recovery login over SSH is also refused with `% Login invalid`, even though its password is correct locally: the server does not know `recovery`, answers FAIL, and FAIL ends the list. This is the case the lesson's trap describes. The console still uses CONSOLE local and still accepts `recovery`.

For each SSH login the console prints two debug lines, `AAA/BIND(25): Bind i/f` and `AAA/AUTHEN/LOGIN(25): Pick method list 'VTY-AUTH'`; the number in brackets changes with each login. They show which list the line selected, not what the server answered.
:::

```state
{"status":"PASS and FAIL verified","tone":"ok","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: tacacs+ → local"},{"node":"A","text":"Service On · TACACS+ client .1","tone":"ok"}],"flows":[{"path":["P","S","R"],"label":"ssh -l morgan 10.0.0.1","tags":{"R":"VTY-AUTH → group tacacs+"}},{"path":["R","S","A"],"back":true,"label":"TACACS+ authentication","backTags":{"A":"morgan · central password · PASS"}},{"path":["R","S","P"],"tone":"reply","label":"Login accepted","tags":{"R":"PASS · morgan session opens"}},{"path":["P","S","R"],"label":"morgan, wrong password","tags":{"R":"VTY-AUTH → group tacacs+"}},{"path":["R","S","A"],"back":true,"label":"TACACS+ authentication","backTags":{"A":"Wrong password → FAIL"},"backStop":"R","backStopText":"FAIL stops the list · no local"}],"rows":[["morgan, central password","Accepted","ok"],["morgan, wrong password","FAIL · list stops","ok"],["recovery on VTY","FAIL · refused · no local retry"],["Console","Still CONSOLE local"]]}
```

## Step 6: Observe TACACS+ service unavailability

Close remote test sessions. On AAA → Services → AAA, set Service Off. Start a fresh recovery SSH login. Then try Morgan, who does not exist locally. On real IOS, `show aaa servers` and `show tacacs` report the server state and counters; Packet Tracer has neither command, so your evidence is the controlled service state and the two results. Stay in Realtime mode for these logins. In Simulation mode the password prompt expires with `% Password:  timeout expired!` unless you step with Capture/Forward, and in the test run R1 refused every later SSH login after such attempts until the project was saved and reopened.

:::expected
Recovery is accepted within a few seconds and stops at `R1>`. Morgan gets `% Login invalid`, because the local database contains no Morgan account. The TACACS+ group could not complete authentication and returned ERROR, so IOS moved on to `local`.

There is no long wait, because TACACS+ runs over TCP. With the service off, the server answers R1's connection to port 49 with a TCP reset, so R1 learns at once that the method cannot answer. A stepped Simulation trace of this login in the test run showed that reset leaving the server. A server that is powered off or unreachable sends no reset, and R1 then waits for its timeout before it uses `local`. Speed alone is therefore not proof of either branch; correlate the controlled service state, the selected list and the result. Keep the service Off only for this step.
:::

```state
{"status":"TACACS+ Off: ERROR → local","tone":"warn","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: tacacs+ → local"},{"node":"A","text":"Service On · TACACS+ client .1","tone":"ok","until":0},{"node":"A","text":"Service Off","tone":"bad","from":0}],"flows":[{"event":["A"],"wait":1.6,"tags":{"A":"Service On → Off"}},{"path":["P","S","R"],"label":"Fresh recovery SSH","tags":{"R":"VTY-AUTH → group tacacs+"}},{"path":["R","S","A"],"label":"TACACS+ request","stop":"A","stopText":"Service Off · TCP reset from port 49"},{"path":["R","S","P"],"tone":"reply","label":"recovery accepted","tags":{"R":"ERROR → local accepts recovery"}},{"path":["P","S","R"],"label":"ssh -l morgan 10.0.0.1","stop":"R","stopText":"Group ERROR · no local morgan"}],"rows":[["AAA service","Off for this step only","warn"],["recovery","ERROR → local · accepted","ok"],["morgan","No local account · fails"],["Speed alone","Not proof of this branch","dim"]]}
```

## Step 7: Restore TACACS+ service and save its working copy

Turn the AAA service On, and check on Services → AAA that the radio button reads On: the server window reopens on the page you last used, which may not be the AAA page. Verify a new successful Morgan login and a new console recovery login while preserving a tested active session during the console check. Confirm `VTY-AUTH group tacacs+ local` and CONSOLE local. If a debug was used on supported software, stop it:

```ios R1
R1# undebug all
R1# show running-config
R1# copy running-config startup-config
```

Save as `aaa-tacacs-complete.pkt`. If remote policy must be rolled back, use the tested console and change only the VTY list to `aaa authentication login VTY-AUTH local`, test recovery SSH, and preserve the faulty evidence separately. Do not use `no aaa new-model` as a blind reset recipe. Step 8 is the last core step; Steps 9–14 are optional.

:::expected
The service is restored and Morgan's new login is accepted within a few seconds. With that session open and a fresh console login made, `show users` on the console lists `con 0` for recovery and `vty 0` for morgan. `undebug all` answers `All possible debugging has been turned off`. The working TACACS+ copy and independent local baseline remain saved.
:::

```state
{"status":"TACACS+ restored and saved","tone":"ok","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: tacacs+ → local"},{"node":"A","text":"Service Off","tone":"bad","until":0},{"node":"A","text":"Service On · TACACS+ client .1","tone":"ok","from":0}],"flows":[{"event":["A"],"wait":1.6,"tags":{"A":"Service Off → On"}},{"path":["P","S","R"],"label":"New morgan SSH","tags":{"R":"VTY-AUTH → group tacacs+"}},{"path":["R","S","A"],"back":true,"label":"TACACS+ authentication","backTags":{"A":"morgan · PASS"}},{"path":["R","S","P"],"tone":"reply","label":"Login accepted","tags":{"R":"PASS · morgan session opens"}},{"path":["P","R"],"back":true,"label":"Fresh console login","backTags":{"R":"CONSOLE → local · recovery"}}],"rows":[["AAA service","Restored · On","ok"],["morgan via VTY","New login succeeds","ok"],["Console","recovery · CONSOLE local","ok"],["Saved","aaa-tacacs-complete.pkt","ok"]]}
```

## Step 8: Read authorization and accounting records

Your lab configured authentication only. This paper step shows what the other two A's add. It stays on paper because Packet Tracer cannot run it: its `aaa authorization` command offers only `exec` and `network`, and its `aaa accounting` only `exec`, so there is no per-command authorization or accounting to test. Another branch router, R2 at 10.0.0.2, uses the same kind of TACACS+ server with these lines added to its working authentication setup:

```output R2# show running-config | section aaa
aaa new-model
aaa authentication login CONSOLE local
aaa authentication login VTY-AUTH group tacacs+ local
aaa authorization exec default group tacacs+ local
aaa authorization commands 15 default group tacacs+ local
aaa accounting exec default start-stop group tacacs+
aaa accounting commands 15 default start-stop group tacacs+
```

The server's log for one morning, simplified, is below. `author` lines are authorization requests and `acct` lines are accounting records.

```output TACACS+ server log, NAS 10.0.0.2
Time      Type    User    Request                            Result
10:02:11  authen  morgan  login, vty0, from 10.0.0.50        PASS
10:02:11  author  morgan  service=shell                      PASS, priv-lvl=15
10:02:11  acct    morgan  exec start                         recorded
10:03:40  author  morgan  cmd=configure terminal             PASS
10:03:40  acct    morgan  cmd=configure terminal             recorded
10:04:02  author  morgan  cmd=interface GigabitEthernet0/1   PASS
10:04:02  acct    morgan  cmd=interface GigabitEthernet0/1   recorded
10:04:15  author  morgan  cmd=reload                         FAIL
10:05:30  acct    morgan  exec stop, elapsed_time=?          recorded
10:07:02  authen  avery   login, vty1, from 10.0.0.51        PASS
10:07:02  author  avery   service=shell                      FAIL
```

1. Mark each log line as authentication, authorization or accounting, and say which configuration line produced it.
2. What did Morgan see on the screen after typing `reload`, and did the router reload?
3. Calculate the missing `elapsed_time` in seconds for Morgan's session.
4. Avery typed the correct password. Describe what Avery experienced and which stage refused the session.
5. Why could this log not come from a RADIUS server, even with the same authentication lines?
6. Morgan later logs in on R2's console. Will any `author ... cmd=` lines appear for commands typed there?
7. If the TACACS+ server stops answering, where does R2 get an SSH user's privilege level, and what happens to the accounting records?
8. A PC on SW2 Fa0/5 must pass 802.1X before the port opens, checked by a Cisco ISE server. Name the supplicant, the authenticator and the authentication server, and the protocol used between the switch and ISE.

:::solution Check the authorization and accounting reading
1. `authen` lines are authentication (`aaa authentication login VTY-AUTH`). `author ... service=shell` lines are EXEC authorization (`aaa authorization exec default`). `author ... cmd=` lines are command authorization (`aaa authorization commands 15 default`). `acct ... exec start/stop` lines come from `aaa accounting exec default start-stop`, and `acct ... cmd=` lines from `aaa accounting commands 15 default start-stop`.
2. IOS printed `Command authorization failed.` and did not run the command. Authentication had succeeded; authorization refused one command.
3. 10:02:11 to 10:05:30 is 3 minutes 19 seconds, so `elapsed_time=199`.
4. Avery's password was accepted (authentication PASS), but EXEC authorization refused a shell, so the session closed immediately after login. Changing Avery's password would not help; the server's authorization policy for Avery is the place to look.
5. Per-command authorization (`cmd=` requests) exists only in TACACS+, which runs authorization as separate exchanges. RADIUS combines authentication and authorization in one Access-Accept and cannot be asked about each command.
6. No. IOS does not authorize console sessions unless `aaa authorization console` is configured, which keeps the console usable if the server policy is wrong.
7. The authorization lists end in `local`, so on ERROR the privilege level comes from the local `username` entry. The accounting lists name only the server group, so no records are stored while it is unreachable.
8. The PC's 802.1X client is the supplicant, SW2 is the authenticator, and ISE is the authentication server. EAP runs between PC and switch as EAPOL, and between the switch and ISE inside RADIUS.
:::

```state
{"status":"Paper: authorization and accounting","focus":["R","A"],"chips":[{"node":"A","text":"Supplied server log"}],"rows":[["authen","Who you are · VTY-AUTH"],["author","Shell and each command · TACACS+ only"],["acct","Session start/stop · each command"],["802.1X","Supplicant · switch · RADIUS server"]]}
```

## Step 9: Extension: Break the shared key and read the result

Open `aaa-tacacs-complete.pkt` and Save As `aaa-tacacs-fault.pkt`. On AAA → Services → AAA, click the R1 client row, change the Secret field above the table to `Lab-Tacacs-Key-2027!` and click Save. The row's Key column must show the new value. Leave R1 unchanged.

Predict before testing: will a new Morgan SSH login succeed? Will a new recovery SSH login succeed? Is this FAIL or ERROR?

Start a fresh Morgan SSH session, close it, then start a fresh recovery SSH session.

:::expected
In Packet Tracer 9.0.1 both logins are refused with `% Login invalid`: Morgan, and also recovery with its correct local password. Packet Tracer treats the mismatched key as a rejection, so R1 never tries `local`. Only the console, whose list is local only, still accepts recovery.

Real IOS gives a different result for recovery, and that result is the one to learn. With a different key, the server cannot decrypt R1's request and R1 cannot use the reply; `debug tacacs` reports `TPLUS: Invalid AUTHEN packet (check keys)`. R1 has no valid answer, so IOS treats the method as ERROR, not FAIL, and moves on to `local`: Morgan is refused because no local account exists, and recovery is accepted. A key mismatch therefore looks like a dead server from the router's side, even though the server is On and reachable. This real-IOS result was not run for this lab. The debug line is the one Cisco's TACACS+ troubleshooting document shows for a wrong key, and the move to `local` is the method-list rule for ERROR, which engineers' debug captures from real devices also show.

Put the Secret back to `Lab-Tacacs-Key-2026!` the same way, start a fresh Morgan login, and confirm that it succeeds again. Close the file without saving the fault.
:::

```state
{"status":"Key mismatch: refused in Packet Tracer","tone":"warn","focus":["R","A"],"chips":[{"node":"R","text":"Key Lab-Tacacs-Key-2026!"},{"node":"A","text":"Key Lab-Tacacs-Key-2027!","tone":"bad"}],"flows":[{"path":["P","S","R"],"label":"ssh -l morgan 10.0.0.1","tags":{"R":"VTY-AUTH → group tacacs+"}},{"path":["R","S","A"],"label":"TACACS+ request","stop":"A","stopText":"Wrong key · no valid answer"},{"path":["P","S","R"],"label":"ssh -l recovery 10.0.0.1","tags":{"R":"PT: refused · real IOS: ERROR → local"}}],"rows":[["morgan","Refused","bad"],["recovery in Packet Tracer","Refused · mismatch acts as FAIL","bad"],["recovery on real IOS","ERROR → local · accepted","warn"],["Repair","Matching key on the server","ok"]]}
```

## Step 10: Extension: Open a clean copy for RADIUS and match its ports

Predict whether changing from TACACS+ to RADIUS changes the FAIL-versus-ERROR rule. Before configuring a port, record the server's actual authentication listener and the corresponding router setting; do not use a successful ping as evidence that these match.

Open `aaa-local-baseline.pkt`, then Save As `aaa-radius-work.pkt`. This avoids mixing two protocol exercises. On AAA → Services → AAA set Service On (the baseline copy has it Off) and add client R1 at `10.0.0.1` with ServerType `Radius`, key `Lab-Radius-Key-2026!`, and central user `morgan` with the table's password.

The AAA page has a `Radius Port` field. In Packet Tracer 9.0.1 it starts at 1645, the legacy authentication port. Change it to 1812, the standard port, and press Tab. Then configure R1 for the same port:

```ios R1
R1# configure terminal
R1(config)# radius-server host 10.0.0.100 auth-port 1812 key Lab-Radius-Key-2026!
R1(config)# aaa authentication login VTY-AUTH group radius local
R1(config)# end
R1# show running-config
```

If you leave the server at 1645, type `auth-port 1645` on R1 instead: what matters is that both ends name the same port. On real IOS the same command also takes the accounting port, as in `radius-server host 10.0.0.100 auth-port 1812 acct-port 1813 key …`; Packet Tracer rejects `acct-port` and accepts only `auth-port` and `key` after the address. Accounting is not enabled merely by defining its destination port.

:::expected
Packet Tracer stores the command as a named object. The running configuration shows `radius server 10.0.0.100` with `address ipv4 10.0.0.100 auth-port 1812` and `key Lab-Radius-Key-2026!` under it, beside `aaa authentication login VTY-AUTH group radius local`. R1's server address, client source, shared key and authentication port now match the service. VTY-AUTH uses RADIUS before local; CONSOLE remains local-only.

If the ports differ, for example the server left at 1645 while R1 uses 1812, nothing answers R1's requests. In the test run each login then waited about 40 seconds and fell to `local`, exactly like the stopped service in Step 12, while pings to the server kept succeeding. That is why a ping is no evidence of a matching port.
:::

```state
{"status":"RADIUS copy configured","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: radius → local"},{"node":"A","text":"Service On · RADIUS client .1","tone":"ok"}],"rows":[["Copy","aaa-radius-work.pkt, from baseline"],["Auth port","1812 on the server and on R1"],["VTY-AUTH","group radius, then local"],["CONSOLE","Still local only"]]}
```

## Step 11: Extension: Verify RADIUS success and rejection

Repeat fresh Morgan authentication, then a wrong Morgan password. Test local-only recovery while central service is On and predict the result first from the rule you applied in Step 5. On real IOS, `show radius statistics` and `show aaa servers` count the requests and replies. Packet Tracer has neither command, so your evidence is the controlled accounts, the service configuration and the results. Stay in Realtime mode. A direct `test aaa` command, if available, does not replace the SSH binding test.

:::expected
Morgan is accepted within a few seconds and stops at `R1>`; `show privilege` reports 1. The server answers Access-Reject for the wrong password and for the unknown user `recovery`, so both SSH logins print `% Login invalid`, exactly as in Step 5. An Access-Reject is a completed denial and does not allow local fallback. An Access-Challenge continues authentication rather than meaning either success or server failure. No per-command authorization or accounting outcome is asserted by these login-only tests.
:::

```state
{"status":"Accept and Reject verified","tone":"ok","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: radius → local"},{"node":"A","text":"Service On · RADIUS client .1","tone":"ok"}],"flows":[{"path":["P","S","R"],"label":"ssh -l morgan 10.0.0.1","tags":{"R":"VTY-AUTH → group radius"}},{"path":["R","S","A"],"back":true,"label":"Access-Request","backTags":{"A":"morgan · Access-Accept"}},{"path":["R","S","P"],"tone":"reply","label":"Login accepted","tags":{"R":"Accept · morgan session opens"}},{"path":["P","S","R"],"label":"morgan, wrong password","tags":{"R":"VTY-AUTH → group radius"}},{"path":["R","S","A"],"back":true,"label":"Access-Request","backTags":{"A":"Wrong password → Access-Reject"},"backStop":"R","backStopText":"Reject is final · no local"}],"rows":[["morgan, central password","Authenticates","ok"],["morgan, wrong password","Access-Reject · no local","ok"],["Access-Challenge","Continues; not pass or error"],["Tested","Login only · no authz or acct","dim"]]}
```

## Step 12: Extension: Observe RADIUS unavailability

Set the AAA service Off, close prior test sessions, and attempt a new recovery login. Try the central-only Morgan account separately. Stay in Realtime mode and time each login from the moment you press Enter after the password.

:::expected
After the recovery password nothing happens for about 40 seconds; then the session opens at `R1>`. Morgan waits about as long and then gets `% Login invalid`. RADIUS runs over UDP, so a stopped service sends nothing back. R1 repeats the request, times out, declares ERROR and only then uses `local`. Compare Step 6, where a TCP reset made the TACACS+ fallback immediate.

The 40 seconds is what Packet Tracer 9.0.1 took. On real equipment the wait depends on the configured timeout, the retransmit count and any dead-server state, so do not expect one fixed figure or infer the selected method from delay alone.
:::

```state
{"status":"RADIUS Off: ERROR → local","tone":"warn","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: radius → local"},{"node":"A","text":"Service On · RADIUS client .1","tone":"ok","until":0},{"node":"A","text":"Service Off","tone":"bad","from":0}],"flows":[{"event":["A"],"wait":1.6,"tags":{"A":"Service On → Off"}},{"path":["P","S","R"],"label":"Fresh recovery SSH","tags":{"R":"VTY-AUTH → group radius"}},{"path":["R","S","A"],"label":"Access-Request","stop":"A","stopText":"Service Off · no reply · R1 times out"},{"path":["R","S","P"],"tone":"reply","label":"recovery accepted","tags":{"R":"ERROR → local accepts recovery"}},{"path":["P","S","R"],"label":"ssh -l morgan 10.0.0.1","stop":"R","stopText":"Group ERROR · no local morgan"}],"rows":[["AAA service","Off for this step only","warn"],["recovery","ERROR → local · succeeds","ok"],["morgan","No local account · fails"],["Wait in Packet Tracer","About 40 s, then local","dim"]]}
```

## Step 13: Extension: Restore RADIUS and save its working copy

Turn the service On, verify a new Morgan session, and confirm the console recovery path. Stop any optional debug, inspect the selected list and complete VTY bindings, and save R1 with `copy running-config startup-config`. Save the project as `aaa-radius-complete.pkt`.

:::expected
RADIUS service is restored and a new Morgan login is accepted within a few seconds again. The authentication port, 1812 on both ends, is documented, and the final copy has no induced outage. The TACACS+ complete copy and local baseline remain separate. An unsuccessful simulator branch is recorded as incomplete execution, not passed from paper expectations alone.
:::

```state
{"status":"RADIUS restored and saved","tone":"ok","focus":["R","A"],"chips":[{"node":"R","text":"VTY-AUTH: radius → local"},{"node":"A","text":"Service Off","tone":"bad","until":0},{"node":"A","text":"Service On · RADIUS client .1","tone":"ok","from":0}],"flows":[{"event":["A"],"wait":1.6,"tags":{"A":"Service Off → On"}},{"path":["P","S","R"],"label":"New morgan SSH","tags":{"R":"VTY-AUTH → group radius"}},{"path":["R","S","A"],"back":true,"label":"Access-Request","backTags":{"A":"morgan · Access-Accept"}},{"path":["R","S","P"],"tone":"reply","label":"Login accepted","tags":{"R":"Accept · morgan session opens"}},{"path":["P","R"],"back":true,"label":"Fresh console login","backTags":{"R":"CONSOLE → local · recovery"}}],"rows":[["AAA service","On · no induced outage","ok"],["morgan via VTY","New session","ok"],["Console","recovery · CONSOLE local","ok"],["Saved","aaa-radius-complete.pkt","ok"]]}
```

## Step 14: Extension: Translate both clients to named server objects

Packet Tracer cannot run this step: it rejects `tacacs server` and has no `aaa group server` command. Its only named object is the `radius server 10.0.0.100` entry that it wrote into the running configuration by itself in Step 10. Write the configuration on paper from the requirements below, then read the solution as a worked example for current IOS and IOS XE. On real equipment you may apply one translation to a fresh copy of the local baseline and repeat the fresh-session checks; do not paste it over existing classic server definitions.

| Configuration component | TACACS+ copy | RADIUS copy |
|---|---|---|
| Named server object | TAC1 | RAD1 |
| Server IPv4 address | 10.0.0.100 | 10.0.0.100 |
| Shared key | Lab-Tacacs-Key-2026! | Lab-Radius-Key-2026! |
| Named group containing the object | MGMT-TAC | MGMT-RAD |
| Login list | VTY-AUTH: selected group, then local | VTY-AUTH: selected group, then local |
| Existing VTY binding | login authentication VTY-AUTH | login authentication VTY-AUTH |
| RADIUS ports | Not applicable | 1812/1813, or 1645/1646 if you kept the legacy port in Step 10 |

Write the object, group membership, method list, and line-binding relationship. Explain why an object can exist without a login ever using it, and why defining an accounting destination does not prove that accounting records are being sent.

:::solution
These alternatives assume the already verified local baseline, including CONSOLE local and the VTY-AUTH line bindings. Choose one protocol per saved copy.

```ios R1 TACACS+ alternative
R1# configure terminal
R1(config)# tacacs server TAC1
R1(config-server-tacacs)# address ipv4 10.0.0.100
R1(config-server-tacacs)# key Lab-Tacacs-Key-2026!
R1(config-server-tacacs)# exit
R1(config)# aaa group server tacacs+ MGMT-TAC
R1(config-sg-tacacs+)# server name TAC1
R1(config-sg-tacacs+)# exit
R1(config)# aaa authentication login VTY-AUTH group MGMT-TAC local
R1(config)# end
```

```ios R1 RADIUS alternative
R1# configure terminal
R1(config)# radius server RAD1
R1(config-radius-server)# address ipv4 10.0.0.100 auth-port 1812 acct-port 1813
R1(config-radius-server)# key Lab-Radius-Key-2026!
R1(config-radius-server)# exit
R1(config)# aaa group server radius MGMT-RAD
R1(config-sg-radius)# server name RAD1
R1(config-sg-radius)# exit
R1(config)# aaa authentication login VTY-AUTH group MGMT-RAD local
R1(config)# end
```

Use the RADIUS server's actual port pair: the shown block uses 1812/1813; replace it with 1645/1646 only for a legacy service. TAC1 belongs to MGMT-TAC, and RAD1 belongs to MGMT-RAD. The line selects VTY-AUTH, that list selects the named group, and the group contains the server. A missing group member or a different line binding breaks that selection chain even if the object is correctly defined.

CONSOLE remains local-only. These blocks configure login authentication, not EXEC/command authorization or accounting policy. On real IOS or IOS XE, verify new successful, rejected, and unavailable-server logins through the selected VTY list; restore service afterward. A paper translation is not a measured successful login.
:::

### Evidence to keep

- The saved local baseline and a freshly tested console recovery path, not just an old open session.
- Separate TACACS+ and RADIUS records tracing line → list → group → server; server address, NAS/client address, and actual authentication port must agree.
- Predictions and actual new-session results for success, explicit rejection, and service unavailability, including the account that exists only locally and the one that exists only centrally.
- Supported rejection/error counters, server records, or capture evidence, with unavailable evidence and simulator limitations stated. A delay alone is not a method result.
- Service restored and a new central login verified after each induced outage. Record login authentication separately from untested authorization/accounting features.

```state
{"status":"Named objects translated","focus":["R"],"chips":[{"node":"R","text":"VTY → VTY-AUTH → group → server"}],"rows":[["TACACS+ copy","TAC1 in MGMT-TAC · 10.0.0.100"],["RADIUS copy","RAD1 in MGMT-RAD · verified ports"],["VTY-AUTH","Named group, then local"],["CONSOLE","Still local only"]]}
```

## Troubleshooting

- New SSH session fails before authentication → check LAN reachability, SSH keys/status, VTY transport and restrictions before diagnosing a password.
- Central FAIL → inspect account and policy; local is not a rejection override.
- Group ERROR → inspect address, source/client entry, key, transport port, path, and service; a ping proves none of the AAA-specific settings.
- No central requests during a fresh login → inspect the selected list and binding; do not infer method selection only from login speed.
- Authentication succeeds but shell fails on an extended setup → inspect EXEC authorization independently and apply only the approved fallback policy.
- A local `privilege 15` user stops at `R1>` after `aaa new-model` → expected without an EXEC authorization list; type `enable`.
- Every SSH login is refused in Packet Tracer although the service is On and the key matches → if logins were tried in Simulation mode, save the project, reopen it and test again in Realtime mode; that cleared the fault in the test run.
- A RADIUS login hangs for about 40 seconds and then only local accounts work → the service is off, or the port on R1 differs from the server's `Radius Port` field.
- If remote access is lost, use tested CONSOLE local and restore VTY-AUTH local. If that recovery was not verified, return to the separately saved baseline rather than guessing through a live management change.

## Challenge

Diagnose this independent **paper** management design without modifying the working projects. R3 Gi0/0 is 10.33.0.1/24, the AAA server is 10.33.0.100/24, and Admin-PC is 10.33.0.50/24. The server and PC share the management LAN. R3 also owns Loopback0 at 10.255.33.1/32, and a supported TACACS+ source-interface setting deliberately uses that loopback. The chosen group, key, central account `avery`, and local recovery account have been checked. CONSOLE local has been tested with a fresh session.

The following are supplied findings from two stages of the investigation, not measurements from your simulator:

```output Selected R3 configuration — initial state
aaa authentication login default local
aaa authentication login CONSOLE local
aaa authentication login VTY-REMOTE group MGMT-B local
!
tacacs server TAC-B
 address ipv4 10.33.0.100
 key [agreed lab value omitted]
!
aaa group server tacacs+ MGMT-B
 server name TAC-B
!
line console 0
 login authentication CONSOLE
line vty 0 4
 login authentication default
 transport input ssh
```

```output Investigation findings
Initial fresh Avery SSH attempt: no TACACS+ request leaves R3.
After correcting the VTY list selection:
  server capture sees request source 10.255.33.1
  server client registry recognizes only 10.33.0.1
  server route table has 10.33.0.0/24 connected; no default or host route
Approved design: register the loopback NAS address;
                use R3 at 10.33.0.1 as the server's default gateway.
No additional VTY ranges or path filters exist in this paper case.
```

Identify the initial selection fault and the two independent server-side corrections required by the approved design. Supply the exact R3 line-binding correction and the server client/gateway values. Explain why changing Avery's password, adding the SSH PC to the server's network-client registry, or retaining an old working SSH session does not verify the repair. Finish with a fresh-session validation plan covering rejection and server unavailability as distinct cases.

:::solution
The initial VTY selects `default local`, so the otherwise valid VTY-REMOTE list is unused. Correct the binding from the tested console:

```ios R3
R3# configure terminal
R3(config)# line vty 0 4
R3(config-line)# login authentication VTY-REMOTE
R3(config-line)# end
R3# show running-config
```

Register **10.255.33.1** as the permitted TACACS+ network client with the agreed device/server key. Set the AAA server's default gateway to **10.33.0.1**, as approved, so it can return traffic to the off-link loopback source. The request reaching the server proves neither recognition of that NAS nor a working reply path. Admin-PC .50 is the SSH endpoint, not the source of R3's TACACS+ requests.

The supplied account/key checks do not repair method selection, NAS registration, or routing, so changing Avery's password is unsupported. Inspect the actual VTY binding and server settings, then start a new Avery SSH login and correlate new request/response evidence with its result. An existing session can survive configuration changes and is not that test.

With the service available, verify an explicit central rejection stops the list. In a separately controlled outage, verify that a group ERROR can reach local recovery while the central-only Avery account cannot authenticate locally. Restore service, verify a new central login, and retain a fresh console recovery check before saving the intended configuration. These paper corrections do not assert that authorization or accounting was configured or tested.
:::
