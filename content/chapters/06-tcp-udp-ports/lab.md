---
title: Watch a TCP handshake and a UDP lookup in Simulation mode
environment: packet-tracer
devices: ["1 × Catalyst 2960 (SW1)", "1 × PC-PT (PC-A)", "1 × Server-PT (SRV1)"]
minutes: 60
---
The lesson described a TCP handshake and a UDP query; here you watch both, one PDU at a time, and check the sequence and acknowledgment numbers against the lesson's two rules. You build a one-switch LAN, turn on HTTP and DNS, and compare the two exchanges in Simulation mode. Then you switch the DNS service off and see that ping and a page requested by address keep working while a page requested by name fails. Client ports and sequence numbers differ on every run, so read them from your own PDUs. All eight steps and the Challenge were run in Packet Tracer 9.0.1, and the output quoted is what it showed. Where another version cannot show a field, use the worksheet alternative given in the step. All eight steps are the core and take about 60 minutes; there is no extension.

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

## Topology

```diagram
{ "type": "topology", "title": "TCP and UDP on one subnet",
  "nodes": [
    { "id": "A", "kind": "pc", "label": "PC-A", "sub": "192.168.40.10/24", "x": 2, "y": 3 },
    { "id": "S", "kind": "switch", "label": "SW1", "sub": "2960 · VLAN 1", "x": 6, "y": 3 },
    { "id": "V", "kind": "server", "label": "SRV1", "sub": "192.168.40.20/24", "x": 10, "y": 3 }
  ],
  "links": [
    { "from": "A", "to": "S", "fromLabel": "Fa0", "toLabel": "Fa0/1" },
    { "from": "S", "to": "V", "fromLabel": "Fa0/2", "toLabel": "Fa0" }
  ], "caption": "HTTP and DNS share one server address; ports and transport identify the requested service." }
```

| Device | Interface / peer | IP address / mask | DNS / gateway |
|---|---|---|---|
| PC-A | FastEthernet0 to SW1 Fa0/1 | `192.168.40.10`, `255.255.255.0` | DNS `192.168.40.20`; gateway blank |
| SRV1 | FastEthernet0 to SW1 Fa0/2 | `192.168.40.20`, `255.255.255.0` | DNS not needed; gateway blank |
| SW1 | Fa0/1 and Fa0/2 | No management address required | No routing required |

Use copper straight-through cables for both host-to-switch links. Start with new devices rather than a reused switch with unknown configuration. All traffic stays within one IPv4 subnet, so a router and default gateway are unnecessary. The `.test` names below are lab examples, not public sites.

## Step 1: Prepare the single LAN

Place new devices and connect the ports in the table. On both endpoints, open **Desktop → IP Configuration**, select **Static**, and enter the address and mask. Enter PC-A's DNS server as shown. Leave the gateways blank because both endpoints are on the same subnet. The switch needs no configuration.

On PC-A, open **Desktop → Command Prompt**:

```text
ipconfig /all
ping 192.168.40.20
```

Record the address, mask and DNS server. `ipconfig /all` prints the DNS server on the line below `DNS Servers`, after `::` (the empty IPv6 entry). Wait for the links to forward and repeat an initial ping if necessary.

:::expected
The settings match the table and the ping receives four replies with `TTL=128`. That proves an ICMP round trip and nothing about HTTP or DNS, which you have not tested yet. If pings keep failing, check the cable ports, link lights and both host addresses before going further.
:::

```state
{"status":"LAN addressed · ping works","tone":"ok","cabled":true,"addressed":true,"led":true,"focus":["A","V"],"flows":[{"path":["A","S","V"],"back":true,"label":"ping 192.168.40.20","tags":{"A":"Same subnet · no gateway"}}],"rows":[["PC-A","192.168.40.10 · 255.255.255.0"],["PC-A DNS server","192.168.40.20"],["Gateways","Blank: one subnet"],["ping 192.168.40.20","Replies","ok"]]}
```

## Step 2: Establish services and make predictions

On SRV1, open **Services → HTTP** and check that **HTTP** is **On**; a new Server-PT starts with it on. Under **Services → DNS**, set **DNS Service** to **On** (it starts Off). Type `www.lab.test` in **Name** and `192.168.40.20` in **Address**, leave **Type** at `A Record`, and click **Add**. Confirm the record appears in the list below.

On PC-A, request `http://192.168.40.20` in **Desktop → Web Browser**. Then run `nslookup`, which asks the PC's configured DNS server to resolve a name and prints the answer:

```text
nslookup www.lab.test
```

Finally browse to `http://www.lab.test`. Type `http://` explicitly; this lab does not use HTTPS.

Before reading the expected result, write the transport and server port for (a) this HTTP exchange and (b) the DNS lookup. Predict which source and destination ports the server's reply will carry.

:::expected
Both pages load, showing the server's default Cisco Packet Tracer page, and the name returns `192.168.40.20`: `nslookup` first prints the server it asked, `Server: [192.168.40.20]`, and then `Name: www.lab.test` with `Address: 192.168.40.20`. HTTP uses TCP destination port 80. The DNS lookup uses UDP destination port 53. Each reply reverses the request's endpoints, so it returns to whichever source port the client chose.
:::

```state
{"status":"HTTP and DNS on SRV1","tone":"ok","focus":["V"],"flows":[{"path":["A","S","V"],"back":true,"label":"http://192.168.40.20","tags":{"A":"HTTP · TCP dst port 80"},"backTags":{"V":"Reply from TCP port 80"}},{"path":["A","S","V"],"back":true,"label":"nslookup www.lab.test","tags":{"A":"DNS · UDP dst port 53"},"backTags":{"V":"Reply from UDP port 53","A":"www.lab.test → 192.168.40.20"}},{"path":["A","S","V"],"back":true,"label":"http://www.lab.test","tags":{"A":"To 192.168.40.20 · TCP 80"}}],"chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok"}],"rows":[["HTTP, by address and name","Pages load · TCP 80","ok"],["Lookup www.lab.test","192.168.40.20 · via UDP 53","ok"],["Replies","Reverse the endpoint pair"]]}
```

## Step 3: Inspect one TCP opening

Enter **Simulation** mode. Click **Show All/None** to clear the filters. In **Edit Filters**, select ARP, DNS, HTTP, TCP and UDP. In Packet Tracer 9.0.1, ARP and DNS are on the IPv4 tab, and HTTP, TCP and UDP are on the Misc tab; the line under **Event List Filters** then reads `ARP, DNS, HTTP, TCP, UDP`. Clear old events with **Reset Simulation**. This clears the event list; ARP and DNS caches on the devices may remain.

Close and reopen PC-A's browser and request `http://192.168.40.20`. Advance using **Capture/Forward** and inspect the TCP PDUs. Read source/destination IP, source/destination port, flags, and the sequence and acknowledgment numbers in the TCP header.

Click an envelope to open its PDU Information window. On the **OSI Model** tab, click **Layer 4** on the In or Out side: the text below names the segment, for example `The device sends a TCP SYN+ACK segment`, and gives its sequence and ACK numbers. The **Outbound PDU Details** tab draws the TCP header with `SOURCE PORT`, `DESTINATION PORT`, `SEQUENCE NUMBER` and `ACKNOWLEDGEMENT NUMBER`; scroll down for `FLAGS`, which are shown as bits. `0b00000010` is SYN, `0b00010010` is SYN+ACK and `0b00011000` is PSH+ACK, the flags on a segment that carries data.

Use this worked row only as a format:

| # | Direction | Source endpoint | Destination endpoint | TCP flags | Seq | Ack |
|---|---|---|---|---|---|---|
| 1 | Illustrative request | `192.168.40.10:51000` | `192.168.40.20:80` | SYN | Record | — |
| 2 | Server reply | Record | Record | Record | Record | Record |
| 3 | Client's third segment | Record | Record | Record | Record | Record |
| 4 | Client's HTTP request | Record | Record | Record | Record | Record |
| 5 | Server's first reply segment carrying the page | Record | Record | Record | Record | Record |

Replace `51000` with the client port in your own exchange. Before you read rows 2 and 3, predict their Ack values from row 1 and the lesson's rules: a SYN consumes one sequence number, and an acknowledgment names the next byte expected. Then fill in the table.

:::expected
An ordinary opening shows client SYN, server SYN/ACK and client ACK. The server reply has source `192.168.40.20:80` and destination `192.168.40.10:<observed-client-port>`. The third segment returns to the server port. Sequence numbers identify positions in each direction's byte stream; ports identify transport endpoints.

The numbers follow the two rules. The SYN/ACK's Ack is the client's SYN Seq + 1. The client's third segment has Seq = its SYN Seq + 1 and Ack = the server's SYN Seq + 1. The HTTP request starts at that same client Seq, because an ACK with no data consumes no sequence number. The server's reply segment acknowledges the request: its Ack is the request's Seq plus the request's data length. Packet Tracer 9.0.1 shows relative sequence numbers, which start at 0 in each direction; the rules hold either way.

In the course's run the client port was 1027. The SYN had Seq 0. The SYN/ACK had Seq 0 and Ack 1. The client's ACK had Seq 1 and Ack 1. The HTTP request had Seq 1, Ack 1 and 102 bytes of data, and the server's reply had Seq 1 and Ack 103, which is 1 + 102, with 471 bytes of data. One wording trap: for the three opening segments, the OSI Model tab reports a `data length` of 24 or 20. That is the size of the TCP header. Those segments carry no data, as the Ack values show.

Keep stepping and you see the close as well. As soon as the page arrives, PC-A sends FIN+ACK with Seq 103 and Ack 472 (1 + 471), and the server answers with its own FIN+ACK, Seq 472 and Ack 104. A FIN consumes one sequence number, as a SYN does.

If you see HTTP data with no SYN before it, the browser reused an existing connection: close the browser, reset the simulation and request the page again. In Packet Tracer 9.0.1 this did not happen: the browser closed its connection after each page, so every request began with a new SYN. No ARP appears either if your Step 1 ping already resolved SRV1's MAC address.
:::

```state
{"status":"TCP opening observed","tone":"ok","focus":["A","V"],"flows":[{"path":["A","S","V"],"label":"SYN","tags":{"A":"SYN · to 192.168.40.20:80"}},{"path":["V","S","A"],"tone":"reply","label":"SYN/ACK","tags":{"V":"SYN/ACK · from port 80","A":"To the observed client port"}},{"path":["A","S","V"],"label":"ACK","tags":{"A":"ACK · back to port 80","V":"Opening complete"}}],"chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok"}],"rows":[["Opening","SYN → SYN/ACK → ACK","ok"],["SYN/ACK source","192.168.40.20:80"],["Client port","Observed, not guessed"],["Sequence number","Stream position, not a port"],["Ack after a SYN","Peer's Seq + 1"],["Ack after data","Seq + data length"]]}
```

## Step 4: Compare a fresh UDP lookup

Add `lookup.lab.test` on SRV1 with the same correct address. Clear the Simulation event list and run `nslookup lookup.lab.test` on PC-A. Advance and inspect the DNS query and reply. You use a new name so that PC-A cannot answer from a DNS cache and has to send a query. This is a habit for real hosts: in this course's Packet Tracer 9.0.1 runs the PC kept no DNS cache and sent a query every time.

Complete two rows: the query's source and destination endpoints, and the reply's. Then count the segments that were exchanged before the query, and compare that with Step 3.

:::expected
The query goes to server UDP port 53 and the reply comes from port 53 back to the client's source port. Nothing precedes the query: UDP has no handshake, so there is no SYN, SYN/ACK or ACK. The DNS reply is application data, not a UDP acknowledgment.

In the run the whole lookup was four events: the query from `192.168.40.10:1027` to `192.168.40.20:53` crossing SW1, and the reply from port 53 back to port 1027. The UDP header in the PDU details has only a source port, a destination port, a length and a checksum: no sequence number, no acknowledgment number and no flags. The client port had the same number, 1027, as the TCP client port in Step 3. That is a coincidence of two separate counters. TCP port 1027 and UDP port 1027 are different endpoints.

If the port fields are not shown, work this on paper: PC-A sends UDP from `192.168.40.10:53000` to `192.168.40.20:53`. The reply is from `192.168.40.20:53` to `192.168.40.10:53000`, with no opening.
:::

```state
{"status":"UDP query and reply","tone":"ok","focus":["A","V"],"flows":[{"path":["A","S","V"],"back":true,"label":"nslookup lookup.lab.test","tags":{"A":"UDP to port 53 · no opening"},"backTags":{"V":"Reply · src UDP port 53","A":"To the client's query port"}}],"chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok"}],"rows":[["New record","lookup.lab.test → 192.168.40.20"],["Query","To 192.168.40.20:53"],["Reply","From 192.168.40.20:53","ok"],["SYN, SYN/ACK, ACK","None: no UDP opening"]]}
```

## Step 5: Interpret a new connection snapshot

The lesson introduced `netstat -an`, which lists a Windows host's listening ports and current TCP connections. Interpret this snapshot from a different Windows PC. It is a paper exercise, not Packet Tracer output.

```output Windows netstat -an excerpt
Proto  Local Address         Foreign Address        State
TCP    10.6.0.10:22          10.6.0.30:52000        ESTABLISHED
TCP    10.6.0.10:52100       10.6.0.20:80           ESTABLISHED
TCP    10.6.0.10:52101       10.6.0.20:80           TIME_WAIT
```

The documented services are SSH on 22 and HTTP on 80. Identify the PC's server role, its client role and the number of currently established HTTP connections. State the reply endpoints for the established HTTP connection.

Optionally run `netstat` on PC-A, or `netstat -an` on your own Windows computer. Packet Tracer 9.0.1 accepts plain `netstat` and answers `netstat -an` with `Invalid Command.` In Realtime mode the browser's connection has closed before you can look, so the list under `Proto  Local Address  Foreign Address  State` is empty. To catch a row, use Simulation mode: request the page, step until the SYN/ACK reaches PC-A, close the Web Browser and run `netstat`. In the run it showed `TCP 192.168.40.10:1028 192.168.40.20:80 FIN_WAIT_1`: the local endpoint, the server's port 80, and a connection PC-A had begun to close when the browser shut.

:::expected
The PC accepts SSH from `10.6.0.30:52000` at local port 22. It has one established HTTP connection from `10.6.0.10:52100` to `10.6.0.20:80`. The other HTTP row is closing, not established. The reply endpoints are source `10.6.0.20:80` to destination `10.6.0.10:52100`.
:::

Now three more paper questions on windowing and transport choice.

1. A server sends to PC-A in 1,000-byte segments. PC-A's latest ACK carries Ack `3001` and window `2000`. Up to which byte may the server send before it must wait? The next ACK carries Ack `5001` and window `0`: what must the server do, and is the network path at fault?
2. An access list permits only UDP 53 toward a DNS server. Most lookups work, but a few names with large answers fail. Why?
3. A user logs in to an FTP server, but every file transfer hangs. Which of FTP's two connections is working, and which is blocked?

:::solution
1. The sender may have bytes in flight up to `ack + window − 1` = 3001 + 2000 − 1 = **5000**: two more 1,000-byte segments, bytes 3001–5000. With Ack 5001 and window 0, PC-A has received everything through byte 5000 but its receive buffer is full. The server stops sending new data and periodically probes the window until PC-A advertises space. That is flow control by the receiver, not a path fault.
2. DNS uses UDP 53 for ordinary lookups, but when an answer is too large the server marks the UDP reply as truncated and the resolver retries over **TCP 53**. The access list blocks TCP 53, so those lookups fail.
3. The control connection on TCP 21 works, because the login succeeds. The data connection, which carries the files and listings (TCP 20 in active mode, a server-chosen port in passive mode), is blocked.
:::

```state
{"status":"Paper: netstat, window and ports","chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok"}],"rows":[["Server role","SSH on local port 22"],["Client role","HTTP to 10.6.0.20:80"],["Established HTTP","1 · the other is TIME_WAIT"],["Ack 3001, window 2000","May send up to byte 5000"],["Window 0","Receiver full · flow control"],["Large DNS answers","Need TCP 53"]]}
```

## Step 6: Separate name resolution from the web service

Save the working project as `06-transport-baseline.pkt`. On SRV1, add the record `faultcheck.lab.test` pointing to `192.168.40.20`, so the test name has never been looked up. Then set **Services → DNS → Off**. Keep HTTP and addressing unchanged. This reproduces one version of the lesson's opening complaint, "the intranet site is down", with a cause that is neither the path nor the web server.

Before testing, predict the outcome of each test: ping by address, a page requested by address, a name lookup, and a page requested by the new name.

```text
ping 192.168.40.20
nslookup faultcheck.lab.test
```

In the Web Browser, request `http://192.168.40.20`. Then close the Web Browser, open it again and request `http://faultcheck.lab.test`. A window that already shows a page keeps showing it while the new request waits, which looks like success. Record what each shows. Be patient with the two failures: the lookup takes about 45 seconds to give up, and the browser can take up to a minute and a half.

:::expected
Ping succeeds and the page loads by address: the path and the HTTP service on TCP port 80 both work. The lookup gets no answer: Packet Tracer 9.0.1 prints `DNS request timed out.` and `timeout was 15000 milli seconds.` three times, then `*** Request to 192.168.40.20 timed-out`. The request by name fails with `Host Name Unresolved`, because the browser cannot turn the name into an address before it can open a TCP connection. A name you resolved earlier fails too: in the run, `nslookup www.lab.test` timed out the same way, so PC-A was not answering from a cache. DNS (UDP 53) and HTTP (TCP 80) share one server address but are separate services, and ping tests neither. Here you know the cause because you switched DNS off. On a real network, "the address loads but the name does not" tells you to check the PC's DNS server field and the DNS server next.
:::

```state
{"status":"DNS Off on SRV1","tone":"bad","focus":["V"],"flows":[{"event":["V"],"wait":1.2,"tags":{"V":"Services → DNS → Off"}},{"path":["A","S","V"],"back":true,"label":"ping 192.168.40.20"},{"path":["A","S","V"],"back":true,"label":"http://192.168.40.20","tags":{"A":"HTTP · TCP dst port 80"},"backTags":{"A":"Page loads"}},{"path":["A","S","V"],"label":"nslookup faultcheck.lab.test","tags":{"A":"DNS · UDP dst port 53"},"stop":"V","stopText":"DNS Off · no answer"}],"chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok","until":0},{"node":"V","text":"DNS Off","tone":"bad","from":0}],"rows":[["ping 192.168.40.20","Replies","ok"],["Page by address","Loads","ok"],["Fresh name lookup","No answer","bad"],["Page by name","Fails","bad"],["Saved first","06-transport-baseline.pkt"]]}
```

## Step 7: Restore and verify the original service

Set **SRV1 → Services → DNS → On**. Run `nslookup faultcheck.lab.test` again, then start fresh browser requests to `http://faultcheck.lab.test` and `http://www.lab.test`. Save the repaired project as `06-transport-complete.pkt` only after the intended service works.

:::expected
The name resolves to 192.168.40.20 and both requests by name load the page. You verified the fix with the test that had failed, a request by name, not with another ping or a request by address.
:::

```state
{"status":"DNS restored","tone":"ok","focus":["V"],"flows":[{"event":["V"],"wait":1.2,"tags":{"V":"Services → DNS → On"}},{"path":["A","S","V"],"back":true,"label":"nslookup faultcheck.lab.test","tags":{"A":"DNS · UDP dst port 53"},"backTags":{"A":"faultcheck.lab.test → 192.168.40.20"}},{"path":["A","S","V"],"back":true,"label":"http://faultcheck.lab.test","tags":{"A":"TCP dst port 80"},"backTags":{"A":"Page loads by name"}}],"chips":[{"node":"V","text":"DNS Off","tone":"bad","until":0},{"node":"V","text":"DNS On","tone":"ok","from":0},{"node":"V","text":"HTTP On","tone":"ok"}],"rows":[["Name lookup","Resolves","ok"],["Pages by name","Load","ok"],["Changed","DNS On only · no gateway or switch"],["Saved","06-transport-complete.pkt"]]}
```

## Step 8: Summarize what each test proved

Write one line for each row from your own notes. Mark anything you worked on paper as **worksheet**, not as observed.

| What you saw | What it shows |
|---|---|
| TCP opening and first data, five rows | Directions, server port 80, your client port, the flags, and how each Ack follows from the other side's Seq |
| UDP query and reply | The endpoints reverse; there is no opening |
| `netstat` snapshot and window questions | Which rows are server or client roles, which are established, and how far a window lets a sender go |
| DNS fault and recovery | Which of ping, page by address, lookup and page by name each failed or passed, and why |

Then attempt the challenge before opening its solution.

:::expected
Your notes separate four things that can each fail on their own: reachability of the address, the transport connection, name resolution, and the application.
:::

```state
{"status":"Evidence recorded","chips":[{"node":"V","text":"HTTP On","tone":"ok"},{"node":"V","text":"DNS On","tone":"ok"}],"rows":[["TCP","SYN, SYN/ACK, ACK · port 80"],["UDP","Query and reply on 53 · no opening"],["Fault","DNS Off, then restored"],["Unavailable checks","Marked worksheet or not yet observed"]]}
```

## Troubleshooting

- Repeated ping failure: inspect the two addresses/masks, cable ports and link state first.
- Address-based HTTP works but a fresh lookup fails: inspect the selected DNS server and record, then use the name again.
- The browser still shows the page after DNS is switched off: close and reopen the Web Browser, then request the name again.
- No new TCP opening in the event list: check whether a previous connection is reused; clear events and initiate a new session.
- No DNS event for an old name: use a newly added name and inspect the query, rather than assuming Reset Simulation clears caches.
- A connection disappears before `netstat`: use the previously captured PDU evidence; the snapshot is not a traffic-history log.
- An unsupported client command: use the named GUI/Simulation alternative or the paper worksheet, and label the evidence accurately.

## Challenge

In a separate project copy, add Server-PT SRV2 to SW1 Fa0/3 using straight-through copper. Give it `192.168.40.30/24`, leave the gateway blank and turn **HTTP On**. On the original SRV1 DNS service, add `second.lab.test → 192.168.40.30`. Keep PC-A's DNS server at `192.168.40.20`.

Before generating traffic, predict the destination IP/port for the name lookup and the subsequent HTTP connection. Then test both, record the actual client ports, and explain why the two destination server addresses differ. Finally, on paper, give the cumulative ACK after in-order data beginning at sequence `8001` with length `1200` and no SYN/FIN.

:::solution
The DNS query goes to the configured DNS server `192.168.40.20` on UDP port 53. Its answer identifies SRV2. The later HTTP connection goes to `192.168.40.30` TCP port 80, using a separately observed client port. The DNS server and requested application server need not be the same device.

If the address works but the name does not, verify SRV1's record and a fresh lookup; if the new server is unreachable by address, check its cable, address and HTTP setting independently. The data covers bytes `8001–9200`, so the next expected byte is `9201`. Save the variation separately, or remove SRV2 and its exact DNS record to return to the original baseline.

In the Packet Tracer 9.0.1 run, the lookup left PC-A as UDP from port 1036 to `192.168.40.20:53`. When the answer arrived, PC-A first sent an ARP broadcast for `192.168.40.30`, which it had never contacted, and then a SYN from TCP port 1032 to `192.168.40.30:80`. `nslookup second.lab.test` was answered by `Server: [192.168.40.20]` with `Address: 192.168.40.30`, and the page loaded.

One more test ties this to the lesson's troubleshooting table. With **HTTP Off** on SRV2, the server answered PC-A's SYN with RST+ACK (`The requesting port or connection does not exist on this device`) and the browser showed `Server Reset Connection`. A closed port refuses at once. The missing DNS answer in Step 6 took most of a minute to time out.
:::
