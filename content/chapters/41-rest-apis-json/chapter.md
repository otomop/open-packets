---
id: rest-apis-json
number: 41
title: "REST APIs and JSON"
subtitle: "Read requests, responses, credentials and structured network data accurately."
part: automation
domain: none
minutes: { lesson: 115, lab: 60 }
summary: "Interpret REST-style HTTP exchanges and JSON without confusing encoding, authentication, authorization, transport protection or a completed network change."
objectives:
  v1: ["6.5", "6.7"]
  v2: []
prereqs: [tcp-udp-ports, network-management-and-sdn]
sectionIds:
  Why network engineers read HTTP: why-a-network-engineer-reads-http
  Authentication and transport protection: authentication-four-ways-to-prove-who-you-are
sources:
  - { title: "Cisco: CCNA v1.1 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301-CCNA-v1.1.pdf" }
  - { title: "Cisco: announced CCNA v2.0 objectives", url: "https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf" }
  - { title: "RFC 9110: HTTP semantics", url: "https://www.rfc-editor.org/rfc/rfc9110.html" }
  - { title: "RFC 5789: PATCH", url: "https://www.rfc-editor.org/rfc/rfc5789" }
  - { title: "RFC 8259: JSON", url: "https://www.rfc-editor.org/rfc/rfc8259" }
  - { title: "RFC 7617: Basic authentication", url: "https://www.rfc-editor.org/rfc/rfc7617" }
  - { title: "RFC 6750: bearer token usage", url: "https://www.rfc-editor.org/rfc/rfc6750" }
  - { title: "RFC 6749: OAuth 2.0 framework", url: "https://www.rfc-editor.org/rfc/rfc6749" }
  - { title: "Fielding: REST architectural constraints", url: "https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm" }
  - { title: "Cisco Meraki: API authentication", url: "https://developer.cisco.com/meraki/api-v1/authorization/" }
  - { title: "Cisco: Catalyst Center authentication API", url: "https://developer.cisco.com/docs/catalyst-center/authentication-api/" }
  - { title: "RFC 8446: TLS 1.3", url: "https://www.rfc-editor.org/rfc/rfc8446" }
  - { title: "YAML specification 1.2.2", url: "https://yaml.org/spec/1.2.2/" }
  - { title: "Python: official downloads", url: "https://www.python.org/downloads/" }
  - { title: "curl: command reference", url: "https://curl.se/docs/manpage.html" }
  - { title: "Python: http.server", url: "https://docs.python.org/3/library/http.server.html" }
  - { title: "Python: JSON parsing and compliance limits", url: "https://docs.python.org/3/library/json.html" }
---

A controller holds the inventory of every switch you manage, and a script can read it in one request, provided you can read what comes back. The reply is an HTTP status line, a few headers and a block of JSON. If you misread a `401` as a network fault, or a quoted `"24"` as a number, you will debug the wrong thing.

[Chapter 40](#/chapter/network-management-and-sdn) showed one such exchange between an application and a controller's northbound API. This chapter takes the exchange apart. By the end you will be able to name the REST constraints, match CRUD operations to HTTP verbs, interpret common status codes, tell Basic, API-key, bearer-token and OAuth authentication apart, and read nested JSON with its objects, arrays and value types.

## Why network engineers read HTTP

:::facts
- REST is an architectural style. HTTP supplies application-level request/response semantics; JSON is a data format.
- Common CRUD mappings: create `POST`, read `GET`, replace/create-at-a-known-URI `PUT`, partial modification `PATCH`, remove `DELETE`. Follow the API contract.
- `Content-Type` describes the message body. `Accept` expresses acceptable response formats.
- JSON has objects, arrays, strings, numbers, booleans and `null`.
- Basic encoding, bearer credentials and JSON formatting do not encrypt a connection. HTTPS uses TLS; certificate and hostname verification matter.
:::

Chapter 40 introduced the **application programming interface (API)**: a documented way for one program to ask another for data or for an action. The CLI is built for a person: it prints aligned columns for eyes to read, and the layout changes between software versions. An API is built for a program: it accepts a request in a fixed format and returns data with named, typed fields, so a script that asks for the hostname of every device gets exactly the hostnames, not a screen of text to cut apart.

A controller exposes this **northbound** API so that one request can cover every device it manages instead of one SSH session per device, and so that other systems, such as a ticketing tool or a monitoring platform, can read and change the network without anyone typing commands.

A controller exposes inventory, interfaces, tasks and policies as **resources**, each at its own documented path. A script reads them as structured data instead of scraping CLI text. Structured data still needs reading with care: a field named `reachable` reports the controller's last poll, and an accepted task is not yet a changed device.

Chapter 40 used a successful `GET` response to discuss controller inventory freshness. Now read the whole exchange: the requested operation, credentials, status and typed data. **CRUD** is shorthand for create, read, update and delete, the four things a program does to stored data, and each maps to an HTTP method.

The v1.1 objectives ask you to describe REST API characteristics and recognize the components of JSON. The v2.0 blueprint does not list them separately, but you need both to follow chapters 42 and 43.

**Try it.** (a) The CLI is built for a person and an API for a program. Give one practical difference in what each returns. (b) What is the API called that a controller offers to scripts and other systems? (c) Which HTTP method goes with each of create, read, replace, partial modification and remove? (d) Which header describes the body of a message, and which says which response formats the client accepts? (e) A script sends a Basic credential over plain HTTP. Is the credential encrypted? What does encrypt the connection? (f) A controller's response contains `"reachable": true`. What does that field report? (g) A controller answers that a task was accepted. Has the device changed yet? (h) Name the six kinds of value in JSON.

:::solution
(a) The CLI prints aligned columns for eyes to read, and the layout changes between software versions. An API returns data with named, typed fields.

(b) The northbound API.

(c) `POST`, `GET`, `PUT`, `PATCH` and `DELETE`.

(d) `Content-Type` describes the body. `Accept` lists the response formats the client accepts.

(e) No. Basic encoding does not encrypt. HTTPS does, with TLS, and the client must still verify the certificate and the hostname.

(f) The result of the controller's last poll, not the device's state at this moment.

(g) Not yet. An accepted task is not yet a changed device.

(h) Objects, arrays, strings, numbers, booleans and `null`.
:::

## What makes an API RESTful

**Representational State Transfer (REST)** is a set of design rules for web APIs, not a protocol. An API that follows them is called RESTful. There are six:

- **Client-server**: the client asks and the server answers, and each can change independently.
- **Stateless**: every request carries everything needed to process it. The server keeps no memory of the client's previous request.
- **Cacheable**: each response says whether it may be stored and reused.
- **Uniform interface**: every resource is identified by a URI and handled with the same small set of methods.
- **Layered system**: a proxy or load balancer can sit between client and server without the client knowing.
- **Code on demand** (optional): the server may send code for the client to run.

Statelessness is the constraint you notice most, because it is the opposite of a CLI session. On a router you type `interface gigabitethernet0/1` and the next command applies to that interface, because the session remembers where you are. A REST server remembers nothing about your last request. Compare two requests sent one after the other:

```text
GET /api/devices/r1 HTTP/1.1
Host: controller.example
Authorization: Bearer fictional-training-token

GET /api/devices/r1/interfaces HTTP/1.1
Host: controller.example
Authorization: Bearer fictional-training-token
```

The second request repeats the credential and names the device again; nothing carries over. **Stateless** does not mean the server stores nothing: it keeps the resource data, the accounts and its logs. It keeps no conversation with you, so any server behind a load balancer can answer any request.

Under the **uniform interface**, `/api/devices` is the collection of all devices and `/api/devices/r1` is one member of it. The method says what to do: a RESTful design has no `/api/deleteDevice?id=r1`; you send `DELETE` to `/api/devices/r1`.

**Cacheable** means the server labels each response, with headers such as `Cache-Control`, so a client or proxy knows whether it may reuse it and for how long.

**Client-server** means your script and the controller share nothing but the request and response format, so the controller can be upgraded or put behind a load balancer and the script keeps working while the paths and JSON fields stay the same.

**Try it.** (a) Is REST a protocol? What do HTTP and JSON each supply in a REST API? (b) Every request carries its credential and names its target again. Which constraint is that? (c) A load balancer sits in front of three controllers, and the script does not know. Which constraint allows that? (d) An API offers `/api/deleteDevice?id=r1`. Which constraint does it ignore, and what does a RESTful design send? (e) Does stateless mean that the server stores nothing? (f) Which of the six constraints is optional?

:::solution
(a) No. REST is an architectural style, a set of design rules. HTTP carries the requests and responses, and JSON is the data format.

(b) Stateless.

(c) Layered system: the load balancer sits in the path without the client knowing. Statelessness is what lets any of the three controllers answer each request.

(d) The uniform interface. A RESTful design sends `DELETE` to `/api/devices/r1`. The URI names the resource and the method says what to do.

(e) No. The server keeps the resource data, the accounts and its logs. It keeps no memory of your previous request.

(f) Code on demand.
:::

## Requests: URIs, verbs and headers

Every resource has a **URI** (uniform resource identifier), the full address a client sends a request to. Take `https://controller.example/api/devices?site=branch1` apart:

| Part | In this URI | What it tells the client |
|---|---|---|
| Scheme | `https` | The protocol: HTTP inside TLS, TCP port 443 unless another port is given |
| Host (authority) | `controller.example` | Which server to connect to; a `:8443` after the name would change the port |
| Path | `/api/devices` | Which resource on that server |
| Query | `site=branch1` | After the `?`: filters or pages the result; several are joined with `&` |

The API's documentation lists the paths and query parameters it understands. Plain `http` uses TCP port 80 and sends everything, credentials included, unencrypted.

A request has four parts: a **request line** with the method, the path and the HTTP version; **headers**, one `Name: value` per line; a blank line; and an optional **body**. GET and DELETE normally have no body. POST, PUT and PATCH carry the data to write, usually as JSON. A response has the same shape: a **status line**, headers, a blank line and an optional body.

Here is one complete exchange, a script asking for the branch1 devices:

```output Request and response, line by line
GET /api/devices?site=branch1 HTTP/1.1          ← 1 request line: method, path with query, version
Host: controller.example                        ← 2 which server name the client wants
Accept: application/json                        ← 3 send the answer as JSON, please
Authorization: Bearer fictional-training-token  ← 4 the credential
                                                ← 5 blank line: headers end, no body follows
HTTP/1.1 200 OK                                 ← 6 status line: version, code, reason phrase
Content-Type: application/json                  ← 7 the body below is JSON
Content-Length: 54                              ← 8 the body is 54 bytes long

{"response":[{"id":"r1","hostname":"R1"}],"next":null}  ← 9 body
```

The scheme and host are not repeated in line 1: the connection already goes to that server, and line 2 names it. Line 3 is a preference, not a guarantee, so confirm the format in line 7, the server's own `Content-Type` for the body it sent. Line 5, the empty line, is how the server knows the headers have ended. In the response, read line 6 first, because the code decides how to treat everything after it.

Three headers do most of the work in API traffic:

| Header | Sent by | Says |
|---|---|---|
| `Accept` | Client | Which format the client wants in the response |
| `Content-Type` | Whoever sends a body | Which format the attached body is in |
| `Authorization` | Client | The credential, as a scheme name and a value |

The method in the request line chooses the operation. Each CRUD action has its usual method; the Safe and Idempotent columns are explained after the worked example that follows the table.

| Method | CRUD operation | Safe | Idempotent | Watch for |
|---|---|---|---|---|
| GET | **Read**: retrieve a resource | Yes | Yes | Never changes anything |
| POST | **Create**: add a new resource; the server usually picks its ID | No | No | Sending it twice can create two |
| PUT | **Update**: replace the whole resource with the body you send | No | Yes | Fields you leave out are lost |
| PATCH | **Update**: change only the fields you send | No | Not guaranteed | The API defines the body format |
| DELETE | **Delete**: remove the resource | No | Yes | A second DELETE may return `404` |

Follow one device through its whole life to see the mapping at work:

| Request | Body sent | Typical response |
|---|---|---|
| `POST /api/devices` | `{"hostname": "R3", "enabled": true}` | `201 Created`, `Location: /api/devices/r3` |
| `GET /api/devices/r3` | none | `200 OK` with the device as JSON |
| `PATCH /api/devices/r3` | `{"enabled": false}` | `200 OK`; only `enabled` changed |
| `PUT /api/devices/r3` | `{"hostname": "R3-BR1"}` | `200 OK`; the record is now only what was sent |
| `DELETE /api/devices/r3` | none | `204 No Content` |
| `GET /api/devices/r3` | none | `404 Not Found` |

POST went to the collection and the server chose the new ID, `r3`, returning it in the `Location` header. Every later request went to that item's URI. Note the PUT row: because PUT replaces the whole resource, the `enabled` field that was not sent is gone. Use PATCH when you mean "change this one field".

A **safe** method only reads. GET is safe; the server logging your request does not change that. An **idempotent** method leaves the same result however many times you repeat it. GET, PUT and DELETE are idempotent; POST is not, because each POST can create another resource, and PATCH is not guaranteed to be. A second DELETE of `r3` returns `404` instead of `204`, but the device is gone either way, so the result is the same.

That difference matters when a request times out. A timed-out PUT can simply be sent again. A timed-out POST may have succeeded with only the reply lost, so check with a GET whether the resource exists before you send it again, or you can create it twice.

For a JSON body, `Content-Type: application/json` says what the body you are sending is. `Accept: application/json` says which format you want back. Neither header grants access. A **schema** in the API's documentation defines the expected structure, field types and limits, for example that `enabled` must be a boolean.

**Try it.** (a) Take `https://nms.example:8443/api/interfaces?device=r1&status=down` apart into scheme, host, port, path and query. (b) Which method and URI create a device in the collection `/api/devices`? Which change only the `enabled` field of device `r3`? Which remove it? (c) A device record holds `hostname`, `site` and `enabled`. You send `PUT` with `{"hostname": "R3-BR1"}`. What is left in the record? (d) A POST times out. Why should you not simply send it again? And a PUT? (e) Which header describes the body you send, and which says what you want back? Does either grant access? (f) Which methods are safe, and which are idempotent?

:::solution
(a) Scheme `https`. Host `nms.example`. Port 8443, in place of the default 443. Path `/api/interfaces`. The query holds two filters, `device=r1` and `status=down`, joined with `&`.

(b) `POST /api/devices`. `PATCH /api/devices/r3`. `DELETE /api/devices/r3`.

(c) Only `hostname`. PUT replaces the whole resource, so `site` and `enabled` are lost.

(d) The POST may have succeeded with only the reply lost, and a second POST can create a second resource. Check with a GET first. A PUT can be sent again, because it is idempotent.

(e) `Content-Type` describes the body you send. `Accept` says what you want back. Neither grants access. The credential travels in `Authorization`.

(f) Only GET is safe. GET, PUT and DELETE are idempotent. POST is not, and PATCH is not guaranteed to be.
:::

## Responses: status codes

Every response starts with a **status line** such as `HTTP/1.1 201 Created`: the HTTP version, a three-digit code and a short reason phrase. Software acts on the code; the phrase is for people. The first digit is the **class**:

- `1xx` informational: the request was received and is continuing. You rarely see these in API work.
- `2xx` success: the server did what you asked.
- `3xx` redirection: the resource is elsewhere. `301 Moved Permanently` gives the new URI in a `Location` header.
- `4xx` client error: something in your request is wrong.
- `5xx` server error: your request may be fine, but the server failed to handle it.

Read the status before you parse the body. An error response has a different body from a success, often a small JSON object with a message, and sometimes an HTML page from a proxy.

| Code/class | Meaning | Appropriate interpretation |
|---|---|---|
| 1xx / 2xx / 3xx | Informational / successful / redirection | Follow the specific response semantics |
| 200 / 201 | Successful response / resource created | Read the representation and any Location header |
| 202 / 204 | Accepted for processing / success without content | 202 is not completion; 204 has no body to parse |
| 400 / 401 / 403 | Bad request / valid authentication credentials missing / refused request | Inspect the error and documented authorization policy |
| 404 / 405 / 409 | Resource not found / method not allowed / state conflict | Verify target, supported method and current state |
| 429 | Too many requests | Respect documented backoff and Retry-After when provided |
| 500 / 502 / 503 | Internal error / invalid upstream response / temporarily unavailable | Diagnose and retry only with appropriate safety and backoff |

The pair that exams and real faults turn on is 401 and 403. `401 Unauthorized` means the server does not know who you are: the credentials are missing, wrong or expired. Despite its name it is about authentication. `403 Forbidden` normally means the server knows who you are and the answer is no: the account lacks permission for this operation. You fix a 401 by authenticating again and a 403 by changing what the account is allowed to do.

With the same controller: a typo such as `GET /api/devces` returns `404`. `DELETE /api/devices` on a collection that supports only GET and POST returns `405`. A POST with invalid JSON or a missing required field returns `400`. A POST for a hostname that already exists returns `409`. A script sending hundreds of requests a second gets `429`.

The first digit tells you where to look. `4xx` means the request was the problem: fix the URL, the credentials or the body, because the same request sent again gets the same answer. The exception is `429`, which only asks you to slow down. `5xx` means the server failed, and the same request can work later.

The exam set is small enough to learn as one list:

| Code | Reason phrase | Typical cause in controller work |
|---|---|---|
| 200 | OK | A GET returned the data, or an update succeeded and returned the result |
| 201 | Created | A POST created a resource; `Location` gives its URI |
| 204 | No Content | Success with nothing to return, typical after DELETE |
| 400 | Bad Request | Invalid JSON, a missing required field or a wrong type |
| 401 | Unauthorized | No credential, a wrong one or an expired token |
| 403 | Forbidden | Valid credential, but the account may not do this |
| 404 | Not Found | No resource at that path, often a typo |
| 500 | Internal Server Error | The server failed while handling a request it accepted |

**Try it.** Give the status code for each situation. (a) A script sends `GET /api/devices` with no `Authorization` header. (b) A read-only account sends a valid token with `DELETE /api/devices/r1`. (c) `POST /api/devices` with a correct body creates device r4. (d) `POST /api/devices` with the body `{"hostname": "R4",}`. (e) `DELETE /api/devices/r4` succeeds and returns no body.

:::solution
(a) `401 Unauthorized`: the server cannot tell who is asking.

(b) `403 Forbidden`: the token is valid, so authentication passed, but the account lacks permission to delete.

(c) `201 Created`, with a `Location` header pointing at the new device.

(d) `400 Bad Request`: the trailing comma makes the body invalid JSON, so the server cannot read it.

(e) `204 No Content`: success, and there is no body to parse.
:::

:::trap Accepted is not completed
A `202` response can provide a task URL. Inspect that task according to the API contract until it reaches a terminal state. Then verify the required network result; an accepted job is not evidence that every device now has the intended configuration.
:::

## Authentication and transport protection

**Authentication** establishes an identity or accepted credential context. **Authorization** determines permitted operations. **TLS** protects the channel and normally authenticates the server through certificate validation. These are related but different checks.

| Mechanism | Typical representation | What to remember |
|---|---|---|
| HTTP Basic | `Authorization: Basic ...` | Base64 of username:password; reversible encoding |
| API key | Documented header containing an issued secret | Treat it as a credential; location/lifetime are API-specific |
| Bearer credential | `Authorization: Bearer ...` | Possession grants the represented access; token format is not fixed |
| OAuth 2.0 | Framework for obtaining access tokens | Grants, scopes and optional refresh behavior depend on the flow |

**Basic** authentication joins the username and password with a colon and Base64-encodes the result. For the username `admin` and password `cisco`, the client encodes `admin:cisco` and sends:

```text
Authorization: Basic YWRtaW46Y2lzY28=
```

Base64 is an encoding, not encryption: anyone who captures that header can decode it back to `admin:cisco` in one step. That is why Basic is only acceptable inside HTTPS. With curl, `--user admin` prompts for the password, which keeps it out of your shell history.

An **API key** is a long secret string issued to you once and sent with every request, usually in a header the API names, such as `X-API-Key: 7f3c...`. It works until someone revokes it. A **bearer token** is short-lived: you authenticate once, receive a token, send it as `Authorization: Bearer <token>` on each request, and fetch a new one when it expires. Whoever holds a key or token can use it, with no further proof of identity, so both need the same protection as passwords and must travel over HTTPS.

**OAuth 2.0** is a framework for obtaining tokens, not a header format. Its purpose is delegation: an application gets limited access to a resource without ever seeing the user's password. The flow has four roles and runs in this order:

1. The **client** application asks the **authorization server** for access with a **scope**, such as read-only inventory.
2. The **resource owner**, a user or administrator, approves it, or the client proves its own identity with a client ID and secret.
3. The authorization server issues an **access token** for that scope and lifetime, sometimes with a **refresh token** for renewing it.
4. The client presents the access token to the **resource server**, the API, as a bearer token.

A read-only token that attempts a DELETE gets `403`, not `401`: the token is valid, but its scope does not cover the action.

Cisco's own APIs show the patterns. The Meraki dashboard API takes an API key. Catalyst Center has you send Basic credentials once to its authentication endpoint, `POST /dna/system/api/v1/auth/token`, which returns a JSON body such as `{"Token": "eyJ..."}`. You then present that token in an `X-Auth-Token` header on every later request until it expires.

When curl reports a certificate failure, check the signing CA, the name in the certificate, its expiry date and your computer's clock. Do not fix it with `--insecure`, which turns off the check that you are talking to the real server; in a lab, trust the lab CA instead.

Each failure stops at a different stage, so the first thing you see tells you where to look:

| Symptom | Check | Cause |
|---|---|---|
| curl: connection refused or timed out; no status code | Host, port, routing and firewall | Nothing answered on that address and port; HTTP never started |
| curl: certificate problem; no status code | Certificate issuer, name, expiry, local clock | TLS could not prove the server's identity |
| `401` on every request | Is the `Authorization` header present, spelled right, with the right scheme? Has the token expired? | Authentication failed |
| `401` that started after an hour of working requests | Token lifetime | The bearer token expired; request a new one |
| `200` on GET but `403` on DELETE with the same token | The account's role or the token's scope | Authenticated but not authorized for writes |

**Try it.** (a) A capture of a plain HTTP request shows `Authorization: Basic YWRtaW46Y2lzY28=`. What has the capture given away? (b) What is the practical difference between an API key and a bearer token? (c) Is OAuth 2.0 a header format? What does the client finally send to the API? (d) Requests worked for an hour, and now every one returns `401`. What is the likely cause? (e) A token reads the inventory with `200` and gets `403` on a DELETE. Is the token invalid? (f) curl reports a certificate problem and prints no status code. Name two things to check, and say why `--insecure` is the wrong repair.

:::solution
(a) The username and the password. Base64 is an encoding, and anyone decodes it in one step. Basic is acceptable only inside HTTPS.

(b) An API key is issued once and works until someone revokes it. A bearer token is short-lived, and you fetch a new one when it expires. Whoever holds either one can use it.

(c) No. It is a framework for obtaining tokens. The client presents the access token to the API as a bearer token, in `Authorization: Bearer ...`.

(d) The bearer token expired. Request a new one.

(e) No. The token is valid. It is authenticated and not authorized: its role or scope does not cover writes.

(f) Any two of the signing CA, the name in the certificate, its expiry date and your computer's clock. `--insecure` turns off the check that you are talking to the real server.
:::

## JSON: the data encoding you must read

**JSON** (JavaScript Object Notation) is text built from two structures and four simple values. An **object** is a set of `"key": value` pairs inside braces `{}`: each key is a double-quoted string, a colon separates the key from its value and commas separate the pairs. An **array** is an ordered list of values inside brackets `[]`. A value can be an object, an array, a string, a number, a boolean or `null`, so objects and arrays nest inside each other.

| Type | Example | Distinguish from |
|---|---|---|
| Object | `{"name":"R1"}` | An array of values |
| Array | `["Gi0/0","Gi0/1"]` | A single comma-containing string |
| String | `"24"` | Number `24` |
| Number | `24`, `1.5` | Hex, NaN or quoted digits |
| Boolean | `true`, `false` | `"false"` or `False` |
| Null | `null` | A missing member, empty string or zero |

### Building a document step by step

The fastest way to learn the rules is to build one document for router R1, one rule at a time.

Start with an empty object. Braces open and close it; `{}` on its own is valid JSON.

```text
{}
```

Add one key/value pair. The key is always a string in double quotes, then a colon, then the value. Here the value is a string, so it is quoted too.

```text
{"hostname": "R1"}
```

Add more pairs, separated by commas. A number is written without quotes, a boolean is `true` or `false` in lowercase, and `null` means "deliberately no value". There is no comma after the last pair.

```text
{"hostname": "R1", "uptimeDays": 41, "reachable": true, "serial": null}
```

Add an array: an ordered list in square brackets, items separated by commas. Here it is a list of two numbers, the VLANs R1 carries.

```text
{"hostname": "R1", "uptimeDays": 41, "reachable": true, "serial": null,
 "vlans": [10, 20]}
```

Finally, nest. A value can itself be an object, and an array can hold objects. Spread over several lines with indentation, the document is easier to read; the line breaks and spaces mean nothing to a parser.

```text
{
  "hostname": "R1",
  "uptimeDays": 41,
  "reachable": true,
  "serial": null,
  "vlans": [10, 20],
  "interfaces": [
    {"name": "Gi0/0", "up": true},
    {"name": "Gi0/1", "up": false}
  ]
}
```

That is all of JSON. Four rules catch most mistakes: only double quotes, never single; `true`, `false` and `null` in lowercase; no comma after the last item in an object or array; and no comments of any kind.

**Worked example 1: how many, and which.** A controller returns this inventory. How many devices does it list, and what is the hostname of the second one?

```json
{
  "response": [
    {"id": "r1", "hostname": "R1", "enabled": true, "ports": 3},
    {"id": "r2", "hostname": "R2", "enabled": false, "ports": "3"}
  ],
  "next": null
}
```

Start outside and move inward. The top-level object has `response` and `next`. `response` is an array of two objects, so the inventory lists two devices; `next` is `null`, which in this API means there is no further page to fetch. In **zero-based indexing**, position `0` is the first item and `1` is the second. In the path `response[1].hostname`, select the second object from `response`, then its member named `hostname`: the result is `"R2"`. The first device's `ports` is a number; the second's is a string. The characters look similar, but an API schema may accept only one type.

**Worked example 2: a value at a path.** Real responses nest deeper. Here is one device record with an object and an array of objects inside it. How many interfaces does R1 have, what is the value at `interfaces[1].ipv4`, and which rack is R1 in?

```json
{
  "hostname": "R1",
  "uptimeDays": 41,
  "reachable": true,
  "location": {"site": "branch1", "rack": "A2"},
  "interfaces": [
    {"name": "Gi0/0", "ipv4": "192.0.2.1", "up": true},
    {"name": "Gi0/1", "ipv4": null, "up": false}
  ],
  "tags": []
}
```

Read it piece by piece:

- The outer braces make the whole document one object with six key/value pairs, separated by commas.
- `"hostname": "R1"` is a string. `"uptimeDays": 41` is a number: no quotes. `"reachable": true` is a boolean.
- `location` is a nested object. `location.site` is `"branch1"`.
- `interfaces` is an array of two objects. `interfaces[0].name` is `"Gi0/0"`; `interfaces[1].up` is `false`.
- `interfaces[1].ipv4` is `null`: the key is present and deliberately has no value, which is different from the key being absent.
- `tags` is an empty array, which is valid JSON and means "a list with no items".
- The address `"192.0.2.1"` is a string. JSON has no IP-address type, so addresses, MAC addresses and interface names are always strings.

So R1 has two interfaces (count the objects in the `interfaces` array, not its keys), the value at `interfaces[1].ipv4` is `null`, and `location.rack` is the string `"A2"`. To read any path, take it one step at a time from the left: a name selects a key inside an object, and a number in brackets selects a position inside an array.

Whitespace between tokens does not matter: the same document on one line is identical JSON. Indentation is only for people, unlike YAML.

### Spotting invalid JSON

JSON's rules are strict. Strings and keys use double quotes. Booleans and `null` are lowercase. Commas separate items but never follow the last one. There are no comments. This document breaks every one of those rules:

```text
{
  hostname: "R1",
  'site': "branch1",
  "reachable": True,
  "ports": [1, 2, 3,],
  "note": "core" // uplink
}
```

There are five. `hostname` is an unquoted key. `'site'` uses single quotes. `True` is capitalized; JSON needs `true`. The array ends with a trailing comma after `3`. The `//` comment is not allowed. Other common errors are a missing comma between pairs and an unclosed brace or bracket.

The next document, for switch SW1, has exactly two syntax errors:

```text
{
  "hostname": "SW1",
  "vlans": [10, 20, 30]
  "managed": false,
  "location": {"site": "branch1", "rack": "B4",}
}
```

**Try it.** Find the two syntax errors in the SW1 document and write the corrected lines.

:::solution
First, there is no comma after `"vlans": [10, 20, 30]`, so the parser meets the key `"managed"` where it expects a comma or a closing brace. Second, the nested object ends with `"B4",}`: a trailing comma before the closing brace. Everything else is valid: `false` is lowercase, every key and string uses double quotes, and the numbers are unquoted. The corrected lines are `"vlans": [10, 20, 30],` and `"location": {"site": "branch1", "rack": "B4"}`.
:::

Valid syntax is the first check, not the last. `{"enabled": "false"}` is valid JSON, but `"false"` is a string, and an API whose schema needs a boolean rejects it with `400`. A missing `enabled`, `"enabled": null` and `"enabled": false` can mean three different things to an API. Also avoid repeating the same key in one object, because parsers disagree about which value wins.

## JSON, XML and YAML side by side

JSON, XML and YAML are data representations, not authentication or encryption schemes. Their syntax can help identify the format, but each API or tool defines the supported schema.

| Format | Recognizable structure | Common networking use |
|---|---|---|
| JSON | Braces, brackets, quoted object names | HTTP API data |
| XML | Elements such as `<name>R1</name>` | NETCONF messages |
| YAML | Indented mappings and sequence markers | Ansible playbooks and inventory |

Here is the same device, with a list of two interfaces, in each format. First JSON, as you have been reading it:

```json
{
  "hostname": "R1",
  "enabled": true,
  "interfaces": [
    {"name": "Gi0/0", "ipv4": "192.0.2.1"},
    {"name": "Gi0/1", "ipv4": "198.51.100.1"}
  ]
}
```

XML wraps every value in an opening and a closing tag with the same name. A list is the same element repeated:

```text
<device>
  <hostname>R1</hostname>
  <enabled>true</enabled>
  <interfaces>
    <interface>
      <name>Gi0/0</name>
      <ipv4>192.0.2.1</ipv4>
    </interface>
    <interface>
      <name>Gi0/1</name>
      <ipv4>198.51.100.1</ipv4>
    </interface>
  </interfaces>
</device>
```

YAML drops the braces, brackets and most quotes. Nesting is shown by indentation with spaces, and each list item starts with `- `:

```yaml
hostname: R1
enabled: true
interfaces:
  - name: Gi0/0
    ipv4: 192.0.2.1
  - name: Gi0/1
    ipv4: 198.51.100.1
```

| Feature | JSON | XML | YAML |
|---|---|---|---|
| Structure shown by | Braces and brackets | Opening and closing tags | Indentation |
| A list | Values in `[ ]` | The same element repeated | Lines starting `- ` |
| Strings quoted | Always, with double quotes | No; text sits between tags | Usually optional |
| Comments | Not allowed | `<!-- ... -->` | `#` to end of line |
| Indentation changes meaning | No | No | Yes |

To identify a format in an exam exhibit, look at the first characters: `{` or `[` is JSON, `<` is XML, and `key: value` lines with no braces are YAML.

[Chapter 42](#/chapter/ansible-terraform) writes Ansible playbooks in YAML, so its indentation rules return there.

**Try it.** (a) One exhibit begins `<device>`, a second begins `{`, and a third has lines such as `hostname: R1` with no braces. Name each format. (b) Which of the three allows no comments? In which does indentation change the meaning? (c) How does each format write a list? (d) Write one JSON object with the hostname SW2, `enabled` set to true and a `vlans` list of 10 and 20. (e) In JSON, give the type of `"24"`, `24`, `true`, `"true"` and `null`. (f) A schema says `enabled` must be a boolean, and a script sends `"enabled": "yes"`. Is that valid JSON? What does the API answer?

:::solution
(a) XML. JSON. YAML.

(b) JSON allows no comments. Indentation changes the meaning only in YAML.

(c) JSON puts the values in `[ ]`. XML repeats the same element. YAML starts each item on its own line with `- `.

(d) `{"hostname": "SW2", "enabled": true, "vlans": [10, 20]}`. The key names and the string are in double quotes, and the boolean and the numbers are not.

(e) String, number, boolean, string and null.

(f) It is valid JSON with the wrong type for that field. The API answers `400`.
:::

## Reading the output

The exchanges below are written in HTTP/1.1 text form. HTTP/2 and HTTP/3 encode messages differently on the wire, but the methods, headers and status codes mean the same.

```output Inventory read
GET /api/devices HTTP/1.1                         ← method and target
Host: controller.example
Authorization: Bearer fictional-training-token  ← credential representation, not evidence of OAuth
Accept: application/json                         ← requested response media type

HTTP/1.1 200 OK                                  ← successful response
Content-Type: application/json                   ← representation format

{"response":[{"id":"r1","enabled":true}],"next":null}  ← array inside an object
```

Read in order: target and operation; credential; response status and headers; body structure and types. A `200` here proves the token may read inventory. It says nothing about whether the same token may write.

Now a write. The script creates a device and the controller answers:

```output Create a device
POST /api/devices HTTP/1.1                       ← create, sent to the collection
Host: controller.example
Authorization: Bearer fictional-training-token
Content-Type: application/json                   ← the body below is JSON
Accept: application/json

{"hostname": "R3", "enabled": true}              ← request body

HTTP/1.1 201 Created                             ← class 2xx, resource created
Location: /api/devices/r3                        ← URI of the new resource
Content-Type: application/json

{"id": "r3", "hostname": "R3", "enabled": true}  ← server added the id
```

`Location` gives the address to use for every later GET, PATCH or DELETE of this device. Had the same POST come back `409 Conflict`, R3 would already exist; `400`, the body would be wrong, for example `"enabled": "yes"`; `401`, the token would have expired.

With curl, `-i` prints the **response** headers above the body; it does not print the request you sent. `-v` shows both, including the `Authorization` header, so remove credentials before you share that output.

## Exam focus

- REST is an architectural style with six constraints. HTTP carries the requests, JSON encodes the data and HTTPS (TLS) protects them.
- CRUD: POST creates, GET reads, PUT replaces, PATCH modifies, DELETE removes. GET, PUT and DELETE are idempotent; POST is not, and PATCH is not guaranteed to be.
- 2xx is success, 4xx a client error, 5xx a server error. 201 means created and 204 success with no body; 400 means a malformed request, 401 is about authentication, 403 about authorization, 404 means not found, and 202 means accepted but not finished.
- JSON starts with `{` or `[`, XML with `<`, and YAML is indented `key: value` lines; only YAML gives indentation meaning, and JSON alone allows no comments.
- Authentication types: Basic (Base64, which is not encryption), API key, bearer token and OAuth 2.0.
- JSON: objects are key:value pairs in braces, arrays are lists in brackets, strings use double quotes, and `true`, `false` and `null` are lowercase. Valid syntax can still be the wrong type for the API.
