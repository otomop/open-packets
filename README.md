<h1 align="center">OpenPackets</h1>

<p align="center">
  A free, open-source study hub for the Cisco CCNA 200-301 exam: lessons, guided labs and practice, all in the browser.
</p>

<p align="center">
  <a href="https://github.com/otomop/open-packets/actions/workflows/ci.yml"><img src="https://github.com/otomop/open-packets/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/code-MIT-blue.svg" alt="Code license: MIT"></a>
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/course%20material-CC%20BY%204.0-lightgrey.svg" alt="Course material license: CC BY 4.0"></a>
</p>

<p align="center">
  <a href="https://otomop.github.io/open-packets/"><strong>Open the app</strong></a> ·
  <a href="https://github.com/otomop/open-packets/issues">Report an issue</a> ·
  <a href="#help-improve-it">Contribute a correction</a> ·
  <a href="LICENSE.md">License</a>
</p>

<p align="center">
  <a href="https://otomop.github.io/open-packets/"><img src="docs/overview.jpg" alt="A chapter page: the title Network models, tabs for the lesson, guided lab, checkpoint, flashcards and command drill, a contents list and the start of the lesson" width="100%"></a>
</p>

<p align="center">
  <img src="docs/lesson.jpg" alt="A lesson section on IPv6 addresses, with the chapter contents list beside the text and a key facts box below it" width="49%">
  <img src="docs/lab.jpg" alt="A guided lab: the topology of two LANs joined by a router, with its addressing table" width="49%">
</p>

> [!IMPORTANT]
> **Work in progress · AI disclosure**
>
> This project was created with Astra and Claude, with much of the work using the highest available settings. Those settings do not guarantee accuracy. Lessons, labs, questions, and answers may contain errors, omissions, or inconsistencies.
>
> Use this as a study companion, not an authoritative reference or a guarantee of passing. Check explanations and commands against official Cisco documentation and the exam topics for your exam version.

## About

OpenPackets is a self-study course for the CCNA 200-301 exam that runs as a static web page. It covers both exam versions: v1.1, which can be taken until 2 February 2027, and v2.0, which starts on 3 February 2027. Pick a version and an exam date, and the app marks which chapters you need and paces a weekly plan.

There is no account and no server. Your progress is saved in your browser, and you can export it to a file. After the first visit the hosted app keeps a copy of the course in your browser, so it also opens without a connection.

## What's inside

| | What you get | How much |
|---|---|---|
| **Lessons** | Chapters in nine parts, from network models to automation. Each builds the mechanism first, then worked examples, annotated command output, "Try it" problems with hidden answers and a table of common faults | 46 chapters, about 265,000 words |
| **Guided labs** | A step-by-step Packet Tracer lab in every chapter, with a topology, the commands to type and what you should see. Each has a core of about 45 minutes and optional extension steps | 46 labs |
| **Practice** | Exam-style questions, including diagram exhibits and matching items, with an explanation for every option. Questions you miss come back until you get them right | 1,597 questions |
| **Exam simulation** | 60 questions in 120 minutes, weighted by exam domain, with no feedback until the end, then the chapters to revisit | Both exam versions |
| **Placement test** | One question per chapter for people who already work with networks. It ends with two lists: chapters to study, and chapters to check and skim | One per chapter |
| **Flashcards** | Spaced repetition: grade each card and it returns when you are about to forget it | 1,252 cards |
| **Command drill** | Type the IOS command for a task, with the prompt and mode shown | 278 drills |
| **Tickets** | Troubleshooting scenarios: read the evidence, then name the cause | 136 tickets |
| **Subnetting trainer** | Generated IPv4 and IPv6 problems with a worked walkthrough for each | Unlimited |
| **Key facts** | The must-know timers, ports, defaults and commands from every lesson on one printable page | One page |
| **Glossary** | Every term in a sentence or two, linked to the chapter that teaches it, and included in the site search | 727 terms |
| **Study plan and blueprint map** | A weekly plan paced to your exam date, and every exam objective linked to the chapters that teach it | Both exam versions |

![The Today page: the next chapter, today's plan, mastery by exam domain and overall progress](docs/today.jpg)

## Where to start

- **New to networking:** start at chapter 00 and take the chapters in order. Each chapter is a lesson, a lab, a checkpoint, flashcards and a command drill, used in that order.
- **Already work with networks:** take the placement test on the Practice page, study the chapters it lists, and pass the checkpoint of each chapter you plan to skim.
- **Exam booked:** print the Key facts page, sit an exam simulation, and work through the chapters it tells you to revisit. Chapter 45 has a four-week and a final-week plan.

The course treats you as ready when you score 85% or better on two exam simulations in a row and can rebuild the chapter 44 capstone network without the instructions. Cisco does not publish its passing score; the 85% bar is this course's own.

The labs name the Packet Tracer device models they are written for and were checked against Cisco's documentation. Every lab was traced step by step on paper against its topology, addresses and expected results. Forty-three labs (building and saving a first LAN, following a packet across two LANs, telling a path fault from a service fault, diagnosing Ethernet link faults, isolating addressing and gateway faults, building a VLSM branch, watching a TCP handshake and a UDP lookup, MAC learning and flooding, console and SSH access, VLANs and access ports, VLAN trunks, inter-VLAN routing, CDP and LLDP, EtherChannel, spanning tree, STP protection, Layer 2 security, the routing table, IPv4 static routing, IPv6 addressing, IPv6 static routing, OSPFv2, OSPFv3, HSRP, DHCP, DNS, NAT and PAT, NTP with syslog and SNMP, the QoS marking and queueing experiment, file management, client troubleshooting, the troubleshooting toolkit, the security chapter's password-storage and login-block extension, AAA with TACACS+ and RADIUS, ACLs, the site-to-site IPsec VPN, a WPA2 wireless LAN with a second cell, a lightweight AP joining a wireless LAN controller, a WPA2-Personal WLAN built in the controller GUI, a virtualized host's trunk uplink modelled with two switches, a VTY ACL that blocks management access while forwarding carries on, an assistant's DNS diagnosis checked against a client fault you caused, and the capstone branch network) were also built and run step by step in Packet Tracer 9.0.1, and in the other labs the commands most likely to differ in the simulator were typed into Packet Tracer devices and the steps corrected to what it accepts. The labs were revised in December 2026 so that each one practices more of its chapter. The steps that revision added to those forty-two labs have since been run in Packet Tracer too, apart from paper steps and the few steps Packet Tracer cannot run, which the labs mark. The remaining labs have not been run end to end in Packet Tracer, so if a step does not behave as written, please [report it](https://github.com/otomop/open-packets/issues).

## Quick start

The app is live at <https://otomop.github.io/open-packets/>. To run it on your own computer you need Node.js 20 or later.

```bash
git clone https://github.com/otomop/open-packets.git
cd open-packets
npm ci
npm start
```

Open <http://localhost:5173> once the server is ready. Keep the terminal open while you study; <kbd>Ctrl</kbd>+<kbd>C</kbd> stops it.

| Key | Action |
|---|---|
| <kbd>/</kbd> | Search glossary terms, chapters, sections, commands, key facts and exam topics |
| <kbd>m</kbd> | Show or hide the side menu |
| <kbd>Space</kbd> | Flip a flashcard |
| <kbd>1</kbd> to <kbd>4</kbd> | Grade a flashcard, or pick an answer |
| <kbd>Enter</kbd> | Check an answer, or go to the next question |
| <kbd>?</kbd> | List the shortcuts |

## Your progress

Progress lives in your browser's storage for the address you study at, so the hosted app and a local copy each keep their own. To move between them, or to another device, use **Settings → Export progress** and import the file at the new location. Clearing site data deletes progress, so export a backup first.

Settings also has four themes, an accent color, and a switch that turns animation off.

## Project structure

```
open-packets/
├── content/               the course: plain files, no build step needed to edit
│   ├── chapters/          one folder per chapter
│   │   └── 01-network-models/
│   │       ├── chapter.md        the lesson
│   │       ├── lab.md            the guided lab
│   │       ├── questions.json    practice questions
│   │       ├── cards.json        flashcards
│   │       ├── commands.json     command drills
│   │       └── tickets.json      troubleshooting tickets
│   ├── blueprint.json     Cisco's exam objectives for v1.1 and v2.0
│   ├── glossary.json      the glossary: term, definition, chapter
│   └── course.json        parts, domains and exam facts
├── src/                   the app: React and TypeScript
│   ├── pages/             one file per screen
│   ├── components/        shell, lab manual, diagrams
│   ├── lib/               progress store, scheduler, subnet maths, router
│   └── styles/            the design system
├── scripts/               content validation, tests, README screenshots
└── public/                fonts and license texts
```

Each lesson and practice bank is loaded only when you open it, so the first page stays small.

## Development

```bash
npm run dev         # development server with live reload, on http://127.0.0.1:5173
npm run typecheck   # TypeScript
npm test            # unit and rendering tests
npm run build       # validate the course content, then build to dist/
npm run shots -- http://127.0.0.1:5173   # retake the README screenshots (server running)
```

`npm run build` validates the course content first and stops on problems such as a diagram link to a device that does not exist, an unclosed code block or a table row with the wrong number of cells. It also runs the command-drill content tests.

Every pull request, and every push to `main`, runs the type check, the tests and the build (`.github/workflows/ci.yml`). Publishing is manual: **Actions → Publish OpenPackets → Run workflow** on `main`. Pushing a commit alone does not update the live app.

## Help improve it

Found incorrect data, an unclear explanation or an inconsistency? Please open a pull request with the affected chapter or exercise, your correction, and a credible source that supports it. An [issue](https://github.com/otomop/open-packets/issues) is welcome if you are unsure how to make the change.

Course material is in [`content/chapters/`](content/chapters/), grouped by chapter as shown above.

## License

Code: **MIT**. Original course material: **CC BY 4.0**. See [LICENSE.md](LICENSE.md) for the scope of each and for third-party notices.

OpenPackets is independent and is not affiliated with or endorsed by Cisco. The exam objectives in `content/blueprint.json` are Cisco's wording and are not relicensed by this project.
