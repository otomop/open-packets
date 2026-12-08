---
id: start-here
number: 0
title: Start here
subtitle: Choose your exam track, prepare your lab, and learn a reliable configuration workflow.
part: start
domain: none
minutes: { lesson: 65, lab: 45 }
summary: Set up Packet Tracer, build a first LAN, navigate Cisco IOS, and distinguish the active configuration, the saved configuration, and the lab project. Establish a repeatable method for studying and verifying your work.
objectives:
  v1: []
  v2: []
prereqs: []
sources:
  - { title: "Cisco: CCNA exam", url: "https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html" }
  - { title: "Cisco: Stay on track before the CCNA refresh", url: "https://blogs.cisco.com/learning/stay-on-track-get-certified-before-the-ccna-refresh" }
  - { title: "Cisco: CCNA v1.1 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 exam topics", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Cisco Networking Academy: Packet Tracer download and installation instructions", url: "https://www.netacad.com/skillsforall/files/Cisco_Packet_Tracer_Download_and_Installation_Instructions.pdf" }
  - { title: "Cisco: Using the Cisco IOS command-line interface", url: "https://www.cisco.com/c/en/us/td/docs/ios/fundamentals/configuration/guide/12_2sr/cf_12_2sr_book/cf_cli-basics.html" }
  - { title: "Cisco: Managing configuration files", url: "https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/system-management/system-management/m_cm-config-files-0.html" }
  - { title: "RFC 5227: IPv4 address conflicts on a link", url: "https://www.rfc-editor.org/rfc/rfc5227.html" }
---

Your first minutes on a real switch look like this: a blinking prompt, a device that calls itself `Switch`, and no way to tell whether the command you just typed changed anything or will survive a restart. Every engineer starts there. What gets you past it is three habits: know which device you are changing, know what the change should do, and check the result.

This chapter sets up your study environment and practices those habits on the smallest network that works. By the end you will have chosen your exam version, installed Packet Tracer, built a two-PC LAN, moved between the Cisco IOS command modes, and saved a configuration so that it survives a reload. You do not need to understand every field of the output yet; addressing, switching and packet forwarding are built up in the chapters that follow.

## Which exam you are sitting

Cisco's published exam topics are the scope reference for this course. They describe the knowledge and skills that can be assessed; they are not a list of actual exam questions. Read the topic list alongside your study plan, and pay attention to the verb at the start of each objective.

As checked on **19 September 2026**, the current exam is **CCNA 200-301 v1.1**, with a duration of **120 minutes**. Cisco states that **2 February 2027** is the last testing day for v1.1 and that **v2.0 begins on 3 February 2027**. Select the track that matches your planned exam date. Recheck Cisco's exam page before booking, especially if your date changes.

| Exam track | Published domains and weights |
|---|---|
| v1.1 | Network Fundamentals 20%; Network Access 20%; IP Connectivity 25%; IP Services 10%; Security Fundamentals 15%; Automation and Programmability 10% |
| v2.0 | Network Infrastructure and Connectivity 25%; Switching and Network Access 25%; IP Routing 20%; Network Services and Security 20%; AI, Network Operations, and Management 10% |

Use the weights to divide your study time, and still study every domain. Both versions require a working understanding of addressing, forwarding, device configuration, and verification, which the first eight chapters establish.

| Objective wording | What your study should enable you to do |
|---|---|
| Describe or explain | Explain a function accurately and relate it to a practical example. |
| Compare | Identify meaningful differences and choose an appropriate option for a stated requirement. |
| Configure and verify | Translate requirements into a configuration, then prove that the intended behavior occurs. |
| Troubleshoot | Interpret evidence, identify the cause, make an appropriate correction, and test again. |

The verbs tell you how to prepare. Cisco may assess "configure and verify" and "troubleshoot" objectives with practical tasks as well as multiple-choice questions, so do the labs and the output-reading exercises, not only the quizzes. This course does not assume a fixed question count, passing score, or placement of practical items; check Cisco's exam page for the current format and test-day rules.

:::note
This opening chapter teaches prerequisite skills rather than a separate exam domain. Foundation chapters remain part of your study path even when a blueprint does not name a concept, such as the OSI model, as its own objective.
:::

**Try it.** (a) You plan to sit the exam on 10 March 2027. Which track do you select? (b) Which v1.1 domain carries the most weight? Which two v2.0 domains do? (c) A domain is worth only 10%. Should you skip it? (d) An objective begins "Configure and verify". What must you be able to do, and how do you prepare for it? (e) What is the difference between an objective that says "Describe" and one that says "Troubleshoot"? (f) Are Cisco's exam topics a list of the exam's questions? (g) How long is the v1.1 exam, and where do you check the current format before you book? (h) A blueprint does not name the OSI model as an objective. Should you skip that foundation chapter?

:::solution
(a) v2.0. The last testing day for v1.1 is 2 February 2027, and v2.0 begins on 3 February 2027. Recheck Cisco's exam page before you book.

(b) In v1.1, IP Connectivity at 25%. In v2.0, Network Infrastructure and Connectivity, and Switching and Network Access, at 25% each.

(c) No. Use the weights to divide your study time, and still study every domain.

(d) Turn requirements into a configuration, then prove that the intended behavior occurs. Do the labs and the output-reading exercises, not only the quizzes, because Cisco may assess these objectives with practical tasks.

(e) "Describe" asks you to explain a function accurately and relate it to a practical example. "Troubleshoot" asks you to interpret evidence, identify the cause, make a correction and test again.

(f) No. They describe the knowledge and skills that can be assessed.

(g) 120 minutes. Check Cisco's exam page.

(h) No. Foundation chapters remain part of your study path.
:::

## Install Packet Tracer and learn its workspace

**Cisco Packet Tracer** is a network simulator. It lets you build a topology, configure simulated devices, and inspect selected protocol events without buying equipment. It implements a subset of device features and commands. A command supported on a physical Catalyst switch or a current IOS XE router may be unavailable or behave differently in a particular Packet Tracer device.

Use the software version and operating-system requirements currently listed in the [Networking Academy Resource Hub](https://www.netacad.com/resources/lab-downloads). Cisco provides desktop installation packages for supported Windows, macOS, and Linux systems. Do not use an unofficial download or assume that an old course's version number is a current requirement.

1. Sign in to Cisco Networking Academy, creating an account if needed, and open the Resource Hub's lab downloads.
2. Select the Packet Tracer package for your operating system. Follow Cisco's installation instructions and the installer prompts. On Windows, run the downloaded installer; on macOS, open the downloaded disk image and installer package. For the Ubuntu package, use the package-installation command in Cisco's guide with your actual downloaded filename.
3. Start Packet Tracer and complete its sign-in flow. If authentication opens in a browser, finish there and return to the application.
4. Create a folder for your exercises, with a separate project file for each chapter. Save this chapter as **00-first-lan.pkt**.
5. Open a blank project and locate the device palette, connection tools, device configuration windows, and the Realtime/Simulation controls.

The first labs use devices within a local simulated topology. You do not need Packet Tracer's multiuser server features for them. If asked about enabling multiuser services or allowing inbound connections, those features are optional for this exercise; the application may still need Internet access for download and sign-in.

| Workspace feature | How you will use it |
|---|---|
| Logical workspace | Place devices and see how they connect. |
| Device palette | Select routers, switches, PCs, and other supported models. |
| Connections | Choose a cable and its ports. Inspect the endpoints rather than relying only on the cable's appearance. |
| Device window | Open a router or switch CLI, or a PC's IP Configuration and Command Prompt. |
| Realtime mode | Let the simulation run normally while you configure and test. |
| Simulation mode | Filter events and advance through selected packet exchanges. |
| Save / Save As | Preserve the topology as a Packet Tracer project. |

The first lab uses a handful of terms that later chapters explain in full. A **local-area network (LAN)** connects nearby devices. A **switch** joins those devices through its ports. **Ethernet** is the wired technology that carries their data, in units called **frames**. Each PC needs its own **IPv4 address**, such as `192.168.10.10`, and a **subnet mask**, which tells the PC which addresses are on its own network. Copy the supplied values for now; Chapter 04 teaches you to calculate them.

Two settings stay blank in that lab; Packet Tracer shows an unset field as `0.0.0.0`. A **default gateway** is the router a PC uses to reach other networks, and a **DNS server** turns names, such as a website's, into addresses. Neither is needed when two PCs on one LAN test each other by address. The test is `ping`: it sends **ICMP** (Internet Control Message Protocol) echo requests and reports whether replies come back.

For the first lab, use a **2960 switch** and two **PC-PT** devices. The lab specifies the ports so you can compare your work with its output. If you choose another model, inspect its interface names and adjust the instructions consistently. A router's GigabitEthernet0/0 is not interchangeable with a switch's FastEthernet0/1 simply because both are Ethernet ports.

Every lab in this course names the Packet Tracer device models it is written for. The output printed in a lab is in the format Cisco IOS uses, but counters, timers, MAC addresses and some wording will differ on your screen, and a few commands are missing from some Packet Tracer versions. Compare the fields the step tells you to read, not the whole screen. When a step says a command may be unavailable, it also gives another way to see the same result. The last chapter gathers every difference the labs met into one review list, [Where Packet Tracer and real IOS disagree](#/chapter/exam-readiness?section=packet-tracer-versus-real-ios), for the weeks before your exam.

Packet Tracer draws a small indicator at each end of a cable. Green means the link is up. Amber on a switch port means the switch is still checking the new connection before it forwards traffic, which takes about 30 seconds. Red means the link is down: the cable is in the wrong port, it is the wrong cable type, or the interface has been disabled. Later chapters show how to tell these causes apart.

**Try it.** (a) A command that works on a physical Catalyst switch is rejected in Packet Tracer. Does that mean you typed it wrong? (b) Where do you download Packet Tracer, and which kind of download do you avoid? (c) What is the difference between Realtime mode and Simulation mode? (d) In the first lab the default gateway and the DNS server stay blank on both PCs. Why does the ping still work, and what does Packet Tracer show in a blank field? (e) What does `ping` send, and what does it report? (f) You connect a PC to a switch, and the indicator at the switch end is amber. Is something wrong? (g) A link indicator is red. Name three possible causes. (h) Your screen shows different MAC addresses and counters from the output printed in a lab. Is that a problem? What do you compare?

:::solution
(a) Not necessarily. Packet Tracer implements a subset of device features and commands, so a command may be unavailable or behave differently.

(b) From the lab downloads in the Networking Academy Resource Hub, after you sign in. Avoid unofficial downloads.

(c) In Realtime mode the simulation runs normally while you configure and test. In Simulation mode you filter events and step through selected packet exchanges.

(d) Neither setting is needed when two PCs on one LAN test each other by address. A blank field shows `0.0.0.0`.

(e) It sends ICMP echo requests and reports whether replies come back.

(f) No. The switch is still checking the new connection before it forwards traffic. Wait about 30 seconds.

(g) The cable is in the wrong port, it is the wrong cable type, or the interface has been disabled.

(h) No. Counters, timers, MAC addresses and some wording differ. Compare the fields the step tells you to read, not the whole screen.
:::

## The command line: modes, help and the pager

Cisco IOS uses command modes to separate monitoring from configuration. The **prompt** shows the device name and current mode. Read it before entering a command, particularly when switching between several devices.

| Prompt example | Mode | Common work |
|---|---|---|
| Switch> | User EXEC | Limited monitoring; enter privileged EXEC with `enable`. |
| Switch# | Privileged EXEC | Run verification commands, save configurations, and enter configuration mode. |
| Switch(config)# | Global configuration | Change device-wide settings or enter a more specific configuration mode. |
| Switch(config-if)# | Interface configuration | Change the selected interface. |
| Switch(config-line)# | Line configuration | Configure console or remote terminal lines; covered later. |

This sequence names a new switch. The prompts are shown for orientation; type only the commands after them.

```ios S1
Switch> enable
Switch# configure terminal
Switch(config)# hostname S1
S1(config)# interface FastEthernet0/1
S1(config-if)# exit
S1(config)# end
S1#
```

`exit` moves out of the current configuration level. From interface configuration it returns to global configuration. `end`, or the usual Ctrl+Z shortcut, returns from configuration mode to privileged EXEC. From EXEC, `exit` can end a session, so it is not a universal synonym for “go back.”

IOS provides **context-sensitive help**. Enter `?` to see choices at the current position; it does not execute the command. Compare `show ?`, which lists possible next keywords, with `show ip ?`, which narrows the list. A help response containing `<cr>` indicates that pressing Enter can complete the command at that point.

You may abbreviate a command when the entered characters identify it uniquely. For example, `conf t` commonly resolves to `configure terminal`. The full form is used in explanations so its meaning remains clear. An abbreviation accepted on one software image may be ambiguous on another.

| Message or behavior | What to check |
|---|---|
| Invalid input with a caret | Check the mode, spelling, position of the caret, and whether this platform supports the command. |
| Incomplete command | The command needs another argument. Use a space followed by `?`. |
| Ambiguous command | Supply more characters to distinguish the possible commands. |
| --More-- | Output has paused at the pager. Space advances a page; Enter advances a line; `q` normally stops the display. |

On images that support it, `terminal length 0` turns the pager off for the current session. An output filter such as `show running-config | include hostname` prints only the matching lines. It is quick, but it hides the surrounding lines, so read the whole section before you diagnose a fault.

From configuration mode, the supported `do` form lets you run common EXEC verification commands without leaving that mode:

```ios S1
S1(config)# do show ip interface brief
S1(config)# end
S1# show running-config
```

**Try it.** (a) The prompt reads `S1(config-if)#`. Which mode is this? Where does `exit` take you from here, and where does `end` take you? (b) At `Switch#` you type `hostname S1` and IOS answers `% Invalid input detected at '^' marker.` The spelling is right. What is wrong? (c) You type `show ip` and IOS answers `% Incomplete command.` What do you type to see what can follow? (d) A long output stops at `--More--`. Which key shows another page, which shows one more line, and which stops the output? (e) You are at `S1(config)#` and want to run `show ip interface brief` without leaving configuration mode. What do you type?

:::solution
(a) Interface configuration. `exit` goes back one level, to global configuration, `S1(config)#`. `end` goes straight to privileged EXEC, `S1#`.

(b) The mode. `hostname` is a global configuration command, and `Switch#` is privileged EXEC. Enter `configure terminal` first.

(c) `show ip ?`, with a space before the question mark. The help lists the keywords that can come next and does not run the command.

(d) Space, Enter and `q`.

(e) `do show ip interface brief`.
:::

## Saving, reloading and the domain-lookup trap

A Cisco device holds two copies of its configuration. The **running configuration** is the one in use right now. It lives in RAM, so it is lost when the device restarts. The **startup configuration** is the saved copy. It lives in NVRAM, memory that keeps its contents without power, and the device loads it the next time it starts.

The configuration commands in this lab take effect when accepted. Leaving configuration mode does not save them. Use the direction of the copy command to check your intent:

```ios S1
S1# copy running-config startup-config
```

IOS answers:

```output Save confirmation
Destination filename [startup-config]?
Building configuration...
[OK]
```

At the destination prompt, Enter accepts the name in brackets. Then inspect `show startup-config` and confirm that the intended setting appears. `write memory` is a common alternative save command on these devices; learning the full copy command makes the source and destination explicit.

:::trap
`copy startup-config running-config` is the opposite direction. It merges the saved commands into the active configuration: saved lines are added or replace matching lines, but lines that exist only in the running configuration stay. It does not save your work, and it is not an undo.
:::

A reload restarts the device and interrupts its operation. Practice it only on the isolated lab device. If the running configuration has unsaved changes, IOS asks `System configuration has been modified. Save? [yes/no]:`. Answer **no** and the device restarts with the old startup configuration, so your changes are gone. Read the prompt rather than pressing Enter through it.

There are three separate things to preserve:

| Item | How to preserve it | What it represents |
|---|---|---|
| Device startup configuration | `copy running-config startup-config` | Configuration the simulated device uses when it starts. |
| Packet Tracer project | Save the .pkt file | Your topology and the project state stored by Packet Tracer, including each device's saved configuration. |
| Course progress | Settings, then "Export progress" | Your study records, which are stored only in this browser. |

Saving the project is not a replacement for practicing the device's save procedure. Saving a device also does not export your study history. Keep working project files and progress backups somewhere you can find them again.

The trap in this section's title catches everyone once. Mistype a command at an EXEC prompt, for example `shwo`, and IOS assumes you typed the name of a host to connect to. It tries to look that name up through DNS, and the prompt hangs for many seconds. On a lab device, `no ip domain-lookup` in global configuration stops this. It affects only lookups made by that device, so leave it off a production device that needs to resolve names.

Ctrl+Shift+6 is a common IOS escape sequence for interrupting a running operation. Its handling can depend on the terminal or simulator. If a lookup does not respond to the shortcut, allow it to time out, correct the input, and use context help before retrying.

**Try it.** (a) You name a new switch `S1`, leave configuration mode and reload it without saving. Which name does the prompt show after the restart, and why? (b) Which command saves the configuration, and which command lets you confirm that it was saved? (c) A colleague runs `copy startup-config running-config` to undo a command typed by mistake. Why can the mistake still be there afterward? (d) You save a device with `copy running-config startup-config`, then close Packet Tracer without saving the project. What is lost? (e) You type `shwo` at `S1#` and the prompt hangs. What is IOS doing, and which command stops it from happening on a lab device?

:::solution
(a) `Switch`, the old name. The new name was only in the running configuration, which lives in RAM and is lost at a restart. The switch starts from what was saved, and the change never was.

(b) `copy running-config startup-config` saves it. `show startup-config` shows the saved copy, so look there for the setting.

(c) That command merges the saved lines into the running configuration. A line that exists only in the running configuration stays, and the mistaken command is such a line unless a saved line replaces it.

(d) Everything since the project file was last saved, including that device save. The .pkt file holds the whole project state, and each device's saved configuration is part of it.

(e) It takes `shwo` for the name of a host and tries to look the name up through DNS. `no ip domain-lookup` in global configuration stops the lookup.
:::

## How to study with this site

**Choose your way in.** If networking is new to you, take the chapters in order. Each one assumes the ones before it, and the "Before this" line under a chapter title names what it relies on. If you already work with networks, open **Practice** and take the **placement test**: one question per chapter, no feedback until the end, then two lists, the chapters to study and the chapters to check and skim. Treat a chapter as known only after you pass its checkpoint; one right answer is not proof.

**Work every chapter the same way.** A chapter has five tabs, in the order you use them:

| Tab | What you do there | What it builds |
|---|---|---|
| Learn | Read the lesson. Work each "Try it" on paper, then open its answer. Mark each section as read. | The mechanism: what the device decides, and from what information |
| Guided lab | Build the network in Packet Tracer. Before each command, predict what the output will show. | Configuring and verifying with your own hands |
| Checkpoint | Answer every question without looking back, then read why each wrong option is wrong. | Exam-style reasoning |
| Flashcards | Recall the answer before you turn the card, then rate it honestly: Again, Hard, Good or Easy. | Facts, defaults and numbers |
| Command drill | Type the command for each task from memory. Standard abbreviations are accepted. | Syntax you can produce without help |

A lab has **core** steps, about 45 minutes, which cover what the exam objectives need. Steps titled "Extension" are optional and go further. Do the core in the same sitting as the lesson; come back to the extensions when you revise.

**Read for the mechanism.** For each topic ask three questions: what decision is being made, which information is used, and what changes as a result. A fact you can derive from the mechanism stays with you; a fact you only memorized is the first to go under exam pressure.

**Predict, then check.** Before you press Enter on a `show` command, say what you expect to see. Afterward, compare. A wrong prediction is the most useful thing a lab can give you, because it marks exactly what you have not understood yet.

**Keep a lab record.** Write down the requirement, the addressing or interface plan, the commands you changed, and the outputs that verify the result. When a test fails, record the symptom before changing anything. Make one justified correction at a time and repeat the same test, so you can tell the cause from a coincidence.

**Rebuild without the instructions.** After a guided lab, close it and build the network again from the topology and requirements. Change one address range or interface assignment and verify the revised result. This tests whether you understand the configuration or only remember a sequence of keystrokes.

**Come back every day.** The **Today** page lists the next section to read, the flashcards that are due, a set of questions on your weakest exam topic, the current chapter's lab, and one troubleshooting ticket from a chapter you have finished. Flashcards return at growing intervals, so ten minutes a day keeps earlier chapters alive while you move on. Use the rest of the site between chapters:

| Tool | Use it for |
|---|---|
| Subnetting trainer | Daily practice from Chapter 05 onward, until a network, broadcast and host range take you under a minute |
| Tickets | Troubleshooting: a fault report and the outputs you would collect, then you name the cause. Each chapter's tickets are also listed at the end of its checkpoint |
| Key facts | Every must-know timer, port, default and command from the lessons on one printable page |
| Glossary and search | Any term or command, with a link to the chapter that teaches it. Press `/` anywhere to search |
| Study plan | Turns your exam date into hours per week and a chapter schedule |
| Blueprint map | Your accuracy on each exam objective, from every question you have answered |

**Know when you are ready.** Hours studied are a poor measure. The measure this course uses is the **exam simulation** in Practice: 60 questions in 120 minutes, weighted like the real exam, with no feedback until the end. You are ready when you score 85% or better on two simulations in a row made of questions you had not seen before, the Blueprint map shows no weak objective, and you can rebuild the Chapter 44 capstone network without the instructions. Cisco does not publish its passing score, so the 85% bar is this course's, set high on purpose. Chapter 45 turns the last week before the exam into a plan.

## Reading the output

`show ip interface brief` prints one line per interface. **Status** reports the physical connection; **Protocol** reports whether the link can carry frames. This excerpt shows the states you will meet first:

```output show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
FastEthernet0/1        unassigned      YES unset  up                    up  ← The local interface reports operational physical and line-protocol states.
FastEthernet0/2        unassigned      YES unset  down                  down  ← No operational link is reported; inspect the connection and peer.
FastEthernet0/3        unassigned      YES unset  administratively down down  ← The interface has been disabled in configuration.
Vlan1                  unassigned      YES unset  administratively down down  ← The switch's own management interface: shut down by default.
```

Every port shows `unassigned` because a switch forwards frames between its ports without needing an IP address. **Vlan1** is a logical interface used only to manage the switch itself. It stays shut down until you configure it in a later chapter, and its state says nothing about the physical ports.

Each test proves one thing. **Up/up** proves that this port has a working link; it says nothing about the PC's address or any application. A successful ping proves that this source exchanged ICMP messages with that destination just now; it does not test other services or other paths.

To check whether a hostname is saved, inspect both configurations. If running configuration contains `hostname S1` but startup configuration contains `hostname Switch`, the active name has not been saved to that startup configuration. This is stronger evidence than simply remembering that you pressed a Save button somewhere in the application.

**Try it.** Use the excerpt above. (a) Which port has a working link? (b) Which physical port was switched off in the configuration, and which words tell you? (c) Fa0/2 shows `down` and `down`. Name two things to check. (d) A PC on Fa0/1 cannot open a web page. What has Fa0/1's line proved, and what has it not proved? (e) `show running-config` contains `hostname S1` and `show startup-config` contains `hostname Switch`. What will the prompt show after a reload?

:::solution
(a) Fa0/1. Both columns read `up`.

(b) Fa0/3. `administratively down` means the interface was disabled in the configuration; a cable fault shows plain `down`.

(c) The cable and the device at the other end. The cable may be in the wrong port or be the wrong type, or the far device may be switched off.

(d) It has proved that the port has a working link. It has proved nothing about the PC's address, the path beyond the switch or the web server.

(e) `Switch`. The name `S1` is active but was never saved, so the switch starts with the saved name.
:::

## Exam focus

- Recognize IOS modes from their prompts and choose commands appropriate to the mode.
- Use context help and interpret common parser messages.
- Distinguish running configuration, startup configuration, and a simulator project file.
- Save deliberately, verify the saved setting, and understand the effect of an unsaved reload.
- Interpret interface status without claiming that one command proves the whole network works.
- Build the habit of checking requirements, predicting behavior, observing evidence, and testing after a correction.

Before continuing, build the two-PC LAN, explain what its successful ping establishes, and verify that the switch name is saved. Chapter 01 uses those same devices and tests to explain what happens inside a frame and what changes when a router connects two LANs.
