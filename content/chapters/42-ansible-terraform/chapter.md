---
id: ansible-terraform
number: 42
title: "Ansible & Terraform"
subtitle: "Build an inventory, run verified commands, and understand what a plan and its results mean."
part: automation
domain: aiops
minutes: { lesson: 115, lab: 50 }
summary: "Recognize configuration management capabilities, use Ansible to collect IOS command output, and follow a local Terraform plan/apply cycle. Learn the setup, authentication, state, and verification checks that make the results useful."
objectives:
  v1: ["6.6"]
  v2: ["5.5"]
prereqs: [ios-essentials, network-management-and-sdn, rest-apis-json]
sectionIds:
  Why configuration management is useful: why-configuration-management-exists
  Comparing Ansible and Terraform: four-tools-two-philosophies
  The control node and inventory: ansible-control-node-inventory-and-variables
  Reading and running a playbook: playbooks-modules-and-a-real-run
  Scope, credentials, and repeatable changes: running-it-safely-check-syntax-vault-idempotence
  Terraform configuration, providers, and state: terraform-providers-state-and-the-plan-apply-cycle
  Interpreting results and finding failures: reading-the-output
  Exam focus: exam-focus
sources:
  - { title: "Ansible: Jinja templating", url: "https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_templating.html" }
  - { title: "Python: Virtual environments", url: "https://docs.python.org/3/library/venv.html" }
  - { title: "Ansible: ios_command implementation and documented boundaries", url: "https://raw.githubusercontent.com/ansible-collections/cisco.ios/main/plugins/modules/ios_command.py" }
  - { title: "Ansible: IOS CLI plugin command execution", url: "https://raw.githubusercontent.com/ansible-collections/cisco.ios/main/plugins/cliconf/ios.py" }
  - { title: "Cisco: Configure SSH on routers", url: "https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html" }
  - { title: "OpenSSH: ssh-keygen and known-host entries", url: "https://man.openbsd.org/ssh-keygen" }
  - { title: "HashiCorp: Sensitive state and plan data", url: "https://developer.hashicorp.com/terraform/language/manage-sensitive-data" }
  - { title: "Ansible: Playbook CLI", url: "https://docs.ansible.com/projects/ansible/latest/cli/ansible-playbook.html" }
  - { title: "Cisco: CCNA v1.1 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: CCNA v2.0 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "Ansible: Installation and control-node requirements", url: "https://docs.ansible.com/projects/ansible/latest/installation_guide/intro_installation.html" }
  - { title: "Ansible: Release and Python support matrix", url: "https://docs.ansible.com/projects/ansible/latest/reference_appendices/release_and_maintenance.html" }
  - { title: "Ansible: Building an inventory", url: "https://docs.ansible.com/projects/ansible/latest/inventory_guide/intro_inventory.html" }
  - { title: "Ansible: IOS platform options", url: "https://docs.ansible.com/projects/ansible/latest/network/user_guide/platform_ios.html" }
  - { title: "Ansible: network_cli connection", url: "https://docs.ansible.com/projects/ansible/latest/collections/ansible/netcommon/network_cli_connection.html" }
  - { title: "Ansible: libssh connection settings", url: "https://docs.ansible.com/projects/ansible/latest/collections/ansible/netcommon/libssh_connection.html" }
  - { title: "Ansible: ios_command module", url: "https://docs.ansible.com/projects/ansible/latest/collections/cisco/ios/ios_command_module.html" }
  - { title: "Ansible: ios_config module", url: "https://docs.ansible.com/projects/ansible/latest/collections/cisco/ios/ios_config_module.html" }
  - { title: "Ansible: Variables and registered results", url: "https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_variables.html" }
  - { title: "Ansible: Check and diff modes", url: "https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_checkmode.html" }
  - { title: "Ansible: Error handling", url: "https://docs.ansible.com/projects/ansible/latest/playbook_guide/playbooks_error_handling.html" }
  - { title: "Ansible: Vault", url: "https://docs.ansible.com/projects/ansible/latest/vault_guide/vault.html" }
  - { title: "Microsoft: Install WSL", url: "https://learn.microsoft.com/en-us/windows/wsl/install" }
  - { title: "Microsoft: WSL networking", url: "https://learn.microsoft.com/en-us/windows/wsl/networking" }
  - { title: "HashiCorp: Install Terraform", url: "https://developer.hashicorp.com/terraform/install" }
  - { title: "HashiCorp: Core workflow", url: "https://developer.hashicorp.com/terraform/intro/core-workflow" }
  - { title: "HashiCorp: State", url: "https://developer.hashicorp.com/terraform/language/state" }
  - { title: "HashiCorp: terraform_data", url: "https://developer.hashicorp.com/terraform/language/resources/terraform-data" }
  - { title: "HashiCorp: Plan command", url: "https://developer.hashicorp.com/terraform/cli/commands/plan" }
  - { title: "HashiCorp: Apply command", url: "https://developer.hashicorp.com/terraform/cli/commands/apply" }
---

Ten branch routers need the same NTP server this week, and next month they will need the same syslog host. You could log in to each one, or you could write the task down once and let a tool run it against a list of devices and report what came back. That is configuration management, and Ansible and Terraform are the two tools the CCNA names.

This chapter builds on desired state and drift from [chapter 40](#/chapter/network-management-and-sdn), the YAML and JSON reading from [chapter 41](#/chapter/rest-apis-json) and the SSH access you configured in [chapter 08](#/chapter/ios-essentials). By the end you will be able to say what each tool does and how they differ, read an inventory and a playbook, run `show` commands on a router with Ansible and interpret the recap, and follow Terraform's init, plan and apply cycle. The v1.1 exam asks you to recognize these capabilities; v2.0 expects you to use Ansible to execute commands.

## Why configuration management is useful

:::facts
- Ansible uses an **inventory** to identify targets and **YAML playbooks** to organize tasks.
- For the IOS CLI examples here, the control node initiates SSH on TCP `22` using `ansible.netcommon.network_cli`.
- Network modules run on the control node; this method does not install Python or an Ansible agent on IOS.
- Terraform configuration describes intended infrastructure; **providers** implement interactions with supported platforms.
- Terraform **state** associates configuration resource addresses with managed objects. It is not a router startup configuration.
- **Idempotence** means repeating an operation with the same intended state does not introduce further changes once that state is satisfied.
:::

Consider ten routers that should use one approved NTP server. A technician could configure each router individually, then check each association. Automation applies the same reviewed setting to an inventory group and collects the results in one run. You type the change once, a colleague can review the file, and every router gets the same line. You still check afterwards that each router has synchronized to the server.

**Configuration drift** is a difference between actual configuration and the intended baseline. An emergency manual change can create drift without being a mistake: perhaps it temporarily restores service. Before enforcing the baseline again, understand why the difference exists. Otherwise automation can efficiently undo a necessary repair.

A concrete case: the baseline for all ten branch routers says `ntp server 10.42.0.10`. During an outage at that server, an engineer logs in to R4 and adds `ntp server 10.42.0.11` so its clock stays correct, and closes the ticket. Six months later R4 is the only router with two NTP lines, nobody remembers why, and a troubleshooting guide written for the baseline no longer matches it. Configuration management applies the same reviewed definition to every device and can report or remove each difference from it.

**Infrastructure as code**, or IaC, expresses infrastructure definitions in files that can be reviewed and versioned. Kept in a version-control repository, the files show who changed what and when, and a change can be reviewed before it runs. A good change record names the approved intent, the file revision, the targets, the run result and the verification test.

**Try it.** (a) Ten routers need the same NTP server line. Give two advantages of applying it with automation over typing it on each router. (b) The run reports success on all ten routers. Are you finished? (c) What is configuration drift? Is it always a mistake? (d) In the R4 story, a run is about to remove `ntp server 10.42.0.11`. What do you do first, and why? (e) What is infrastructure as code, and what does a version-control repository add? (f) Name the five things in a good change record. (g) What does idempotence mean? An idempotent task makes sure that one NTP line exists, and the playbook runs twice. What does the second run change? (h) Is Terraform state the same thing as a router's startup configuration?

:::solution
(a) Any two of these: you type the change once, a colleague can review the file, every router gets the same line, and the results are collected in one run.

(b) No. Check that each router has synchronized to the server.

(c) A difference between the actual configuration and the intended baseline. No: an emergency manual change can create drift while it restores service.

(d) Find out why the difference exists. Otherwise automation can undo a necessary repair.

(e) Infrastructure definitions written in files that can be reviewed and versioned. The repository shows who changed what and when, and lets a change be reviewed before it runs.

(f) The approved intent, the file revision, the targets, the run result and the verification test.

(g) Repeating an operation with the same intended state makes no further change once that state is satisfied. The second run changes nothing.

(h) No. State associates the resource addresses in the Terraform configuration with the objects Terraform manages.
:::

## Comparing Ansible and Terraform

The two tools start from different jobs. **Ansible** configures things that already exist: it runs a list of tasks, in order, on the devices in its inventory. **Terraform** provisions things: you declare the resources that should exist and it works out what to create, change or destroy.

| Aspect | Ansible | Terraform |
|---|---|---|
| Main purpose | Configuration of devices and servers that exist | Provisioning: creating, changing and removing infrastructure |
| Style | Procedural-leaning: tasks run in the order written | Declarative: you describe the end state |
| Agent on the target | None (agentless) | None; providers call the platform's API |
| Typical change model | Mutable: change a running system in place | Often immutable: replace an object rather than edit it |
| Main unit you read | Playbook with plays and tasks | Configuration with resources and arguments |
| Typical file syntax | YAML | HCL |
| How work is organized | Tasks executed for selected inventory hosts | Dependencies and proposed resource changes |
| IOS example | Collect operational CLI output over SSH | Manage supported objects through an appropriate provider |
| Persistent management state | No Terraform-style ownership state file required for ordinary CLI tasks | State tracks managed object associations and attributes |

**Mutable** infrastructure is changed where it stands: Ansible logs in to R1 and adds a line to its running configuration. **Immutable** infrastructure is never edited after it is built: to change a virtual router or server, you build a new one from the updated definition and remove the old one. Routers in a branch rack are mutable by nature, which is one reason Ansible fits day-to-day network configuration.

Ansible is **agentless** and **push based**. Agentless means nothing is installed on the managed device: Ansible logs in over SSH as an administrator would. Push means the control node starts the work when you run a playbook. The device does not check in by itself, and nothing is enforced between runs unless a separate scheduler runs the playbook again.

The opposite design is **agent-based** and **pull**: a small program, the agent, runs on every managed system and contacts a central server on a schedule to fetch its configuration and apply it.

| Question | Agentless, push (Ansible) | Agent-based, pull |
|---|---|---|
| What runs on the managed device? | Nothing extra; its normal SSH or API service | An installed agent |
| Who starts a run? | The operator or a scheduler on the control node | The agent, on its own timer |
| How does it reach the device? | Control node connects out to the device | Agent connects in to the server |
| Fits network devices? | Yes: every managed router and switch already has SSH | Only where the device can run the agent |

A playbook is an ordered procedure, but many modules express a desired state. `ios_config` with `ntp server 10.42.0.10` means "make sure this line exists": it sends the line only when it is missing. `ios_command` means "run these commands now", every time. That difference decides whether running a playbook twice is harmless.

Terraform is **declarative**: the files describe the objects that should exist, and Terraform works out the steps. A provider translates those objects into calls to the platform's API, so Terraform manages only what its provider supports. The two tools are often used together, Terraform to build infrastructure and Ansible to configure it. Give each setting one owner: if both tools enforce different values for the same setting, each run undoes the other.

Puppet and Chef are older configuration management tools. Unlike Ansible, each installs an agent on the managed device, and the agent pulls its configuration from a server. The current blueprints name only Ansible and Terraform.

**Try it.** (a) Which tool fits each job: adding one NTP line to ten routers that already exist, and creating three virtual routers with their network in a cloud platform? (b) Ansible is agentless. What does that mean on an IOS router, and which port does the control node connect to? (c) Nobody runs the playbook for a month. Does a router check its own baseline in that time? (d) Which module is safe to repeat because it sends a line only when it is missing: `ios_config` or `ios_command`? (e) To change a server, a team builds a new one from the updated definition and removes the old one. What is that model called? (f) Which file syntax does each tool use?

:::solution
(a) Ansible for the NTP line: it configures devices that exist. Terraform for the virtual routers: it provisions objects from a declared end state.

(b) Nothing is installed on the router. The control node logs in over SSH, TCP 22, as an administrator would.

(c) No. Ansible is push based. The control node starts every run, by hand or from a scheduler, and nothing is enforced between runs.

(d) `ios_config`. `ios_command` runs its commands every time.

(e) Immutable infrastructure. Editing a running system in place is the mutable model.

(f) Ansible playbooks are YAML. Terraform configuration is HCL.
:::

## The control node and inventory

The **control node** holds Ansible, its Python runtime, the necessary collections, and the files you execute. Use Linux, macOS, or a supported Linux distribution under **Windows Subsystem for Linux (WSL)** on Windows. Native Windows PowerShell is not an Ansible control node. A **collection** packages modules and plugins; `cisco.ios` supplies IOS modules and `ansible.netcommon` supplies shared networking support.

The lab installs Ansible in a Python **virtual environment**, a directory containing an isolated set of Python packages and the runtime links used to execute them. This is different from chapter 39's virtual machine: it does not supply a separate operating-system kernel. Activating it selects that environment's commands for the current terminal.

The **managed node** is the router or switch. The lab's optional extension uses a reachable IOS XE device, an SSH login, and a limited account that can run the selected `show` commands. Packet Tracer devices cannot be Ansible targets: their simulated SSH is not reachable from a control node on your computer.

The inventory below deliberately contains one host. `r1` is an inventory alias, while `ansible_host` gives its reachable address.

Read YAML from the outside inward. A `name: value` entry is a mapping; indentation puts child entries under a parent. A leading `-` introduces a list item, as you will see in the playbook. Use spaces, not tabs, for indentation. In this inventory, follow `all` → `children` → `branch_routers`: `hosts` lists the group's devices, while `vars` supplies settings to them.

```yaml
all:
  children:
    branch_routers:
      hosts:
        r1:
          ansible_host: 10.42.0.2
      vars:
        ansible_connection: ansible.netcommon.network_cli
        ansible_network_os: cisco.ios.ios
        ansible_network_cli_ssh_type: libssh
        ansible_user: labreader
        ansible_become: false
        ansible_host_key_checking: true
```

`network_cli` expects a network CLI session rather than a general-purpose shell. `ansible_network_os` selects the appropriate platform behavior. The explicit `libssh` setting matches the installed `ansible-pylibssh` dependency. The lab prepares `known_hosts` before running Ansible, so the persistent background connection does not need an interactive first-use trust decision.

Authentication and privilege are separate. The account can log in successfully and still lack authorization for a particular command. For tasks that legitimately need privileged EXEC, IOS supports `ansible_become: true` with `ansible_become_method: enable` and the appropriate enable credential. Our collection task does not need configuration access, so it leaves escalation off. An account created with `privilege 15` starts in privileged EXEC and needs no enable step.

Group variables apply to members of a group; host variables can provide individual addresses or exceptions. Keep the first exercise small enough that you can explain every inherited setting. A wrong group membership can target an unintended router even when the playbook itself is correct.

**Try it.** Use the inventory above. (a) What is `r1`, and what is `10.42.0.2`? (b) Which group is `r1` in, and where do its connection settings come from? (c) A colleague wants to run Ansible from native Windows PowerShell. Will that work as a control node? (d) Which software does the lab install on R1? (e) Can a Packet Tracer router be a target? (f) The account logs in, and one `show` command is refused. Which two things does that separate?

:::solution
(a) `r1` is the inventory alias, the name Ansible uses for the host. `10.42.0.2`, in `ansible_host`, is the address it connects to.

(b) `branch_routers`. The settings under that group's `vars` apply to every member, so `r1` inherits the connection type, the platform, the user and the rest.

(c) No. Use Linux, macOS, or a Linux distribution under WSL.

(d) None. The modules run on the control node and reach R1 over its ordinary SSH service.

(e) No. Its simulated SSH cannot be reached from a control node outside Packet Tracer.

(f) Authentication and privilege. The login succeeded; the account is not authorized for that command.
:::

## Reading and running a playbook

A **playbook** contains one or more plays. Each **play** selects hosts and defines tasks. A **task** invokes a module with arguments. `gather_facts: false` prevents the play's automatic fact-gathering step; network-specific facts can be collected explicitly when needed.

Save this complete example as `collect.yml` beside `inventory.yml`:

```yaml
---
- name: Collect branch router status
  hosts: branch_routers
  gather_facts: false
  tasks:
    - name: Read version and interfaces
      cisco.ios.ios_command:
        commands:
          - show version
          - show ip interface brief
      register: result

    - name: Display the interface table
      ansible.builtin.debug:
        var: result.stdout_lines[1]
```

Indentation defines structure. `tasks` belongs to the play; the two task entries align below it. `commands` belongs to `ios_command`. `register` belongs to that task and gives the returned result a name. It is not a command sent to IOS.

Read it line by line, top to bottom:

1. `---` marks the start of a YAML document. It is optional but conventional.
2. `- name: Collect branch router status`: the dash starts a list item. A playbook is a list of plays, and this is the first and only play. `name` is a label Ansible prints when the play starts.
3. `hosts: branch_routers` selects the inventory group the play runs against: here, r1.
4. `gather_facts: false` skips automatic fact collection, which suits a short network play.
5. `tasks:` opens the play's list of tasks. Each task begins with its own `- name:` line, indented one level deeper.
6. `cisco.ios.ios_command:` names the module by its full name: collection `cisco.ios`, module `ios_command`.
7. `commands:` is the module's argument, a list of two IOS commands, each on a `- ` line. They run in that order.
8. `register: result` saves what the module returned under the variable name `result`.
9. The second task uses `ansible.builtin.debug` to print one part of `result`. It runs on the control node and sends nothing to R1.

Every Ansible project is built from the same parts:

| Part | What it is | In this chapter |
|---|---|---|
| Control node | The computer where Ansible runs and the files live | Your Linux, macOS or WSL machine |
| Inventory | The list of managed devices, in groups, with connection variables | `inventory.yml` with `branch_routers` |
| Playbook | A YAML file containing one or more plays | `collect.yml` |
| Play | A set of tasks mapped to a group of hosts | "Collect branch router status" |
| Task | One call to a module with its arguments | "Read version and interfaces" |
| Module | The code that does one job | `cisco.ios.ios_command`, `cisco.ios.ios_config` |
| Variable | A named value, set in the inventory, a play or a file, or by `register` | `ansible_user`, `result` |
| Template | A Jinja2 text file with `{{ }}` placeholders, filled in from variables | A configuration snippet per site |
| Role | A standard folder layout bundling tasks, variables and templates for one job, reusable across playbooks | An `ntp_baseline` role every site playbook calls |

YAML is easy to read and easy to break. These rules cause most playbook errors:

- Indent with spaces only. A tab character is a syntax error.
- Items at the same level must start in exactly the same column. Two spaces per level is the convention; the count matters less than consistency.
- A mapping entry is `key: value` with a space after the colon.
- A list item is `- ` (dash, space) followed by the item, indented under its parent key.
- A value that begins with `{{` must be quoted, as in `msg: "{{ site }}"`, or YAML reads the braces as its own syntax.
- A misplaced line can still be valid YAML and change the meaning: indent `register` two spaces further and it becomes an argument of the module instead of a setting of the task.

Here is a second short playbook to read on your own:

```yaml
---
- name: Baseline NTP and check it
  hosts: branch_routers
  gather_facts: false
  tasks:
    - name: Ensure the NTP server line exists
      cisco.ios.ios_config:
        lines:
          - ntp server 10.42.0.10

    - name: Check the associations
      cisco.ios.ios_command:
        commands:
          - show ntp associations
      register: ntp_out
```

**Try it.** How many plays and tasks does this playbook contain, which hosts does it target, which task can report `changed`, and what happens if `register: ntp_out` is indented to line up with `commands:`?

:::solution
One play (one top-level `- name:`) with two tasks (two `- name:` entries under `tasks`). It targets every host in the `branch_routers` group. Only the `ios_config` task can report `changed`, and only on a router whose running configuration lacks the line; `ios_command` always reports `ok`. Lined up with `commands:`, `register` becomes a parameter of `cisco.ios.ios_command`, which has no such parameter, so the task fails with an unsupported-parameter error before anything is sent to the router.
:::

Ansible can also substitute a variable into a quoted string using **Jinja templating**. With `site: BR-01`, the value `"Collecting from {{ site }}"` becomes `"Collecting from BR-01"`. The control node evaluates the expression before it sends anything to the device.

`stdout` is a list containing one output string per command. Lists start at index zero: `result.stdout[0]` contains the version output and `result.stdout[1]` contains the interface output. `stdout_lines` contains corresponding lists of lines, convenient for display. It is still text grouped into lines, not a parsed database of interface objects.

```diagram
{"type":"sequence","title":"One read-only Ansible collection","actors":["Operator","Control node","R1"],"steps":[{"from":0,"to":1,"label":"Run collect.yml","note":"Inventory selects r1"},{"from":1,"to":2,"label":"SSH connection","note":"Authenticate and verify host identity"},{"from":1,"to":2,"label":"show version; show ip interface brief"},{"from":2,"to":1,"label":"Command results","note":"Two ordered output entries"},{"from":1,"to":0,"label":"Display result and recap"}],"caption":"The controller executes the module. R1 executes the supported IOS commands it receives."}
```

Run these from the directory containing both files:

```bash
ansible-playbook -i inventory.yml collect.yml --syntax-check
ansible-playbook -i inventory.yml collect.yml --list-hosts
ansible-playbook -i inventory.yml collect.yml --limit r1 --ask-pass
```

The first checks playbook syntax and structure, not router reachability or IOS command validity. The second shows target selection. The third executes the tasks and prompts for the SSH password. An equivalent one-off command uses the `ansible` executable:

```bash
ansible branch_routers -i inventory.yml -m cisco.ios.ios_command -a 'commands="show clock"' --limit r1 --ask-pass
```

Here `-i` selects the inventory, `-m` names the module, and `-a` supplies its arguments. The quoted argument keeps the requested IOS command together; it is the router, not the control node's shell, that interprets `show clock`.

Use `ios_command` for operational EXEC commands, `ios_config` for supported configuration management, and `ios_facts` for structured platform facts. The familiar `ansible.builtin.ping` module is not ICMP ping; it checks an Ansible/Python environment on a suitable managed system. It is not the connectivity test for this IOS CLI exercise.

## Scope, credentials, and repeatable changes

Before a run, review two things: which hosts it targets and what the tasks send. `--limit r1` reduces the targets to one router; the tasks are unchanged. `--syntax-check` checks the YAML and the playbook structure; it does not know whether `GigabitEthernet0/0/0` exists on your router. `--ask-pass` keeps the password out of the inventory file.

For example, if a play selects `branch_routers` containing `r1` and `r2`, `--limit r1` keeps only `r1`. A limit of `r3`, which belongs only to `core_routers`, selects no host for that play. The limit intersects the play's selection; it does not add an otherwise ineligible host. Check this with `--list-hosts` before execution.

**Ansible Vault** encrypts variable files, so a password stored in a repository is not readable there. The run supplies the Vault password, for example with `--ask-vault-pass`, and Ansible decrypts the values in memory. The Vault password unlocks the file; it is a different secret from the SSH password inside it. Vault protects the file, not the output: a `debug` task that prints a decrypted variable shows it in clear text.

For optional configuration study, this task expresses one intended line:

```yaml
- name: Ensure the approved NTP server line exists
  cisco.ios.ios_config:
    lines:
      - ntp server 10.42.0.10
    save_when: changed
```

The module compares the requested line with the running configuration. If the line is missing, it sends it and reports `changed`. On the next run the line is present, so it sends nothing and reports `ok`: that is idempotence. Run a play containing only this task against r1 twice, with nobody touching the router in between:

```output First and second run against r1
TASK [Ensure the approved NTP server line exists] ******************************
changed: [r1]                                    ← first run: line was missing, so it was sent

PLAY RECAP *********************************************************************
r1   : ok=1    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0

TASK [Ensure the approved NTP server line exists] ******************************
ok: [r1]                                         ← second run: line present, nothing sent

PLAY RECAP *********************************************************************
r1   : ok=1    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0
```

The same file produced `changed` once and `ok` after that. Because a repeat run is harmless, you can schedule the playbook to run every night: on a router that still matches the baseline it does nothing, and on one where someone removed the line it puts the line back and reports `changed`, which also tells you drift happened. A configured line is not a synchronized clock; check `show ntp associations` for that. `save_when: changed` saves to startup-config only when this task changed something. `save_when: modified` saves whenever running and startup configurations differ, including changes someone else made by hand.

For a setting inside an interface section, `parents` identifies the section, while `lines` describes its contents. Use the full stored syntax, such as `parents: interface GigabitEthernet0/0/0`, rather than an interactive abbreviation. IOS accepting `int gi0/0/0` does not mean a textual configuration comparison can find that abbreviated section in running configuration. If every unchanged run reports a change, compare these strings and check for other writers or custom change conditions.

`--check` runs the playbook as a dry run: modules that support check mode report what they would change without changing it. `--diff` shows the configuration lines a supporting module would add or remove. Both are previews; read the tasks too.

:::trap changed=0 does not mean read-only
`ios_command` always reports `ok`, never `changed`, whatever commands you give it. An EXEC command such as `clear counters` or `reload` alters the device without entering configuration mode, and the recap still says `changed=0`. Approve the command list itself.
:::

**Try it.** (a) A play selects `branch_routers`, which holds `r1` and `r2`. Which hosts run with `--limit r1`? With `--limit r3`, where `r3` is only in `core_routers`? (b) `--syntax-check` passes. Does that show the interface named in a task exists on the router? (c) The NTP task reports `changed` on Monday, `ok` on Tuesday and `changed` again on Friday. What happened between Tuesday and Friday? (d) A playbook that uses only `ios_command` sends `clear counters`, and the recap reads `changed=0`. Was the router altered? (e) What do `--check` and `--diff` add to a review? (f) A device password is stored in a file encrypted with Ansible Vault. Is the Vault password the same secret?

:::solution
(a) `r1` only. With `--limit r3`, no host at all: the limit narrows the play's own selection and never adds a host to it.

(b) No. It checks the YAML and the playbook's structure. It knows nothing about the router.

(c) Someone removed the line from the router, or it was lost. Friday's run found it missing, put it back and reported the drift as `changed`.

(d) Yes. `ios_command` always reports `ok`, whatever it sends. Read the command list, not the recap.

(e) `--check` is a dry run: supporting modules report what they would change. `--diff` shows the lines they would add or remove. Both are previews.

(f) No. The Vault password unlocks the file. The device password is a value inside it.
:::

## Terraform configuration, providers, and state

Terraform's core workflow is three commands: `terraform init` prepares the directory and downloads providers, `terraform plan` shows what would change, and `terraform apply` makes the change. The files are written in **HCL**, HashiCorp Configuration Language, in which blocks name objects and arguments assign values. A **provider** is the plugin that lets Terraform manage one platform through its API. A **resource address**, such as `terraform_data.lab_intent`, combines the resource type and the local name used in your configuration. A **backend** determines where state is stored; a local exercise uses `terraform.tfstate` in its working directory.

The difference between declarative and procedural is clearest with one goal written both ways. The goal: SW1 should carry VLANs 10 and 20 and nothing else. A **procedural** description lists the steps, and whoever writes it must foresee every starting point:

```text
1. If VLAN 10 does not exist, create it.
2. If VLAN 20 does not exist, create it.
3. For every other VLAN that exists, delete it.
```

A **declarative** description states only the result:

```text
SW1 VLANs: 10, 20
```

The tool compares that with what exists and works out the steps itself. On a switch that has VLANs 10 and 30 it creates 20 and removes 30; on one that already matches it does nothing. Terraform configuration is written this way. An Ansible playbook is a procedure, tasks in order, although a module such as `ios_config` is declarative about its own lines.

State links the configuration to managed objects and records relevant attributes. It can contain sensitive values, as can saved plan files. Restrict their access. Teams commonly use an appropriately configured remote backend, with locking where supported, rather than exchanging copies of local state. Deleting state is not a rollback: existing infrastructure can remain while Terraform loses its association with it.

| Command | Purpose | Important boundary |
|---|---|---|
| `terraform init` | Prepare the working directory, providers, and backend | Can contact registries/backends; does not apply resource changes |
| `terraform validate` | Check configuration consistency | Does not establish that a live platform will accept it |
| `terraform plan` | Calculate proposed actions | Normally reads managed objects through providers |
| `terraform apply` | Execute a reviewed set of actions | Can create, change, or destroy resources |
| `terraform state list` | List resource addresses in state | Does not show the entire infrastructure |
| `terraform destroy` | Plan and apply managed-resource removal | Not a universal “undo last change” command |

This resource uses Terraform's built-in `terraform_data` type, available from Terraform 1.4. It stores an input/output value through Terraform's resource lifecycle. It does not configure the named router.

```hcl
terraform {
  required_version = ">= 1.4.0, < 2.0.0"
}
resource "terraform_data" "lab_intent" {
  input = {
    hostname = "R1"
    site     = "BR-01"
  }
}
output "intended_site" {
  value = terraform_data.lab_intent.output.site
}
```

Read it block by block. An HCL **block** is a type, zero or more labels, and a body in braces; inside, an **argument** is `name = value`.

- `terraform { ... }` holds settings for Terraform itself. `required_version` refuses to run on a Terraform release outside the stated range.
- `resource "terraform_data" "lab_intent" { ... }` declares one object to manage. The first label is the resource type, the second the local name; together they form the address `terraform_data.lab_intent`.
- `input = { ... }` is an argument whose value is a map of two strings. Lining up the `=` signs is formatting only.
- `output "intended_site" { ... }` prints a value after apply. `terraform_data.lab_intent.output.site` follows the address, then the resource's `output` attribute, then the `site` key inside it.

In a new, initialized directory, the first plan proposes one addition. The important lines of that plan read:

```output terraform plan
Terraform will perform the following actions:

  # terraform_data.lab_intent will be created          ← resource address and the action
  + resource "terraform_data" "lab_intent" {          ← + means create
      + id     = (known after apply)                  ← set by Terraform when it creates the object
      + input  = {
          + hostname = "R1"                           ← values copied from the configuration
          + site     = "BR-01"
        }
      + output = (known after apply)
    }

Plan: 1 to add, 0 to change, 0 to destroy.            ← the summary line: read it, then read the detail
```

Nothing has happened yet: `plan` only reports. `(known after apply)` marks a value that cannot exist until the object does. After you apply it, the same plan run again reports no changes: Terraform's form of idempotence. Editing the site value produces an in-place update. This teaches the whole cycle with no cloud account and no live device. With a real provider, the provider decides which attribute changes are updates and which force a replacement.

A plan marks creation with `+`, an in-place update with `~` and destruction with `-`. `-/+` means destroy and then create a replacement; `+/-` means create the replacement first, then destroy the old object. In the summary line a replacement counts once under `to add` and once under `to destroy`. Read the resource details as well as the summary line: one replacement of an important object is an outage.

`terraform apply` without a saved plan normally asks for confirmation after showing its plan. Applying a saved plan file does not ask again; reviewing and choosing that file is the approval step. Generate a new plan after changing the intended configuration rather than assuming an older saved plan includes your edit.

**Try it.** (a) Name Terraform's three core commands in order, with one phrase for each. (b) What do `+`, `~`, `-` and `-/+` mean in a plan? (c) You change `site` from `BR-01` to `BR-02` and run `terraform plan`. Which symbol do you expect, and what does the summary line say? (d) Right after a successful apply you run `terraform plan` again with no edits. What does it report? (e) Why must access to the state file be restricted? (f) A colleague wants to undo the last change with `terraform destroy`. What would it do? (g) `terraform validate` succeeds. Will the live platform accept the configuration?

:::solution
(a) `terraform init` prepares the directory and downloads providers. `terraform plan` shows what would change. `terraform apply` makes the change.

(b) Create, update in place, destroy, and destroy then create a replacement.

(c) `~`, an in-place update. `Plan: 0 to add, 1 to change, 0 to destroy.`

(d) No changes. The managed object already matches the configuration, which is Terraform's form of idempotence.

(e) State can contain sensitive values, and so can saved plan files.

(f) It would plan and apply the removal of every resource Terraform manages there. It is not an undo of one change.

(g) Not necessarily. `validate` checks that the configuration is consistent. It does not contact the platform.
:::

## Interpreting results and finding failures

The two-task collection play ends like this:

```output Ansible result
ok: [r1]  ← the collection task completed
"result.stdout_lines[1]": [
  "Interface              IP-Address     OK? Method Status Protocol",
  "GigabitEthernet0/0/0    10.42.0.2      YES manual up     up"
]
PLAY RECAP
r1 : ok=2 changed=0 unreachable=0 failed=0 skipped=0 rescued=0 ignored=0  ← collection and display tasks succeeded
```

The recap is per host. `changed` is a subset of `ok`, so `ok=2 changed=0` means two tasks succeeded and neither changed anything. When a task fails on a host, Ansible stops running further tasks on that host and carries on with the others.

Read the error message before you diagnose. `UNREACHABLE` means Ansible could not connect. With `network_cli`, a wrong password or a refused SSH session often appears as `FAILED` instead, so `failed=1` alone does not tell you whether the login worked. An IOS `% Invalid input detected` in the message does: the router received the command, so the connection and login were fine and the command is wrong.

Work up the layers: inventory host, address and route, SSH service, host key, credentials, privilege, platform setting, then command syntax. If manual SSH from the same control node works but Ansible fails, compare the account, address, `known_hosts` entry and inventory variables. `-vvv` shows more detail and can also show sensitive data, so review it before sharing. Never fix a host-key mismatch by turning host-key checking off; find out why the key changed.

For Terraform, a successful apply means the provider completed its operations; test the service separately. A later `terraform plan` detects drift in the objects Terraform manages, and "No changes" means only that those objects match the configuration.

**Try it.** (a) A recap reads `r1 : ok=3 changed=1 unreachable=0 failed=0`. How many tasks succeeded, and how many changed something? (b) What does `unreachable=1` tell you that `failed=1` does not? (c) SSH typed by hand from the control node works, and Ansible fails. What do you compare? (d) A play has five tasks and two hosts. Task 2 fails on `r1` only. What happens next on each host? (e) `terraform apply` finishes without error. Is the service it built working?

:::solution
(a) Three succeeded, and one of the three changed something. `changed` is counted inside `ok`.

(b) That Ansible could not connect at all. `failed` covers many causes, and with `network_cli` it can include a wrong password, so read the error message.

(c) The account, the address, the `known_hosts` entry and the inventory variables. `-vvv` shows what Ansible actually used.

(d) Ansible stops running tasks on `r1` and carries on with tasks 3 to 5 on `r2`.

(e) Not proven. The provider completed its operations. Test the service separately.
:::

## Exam focus

- Ansible: agentless, push model, SSH to network devices, playbooks in YAML. The inventory lists the targets and modules do the work.
- Terraform: declarative, written in HCL. Providers talk to platforms, state records what Terraform manages, and the workflow is `init`, `plan`, `apply`.
- Ansible configures existing devices task by task; Terraform provisions infrastructure and tracks it. `terraform destroy` removes what the state says Terraform manages.
- Agentless push (Ansible): the control node connects out over SSH when you run it. Agent-based pull: an installed agent fetches its configuration from a server on a timer.
- Idempotence: when nothing needs changing, Ansible reports `changed=0` and Terraform reports no changes.
- A play recap counts `ok`, `changed`, `unreachable` and `failed` per host.
- `ios_command` returns one output per command, in order and indexed from zero: `result.stdout[1]` is the second command.
- `--syntax-check` checks the playbook, `--list-hosts` shows the targets and `--limit` narrows them.
