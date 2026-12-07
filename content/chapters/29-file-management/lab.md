---
title: Back up configurations, stage an image and recover a password
environment: packet-tracer
devices: ["1 × ISR 2911 (R1)", "1 × Catalyst 2960 (SW1)", "1 × Server-PT (SRV1)"]
minutes: 50
---
Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks. **The core lab, Steps 1–8, takes about 50 minutes in Packet Tracer:** inspect file systems, back up and restore a configuration with TFTP and FTP, see the difference between copying into running-config and into startup-config, and stage a new image in flash without activating it. **The optional extension, Steps 9–11, adds about 30 minutes:** boot the staged image with `boot system`, use the configuration register to recover a password, and read an SCP and an SFTP transfer. Packet Tracer does not run SCP or SFTP, so Step 11 gives you real output to interpret. Steps 1–10 and Challenge tasks 1 and 2 were run in Packet Tracer 9.0.1, and the output quoted in them is what its 2911 router and server print. Step 7 and the host-key prompt in Step 11 were added in December 2026.

Before each copy, write its source, destination, client, server and expected effect on running-config and startup-config. After it, verify the destination rather than trusting the success message.

## Topology

```diagram
{"type":"topology","title":"One router, one switch and a file server","caption":"R1 is the TFTP and FTP client; SRV1 runs both servers.","nodes":[{"id":"R1","kind":"router","label":"R1","sub":"10.29.0.1/24","x":1,"y":1},{"id":"SW1","kind":"switch","label":"SW1","sub":"VLAN 1","x":5.5,"y":1},{"id":"SRV1","kind":"server","label":"SRV1","sub":"10.29.0.100/24","x":10,"y":1}],"links":[{"from":"R1","to":"SW1","fromLabel":"Gi0/0","toLabel":"Fa0/1"},{"from":"SW1","to":"SRV1","fromLabel":"Fa0/2","toLabel":"Fa0"}]}
```

Use **Packet Tracer** with one ISR 2911 R1, one 2960 SW1 and Server-PT SRV1. Connect R1 Gi0/0 to SW1 Fa0/1 and SRV1 Fa0 to SW1 Fa0/2 with copper straight-through cables. Use default VLAN 1. R1 is `10.29.0.1/24`; SRV1 is `10.29.0.100/24`, gateway `10.29.0.1`. No default route is required. Every password in this lab is a fictional lab value.

## Step 1: Build the baseline

On SRV1 Desktop → IP Configuration, set the static address, mask `255.255.255.0` and gateway from the topology. On R1, decline the initial setup dialog if presented:

```ios R1
Router> enable
Router# configure terminal
Router(config)# hostname R1
R1(config)# enable secret FileLab29
R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 10.29.0.1 255.255.255.0
R1(config-if)# no shutdown
R1(config-if)# end
R1# ping 10.29.0.100
R1# copy running-config startup-config
```

Accept the destination filename with Enter. Save the project as `files-baseline.pkt` and continue in `files-working.pkt`.

:::expected
Gi0/0 is up/up and the ping succeeds after the first reply is lost to ARP: it prints `.!!!!` and `Success rate is 80 percent (4/5)`. A new switch port needs about 30 seconds before it forwards, so if every echo fails, wait for the link lights to turn green and ping again. The save prints `Building configuration...` and `[OK]`. The saved startup-config now contains the hostname, the interface address and an enable secret hash. The optional Step 10 uses that secret.
:::

```state
{"status":"Baseline reachable","addressed":["R1","SRV1"],"tone":"ok","wake":["SW1"],"focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"back":true,"label":"Ping 10.29.0.100","tags":{"R1":"Same subnet · no default route"}}],"chips":[{"node":"R1","text":"R1#"}],"rows":[["R1 Gi0/0","10.29.0.1/24 · up/up","ok"],["SRV1","10.29.0.100/24 · gw 10.29.0.1"],["startup-config","Saved · enable secret set","ok"]]}
```

## Step 2: Inspect the file systems and the running image

```ios R1
R1# show file systems
R1# dir flash:
R1# show version
```

Record three things: the prefix marked `*` as the default file system, the free bytes in `flash:`, and the image filename and configuration register that `show version` reports.

:::expected
Packet Tracer prints two rows. The first, marked `*`, is a `disk` with `rw` flags and the prefixes `flash0: flash:#`. The second is `nvram:`, which holds startup-config. Real IOS also lists network prefixes such as `tftp:` and `ftp:` with no size.

`dir flash:` is headed `Directory of flash0:/`. It lists one image, `c2900-universalk9-mz.SPA.151-4.M4.bin`, of 33591768 bytes, and two small `sigdef` XML files. Its last line reads `255744000 bytes total (221896413 bytes free)`.

`show version` names the running image under "System image file is" and ends with `Configuration register is 0x2102`; press the space bar at each `--More--`. Packet Tracer 9.0.1 prints that name as `flash0:c2900-universalk9-mz.SPA.151-1.M4.bin`, with `151-1` where flash has `151-4`. That is a slip in the simulator's text. The router is running the one image in flash, and the first line of `show version` says `Version 15.1(4)M4`. On a real router the two names match exactly.
:::

```state
{"status":"Storage inspected","addressed":["R1","SRV1"],"focus":["R1"],"chips":[{"node":"R1","text":"R1#"}],"rows":[["Default file system","flash:"],["Record","Free bytes · image file"],["Config register","0x2102","ok"]]}
```

## Step 3: Back up the configuration with TFTP

In SRV1 → Services → TFTP, confirm the service is on. On R1:

```ios R1
R1# copy running-config tftp:
```

At the prompts, enter host `10.29.0.100` and destination `R1-before.cfg`. Answer each prompt on its own; do not paste the answers as commands.

:::expected
The prompts are `Address or name of remote host []?` and `Destination filename [R1-confg]?`. R1 prints `Writing running-config...!!` and a byte count, `[OK - 749 bytes]` in the test run. SRV1's TFTP file list now includes `R1-before.cfg`, at the top, above the image files. R1 was the client sending the file; SRV1 was the server. Startup-config did not change. TFTP has no login and no encryption, so use it only on a trusted management network.
:::

```state
{"status":"Backup on SRV1","addressed":["R1","SRV1"],"tone":"ok","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"label":"copy running-config tftp:","tags":{"R1":"Client · sends running-config","SRV1":"Stores R1-before.cfg"}}],"chips":[{"node":"R1","text":"R1#"},{"node":"SRV1","text":"TFTP On","tone":"ok"}],"rows":[["SRV1 file list","R1-before.cfg","ok"],["startup-config","Unchanged","dim"],["Encryption","None"]]}
```

## Step 4: Restore from TFTP and observe a merge

The backup contains `hostname R1` and says nothing about Loopback29. You will change the hostname, add Loopback29, then copy the backup into running-config. Predict whether each change survives before you run the block.

:::solution
The hostname returns to R1 because the file contains a hostname command. Loopback29 stays, because copying into running-config merges commands; it does not remove settings the file does not mention.
:::

```ios R1
R1# configure terminal
R1(config)# hostname R1-TEMP
R1-TEMP(config)# interface loopback29
R1-TEMP(config-if)# description TEMPORARY_MERGE_TEST
R1-TEMP(config-if)# end
R1-TEMP# copy tftp: running-config
```

Enter host `10.29.0.100`, source `R1-before.cfg`, and accept `running-config` as the destination. Then:

```ios R1
R1# show ip interface brief
R1# configure terminal
R1(config)# no interface loopback29
R1(config)# end
R1# show ip interface brief
```

:::expected
The copy asks for the host, then `Source filename []?` and `Destination filename [running-config]?`, and ends with `[OK - 749 bytes]`. The prompt changes back to `R1#` at once. `show ip interface brief` still lists `Loopback29`, with Status `up` and Protocol `up`, until you remove it by hand. A successful transfer and a restored hostname do not prove the device now matches the backup exactly.
:::

```state
{"status":"Merge kept Loopback29","addressed":["R1","SRV1"],"tone":"warn","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"back":true,"label":"copy tftp: running-config","tags":{"R1":"Requests R1-before.cfg"},"backTags":{"SRV1":"Sends R1-before.cfg","R1":"Merges into running-config"}},{"event":["R1"],"tags":{"R1":"no interface loopback29"}}],"chips":[{"node":"R1","text":"R1-TEMP#","tone":"warn","until":0},{"node":"R1","text":"R1#","from":0},{"node":"R1","text":"Loopback29 present","tone":"warn","until":1}],"rows":[["Hostname","R1-TEMP → R1 · in file","ok"],["Loopback29","Kept by merge · removed by hand","warn"],["Operation","Merge, not replacement"]]}
```

## Step 5: Back up with FTP and meet an authentication fault

In SRV1 → Services → FTP, confirm FTP is on and add user `filelab`, password `FileLab2026!`, with Write, Read and List permissions. Click Add. The new row shows `RWL` under Permission. The server already has an account named `cisco`; leave it alone. Then configure R1's FTP client with a wrong password:

```ios R1
R1# configure terminal
R1(config)# ip ftp username filelab
R1(config)# ip ftp password WrongLabPassword
R1(config)# end
R1# copy running-config ftp:
```

Enter host `10.29.0.100` and destination `R1-ftp.cfg`.

:::expected
The copy fails with a login error, and `R1-ftp.cfg` does not appear on SRV1. In Packet Tracer, R1 prints `Writing running-config...` and then an `%Error` line that ends `(No such Account)`. The simulator uses that wording for a wrong password as well as for an unknown user. Ping still works, so the fault is in authentication, not in IP connectivity. The `ip ftp` commands set the credentials R1 uses as an FTP client; they do not make R1 an FTP server.
:::

```state
{"status":"FTP login rejected","addressed":["R1","SRV1"],"tone":"bad","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"label":"copy running-config ftp:","tags":{"R1":"FTP client · user filelab"},"stop":"SRV1","stopText":"Login rejected · wrong password"}],"chips":[{"node":"R1","text":"R1#"},{"node":"SRV1","text":"FTP On · filelab","tone":"ok"},{"node":"R1","text":"ip ftp password wrong","tone":"bad"}],"rows":[["R1 client password","Wrong","bad"],["R1-ftp.cfg","Not created","bad"],["IP connectivity","Works","dim"]]}
```

## Step 6: Repair FTP and verify the destination

```ios R1
R1# configure terminal
R1(config)# ip ftp password FileLab2026!
R1(config)# end
R1# copy running-config ftp:
```

Use the same host and filename. Check SRV1's FTP file list, then run `show running-config | include ftp`.

:::expected
The copy succeeds and `R1-ftp.cfg` appears on SRV1, at the top of the FTP file list. R1 prints `[OK - 802 bytes]` in the test run: the file is larger than the TFTP backup because it now holds the two `ip ftp` lines. The FTP and TFTP pages keep separate lists, so `R1-before.cfg` is not shown on the FTP page.

The filter prints `ip ftp username filelab` and the `ip ftp password` line with the password readable. The running configuration shows the FTP password, so it is also inside the backup you just sent. FTP sends that password and the file in clear text over TCP 21 and a separate data connection.
:::

```state
{"status":"FTP backup stored","addressed":["R1","SRV1"],"tone":"ok","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"label":"FTP control · login","tags":{"R1":"Client · user filelab","SRV1":"Login accepted"}},{"path":["R1","SW1","SRV1"],"tone":"alt","label":"FTP data · R1-ftp.cfg","tags":{"SRV1":"Stores R1-ftp.cfg"}}],"chips":[{"node":"R1","text":"R1#"},{"node":"SRV1","text":"FTP On · filelab","tone":"ok"},{"node":"R1","text":"ip ftp password fixed","tone":"ok"}],"rows":[["SRV1 file list","R1-ftp.cfg","ok"],["Control and data","Separate TCP connections"],["Backup contains","The FTP password"]]}
```

## Step 7: Replace the saved configuration, not the running one

Running-config now holds the two `ip ftp` lines; `R1-before.cfg` on SRV1 was taken before you added them. You will copy that backup into startup-config. Predict which of the two configurations contains the `ip ftp` lines afterwards.

:::solution
Only running-config. Copying a file into startup-config replaces the saved file and leaves the active configuration alone, so startup-config becomes `R1-before.cfg`, without the `ip ftp` lines, while R1 keeps running with them. The file would take effect at the next reload.
:::

```ios R1
R1# copy tftp: startup-config
R1# show startup-config
R1# show running-config | include ftp
R1# copy running-config startup-config
R1# show startup-config
```

Read each `show startup-config` listing in full and look for the two `ip ftp` lines; press the space bar at each `--More--`. Packet Tracer refuses an output filter on `show startup-config`, so the filter is used on running-config only.

At the copy prompts, enter host `10.29.0.100` and source `R1-before.cfg`, and accept `startup-config` as the destination. The second copy puts the current configuration back into startup-config; accept its destination with Enter.

:::expected
The first copy asks `Address or name of remote host []?`, `Source filename []?` and `Destination filename [startup-config]?`. It then prints `Accessing tftp://10.29.0.100/R1-before.cfg....`, `Loading R1-before.cfg from 10.29.0.100: !` and the same byte count as the Step 3 backup, `[OK - 749 bytes]` in the test run. The first `show startup-config` listing begins `Using 749 bytes` and has no `ip ftp` lines, because the saved file is now the Step 3 backup. The running-config filter still prints `ip ftp username filelab` and the `ip ftp password` line: the copy replaced the saved file only. `copy running-config startup-config` prints `Building configuration...` and `[OK]`. The second `show startup-config` listing begins with a larger count, `Using 802 bytes` in the test run, and contains both lines again, just above `spanning-tree mode pvst`, so a reload now would keep them. The first line of the listing is a quick check: the size changed in each direction before you read a single command.

Compare this with Step 4: copying into running-config merges, copying into startup-config replaces.
:::

A backup can also be kept on the router itself. Copy the running configuration to a named file in flash and list it:

```ios R1
R1# copy running-config flash:
R1# dir flash:
```

At `Destination filename [running-config]?`, type `R1-local.cfg`. Packet Tracer wants the name at the prompt. It rejects the one-line form `copy running-config flash:R1-local.cfg`, which real IOS accepts.

:::expected
The copy prints `Building configuration...` and `[OK]`. `dir flash:` now lists `R1-local.cfg` first, above the image, with the same size as the saved configuration (802 bytes in the test run). The file changes neither configuration until you copy it into one of them: `copy flash: startup-config` would ask for the source filename and replace the saved file, exactly as the TFTP copy did.
:::

```state
{"status":"Saved file replaced, then restored","addressed":["R1","SRV1"],"tone":"ok","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"back":true,"label":"copy tftp: startup-config","tags":{"R1":"Requests R1-before.cfg"},"backTags":{"SRV1":"Sends R1-before.cfg","R1":"Replaces startup-config"}},{"event":["R1"],"tags":{"R1":"copy running-config startup-config"}}],"chips":[{"node":"R1","text":"R1#"}],"rows":[["startup-config","Replaced · no ip ftp lines","warn"],["running-config","Unchanged · ip ftp lines kept","ok"],["Final save","Both match again","ok"],["flash:R1-local.cfg","Named copy · changes nothing by itself"]]}
```

## Step 8: Copy a new image into flash

In SRV1 → Services → TFTP, find a `c2900-universalk9` image whose name differs from the one `show version` reported, such as `c2900-universalk9-mz.SPA.155-3.M4a.bin`. Copy its exact name. Compare the free bytes you recorded in Step 2 with the image size before copying.

```ios R1
R1# copy tftp: flash:
```

Enter host `10.29.0.100`, the image name as the source, and accept the same name as the destination. The copy takes longer than a configuration file. Then:

```ios R1
R1# dir flash:
R1# show version
```

:::expected
In Packet Tracer 9.0.1 the copy prints two rows of `!` and `[OK - 33591768 bytes]` within a few seconds. `dir flash:` lists both images, `c2900-universalk9-mz.SPA.151-4.M4.bin` and `c2900-universalk9-mz.SPA.155-3.M4a.bin`, and free space has dropped by the size of the new one, from 221896413 to 188304645 bytes. `show version` still reports the original image: copying a file to flash does not activate it. On real equipment you would also run `verify /sha512 flash:FILENAME` and compare the result with the hash Cisco publishes for that download.
:::

This completes the core. If you stop here, run `copy running-config startup-config` on R1 and save the project as `files-core.pkt`.

```state
{"status":"Image staged, not running","addressed":["R1","SRV1"],"tone":"ok","focus":["R1","SRV1"],"flows":[{"path":["R1","SW1","SRV1"],"back":true,"label":"copy tftp: flash:","tags":{"R1":"Requests the 15.5 image"},"backTags":{"SRV1":"Sends the image","R1":"Writes flash:"}}],"chips":[{"node":"R1","text":"R1#"},{"node":"SRV1","text":"TFTP On","tone":"ok"}],"rows":[["flash:","Two images","ok"],["Running image","Still the original","dim"]]}
```

## Step 9: Extension: Boot the new image with boot system

Without a `boot system` command, R1 loads the first image it finds in flash. Name the new image explicitly, save, and reload:

```ios R1
R1# configure terminal
R1(config)# boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
R1(config)# end
R1# show running-config | include boot
R1# copy running-config startup-config
R1# reload
```

Use the exact filename you copied in Step 8. Confirm the reload. After R1 starts, log in with the enable secret and run `show version`.

:::expected
`show running-config` shows the `boot system` line. Packet Tracer stores it as `boot system flash c2900-universalk9-mz.SPA.155-3.M4a.bin`, with a space where you typed the colon. `reload` asks `Proceed with reload? [confirm]`; press Enter. After the reload `show version` reports the new image file and its release: `System image file is "flash0:c2900-universalk9-mz.SPA.155-3.M4a.bin"` and `Version 15.5(3)M4a`.

Wait for `Press RETURN to get started!` and for the interface messages to stop before you type `enable`. If the router misses the command and takes your next word as a hostname, it prints `Translating` and waits. Press Ctrl+Shift+6 to stop the lookup, then type `enable` again. The configuration survived because you saved it before reloading. If `boot system` names a file that is not in flash, the router tries the next boot source, which is why you check `dir flash:` first.
:::

```state
{"status":"New image running","addressed":["R1","SRV1"],"tone":"ok","focus":["R1"],"flows":[{"event":["R1"],"wait":1.6,"tags":{"R1":"Reload · boot system flash:…155-3"}}],"chips":[{"node":"R1","text":"R1#"}],"rows":[["boot system","New image file","ok"],["show version","New release","ok"],["Configuration","Saved before reload","ok"]]}
```

## Step 10: Extension: Recover a lost enable password with the configuration register

Pretend nobody knows the enable secret. On a real router you reach ROMMON by sending a break during startup, set `confreg 0x2142` and type `reset`. Because you are already logged in, set the same value from IOS; everything after the break is identical:

```ios R1
R1# configure terminal
R1(config)# config-register 0x2142
R1(config)# end
R1# show version
R1# reload
```

Do not save if asked. When R1 restarts, answer `no` to the setup dialog, then:

```ios R1
Router> enable
Router# show startup-config
Router# copy startup-config running-config
R1# configure terminal
R1(config)# enable secret Recovered29
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# exit
R1(config)# config-register 0x2102
R1(config)# end
R1# copy running-config startup-config
R1# show version
R1# ping 10.29.0.100
```

Accept `running-config` as the destination of the first copy.

:::expected
Before the reload, `show version` ends with `0x2102 (will be 0x2142 at next reload)`. `reload` asks `System configuration has been modified. Save? [yes/no]:`. Answer `no`, then press Enter at `[confirm]`. With 0x2142 the router ignores startup-config, so it offers the setup dialog, boots as `Router` and `enable` asks for no password, yet `show startup-config` still holds the full saved configuration. Copying it into running-config restores the hostname and old secret, but Gi0/0 stays administratively down until you enter `no shutdown`, because the saved file has no `no shutdown` line to merge: `show ip interface brief` lists Gi0/0 with its address and `administratively down`. After the new secret is saved, `show version` ends with `0x2142 (will be 0x2102 at next reload)`, so the next restart loads startup-config normally.

If the last ping prints `.....`, SW1's port is still starting up after `no shutdown`. Wait about 30 seconds, until the link light is green, and ping again. In the test run a further `reload` came up as `R1>`, accepted the new secret and reported `Configuration register is 0x2102`. Save `files-complete.pkt`.
:::

```state
{"status":"Password recovered","addressed":["R1","SRV1"],"tone":"ok","focus":["R1","SRV1"],"flows":[{"event":["R1"],"wait":1.6,"tags":{"R1":"0x2142 · startup-config ignored"}},{"event":["R1"],"tags":{"R1":"startup → running · new secret"}},{"path":["R1","SW1","SRV1"],"back":true,"label":"Ping 10.29.0.100"}],"chips":[{"node":"R1","text":"Router#","tone":"warn","until":0},{"node":"R1","text":"R1#","from":1}],"rows":[["0x2142","Ignore startup-config at boot"],["Gi0/0","Needs no shutdown after the merge","warn"],["Next reload","0x2102 · normal start","ok"]]}
```

## Step 11: Extension: Read an SCP and an SFTP transfer

Packet Tracer does not run SCP or SFTP. Read these exhibits from a Catalyst 9300 (`S1`, `10.29.0.1`) and an Ubuntu workstation (`10.29.0.100`), then answer the questions.

Exhibit A. S1 runs SSH, `ip scp server enable`, and has a privilege-15 user `labbackup`. On the workstation, which runs OpenSSH 9.6:

```output
$ scp labbackup@10.29.0.1:flash:S1-before.cfg ./
The authenticity of host '10.29.0.1 (10.29.0.1)' can't be established.
RSA key fingerprint is SHA256:q8Vd2…Lm4E.
This key is not known by any other names.
Are you sure you want to continue connecting (yes/no/[fingerprint])? yes
Warning: Permanently added '10.29.0.1' (RSA) to the list of known hosts.
(labbackup@10.29.0.1) Password:
subsystem request failed on channel 0
scp: Connection closed
$ scp -O labbackup@10.29.0.1:flash:S1-before.cfg ./
(labbackup@10.29.0.1) Password:
S1-before.cfg                         100% 4120   402.3KB/s   00:00
```

Exhibit B. On S1. The single slash after the address makes `probe.txt` a path relative to the `ccnafile` login directory; the lesson's form with two slashes, `//home/ccnafile/...`, gives an absolute path instead.

```output
S1# copy sftp://ccnafile@10.29.0.100/probe.txt flash:probe-sftp.txt
Destination filename [probe-sftp.txt]?
Password:
!
30 bytes copied in 1.214 secs (25 bytes/sec)
S1# verify /sha512 flash:probe-sftp.txt
verify /sha512 (flash:probe-sftp.txt) = 9b1c…e04a
```

1. In Exhibit A, which device is the client and which is the server?
2. Why did the first command fail after the password was accepted, and what does `-O` change?
3. In Exhibit B, which device is the client, and which device is the SFTP server?
4. Did either transfer change S1's running-config or startup-config?
5. What must you compare the `verify` value with before trusting the file?
6. In Exhibit A, what should you compare the SHA256 fingerprint with before typing `yes`, and why did the second `scp` not ask again?

:::expected
1. The workstation is the SCP client and S1 is the SCP server.
2. OpenSSH 9.0 and later run SFTP underneath `scp`, and the IOS SCP server does not offer the SFTP subsystem, so the request failed after login. `-O` makes `scp` use the original SCP protocol. Both attempts were encrypted by SSH.
3. S1 is the SFTP client. The Ubuntu workstation is the server; a Catalyst 9300 cannot act as an SFTP server.
4. No. Exhibit A read a file from flash, and Exhibit B wrote a new file to flash. Neither destination is running-config or startup-config.
5. A SHA-512 value obtained by a trusted route: for this text file, `sha512sum probe.txt` on the server; for software, the hash on Cisco's download page.
6. With the fingerprint of S1's host key obtained by a trusted route, such as from S1's console. Typing `yes` saved the key in the workstation's known-hosts file, so the second connection matched the stored key without asking. If that key ever changes unexpectedly, the client warns you; find out why before sending a password.
:::

```state
{"status":"Paper: SCP and SFTP exhibits","focus":["R1","SRV1"],"rows":[["Exhibit A","Workstation client · S1 SCP server · scp -O"],["Exhibit B","S1 SFTP client · workstation server"],["Configurations","Unchanged by either transfer","dim"],["Trust","Host-key fingerprint · SHA-512 hash"]]}
```

## Troubleshooting

- Copy times out although ping works: check that the TFTP or FTP service is on in SRV1 → Services. A ping tests ICMP, not the transfer service.
- FTP login rejected: compare `ip ftp username` and `ip ftp password` on R1 with the account on SRV1, including case.
- Hostname restored but extra settings remain: copying into running-config merges. Remove the extra settings explicitly.
- Router boots the old image: check the `boot system` filename against `dir flash:` and confirm you saved before reloading.
- Router boots as `Router` with an empty configuration although startup-config exists: `show version` shows the configuration register is 0x2142. Set 0x2102 and save.
- Interfaces down after `copy startup-config running-config`: enter `no shutdown` on each interface you need.

## Challenge

Start from `files-complete.pkt`, or from `files-core.pkt` if you stopped after the core. Plan each answer first, then check it in Packet Tracer.

1. Save a second FTP backup of R1's current configuration as `R1-after.cfg` without overwriting `R1-ftp.cfg`. Which command and which prompt answers?
2. A colleague wants `R1-before.cfg` from SRV1 to become R1's saved configuration, without changing what R1 is running now. Which command does that, and when would the file take effect?
3. A router reports `Configuration register is 0x2142` and comes up as `Router` after every power cut, although `show startup-config` looks correct. Explain the cause and the fix.
4. Which `show` command proves which image R1 is running, and why is `dir flash:` not enough?

:::solution
1. `copy running-config ftp:`, host `10.29.0.100`, destination `R1-after.cfg`. The existing `ip ftp` credentials are used. A new name keeps the earlier backup. In Packet Tracer, `R1-after.cfg` then sits above `R1-ftp.cfg` in SRV1's FTP file list.
2. `copy tftp: startup-config`, host `10.29.0.100`, source `R1-before.cfg`. It replaces the saved file only; running-config is unchanged until the next reload, when R1 loads it. Saving running-config before then would overwrite it again. In Packet Tracer the copy ends with `[OK - 749 bytes]`. `show startup-config` then begins `Using 749 bytes` and has no `boot system` line, while `show running-config | include boot` still shows it. When you have checked this, run `copy running-config startup-config` so that the saved file matches the router again.
3. 0x2142 tells the router to ignore startup-config at boot; someone left it set after a password recovery. Enter `config-register 0x2102`, then `copy startup-config running-config` if you need the saved configuration now, and confirm `show version` shows 0x2102 for the next reload.
4. `show version`, which names the system image file loaded at boot. `dir flash:` lists every stored image, including ones that are staged but not running.
:::
