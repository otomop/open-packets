---
title: Configure local accounts and SSH, diagnose a refusal, and restore access
environment: packet-tracer
devices: ["1 × ISR 2911 (R1)", "1 × Catalyst 2960-24TT (SW1)", "1 × PC-PT (ADMIN)", "1 × Laptop-PT (CONSOLE)"]
minutes: 50
---
You will take a new router from "no password, console only" to the policy the lesson described: named users, a protected console, and SSH-only remote access. The core lab, Steps 1–9, takes about 50 minutes: you build and test that policy, see a stored password turn into type 7, verify both access paths and save. The optional extension, Steps 10–13, adds about 40 minutes: you change the remote idle timeout, break remote access on purpose and repair it from the console, then give SW1 a management address and find the switch's extra VTY lines still accepting Telnet. Keep the console session open throughout; it is your way back in. Build this as a new Packet Tracer project. The credentials shown are for this lab only. Steps 1–13 were run in Packet Tracer 9.0.1, and the output quoted in them is what its 2911 router, 2960 switch, PC and laptop print. Your release may word some of it differently.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

## Topology

```diagram
{"type":"topology","title":"SSH access lab","caption":"The laptop's console connection is independent of the PC's Ethernet management path.","nodes":[{"id":"L","kind":"laptop","label":"CONSOLE","sub":"RS-232 terminal","x":2,"y":1},{"id":"P","kind":"pc","label":"ADMIN","sub":"10.8.0.10/24","x":2,"y":5},{"id":"S","kind":"switch","label":"SW1","sub":"2960-24TT","x":6,"y":5},{"id":"R","kind":"router","label":"R1","sub":"2911 · 10.8.0.1/24","x":10,"y":3}],"links":[{"from":"L","to":"R","fromLabel":"RS-232","toLabel":"Console","style":"dashed"},{"from":"P","to":"S","fromLabel":"Fa0","toLabel":"Fa0/1"},{"from":"S","to":"R","fromLabel":"Gi0/1","toLabel":"Gi0/0","accent":true}]}
```

| Connection or device | Setting |
|---|---|
| CONSOLE RS-232 → R1 Console | Console cable |
| ADMIN Fa0 → SW1 Fa0/1 | Copper straight-through |
| SW1 Gi0/1 → R1 Gi0/0 | Copper straight-through |
| ADMIN IPv4 | `10.8.0.10`, mask `255.255.255.0`, gateway `10.8.0.1` |
| R1 Gi0/0 | `10.8.0.1/24` |
| SW1 | Default access VLAN for this single-LAN exercise; management IP `10.8.0.2/24` on Vlan1 only in Step 13 |

The gateway is recorded for a complete host configuration; this lab's SSH destination is on ADMIN's own subnet. DNS is not needed because the SSH test uses an IP address.

## Step 1: Open a console and identify the device

Place and cable the devices. On CONSOLE, open Desktop → Terminal and accept the displayed serial settings, using 9600 baud, 8 data bits, no parity and 1 stop bit for the 2911. Press Enter if needed. Decline the initial configuration dialog if it appears. Keep this terminal open throughout the exercise.

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# no ip domain-lookup
R1(config)# end
R1# show version
R1# show line
```

:::expected
The Terminal first shows R1's boot text and the question `Would you like to enter the initial configuration dialog? [yes/no]:`. Type `no`, then press Enter at `Press RETURN to get started!`.

The prompt is `R1#`. `show version` reports the model and IOS image, and `show line` lists the console and VTY lines; note how many VTY lines there are. In Packet Tracer, `show version` names `C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4` and `Cisco CISCO2911/K9`; press the space bar at each `--More--`. `show line` lists `0 CTY`, which is the console, with `*` marking the line you are on, then `1 AUX` and five lines of type `VTY` numbered 388 to 392. Those five are VTY 0–4.

If you close the laptop window, the console session keeps running. When you open Terminal again, Packet Tracer shows the serial settings once more: select OK and the session is where you left it. `no ip domain-lookup`, from the lesson's IOS review, stops a mistyped command from hanging on a name lookup. If the terminal is blank, check both ends of the console cable.
:::

```state
{"status":"Console session open","cabled":true,"addressed":false,"focus":["L","R"],"prompt":{"node":"R","text":"R1#","tone":"ok"},"chips":[{"node":"L","text":"Terminal open"}],"rows":[["Console terminal","9600 baud · 8 data · no parity · 1 stop"],["Prompt","R1#","ok"],["Record","Model, image, console and VTY lines"]]}
```

## Step 2: Establish the IP path

On ADMIN, use Desktop → IP Configuration to enter the address table. Configure R1 through the console.

```ios R1
R1# configure terminal
R1(config)# interface gigabitethernet0/0
R1(config-if)# description Management lab LAN
R1(config-if)# ip address 10.8.0.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# show ip interface brief
R1# show running-config
```

On ADMIN, open Desktop → Command Prompt:

```text
ping 10.8.0.1
```

:::expected
Gi0/0 has `10.8.0.1` and is `up/up`: `show ip interface brief` lists it with Status `up` and Protocol `up`, and the other interfaces as `administratively down`. The ping succeeds with four replies marked `TTL=255`; repeat it if the first echo times out. If it keeps failing, check the cabling, the address and mask, and the interface state. At the end of the running configuration, note every `line vty` range: later steps must configure all of them. The Packet Tracer 2911 ends with `line con 0`, `line aux 0` and one range, `line vty 0 4`, with `login` under it. To jump straight there, run `show running-config | begin line con`.
:::

```state
{"status":"IP path works","tone":"ok","wake":["R"],"focus":["P","R"],"chips":[{"node":"L","text":"Terminal open"}],"flows":[{"path":["P","S","R"],"back":true,"label":"ping 10.8.0.1","tags":{"R":"Gi0/0 10.8.0.1 · up/up"}}],"rows":[["ADMIN","10.8.0.10/24 · gateway 10.8.0.1"],["R1 Gi0/0","10.8.0.1/24 · up/up","ok"],["Ping 10.8.0.1","Replies · repeat if ARP pending","ok"],["VTY ranges","Record every range shown"]]}
```

## Step 3: Create users and an enable secret

Configure one administrator and one lower-privilege account. Do this before making a line depend on the local database.

```ios R1
R1# configure terminal
R1(config)# enable secret EnableLabSecret8
R1(config)# username admin privilege 15 secret AdminLabSecret8
R1(config)# username trainee secret TraineeLabSecret8
R1(config)# end
R1# show running-config | include username
R1# show running-config | include enable
```

:::expected
Both usernames and the enable secret appear, each stored as a hash (`secret 5` in Packet Tracer), not as the password you typed. `admin` shows privilege 15; `trainee` shows none, which means the default of 1.
:::

```state
{"status":"Local users created","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"2 users · enable secret"}],"rows":[["admin","privilege 15"],["trainee","Default level 1"],["enable secret","Set · stored as a verifier"],["Lines","Not yet using login local","dim"]]}
```

## Step 4: See a line password stored in clear text and as type 7

Before you switch the console to named users, give it the simplest protection, a shared line password, and look at how IOS stores it. Predict whether `service password-encryption` will change the enable secret as well as the line password.

```ios R1
R1# configure terminal
R1(config)# line console 0
R1(config-line)# password ConsoleLabPass8
R1(config-line)# login
R1(config-line)# end
R1# show running-config | section line con
R1# configure terminal
R1(config)# service password-encryption
R1(config)# end
R1# show running-config | section line con
R1# show running-config | include secret
```

Your current session stays open. If it ends before Step 5, the console asks only for `Password:`; enter `ConsoleLabPass8`.

:::expected
The first section output shows `password ConsoleLabPass8` and `login` under `line con 0`: a type 0 password, readable by anyone who sees the configuration. After `service password-encryption` the same line reads `password 7` followed by a string of hex digits (`password 7 080243401A1609123E0A0E342B383770` in the Packet Tracer run). Your digits can differ from the lesson's, because the first two digits choose a starting point in a fixed, published table. That string is scrambled, not hashed, and free tools reverse it. The `secret 5` lines for `enable` and both users are unchanged: the service converts type 0 passwords only.

Now remove the shared password and its `login` line, so the console line holds only the settings Step 5 adds. `login local` in Step 5 would otherwise leave the password in place unused, as the lesson's running configuration shows. Go straight on to Step 5: until then the console asks for nothing.

```ios R1
R1# configure terminal
R1(config)# line console 0
R1(config-line)# no password
R1(config-line)# no login
R1(config-line)# end
```

Leave `service password-encryption` on. It does no harm, and it hides any type 0 password added later.
:::

```state
{"status":"Type 7 seen","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"service password-encryption"}],"rows":[["Line password","Type 0, then type 7","warn"],["Secrets","Still type 5","ok"],["Shared password","Removed before Step 5"]]}
```

## Step 5: Protect the console line

Keep the console session open, and do not log out until a remote session has been tested. If the five-minute idle timeout ends the session, press Enter and sign in as `admin` with `AdminLabSecret8`.

```ios R1
R1# configure terminal
R1(config)# line console 0
R1(config-line)# login local
R1(config-line)# exec-timeout 5 0
R1(config-line)# logging synchronous
R1(config-line)# end
R1# show running-config | section line con
```

:::expected
The console line uses `login local` and a five-minute idle timeout: the command prints `line con 0`, then `exec-timeout 5 0`, `logging synchronous` and `login local`. Your current session is unaffected, but the next console login will need one of the accounts from Step 3. If `show running-config | include username` shows no users, fix that now, while you are still logged in.
:::

```state
{"status":"Console uses login local","focus":["L","R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"con 0 · login local"}],"rows":[["Console 0","login local · exec-timeout 5 0"],["logging synchronous","On"],["Next console login","Needs a Step 3 account","warn"]]}
```

## Step 6: Configure the SSH server and VTY policy

Follow the lesson's order: domain name, key pair, SSH version, then the VTY lines.

```ios R1
R1# configure terminal
R1(config)# ip domain-name lab.test
R1(config)# crypto key generate rsa general-keys modulus 2048
R1(config)# ip ssh version 2
R1(config)# line vty 0 4
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
R1# show ip ssh
```

If Step 2 showed VTY 5–15, apply the same policy to that range as well. A 2911 in Packet Tracer lists only five VTY lines, 0–4, so skip this block there; many real routers and the 2960 switch have sixteen. Run this additional block only when those lines exist.

Do not type `line vty 5 15` just to see what happens. The Packet Tracer 2911 accepts it and creates eleven new lines with only `login` on them, and it refuses `no line vty 5 15`, so you cannot remove them. If you have created them, run the block below and include that range in every later step:

```ios R1
R1# configure terminal
R1(config)# line vty 5 15
R1(config-line)# login local
R1(config-line)# transport input ssh
R1(config-line)# exec-timeout 5 0
R1(config-line)# end
```

:::expected
The key command answers `The name for the keys will be: R1.lab.test`, then `% Generating 2048 bit RSA keys, keys will be non-exportable...[OK]` and the log message `%SSH-5-ENABLED: SSH 1.99 has been enabled`. The 1.99 means the server would accept version 1 or 2 clients; the next command, `ip ssh version 2`, restricts it to version 2.

`show ip ssh` reports the server enabled for version 2.0: `SSH Enabled - version 2.0`, then `Authentication timeout: 120 secs; Authentication retries: 3`. In the running configuration, every VTY range shows `login local` and `transport input ssh`. Check with `show running-config | section line vty`.
:::

```state
{"status":"SSH server ready","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"}],"rows":[["Domain · RSA keys","lab.test · 2048 bits"],["show ip ssh","Enabled · version 2.0","ok"],["Every VTY range","login local · transport input ssh"],["VTY exec-timeout","5 minutes"]]}
```

## Step 7: Test both users from a new session

On ADMIN, enter:

```text
ssh -l trainee 10.8.0.1
```

Enter `TraineeLabSecret8` when prompted. Inside that remote session:

```ios R1
R1> show privilege
R1> enable
```

Enter `EnableLabSecret8` at the password prompt, then:

```ios R1
R1# show privilege
R1# exit
```

Open a new SSH session as `admin` using `AdminLabSecret8`, then check it:

```text
ssh -l admin 10.8.0.1
```

```ios R1
R1# show privilege
R1# show users
R1# exit
```

Finally try `telnet 10.8.0.1` from ADMIN.

:::expected
`trainee` starts at privilege 1 and reaches 15 after the enable secret: `show privilege` answers `Current privilege level is 1`, then `Current privilege level is 15`. `admin` starts at privilege 15 and lands directly at `R1#`. Each `exit` prints `[Connection to 10.8.0.1 closed by foreign host]` and returns you to `C:\>`. In the `admin` session, `show users` lists `0 con 0` and `*390 vty 0` with the user `admin`; the `*` marks the line you are on.

Telnet is refused because the VTY lines accept only SSH. Packet Tracer prints `Trying 10.8.0.1 ...Open` and then `[Connection to 10.8.0.1 closed by foreign host]`. `Open` only means the TCP connection began. No `Username:` prompt appears, and that is the refusal.
:::

```state
{"status":"Both users verified","tone":"ok","focus":["P","R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"}],"flows":[{"path":["P","S","R"],"back":true,"label":"ssh -l trainee 10.8.0.1","tags":{"R":"trainee · level 1, enable → 15"}},{"path":["P","S","R"],"back":true,"label":"ssh -l admin 10.8.0.1","tags":{"R":"admin · privilege 15 at login"}},{"path":["P","S","R"],"label":"telnet 10.8.0.1","stop":"R","stopText":"No Telnet session · SSH-only VTY"}],"rows":[["trainee","Level 1, then 15 after enable","ok"],["admin","Level 15 at login","ok"],["Telnet","No terminal session","ok"]]}
```

## Step 8: Verify the complete access policy

Open a new SSH session from ADMIN as `admin`. From the console, inspect the active sessions while that SSH session is open.

```ios R1
R1# show users
R1# show ssh
R1# show ip ssh
R1# show running-config | section line vty
```

Note the user, the line and the client address shown. Now test a fresh console login while ADMIN's SSH session stays open as your way back in. At the console, enter `exit` at `R1#`, press Enter to start a new session, and sign in as `admin` with `AdminLabSecret8`. Closing and reopening the terminal window is not a logout. If either session reaches its idle timeout first, log in again. When both paths are verified, log out of the SSH session on ADMIN.

:::expected
`show users` lists the console and the VTY session, `show ssh` lists the SSH session, `show ip ssh` shows the server state, and the last command shows the line settings. On a real router the VTY line shows ADMIN's address under `Location`. Packet Tracer leaves that column empty and shows `con 0`, then `vty 0` with the user `admin`. Its `show ssh` prints two lines for the one session, `IN` and `OUT`, each with `aes128-cbc`, `hmac-sha1`, `Session Started` and the username `admin`.

After `exit`, the console prints `R1 con0 is now available` and `Press RETURN to get started.` Press Enter and it asks `User Access Verification`, `Username:` and `Password:`. The new console login accepts the `admin` account and lands at `R1#`. `show users` now shows `admin` on `con 0` as well.
:::

```state
{"status":"Both paths verified","tone":"ok","focus":["L","P","R"],"chips":[{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"}],"flows":[{"path":["P","S","R"],"back":true,"label":"ADMIN's open SSH session","tags":{"R":"admin on a VTY line"}},{"path":["L","R"],"back":true,"with":true,"tone":"alt","label":"Fresh console login","tags":{"R":"login local · admin accepted"}}],"rows":[["show users","User, line, any client address"],["show ssh · show ip ssh","Sessions · server state"],["Console login","admin accepted","ok"],["VTY review","Every range, not just one"]]}
```

## Step 9: Save the verified configuration

Save only after both access paths work.

```ios R1
R1# copy running-config startup-config
```

Press Enter at the destination filename prompt and wait for the command to finish. Once `R1#` returns, inspect the saved configuration:

```ios R1
R1# show startup-config
```

Save the Packet Tracer project as `08-secure-device-access.pkt`.

:::expected
The save asks `Destination filename [startup-config]?` and then prints `Building configuration...` and `[OK]`. The saved configuration includes the users, the interface address, the SSH settings and the line settings, with `transport input ssh` on every VTY range. Packet Tracer does not accept a filter such as `| section line` after `show startup-config`, so page through it with the space bar; the lines are at the end. This completes the core lab; Steps 10–13 are the optional extension.
:::

Before the challenge, check that you saw each of these yourself:

| Requirement | What you observed |
|---|---|
| Console recovery | A new console login while the SSH session was still open |
| Two privilege levels | `trainee` at 1 and `admin` at 15 in new sessions |
| SSH only | A new SSH login accepted and Telnet refused |
| Every line covered | All VTY ranges set to `login local` and `transport input ssh` |
| Saved | The repaired settings in `show startup-config` |

```state
{"status":"Configuration saved","tone":"ok","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"Saved · startup-config","tone":"ok"}],"rows":[["startup-config","Users, interface, SSH, lines","ok"],["VTY lines","transport input ssh","ok"],["Project","08-secure-device-access.pkt"]]}
```

## Step 10: Extension: Complete a changed line requirement

The administrator now requires a **three-minute remote EXEC idle timeout**, while the console must remain at five minutes. Keep SSH-only transport and local-user authentication. Write the commands yourself before you open the reference below, then apply them through the console to every VTY range.

Read back the console and VTY sections, and confirm that a new `admin` login still works. You do not need to wait three minutes to see the timeout fire.

:::expected
The timeout is a property of the selected terminal lines. Configure VTY 0–4 as follows, and repeat for VTY 5–15 only if those lines were found earlier:

```ios R1
R1# configure terminal
R1(config)# line vty 0 4
R1(config-line)# exec-timeout 3 0
R1(config-line)# end
R1# show running-config | section line
```

The VTY ranges show `exec-timeout 3 0`, while the console still shows `exec-timeout 5 0`. Nothing else on the lines needed to change. A new `ssh -l admin 10.8.0.1` from ADMIN still reaches `R1#`.
:::

```state
{"status":"VTY timeout 3 minutes","tone":"ok","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok"}],"flows":[{"event":["R"],"wait":1.6,"tags":{"R":"VTY exec-timeout 3 0"}},{"path":["P","S","R"],"back":true,"label":"Fresh admin login","tags":{"R":"Fresh admin login succeeds"}}],"rows":[["Every VTY range","exec-timeout 3 0","ok"],["Console","exec-timeout 5 0","ok"],["Unchanged","login local · transport input ssh"],["Fresh login","Not a timer measurement","dim"]]}
```

## Step 11: Extension: Introduce a remote-transport fault

Confirm that ADMIN has exited its SSH session. On the console, set the incoming transport to `none` on every VTY range, which makes the lines accept no remote protocol at all. Do not save this fault.

```ios R1
R1# configure terminal
R1(config)# line vty 0 4
R1(config-line)# transport input none
R1(config-line)# end
R1# show ip ssh
```

If VTY 5–15 exists, apply `transport input none` to that range too. From ADMIN, run the ping and SSH tests again.

```text
ping 10.8.0.1
ssh -l admin 10.8.0.1
```

:::expected
Ping still succeeds, and on the console `show ip ssh` still reports the server enabled, yet the new SSH session is refused: the VTY lines accept no incoming transport. In Packet Tracer the ping gets four replies, `show ip ssh` still reads `SSH Enabled - version 2.0`, and the `ssh` command prints no `Password:` prompt, only `[Connection to 10.8.0.1 closed by foreign host]`. This is the lesson's second gate. The IP path and the SSH server are fine; the line's transport setting is what refuses the session.
:::

```state
{"status":"SSH refused","tone":"bad","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok","until":0},{"node":"R","text":"SSH server on · VTY none","tone":"bad","from":0}],"flows":[{"event":["R"],"wait":1.6,"tags":{"R":"VTY transport input none"}},{"path":["P","S","R"],"back":true,"label":"ping 10.8.0.1","tags":{"R":"IP interface still up"}},{"path":["P","S","R"],"label":"ssh -l admin 10.8.0.1","stop":"R","stopText":"Refused · transport input none"}],"rows":[["Ping 10.8.0.1","Still succeeds","ok"],["New SSH session","Refused","bad"],["show ip ssh","Can still report enabled"],["Every VTY range","transport input none","bad"]]}
```

## Step 12: Extension: Restore the intended transport and save

Use the console to restore SSH on every VTY range.

```ios R1
R1# configure terminal
R1(config)# line vty 0 4
R1(config-line)# transport input ssh
R1(config-line)# end
```

Apply the same recovery to VTY 5–15 if present. Open a new SSH session from ADMIN as `admin`.

:::expected
The new login succeeds with privilege 15: the `Password:` prompt is back and `show privilege` answers `Current privilege level is 15`. Telnet remains disallowed, and again prints `Open` followed by the closed-connection line. If SSH still fails, compare all VTY ranges, user entries and the SSH server state before changing the interface address or regenerating keys.
:::

Log out of the SSH session on ADMIN, then save the repaired configuration and read it back:

```ios R1
R1# copy running-config startup-config
R1# show startup-config
```

Press Enter at the destination filename prompt, then save the Packet Tracer project again.

:::expected
The save answers `[OK]`. The saved configuration has `transport input ssh` and `exec-timeout 3 0` on every VTY range, `exec-timeout 5 0` on the console, and no `transport input none`. You should be able to explain the fault: ping and the SSH server were fine; the VTY transport was not.
:::

```state
{"status":"SSH restored","tone":"ok","focus":["R"],"chips":[{"node":"L","text":"Terminal open"},{"node":"R","text":"SSH server on · VTY none","tone":"bad","until":0},{"node":"R","text":"SSHv2 · VTY ssh only","tone":"ok","from":0}],"flows":[{"event":["R"],"wait":1.6,"tags":{"R":"VTY transport input ssh"}},{"path":["P","S","R"],"back":true,"label":"New SSH session as admin","tags":{"R":"admin · privilege 15"}}],"rows":[["Every VTY range","transport input ssh","ok"],["New admin login","Privilege 15","ok"],["Telnet","Still disallowed"]]}
```

## Step 13: Extension: Manage SW1 and close its second VTY range

A Layer 2 switch is managed through an IP address on a VLAN interface (SVI). SW1's ports are all in VLAN 1, so give `interface vlan 1` the address `10.8.0.2/24`. `ip default-gateway 10.8.0.1` lets SW1 answer managers in other subnets; it does not make SW1 route. Configure SW1 from its own CLI tab. The block below repeats a common half-finished job: the administrator sets local login on every VTY line, then restricts only lines 0–4 to SSH.

```ios SW1
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# banner motd #Authorized lab users only#
SW1(config)# username admin privilege 15 secret AdminLabSecret8
SW1(config)# ip domain-name lab.test
SW1(config)# crypto key generate rsa general-keys modulus 2048
SW1(config)# ip ssh version 2
SW1(config)# interface vlan 1
SW1(config-if)# ip address 10.8.0.2 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 10.8.0.1
SW1(config)# line vty 0 15
SW1(config-line)# login local
SW1(config-line)# exit
SW1(config)# line vty 0 4
SW1(config-line)# transport input ssh
SW1(config-line)# end
SW1# show ip interface brief
SW1# show running-config
```

The Packet Tracer 2960 accepts the one-line key command and answers as R1 did, starting with `The name for the keys will be: SW1.lab.test`. If another switch rejects it, enter `crypto key generate rsa` and type `2048` when it asks for the modulus. Before testing, predict what `telnet 10.8.0.2` from ADMIN will do. Then, on ADMIN:

```text
ssh -l admin 10.8.0.2
telnet 10.8.0.2
```

:::expected
`show ip interface brief` lists Vlan1 with `10.8.0.2` as `up` and `up`. The running configuration shows `banner motd ^CAuthorized lab users only^C`, with `^C` in place of the `#` you typed, and two VTY sections: `line vty 0 4` with `login local` and `transport input ssh`, and `line vty 5 15` with `login local` only.

The SSH login as `admin` succeeds: after the password, the banner `Authorized lab users only` prints and the prompt is `SW1#`. `show users` there marks your session `vty 0`. Type `exit`. Telnet also succeeds: a connection that lines 0–4 refuse is given a free line in 5–15, which still accepts every transport. It prints `Trying 10.8.0.2 ...Open`, the banner, `User Access Verification` and `Username:`. Log in as `admin` and run `show users`: your session is on `vty 5`, with ADMIN's address `10.8.0.10` under Location. Then `exit`. The password you typed crossed the network in clear text. This is the lesson's most common SSH-only mistake.

Fix it by applying the transport to every line the switch has:

```ios SW1
SW1# configure terminal
SW1(config)# line vty 0 15
SW1(config-line)# transport input ssh
SW1(config-line)# end
SW1# copy running-config startup-config
```

Repeat both tests from ADMIN. SSH still works. Telnet prints `Trying 10.8.0.2 ...Open` and then `[Connection to 10.8.0.2 closed by foreign host]`, with no banner and no `Username:` prompt. On the SW1 console, enter `exit` and press Enter: the MOTD banner prints before the `SW1>` prompt, because a banner is a notice and asks for nothing. Save the Packet Tracer project again.
:::

```state
{"status":"SW1 SSH only on 0–15","tone":"ok","focus":["P","S"],"flows":[{"path":["P","S"],"back":true,"label":"ssh -l admin 10.8.0.2","tags":{"S":"Vlan1 10.8.0.2 · VTY 0–4 SSH"}},{"path":["P","S"],"label":"telnet 10.8.0.2","stop":"S","stopText":"Refused once 0–15 are SSH only"}],"rows":[["SW1 Vlan1","10.8.0.2/24 · gateway 10.8.0.1","ok"],["Before the fix","Telnet accepted on VTY 5–15","bad"],["After the fix","line vty 0 15 · transport input ssh","ok"],["Banner","MOTD shown at the console"]]}
```

## Troubleshooting

- **No console prompt:** check the serial connection and terminal settings; the Ethernet IP address is not the first check.
- **Repeated ping failure:** check host addressing, cable endpoints and R1 Gi0/0 before changing user accounts.
- **SSH server disabled:** check support, RSA-key configuration and SSH settings.
- **Server enabled but session refused (the Step 11 fault):** inspect every VTY range and its accepted transports; a reachable server can still reject terminal access.
- **Telnet still connects to a switch set to SSH only (the Step 13 fault):** compare `line vty 0 4` with `line vty 5 15`; apply `transport input ssh` to `line vty 0 15`.
- **Password rejected:** check exact username, secret and line authentication method. Do not assume an enable secret is the login password.
- **Unexpected privilege:** inspect the user entry and `show privilege`; an authenticated level-1 session is different from a failed login.
- **Change disappears after restart:** inspect the saved configuration and boot state rather than assuming the earlier save succeeded.

## Challenge

Build a **fresh** project using the same device models, cable types and physical ports from the topology. Name the router **R2**. Use router `10.8.1.1/24` and ADMIN `10.8.1.10/24`, gateway `10.8.1.1`; no DNS is needed. Keep the console laptop as a separate recovery path.

Produce a configuration from these requirements before looking at the answer:

- Local user `operator` starts at privilege 15; user `reviewer` starts at privilege 1.
- Use isolated-lab secrets `OperatorLab8`, `ReviewerLab8` and enable secret `EnableChallenge8`.
- The console uses local authentication and a five-minute EXEC idle timeout.
- All actual VTY lines use local authentication, SSH only and a three-minute idle timeout.
- Use the conventional RSA workflow with domain `challenge.test`, supported 2048-bit keys and SSHv2.
- Verify a new login for each account, a new console login, Telnet rejection, and the saved policy.

Write the configuration and your predicted result for each check before you open the solution.

:::solution
The new switch can use its default access VLAN; the host/router share one subnet. Configure through the console, creating users before making lines depend on them:

```ios R2
Router> enable
Router# configure terminal
Router(config)# hostname R2
R2(config)# enable secret EnableChallenge8
R2(config)# username operator privilege 15 secret OperatorLab8
R2(config)# username reviewer secret ReviewerLab8
R2(config)# interface gigabitethernet0/0
R2(config-if)# ip address 10.8.1.1 255.255.255.0
R2(config-if)# no shutdown
R2(config-if)# exit
R2(config)# line console 0
R2(config-line)# login local
R2(config-line)# exec-timeout 5 0
R2(config-line)# exit
R2(config)# ip domain-name challenge.test
R2(config)# crypto key generate rsa general-keys modulus 2048
R2(config)# ip ssh version 2
R2(config)# line vty 0 4
R2(config-line)# login local
R2(config-line)# transport input ssh
R2(config-line)# exec-timeout 3 0
R2(config-line)# end
R2# show line
R2# show ip ssh
R2# show running-config
```

If VTY 5–15 exists, configure it as well:

```ios R2
R2# configure terminal
R2(config)# line vty 5 15
R2(config-line)# login local
R2(config-line)# transport input ssh
R2(config-line)# exec-timeout 3 0
R2(config-line)# end
```

From ADMIN, test `ssh -l operator 10.8.1.1` and `ssh -l reviewer 10.8.1.1` in separate sessions. Verify privilege 15 and 1 respectively with `show privilege`; the reviewer test must be before using `enable`. Test `telnet 10.8.1.1` and confirm that a terminal login is not admitted. While a proven SSH recovery session remains available, log out at the console prompt and verify a new local-user console login.

Check the line timeouts on all VTY ranges. Save with `copy running-config startup-config`, accept the filename prompt, and read `show startup-config`. You should have seen operator at privilege 15, reviewer at privilege 1, a new console login, SSH accepted and Telnet refused, and the saved policy. Save this project separately from the R1 lab.
:::
