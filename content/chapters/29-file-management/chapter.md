---
id: file-management
number: 29
title: Configuration and software files
subtitle: Back up safely, choose the correct transfer protocol, and distinguish a staged file from an active configuration.
part: services
domain: services
minutes: { lesson: 85, lab: 50 }
summary: Read IOS storage and copy destinations, explain TFTP and FTP, perform isolated SCP/SFTP backups and staging, and verify files without blindly replacing configuration or activating software.
objectives:
  v1: ["4.9"]
  v2: ["4.2"]
prereqs: [ios-essentials, static-routing-ipv4]
sectionIds:
  "Why file management matters": why-file-management-matters
  "Find the file and its storage": where-ios-keeps-its-files
  "Read a copy operation from left to right": the-copy-command-and-its-url-forms
  "TFTP, FTP, SCP and SFTP": tftp-ftp-scp-and-sftp
  "Merge, replace and archive": merge-replace-and-archive
  "Stage and verify software before activation": images-boot-system-and-the-config-register
  "Verify and troubleshoot transfers": verify-and-troubleshoot
  "Exam focus": exam-focus
sources:
  - { title: "GNU Coreutils: Numeric file permissions", url: "https://www.gnu.org/software/coreutils/manual/html_node/Numeric-Modes.html" }
  - { title: "Ubuntu: Desktop installation guide", url: "https://ubuntu.com/tutorials/install-ubuntu-desktop" }
  - { title: "Cisco: Catalyst 9300 file systems, IOS XE 17.12", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-12/configuration_guide/sys_mgmt/b_1712_sys_mgmt_9300_cg/working_with_the_flash_file_system.html" }
  - { title: "Cisco: Configuration replace and rollback", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/config-mgmt/configuration/15mt/config-mgmt-15-mt-book/cm-config-rollback.html" }
  - { title: "Cisco: IOS XE 17 configuration replacement", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/mgmt/config-replace/configuration-replace.html" }
  - { title: "RFC 1350: TFTP", url: "https://www.rfc-editor.org/rfc/rfc1350" }
  - { title: "RFC 2348: TFTP block-size negotiation", url: "https://www.rfc-editor.org/rfc/rfc2348" }
  - { title: "RFC 959: FTP", url: "https://www.rfc-editor.org/rfc/rfc959" }
  - { title: "Cisco: Basic file transfer services", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/system-management/system-management/m_ifs-file-trans-0.html" }
  - { title: "Cisco: IOS XE 17 Secure Copy", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/sec-vpn/b-security-vpn/m_sec-usr-ssh-sec-copy-0.html" }
  - { title: "Cisco: Catalyst 9300 SSH, IOS XE 17.16", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-16/configuration_guide/sec/b_1716_sec_9300_cg/configuring_secure_shell__ssh_.html" }
  - { title: "Cisco: Catalyst 9300 SFTP, IOS XE 17.16", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-16/configuration_guide/sec/b_1716_sec_9300_cg/configuring_sftp.html" }
  - { title: "Cisco: Catalyst 9000 file transfer operations", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/mgmt/file-transfer-protocol-configuration-guide/file-transfer-ptotocl.html" }
  - { title: "Cisco: IOS XE image hashes and authenticity", url: "https://sec.cloudapps.cisco.com/security/center/resources/forensic_guides/iosxe_forensic_guide.html" }
  - { title: "Cisco: Catalyst 9300 SSH server authentication, IOS XE 17.16", url: "https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-16/configuration_guide/sec/b_1716_sec_9300_cg/secure_shell_version_2_support.html" }
  - { title: "Cisco: SSH public-key and strict-host-key commands", url: "https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/d1/sec-d1-cr-book/sec-cr-i3.html" }
  - { title: "Cisco: IOS XE SSH public-key display example", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/222700-resize-default-ssh-rsa-keys-on-cisco-ios.html" }
  - { title: "OpenSSH: ssh-keygen public-key fingerprints", url: "https://man.openbsd.org/ssh-keygen" }
  - { title: "OpenSSH 9.0 release notes", url: "https://www.openssh.org/txt/release-9.0" }
  - { title: "Ubuntu: OpenSSH server setup", url: "https://ubuntu.com/server/docs/how-to/security/openssh-server/" }
---

A switch fails at 02:00 and its replacement arrives with a blank configuration. Whether the site is back in ten minutes or two hours depends on whether a current copy of the old configuration exists somewhere other than on the dead switch, and on whether you can get it onto the new one. A software upgrade raises the same questions: the new image has to be copied to the device, checked, and only then made active.

You have been saving configurations with `copy running-config startup-config` since the first chapters. This chapter extends `copy` to files in flash and on remote servers. By the end you will be able to find where IOS keeps its files, read any `copy` command and predict what it changes, describe what TFTP and FTP do, move configuration and software files securely with SCP and SFTP, and verify a file before you rely on it.

## Why file management matters

Two habits make recovery possible. First, before any change, note what the device is: its name, model, software release and the image it booted, all from `show version`. Second, keep a copy of its configuration somewhere other than the device. If running-config and startup-config differ, keep both: the running copy holds changes nobody has saved yet, and the startup copy is the last state someone chose to keep.

`show version` prints a screen or two of text, and only a few of its lines answer the questions this chapter asks. On a 2911 router they read like this:

| Line in `show version` | What it tells you |
|---|---|
| `Cisco IOS Software, C2900 Software (C2900-UNIVERSALK9-M), Version 15.1(4)M4` | The platform family, feature set and release running now |
| `R1 uptime is 2 hours, 14 minutes` | The time since the last start |
| `System returned to ROM by reload` | Why it last restarted: `reload` is a command someone entered, `power-on` is a loss of power |
| `System image file is "flash0:c2900-universalk9-mz.SPA.151-4.M4.bin"` | The file it booted, which is not always the newest file in flash |
| `Cisco CISCO2911/K9 (revision 1.0) with 491520K/32768K bytes of memory` | The model and the RAM: add the two figures, here about 512 MB |
| `249856K bytes of ATA System CompactFlash 0 (Read/Write)` | The size of flash |
| `Configuration register is 0x2102` | How the next start behaves; this is the last line |

A **hash** is a fixed-length value calculated from a file's bytes, such as an MD5 or SHA-512 value. Change one byte and the hash changes, so you will use hashes in this chapter to check that a file arrived intact. A hash is a fingerprint, not encryption: it cannot be turned back into the file. Chapter 8 used the same idea to store a password as a hash instead of readable text.

A configuration backup holds password hashes, shared secrets, SNMP community strings and your addressing plan, so treat it as sensitive. Move it with an encrypted protocol and restrict who can read the stored copy. SCP encrypts the file only while it travels; the copy that lands on the server is plain text.

:::facts
- `running-config` is the active configuration.
- `startup-config` is the saved configuration normally read during startup.
- A named file such as `flash:R1-before.cfg` is only a stored file. It does nothing until you copy it into running-config or startup-config.
- `copy` reads a source and writes a destination. Read both before pressing Enter.
- Copying software to storage does not activate it.
:::

Use filenames that identify the device and the checkpoint, such as `R1-before-routing-change.cfg`, and add a date when the device's clock is right. After a copy, list the destination and check that the file is there with a sensible size; the router's success message alone is not enough.

**Try it.** (a) Before a change, which four facts about the device do you note, and which command gives them? (b) The running-config and the startup-config differ. Which do you back up, and why? (c) `show version` reads `System returned to ROM by power-on`. What does that tell you? What would `by reload` mean? (d) The memory line reads `491520K/32768K bytes of memory`. How much RAM does the router have? (e) Is the file on the `System image file is` line always the newest image in flash? (f) What do you use a hash for in this chapter? Can the file be recovered from its hash? (g) Name three sensitive things in a configuration backup. The backup is copied to a server with SCP. Is the stored copy encrypted? (h) After a copy, the router prints a success message. What else do you check?

:::solution
(a) Its name, its model, its software release and the image it booted, all from `show version`.

(b) Both. The running copy holds changes nobody has saved yet, and the startup copy is the last state someone chose to keep.

(c) The router last restarted because it lost power. `by reload` means someone entered the `reload` command.

(d) Add the two figures: 524,288K, about 512 MB.

(e) No. It is the file the router booted, which is not always the newest file in flash.

(f) To check that a file arrived intact, because changing one byte changes the hash. No: a hash is a fingerprint, not encryption.

(g) Any three of password hashes, shared secrets, SNMP community strings and the addressing plan. No: SCP encrypts the file only while it travels, and the copy on the server is plain text.

(h) List the destination, and check that the file is there with a sensible size.
:::

## Find the file and its storage

IOS names every place a file can live with a prefix that ends in a colon, much as a PC uses drive letters. `show file systems` lists the prefixes a device has, and `dir flash:` lists the files in one of them. Prefixes differ between models (`flash:` on one, `bootflash:` on another), so look before you type.

| Location | Purpose | Important distinction |
|---|---|---|
| `system:` / running-config | Active configuration and system objects | Not a normal disk directory |
| `nvram:` / startup-config | Saved startup configuration on many IOS devices | Logical storage details vary |
| `flash:`, `flash0:` or `bootflash:` | Local persistent files | Use prefixes actually listed |
| `tftp:`, `ftp:`, `scp:`, `sftp:` | Remote transfer access | A listed protocol is not a local disk |

On some platforms two prefixes name the same storage; in the output below `flash:` is an alias of `flash0:`. The asterisk marks the default file system, the one a command uses when you leave the prefix out. Type the prefix every time so you always know where a file went. An image listed in flash is not necessarily the one the device is running: `show version` names the running image.

A typical listing:

```output R1# show file systems
      Size(b)      Free(b)     Type  Flags  Prefixes
*   256000000     180000000     disk     rw  flash0: flash:   ← aliases in this example
       262144        240000    nvram     rw  nvram:
            -             -  network    rw  tftp:           ← remote access, not disk capacity
```

Here a 70,000,000-byte file fits in the 180,000,000 free bytes of flash. Free space is only the first check: the release notes also state how much RAM the software needs and which models it supports. The sizes are in bytes, so 180,000,000 is 180 MB.

`dir flash:` on the same router lists the files themselves:

```output R1# dir flash:
Directory of flash0:/  ← the real file system behind the flash: alias

    1  -rw-    75993844  Sep 20 2026 10:14:22 +00:00  c2900-universalk9-mz.SPA.151-4.M4.bin  ← the image file
    2  -rw-        1030  Sep 20 2026 11:02:10 +00:00  R1-before.cfg  ← a stored backup, not active

256000000 bytes total (180000000 bytes free)  ← same capacity as show file systems
```

Each line reads left to right: an index number, the permissions (`-rw-` is a readable, writable file; a `d` in front marks a directory), the size in bytes, the date and time the file was last written, and the name. The date is only as good as the router's clock when the file was written, which is one reason Chapter 27 sets NTP. Total minus free is a little more than the two files add up to, because the file system allocates space in whole blocks. Before copying in a new image, compare its size with the free figure on the last line.

Not everything is in startup-config. A switch keeps its VLANs in the file `vlan.dat` in flash, and the RSA key pair that SSH uses is stored outside the configuration file, so a full backup of a device includes those as well. Older Catalyst switches hold the startup configuration itself as the file `config.text` in flash.

**Try it.** Use the two outputs above. (a) Which command lists the file systems of a device, and what does the asterisk mark? (b) In this output, are `flash:` and `flash0:` two separate stores? (c) A new image is 120,000,000 bytes. Does it fit in flash? Is free space the only thing to check? (d) `tftp:` is listed in `show file systems`. Is it local storage? (e) In the first line of `dir flash:`, what are `-rw-` and `75993844`? (f) The image file is in flash. Does that prove R1 is running it, and which command tells you? (g) You back up a switch's startup-config. Name two things that the backup does not contain. (h) Why type the prefix even when the default file system is the one you want?

:::solution
(a) `show file systems`. The asterisk marks the default file system, the one a command uses when you leave the prefix out.

(b) No. `flash:` is an alias of `flash0:`, so both names reach the same storage.

(c) Yes: 120,000,000 bytes is less than the 180,000,000 free. No: the release notes also state how much RAM the software needs and which models it supports.

(d) No. It is remote transfer access, not a local disk.

(e) `-rw-` is the permissions, a readable and writable file. `75993844` is the size in bytes.

(f) No. `show version` names the running image.

(g) The VLANs, which are in `vlan.dat` in flash, and the RSA key pair that SSH uses, which is stored outside the configuration file.

(h) So that you always know where a file went. Prefixes also differ between models.
:::

## Read a copy operation from left to right

The basic form is `copy source destination`. Take the time to say the operation in plain language:

| Operation | Effect |
|---|---|
| `copy running-config startup-config` | Save active configuration for startup |
| `copy running-config flash:R1-before.cfg` | Create a named local backup |
| `copy running-config tftp:` | Send the active configuration to a TFTP server |
| `copy tftp: flash:R1-received.cfg` | Stage a remote file locally |
| `copy flash:R1-before.cfg running-config` | Apply the file's commands as a merge |
| `copy flash:R1-before.cfg startup-config` | Replace the saved startup file; active configuration remains as it was |

An interactive copy asks for whatever you left out: the server address, username, source filename, destination filename and password. The value in square brackets is the default, and Enter accepts it. Answer one prompt at a time, because a command pasted while the copy is waiting is taken as a filename. Packet Tracer's 2911 accepts only this prompted form for a copy from running-config into flash: enter `copy running-config flash:` and give the filename at the prompt.

A complete TFTP backup of R1, as the lab performs it:

```output R1# copy running-config tftp:
Address or name of remote host []? 10.29.0.100  ← the TFTP server; no default, so you type it
Destination filename [r1-confg]? R1-before.cfg  ← default is the hostname plus -confg; type a clearer name
!!  ← progress: each ! marks data the server acknowledged
1030 bytes copied in 0.012 secs (85833 bytes/sec)  ← size and speed of what the server accepted
```

Read the transcript against the plan. The source was running-config, so nothing on R1 changed. The destination was a file on 10.29.0.100, so the proof is on the server: the file `R1-before.cfg` with 1,030 bytes. A run of `.` instead of `!`, or a final `%Error opening tftp://10.29.0.100/R1-before.cfg (Timed out)`, means the server never answered: check that its TFTP service is running before you look at anything else.

For example, `copy running-config tftp:` means the router is the client and sends a file to the server. The same router is also the client when `copy tftp: flash:` downloads a file. “Server” identifies the listening application, not whichever side currently sends the file's contents.

A URL can specify protocol, user, server and path. For example, a supporting IOS XE SFTP client can read `sftp://ccnafile@10.29.0.100//home/ccnafile/ccna-files/probe.txt` and write `flash:probe-sftp.txt`. The second slash after the host starts an absolute path on the server. Let the router prompt for the password instead of writing it into the URL, where it would end up in your notes and logs.

**Try it.** For each command, name the source and the destination, say which device is the client, and say what changes on R1. (a) `copy startup-config tftp:` (b) `copy tftp: running-config` (c) `copy flash:R1-before.cfg startup-config` (d) `copy running-config startup-config`

:::solution
(a) Source: R1's saved configuration. Destination: a file on the TFTP server. R1 is the client, and nothing on R1 changes.

(b) Source: a file on the server. Destination: the active configuration. R1 is the client again, and the file's commands are merged into what is running at once; startup-config is untouched.

(c) Both ends are on R1, so there is no client and no server. The saved file is replaced, and what is running stays as it is until the next reload.

(d) Both ends are on R1. Startup-config becomes a copy of what is running now.
:::

## TFTP, FTP, SCP and SFTP

**TFTP**, the Trivial File Transfer Protocol, is the simplest way to move a file. It runs over UDP, has no login and no encryption, and can only read or write a named file; it cannot even list a directory. That simplicity is why it is still used to load IOS images and configurations on a trusted management network, and why it must not carry secrets across an untrusted one. The client sends its first request to UDP port 69 on the server. The server answers from a new port that it picks for that transfer, and the rest of the exchange uses that port, so a firewall has to allow more than port 69.

UDP does not guarantee delivery, so TFTP provides its own: data travels in numbered blocks of 512 bytes, and each block is acknowledged before the next is sent. A shorter block marks the end of the file. The only access control is the server's own file permissions.

**FTP**, the File Transfer Protocol, is the fuller protocol. It runs over TCP, requires a username and password, and can list, rename and delete files as well as transfer them. It uses two connections. The **control connection**, to server TCP port 21, carries the login and the commands. Each file or directory listing travels on a separate **data connection**. In **active** mode the server opens the data connection, from its port 20, to a port the client announces. In **passive** mode the client opens it to a port the server announces, which works better through firewalls and NAT because both connections start from the client.

```diagram
{"type":"sequence","title":"Passive FTP uses two connections","actors":["FTP client","FTP server"],"steps":[{"from":0,"to":1,"label":"TCP connection to port 21","note":"Login and control commands"},{"from":0,"to":1,"label":"Request passive transfer"},{"from":1,"to":0,"label":"Advertise a data endpoint"},{"from":0,"to":1,"label":"Separate TCP data connection","note":"File data or directory listing uses this connection"}],"caption":"A successful login tests the control session; it does not prove that the separate data connection works."}
```

FTP authenticates but does not encrypt: the username, password and file contents all cross the network in clear text. On IOS, `ip ftp username` and `ip ftp password` store the credentials the router uses as an FTP client. They do not make the router an FTP server, and they appear in the configuration and therefore in its backups. `ip ftp passive` makes the client use passive mode.

| Protocol | Common transport | User authentication and encryption |
|---|---|---|
| TFTP | UDP, initial server port 69 | Neither supplied by base TFTP |
| FTP | TCP 21 control; separate data connection | Login available, normally cleartext |
| SCP | SSH, normally TCP 22 | SSH authentication and encrypted transport |
| SFTP | SSH, normally TCP 22 | SSH authentication and encrypted transport |

**SCP** (Secure Copy) and **SFTP** (SSH File Transfer Protocol) both run inside an SSH session on TCP port 22, so the login and the file contents are encrypted. They are the protocols to use for real configurations and images. SCP only copies files; SFTP can also list and manage them. Despite its name, SFTP is unrelated to FTP. FTP secured with TLS is a different protocol called FTPS.

SSH also lets the client check which server it has reached. Every SSH server has a **host key**, a public/private key pair, and presents the public half when a client connects. The client compares a **fingerprint**, a hash of that key, with one obtained by a trusted route such as the console. If a server's key changes unexpectedly, find out why before you send a password or a file.

An IOS device can be an **SCP server**, so that a workstation can pull a file from it or push one to it. That needs working SSH, the command `ip scp server enable`, and a user who is both authenticated and authorized at privilege level 15. Authorization is configured with AAA, which Chapter 33 covers; the lab supplies the few commands needed and explains them.

For SFTP, IOS XE platforms such as the Catalyst 9300 are a **client** only. The device can fetch a file from an SFTP server with `copy sftp:`, but a workstation cannot open an SFTP session to the device. The 9300 also needs `ip ssh source-interface` set.

One compatibility problem is common. Since OpenSSH 9.0, the workstation `scp` program uses the SFTP protocol underneath, which an IOS SCP server does not accept, so the copy fails after a successful login. `scp -O` forces the original SCP protocol. The session is still encrypted by SSH.

**Try it.** Choose a protocol for each job and give the reason. (a) Load an IOS image onto a new router over a cable that connects only your laptop and the router. (b) Send tonight's running-config to a backup server in another building. (c) A script on a workstation must list the files in a server directory before it fetches one, and the files hold passwords.

:::solution
(a) TFTP is acceptable: the image is public software, the link is isolated, and you check the hash afterwards.

(b) SCP or SFTP, because the configuration holds password hashes, secrets and the addressing plan and crosses a shared network.

(c) SFTP: it can list a directory and it is encrypted. TFTP cannot list, FTP would expose the login and the contents, and SCP only copies files you name.
:::

## Merge, replace and archive

Copying a file into running-config enters its commands one by one, as if you had typed them. This is a **merge**: the file's commands are added to what is already running, and everything the file does not mention is left alone. A file containing `hostname R1` changes the hostname. A loopback that was created after the backup was taken is not in the file, so it stays.

A merge removes something only when the file contains a `no` command for it. A merge can also succeed in part: IOS rejects any line the running software does not accept and carries on with the rest, so read the messages printed during the copy.

Whether a merged line overwrites or adds depends on the kind of setting. A setting that holds one value, such as the hostname or an interface's IP address, takes the value in the file. A setting that is a list, such as static routes or `ntp server` lines, gains the file's entries and keeps its own.

Copying a file into startup-config replaces the saved file and changes nothing that is running. The device reads it at the next reload. Until then, do not run `copy running-config startup-config`, or you overwrite the file you just restored. The lab shows the difference without a reload.

`configure replace flash:R1-before.cfg` goes further than a merge. IOS compares the running configuration with the file and applies the differences, removals included, so the device ends up matching the file. The file must be a **complete** configuration, not a fragment. Because the command can remove settings your own session depends on, keep console access while you use it. Packet Tracer does not offer it.

**Try it.** R1 is running `hostname R1-TEST`, an interface `Loopback9` with the address `10.9.9.9/32`, and the static route `ip route 0.0.0.0 0.0.0.0 10.29.0.254`. The backup `flash:R1-before.cfg` is a complete configuration that contains `hostname R1` and `ip route 0.0.0.0 0.0.0.0 10.29.0.1`, and has no Loopback9. Predict the hostname, the loopback and the default routes in each case. (a) After `copy flash:R1-before.cfg running-config`. (b) After `configure replace flash:R1-before.cfg` instead.

:::solution
(a) The hostname becomes `R1`, because a device has one hostname and the file's line overwrites it. Loopback9 stays, because the file never mentions it. Both default routes are now configured: a static route is added to the list, and nothing removed the old one, so R1 can still send traffic to a next hop that was meant to be gone.

(b) The device matches the file: hostname `R1`, no Loopback9, and only the route through `10.29.0.1`. After a merge you would have to find and remove the leftovers yourself with `no` commands.
:::

The `archive` feature saves numbered copies of the configuration to a path you choose, each time you save or at a set interval. Copies kept on the device are lost with the device, so point the archive at a server when you can. Rollback automation is outside this chapter.

:::trap A correct backup, restored the wrong way
Merging a backup does not remove a temporary setting that the backup never contained. Compare the running configuration with what you intended before you call the restore finished.
:::

## Stage and verify software before activation

An upgrade is three separate steps: choose the right image, copy it to the device and check that it arrived intact, and only then make it the image the device boots. The v2.0 objective covers the first two, for configuration files and software files alike. Copying an image to flash changes nothing about what the device is running.

Before you copy an image, identify the exact model, the current release and the boot mode, then read Cisco's release notes for the memory the new release needs and the upgrade paths it supports. Download images only from Cisco. Keep the working image on the device until the new one has booted successfully. If flash cannot hold both, decide what to remove before you start: deleting the running image leaves no way back if the copy fails.

The name of a classic IOS image says what the file is, so you can check it against the device before you copy anything. Take `c2900-universalk9-mz.SPA.151-4.M4.bin`:

- `c2900` is the platform, the 2900 series routers. An image for another platform does not boot.
- `universalk9` is the feature set: one universal image with cryptography (`k9`), in which licenses switch features on.
- `mz` means the image runs from RAM (`m`) and is stored compressed (`z`).
- `SPA` marks a digitally signed (`S`) production (`P`) image. The last letter is the version of the signing key.
- `151-4.M4` is the release, 15.1(4)M4.

Copy the image to flash, then check it. Compare its size with the download page and compute its hash on the device: `verify /sha512 flash:approved-image.bin` prints a SHA-512 value to compare with the one Cisco publishes for that file. Older images offer only `verify /md5`. An MD5 match shows the file was not damaged in transfer, but MD5 is too weak to show that nobody tampered with it. Take the expected hash from Cisco's download page, not from the server the file came from. You can also let IOS do the comparison: add the expected value to the end of the command, as in `verify /md5 flash:approved-image.bin` followed by the hash. IOS answers `Verified` when the values match and `%Error verifying` with both values when they differ.

If the values differ, stop. Check that you compared the right file with the right hash, then copy the file again. The device keeps running its current software in the meantime. Platforms that support digitally signed Cisco software also check the image's signature when it loads.

Older IOS routers boot a single image file. `boot system flash:FILENAME` in global configuration names the image to load at the next reload; without it the router loads the first image it finds in flash. An IOS XE device in install mode boots `packages.conf` instead, a list that points to several package files, so copying that one file does not back up the software. `show version` names the running image, and `show boot` (`show bootvar` on some routers) shows what loads next.

### Worked example: one upgrade from start to finish

R1 is the 2911 from the listings above, running 15.1(4)M4. The approved new image is `c2900-universalk9-mz.SPA.155-3.M4a.bin`, 103,917,116 bytes, on the TFTP server `10.29.0.100` in an isolated management network.

**1. Check that the device can take it.** The name starts with `c2900`, so the image is for this platform. `show version` gave about 512 MB of RAM and a 256 MB flash card; compare both with the figures in the release notes. `dir flash:` shows 180,000,000 bytes free and the image needs 103,917,116, so the old and new images fit side by side and nothing has to be deleted.

**2. Copy it.**

```output R1# copy tftp: flash: (excerpt)
Address or name of remote host []? 10.29.0.100
Source filename []? c2900-universalk9-mz.SPA.155-3.M4a.bin
Destination filename [c2900-universalk9-mz.SPA.155-3.M4a.bin]?
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!  ← many rows of these
[OK - 103917116 bytes]  ← compare with the download page

103917116 bytes copied in 412.588 secs (251866 bytes/sec)
```

Pressing Enter at the third prompt keeps the same filename. A copy this large takes minutes over TFTP, because every 512-byte block waits for its acknowledgement.

**3. Check it before you trust it.** `dir flash:` now lists both images, with about 76,000,000 bytes free. `verify /md5 flash:c2900-universalk9-mz.SPA.155-3.M4a.bin` prints a row of dots while it reads the file, then `Done!` and a 32-digit hash. Compare that value with the MD5 on Cisco's download page for this file. At this point the image is staged and verified, and R1 is still running 15.1(4)M4.

**4. Activate it in a maintenance window.**

```ios R1
R1(config)# no boot system
R1(config)# boot system flash:c2900-universalk9-mz.SPA.155-3.M4a.bin
R1(config)# boot system flash:c2900-universalk9-mz.SPA.151-4.M4.bin
R1(config)# end
R1# copy running-config startup-config
R1# reload
```

IOS tries the `boot system` lines in the order they appear in the configuration, and a new line is added below the existing ones, so `no boot system` clears any old lines first. The second line is a safety net: if the new file is missing or cannot be loaded, the router tries the old one. The router reads these lines from startup-config when it starts, which is why the save comes before the reload.

**5. Prove it, and keep the way back.** After the reload, `show version` must report Version 15.5(3)M4a and name the new file under `System image file is`. Then test what the router is there to do: interfaces up, routes present, neighbors formed. Leave the old image in flash until the new release has run for a while. If the new release misbehaves, clear the list with `no boot system`, enter the two `boot system` lines in the opposite order, save and reload. Only when you are sure, remove the old file with `delete flash:` and its filename.

The **configuration register** on classic routers controls how the device starts. The normal value is `0x2102`. `0x2142` tells the router to ignore startup-config at boot. Password recovery uses it to get past a forgotten password, and it explains a router that comes up with an empty configuration although startup-config is intact. `show version` displays the current value on its last line.

Password recovery on a classic router follows from that. Interrupt startup with a break to reach ROMMON, enter `confreg 0x2142` and `reset`. The router boots without its saved configuration, so no password is asked for. Enter privileged mode, load the saved settings with `copy startup-config running-config`, set a new enable secret, and bring the interfaces back up with `no shutdown`, because a merged configuration leaves them administratively down. Then put the register back with `config-register 0x2102` and save. If you forget that last step, the router ignores its configuration again at the next reload.

**Try it.** (a) What does each part of the name `c2900-universalk9-mz.SPA.155-3.M4a.bin` tell you? (b) `dir flash:` shows 60,000,000 bytes free, and the new image is 103,917,116 bytes. What must you decide before you copy, and what is the risk? (c) After the copy, `verify /md5` prints a value that differs from the one on Cisco's download page. What do you do, and what is the router running in the meantime? (d) In step 4, why does `copy running-config startup-config` come before `reload`? (e) What is the second `boot system` line in step 4 for? (f) A router comes up after a reload with an empty configuration, yet `show startup-config` shows the saved one. Which value do you check, where do you find it, and what should it be?

:::solution
(a) `c2900` is the platform, the 2900 series routers. `universalk9` is the universal feature set with cryptography. `mz` means it runs from RAM and is stored compressed. `SPA` marks a digitally signed production image. `155-3.M4a` is the release, 15.5(3)M4a.

(b) Which file to remove to make room. If you delete the running image and the copy then fails, there is no way back.

(c) Stop. Check that you compared the right file with the right hash, then copy the file again. The router is still running its current software, because copying an image activates nothing.

(d) The router reads the `boot system` lines from startup-config when it starts. Unsaved lines would not be there.

(e) It is a fallback. If the new file is missing or cannot be loaded, the router tries the old image.

(f) The configuration register, on the last line of `show version`. `0x2142` makes the router ignore startup-config at boot. The normal value is `0x2102`.
:::

## Verify and troubleshoot transfers

Find the stage that failed. A successful ping shows only that ICMP gets through. The transfer still needs its own port open (TCP 22 for SCP and SFTP, UDP 69 for TFTP, TCP 21 for FTP), a server process listening on it, permission to read or write the file, and enough free space at the destination.

The error tells you where to look:

| What you see | Where the fault is |
|---|---|
| The transfer times out although ping works | The service port is blocked, or no server is listening |
| The SSH password is rejected | The account or its password |
| Login succeeds, then permission is denied | Authorization, the path or the file's permissions |
| FTP login succeeds, then the listing or transfer hangs | The separate data connection is blocked |
| No such file | The path, the filename's case or the server's root directory |

After every copy, check the destination: the right filename, a plausible size, readable text for a configuration and a matching hash for an image. After applying a configuration, read the result with `show running-config` and test the feature. A clean transfer means the file arrived, not that the device now behaves as you intended.

**Try it.** For each case, say where the fault is and what you would check first. (a) `copy running-config tftp:` prints a row of dots and then a `Timed out` error, although a ping from R1 to the server succeeds. (b) An FTP login to the server is accepted, but a directory listing never returns. (c) After a power cut R1 offers the initial configuration dialog, as if it were new. You answer `no`, and `show startup-config` still lists the full configuration. (d) A workstation's `scp` to S1 accepts the password and then fails at once.

:::solution
(a) The path works, so the fault is at the service: the TFTP server is not running, or something blocks UDP 69. Check the server before the network.

(b) The control connection on TCP 21 works and the separate data connection does not. A firewall or NAT device is in the way; switch the client to passive mode.

(c) The saved file is intact but was ignored, so read the last line of `show version`: the configuration register is `0x2142`. Load the settings with `copy startup-config running-config`, bring the interfaces up with `no shutdown`, set `config-register 0x2102`, and only then save. Saving first would write the empty running configuration over the good one.

(d) Authentication worked, so look at what comes after it: a modern OpenSSH client speaking SFTP to an SCP-only server (use `scp -O`), a missing `ip scp server enable`, or a user who is not authorized at privilege level 15.
:::

## Exam focus

- `copy source destination`: a copy into running-config merges, a copy into startup-config replaces the saved file, and a copy into flash only stores a file.
- TFTP uses UDP 69, has no authentication or encryption, and sends 512-byte blocks that are each acknowledged.
- FTP uses TCP 21 for control and a separate data connection (server port 20 in active mode). Its username and password travel in clear text.
- SCP and SFTP run over SSH on TCP 22 and encrypt both the login and the data.
- An IOS SCP server needs SSH, `ip scp server enable` and a privilege-15 user. A modern OpenSSH client needs `scp -O`.
- Check a transferred image with `verify /sha512` or `verify /md5` against the hash Cisco publishes before it is used.
- `show file systems` and `dir` show where files are. `show version` shows the running image, the RAM and the configuration register.
- Configuration register `0x2102` is normal; `0x2142` ignores startup-config and is the basis of password recovery.
- A merge overwrites single-value settings and adds to lists. Only `configure replace` removes what the file does not contain.
- `boot system` lines are tried in order and are read from startup-config, so save before the reload. With none, the router loads the first image in flash.

For v1.1, describe what TFTP and FTP do and how they differ. For v2.0, carry out a secure backup and a secure file transfer with SCP or SFTP. Packet Tracer does not run either, so the lab's last step gives you real SCP and SFTP output to interpret.
