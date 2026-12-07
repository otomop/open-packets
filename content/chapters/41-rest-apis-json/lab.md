---
title: "Read a local HTTP API and validate JSON"
environment: mixed
devices: ["One Windows, macOS or Linux computer", "Python 3.9+ and curl", "Two local terminal windows"]
minutes: 60
---

Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.

The required outcome is interpreting requests, statuses, credentials and JSON. The core lab, Steps 1–12, takes about 60 minutes including setup: you start the service, read 200, 401 and 403 answers, get a token with Basic authentication and decode it, create, update and delete a device (201, 409, 400, 204, 404, 405), and save an inventory body and check its syntax and types. The optional extension, Steps 13–18, adds about 20 minutes: you break the JSON two different ways, choose requests from an API contract, compare the local service with real HTTPS and watch what happens when the service is gone. If you stop after Step 12, press Ctrl+C in Terminal A to stop the service. Without Python you can complete either part as a worksheet: each step's expected block gives the status line and body the service returns. Mark each recorded result as observed locally or reasoned from the supplied case.

For the hands-on path you run a small **teaching service** on your own computer. It keeps a device list in memory and answers create, read, update and delete requests, so you can see each status without a public sandbox. Python only starts the service; you do not need to understand its code. The service listens only on your own machine (loopback) and uses plain HTTP, which is acceptable only because its credentials are fictional. Real credentials need HTTPS.

## Topology

```diagram
{"type":"sequence","title":"Loopback-only practice","actors":["Terminal B: curl","127.0.0.1:8765 teaching service"],"steps":[{"from":0,"to":1,"label":"GET /api/devices","note":"fictional Bearer token","accent":true},{"from":1,"to":0,"label":"200 application/json","note":"two fixed device records"}],"caption":"Client and service run on the same computer; no router, external link or public account is involved."}
```

| Setting | Exact lab value |
|---|---|
| Bind address | 127.0.0.1 only |
| TCP port | 8765 |
| Collection path | /api/devices |
| Device path | /api/devices/ followed by the device id, such as /api/devices/r1 |
| Token path | /api/auth/token (POST with Basic credentials) |
| Basic account | netops, password Lab-Pass-41 (fictional) |
| Read credential | Bearer lab-read-token |
| Write credential | Bearer lab-admin-token, issued by the token path |

The service's contract:

- GET works with either token. POST, PUT, PATCH and DELETE need the write token; the read token gets 403.
- POST to the collection creates a device. The body must hold `hostname` (a non-empty string) and may hold `enabled` (a boolean). The service sets the id to the lowercase hostname and answers 201 with a `Location` header. A hostname that already exists gets 409; invalid JSON or a wrong field type gets 400.
- PUT to a device replaces the whole record with the body and needs `hostname`. PATCH changes only the fields you send.
- DELETE removes a device and answers 204 with no body. PUT, PATCH or DELETE on the collection gets 405.
- The `hostname` query on the collection is an exact, case-sensitive match. A query with no match answers 200 with an empty array; an unknown path answers 404.
- The list lives in memory, so restarting the service restores the two original devices.

## Step 1: Choose the worksheet or local execution path

For a worksheet, skip installing software and copying Python: read the service contract, then record predictions and compare them with the supplied responses in Steps 3–18. For local execution, create an empty folder named `ccna-api-lab` in your documents area and open two terminals in it. Use your text editor to save files as plain UTF-8. Do not place unrelated sensitive files in the folder.

A terminal's **current directory** is the folder used for relative filenames such as `inventory.json`. Create the folder with your file manager, then use `cd` followed by its full path in quotes in each terminal. `Get-Location` in PowerShell or `pwd` on macOS/Linux shows the current directory; both terminals must show your lab folder. The editor must save the supplied files into that same folder, with their exact extensions.

On Windows PowerShell:

```powershell
python --version
curl.exe --version
```

On macOS/Linux:

```bash
python3 --version
curl --version
```

The remaining commands show Windows names; substitute `python3` and `curl` on macOS/Linux. If Windows uses the Python launcher, substitute `py -3` for `python`. If tools are absent, install Python from python.org and curl using its official platform instructions or your OS package manager, then reopen the terminal. No Python packages are needed.

:::expected
Python is version 3.9 or later and curl identifies itself. Windows PowerShell 5.1 may alias plain curl to another command, which is why `curl.exe` is explicit. If installation is unavailable, interpret the expected exchanges on paper and record that execution was not performed.
:::

## Step 2: Create the teaching service

Save this complete code as `api_lab.py`. You need not memorize its implementation; the exercise is reading requests and responses.

```python
import base64
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit, parse_qs

DEVICES = {
    "r1": {"id": "r1", "hostname": "R1", "enabled": True, "ports": 3},
    "r2": {"id": "r2", "hostname": "R2", "enabled": False, "ports": "3"},
}
TOKENS = {"lab-read-token": "read", "lab-admin-token": "admin"}
ACCOUNTS = {"netops": "Lab-Pass-41"}
COLLECTION = "/api/devices"


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body=None, headers=None):
        data = b"" if body is None else json.dumps(body, allow_nan=False).encode("utf-8")
        self.send_response(status)
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        if body is not None:
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def start(self):
        length = int(self.headers.get("Content-Length") or 0)
        self.raw = self.rfile.read(length) if length else b""
        parts = urlsplit(self.path)
        self.route = parts.path.rstrip("/") or "/"
        self.query = parse_qs(parts.query)
        rest = self.route[len(COLLECTION) + 1:] if self.route.startswith(COLLECTION + "/") else ""
        self.item = rest if rest and "/" not in rest else None

    def allowed(self, write):
        scheme, _, token = self.headers.get("Authorization", "").partition(" ")
        role = TOKENS.get(token) if scheme.lower() == "bearer" else None
        if role is None:
            self.reply(401, {"error": "valid lab token required"},
                       {"WWW-Authenticate": 'Bearer realm="ccna-lab"'})
            return False
        if write and role != "admin":
            self.reply(403, {"error": "write role required"})
            return False
        return True

    def body(self, full):
        try:
            data = json.loads(self.raw.decode("utf-8"))
        except ValueError:
            self.reply(400, {"error": "body is not valid JSON"})
            return None
        if not isinstance(data, dict):
            self.reply(400, {"error": "body must be a JSON object"})
            return None
        extra = sorted(set(data) - {"hostname", "enabled"})
        if extra:
            self.reply(400, {"error": "unknown field: " + ", ".join(extra)})
            return None
        if (full or "hostname" in data) and not (isinstance(data.get("hostname"), str) and data["hostname"]):
            self.reply(400, {"error": "hostname must be a non-empty string"})
            return None
        if "enabled" in data and not isinstance(data["enabled"], bool):
            self.reply(400, {"error": "enabled must be true or false"})
            return None
        return data

    def issue_token(self):
        scheme, _, value = self.headers.get("Authorization", "").partition(" ")
        name = password = ""
        if scheme.lower() == "basic":
            try:
                name, _, password = base64.b64decode(value, validate=True).decode("utf-8").partition(":")
            except ValueError:
                pass
        if not name or ACCOUNTS.get(name) != password:
            self.reply(401, {"error": "valid username and password required"},
                       {"WWW-Authenticate": 'Basic realm="ccna-lab"'})
            return
        self.reply(200, {"Token": "lab-admin-token"})

    def do_GET(self):
        self.start()
        if not self.allowed(write=False):
            return
        if self.route == COLLECTION:
            name = self.query.get("hostname", [None])[0]
            found = [d for d in DEVICES.values() if name is None or d["hostname"] == name]
            self.reply(200, {"response": found, "next": None})
        elif self.item in DEVICES:
            self.reply(200, DEVICES[self.item])
        else:
            self.reply(404, {"error": "resource not found"})

    def do_POST(self):
        self.start()
        if self.route == "/api/auth/token":
            self.issue_token()
            return
        if not self.allowed(write=True):
            return
        if self.item is not None:
            self.reply(405, {"error": "POST is allowed only on the collection"},
                       {"Allow": "GET, PUT, PATCH, DELETE"})
            return
        if self.route != COLLECTION:
            self.reply(404, {"error": "resource not found"})
            return
        data = self.body(full=True)
        if data is None:
            return
        new_id = data["hostname"].lower()
        if new_id in DEVICES:
            self.reply(409, {"error": "device already exists"})
            return
        DEVICES[new_id] = {"id": new_id, **data}
        self.reply(201, DEVICES[new_id], {"Location": COLLECTION + "/" + new_id})

    def change(self, full):
        self.start()
        if not self.allowed(write=True):
            return
        if self.route == COLLECTION:
            self.reply(405, {"error": "use a device path such as /api/devices/r1"},
                       {"Allow": "GET, POST"})
            return
        if self.item not in DEVICES:
            self.reply(404, {"error": "resource not found"})
            return
        data = self.body(full)
        if data is None:
            return
        if full:
            DEVICES[self.item] = {"id": self.item, **data}
        else:
            DEVICES[self.item].update(data)
        self.reply(200, DEVICES[self.item])

    def do_PUT(self):
        self.change(full=True)

    def do_PATCH(self):
        self.change(full=False)

    def do_DELETE(self):
        self.start()
        if not self.allowed(write=True):
            return
        if self.route == COLLECTION:
            self.reply(405, {"error": "use a device path such as /api/devices/r1"},
                       {"Allow": "GET, POST"})
            return
        if self.item not in DEVICES:
            self.reply(404, {"error": "resource not found"})
            return
        del DEVICES[self.item]
        self.reply(204)

    def log_message(self, message, *args):
        print(message % args)


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 8765), Handler)
    print("Teaching service: http://127.0.0.1:8765 (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
```

In Terminal A:

```powershell
python api_lab.py
```

:::expected
The service announces 127.0.0.1:8765 and stays running. If that port is already in use, stop only an earlier copy of this lab that you recognize, or choose a different unused port in the script and every later URL. Do not bind to 0.0.0.0 or publish this teaching service.
:::

## Step 3: Read inventory with the supplied credential

`curl` is the HTTP client for this exercise. With no data or method override, these requests use GET. `-i` includes response headers in the display; each `-H` supplies one request header. Quoting keeps a header containing spaces together as one argument. The URL names the local service started in Terminal A.

Before running, identify the method, path, credential header and requested response format. Predict the outer JSON type and distinguish a successful inventory read from permission to change a device.

In Terminal B:

```powershell
curl.exe -i -H "Authorization: Bearer lab-read-token" -H "Accept: application/json" http://127.0.0.1:8765/api/devices
```

:::expected
The response has status 200 and `Content-Type: application/json`. The body contains two records in `response` and `next: null`:

```output
HTTP/1.0 200 OK
Server: BaseHTTP/0.6 Python/3.12.3
Date: Mon, 07 Dec 2026 10:00:00 GMT
Content-Type: application/json
Content-Length: 153

{"response": [{"id": "r1", "hostname": "R1", "enabled": true, "ports": 3}, {"id": "r2", "hostname": "R2", "enabled": false, "ports": "3"}], "next": null}
```

Python's `http.server` answers with an HTTP/1.0 status line by default; the version does not change the meaning of the status or the JSON. The `Server` and `Date` values depend on your computer. `-i` prints response headers, not the outgoing request.
:::

## Step 4: Observe missing authentication

Predict whether removing only the credential changes the resource path or the access decision. Omit the credential:

```powershell
curl.exe -i http://127.0.0.1:8765/api/devices
```

Record the status, challenge header and body. Then repeat the Step 3 request unchanged.

:::expected
The first request gets 401, a Bearer challenge and the error, with no inventory:

```output
HTTP/1.0 401 Unauthorized
WWW-Authenticate: Bearer realm="ccna-lab"
Content-Type: application/json

{"error": "valid lab token required"}
```

The server answered, so the network path is fine; only the credential is missing. The repeated Step 3 request gets 200 again: you changed the credential, not the path or the data.
:::

## Step 5: Get a write token with Basic authentication

The write token comes from the token path, which accepts Basic credentials, as Catalyst Center's authentication endpoint does. `-u netops` tells curl the username; curl then prompts for the password, which keeps it out of your command history. Type `Lab-Pass-41` at the prompt:

```powershell
curl.exe -i -X POST -u netops http://127.0.0.1:8765/api/auth/token
```

Now see what curl actually sent. `-v` prints the request lines, marked `>`. Supplying the fictional password on the command line is acceptable only in this lab:

```powershell
curl.exe -v -X POST -u netops:Lab-Pass-41 http://127.0.0.1:8765/api/auth/token
```

Copy the value after `Authorization: Basic` and decode it with Python, pasting your value between the single quotes:

```powershell
python -c "import base64; print(base64.b64decode('PASTE-VALUE-HERE').decode())"
```

Finally repeat the first request and type a wrong password at the prompt.

:::expected
The correct password gets `HTTP/1.0 200 OK` with the body `{"Token": "lab-admin-token"}`. The `-v` output contains this request header:

```output
> Authorization: Basic bmV0b3BzOkxhYi1QYXNzLTQx
```

Python prints `netops:Lab-Pass-41`. Base64 is an encoding, not encryption: anyone who captures the header recovers the password in one step, which is why Basic authentication belongs only inside HTTPS. The wrong password gets 401 with `WWW-Authenticate: Basic realm="ccna-lab"`. From here on you present the issued token as a bearer credential.
:::

## Step 6: Observe insufficient permission

In your lab folder, save a file named `r3.json` containing exactly this line:

```json
{"hostname": "R3", "enabled": true}
```

`--data-binary "@r3.json"` sends the file as the request body and makes the method POST. A file avoids the way PowerShell mangles double quotes inside command-line arguments. Predict how a valid read token differs from no token at all, then try to create the device with the read token:

```powershell
curl.exe -i -H "Authorization: Bearer lab-read-token" -H "Content-Type: application/json" --data-binary "@r3.json" http://127.0.0.1:8765/api/devices
```

:::expected
`HTTP/1.0 403 Forbidden` with `{"error": "write role required"}`. The service recognized the read token, so authentication passed, then refused the write: authenticated, but not authorized. A new login would not help; the account needs a different role or scope.
:::

## Step 7: Create a device with POST

Predict the status and headers, then send the same request with the write token:

```powershell
curl.exe -i -H "Authorization: Bearer lab-admin-token" -H "Content-Type: application/json" --data-binary "@r3.json" http://127.0.0.1:8765/api/devices
```

Send exactly the same request a second time. Then save `bad.json` containing `{"hostname": "R4",}` and send it the same way with `"@bad.json"`.

:::expected
The first request creates the device:

```output
HTTP/1.0 201 Created
Location: /api/devices/r3
Content-Type: application/json

{"id": "r3", "hostname": "R3", "enabled": true}
```

The server chose the id and gave its URI in `Location`. The second, identical POST gets `409 Conflict` with `{"error": "device already exists"}`: POST is not idempotent, and here the service refuses a duplicate instead of creating a second device. The trailing comma in `bad.json` makes the body invalid JSON, so it gets `400 Bad Request` with `{"error": "body is not valid JSON"}`. Both are 4xx: sending the same request again gets the same answer until you change it.
:::

## Step 8: Distinguish an empty collection from a missing path

Predict each status and array length, then run separately:

```powershell
curl.exe -i -H "Authorization: Bearer lab-read-token" "http://127.0.0.1:8765/api/devices?hostname=R9"
curl.exe -i -H "Authorization: Bearer lab-read-token" http://127.0.0.1:8765/api/missing
curl.exe -i -H "Authorization: Bearer lab-read-token" http://127.0.0.1:8765/api/devices/r3
```

:::expected
The filter matches no devices and returns 200 with `{"response": [], "next": null}`. The unknown path returns 404 with `{"error": "resource not found"}`. An empty result and a missing path are different answers: the first is a successful search that found nothing. The device URI from `Location` returns 200 with R3's record.
:::

## Step 9: Compare PATCH and PUT

Save `patch.json` containing `{"enabled": false}` and `put.json` containing `{"hostname": "R3-BR1"}`. Predict the full record after each request, then run them in order:

```powershell
curl.exe -i -X PATCH -H "Authorization: Bearer lab-admin-token" -H "Content-Type: application/json" --data-binary "@patch.json" http://127.0.0.1:8765/api/devices/r3
curl.exe -i -X PUT -H "Authorization: Bearer lab-admin-token" -H "Content-Type: application/json" --data-binary "@put.json" http://127.0.0.1:8765/api/devices/r3
curl.exe -i -H "Authorization: Bearer lab-read-token" http://127.0.0.1:8765/api/devices/r3
```

:::expected
PATCH answers 200 with `{"id": "r3", "hostname": "R3", "enabled": false}`: only the field you sent changed. PUT answers 200 with `{"id": "r3", "hostname": "R3-BR1"}`, and the GET confirms it. `enabled` is gone, because PUT replaces the whole resource with the body. Use PATCH when you mean "change this one field".
:::

## Step 10: Delete a device twice

Predict the status of each request, then run them in order:

```powershell
curl.exe -i -X DELETE -H "Authorization: Bearer lab-admin-token" http://127.0.0.1:8765/api/devices/r3
curl.exe -i -X DELETE -H "Authorization: Bearer lab-admin-token" http://127.0.0.1:8765/api/devices/r3
curl.exe -i -X DELETE -H "Authorization: Bearer lab-admin-token" http://127.0.0.1:8765/api/devices
```

:::expected
The first DELETE answers `HTTP/1.0 204 No Content` with no body to parse. The second answers 404: the code differs, but the device is gone either way, which is why DELETE is idempotent. DELETE on the collection answers `405 Method Not Allowed` with `Allow: GET, POST`: the method is valid HTTP, but this resource does not support it. The collection holds r1 and r2 again.
:::

## Step 11: Save and inspect the body without headers

```powershell
curl.exe --silent --show-error -H "Authorization: Bearer lab-read-token" --output inventory.json http://127.0.0.1:8765/api/devices
python -m json.tool inventory.json
```

Open `inventory.json` in the editor. Identify its outer type, array length, `response[1].hostname` and the type of each `ports` value. The next section supplies a parser check with explicit limits.

:::solution Check the saved-body interpretation
Object; two records; R2; first ports is a number and second ports is a string. There are no HTTP headers in the saved file because `-i` was omitted. A saved error body can also be valid JSON, so inspect the response status when diagnosing an actual API failure.
:::

## Step 12: Validate syntax and schema separately

Save `validate_lab.py` with this code:

```python
import json
from pathlib import Path

def reject_constant(value):
    raise ValueError("Not a JSON number: " + value)

data = json.loads(
    Path("inventory.json").read_text(encoding="utf-8"),
    parse_constant=reject_constant,
)
assert isinstance(data, dict), "Expected an object"
assert isinstance(data.get("response"), list), "Expected response array"
for device in data["response"]:
    assert isinstance(device, dict), "Expected a device object"
    assert isinstance(device.get("hostname"), str), "Expected hostname string"
    assert type(device.get("enabled")) is bool, "Expected enabled boolean"
print("Lab syntax and selected schema checks passed")
```

Run `python validate_lab.py`. The script checks the listed fields and their types. Python's parser also accepts `NaN` and `Infinity`, which are not valid JSON numbers, so `reject_constant` makes it refuse them. It is a small check for this lab, not a general schema validator.

:::expected
The supplied body passes. JSON syntax and the selected field types are checked separately; the intentionally different ports types are not rejected because this small schema does not constrain them.
:::

## Step 13: Extension: Observe a syntax fault before repairing it

In the saved local `inventory.json` only, replace the first lowercase `true` with `True`. Do not modify the service. Predict the failure stage and run `python validate_lab.py`. Record the error before making another edit. A worksheet learner should identify which token violates JSON syntax.

:::solution Check the predicted stage
`True` is not a JSON literal, so decoding fails before the selected field-type assertions. No successful schema decision can be inferred from a parse failure.
:::

## Step 14: Extension: Restore the syntax baseline

Fetch a fresh body with the Step 11 curl request and run `python validate_lab.py` again. Confirm the first device's `enabled` value is the boolean `true`.

:::expected
The selected checks pass again. This reread from the unchanged service restores the original document rather than leaving another accidental edit in the fault copy.
:::

## Step 15: Extension: Observe a different, valid-JSON fault

Change the first `true` to `"true"` in the local copy. Predict whether a general JSON decoder and this lab's schema check will agree. Run the validator and preserve its result before repairing.

:::solution Check the two decisions
The quoted value is a valid JSON string. Decoding succeeds, then the selected boolean-field check fails. Indenting or pretty-printing the document would not change that type.
:::

## Step 16: Extension: Restore and select the operation from its contract

Fetch the unmodified body again and rerun the validator. Then complete this paper worksheet for a different API, whose collection is `/devices` and whose jobs are at `/tasks`. Write the method and path for each row.

| Required operation | Your request |
|---|---|
| Create a device; the service chooses its ID | |
| Replace r7 with a complete representation | |
| Change only r7's description | |
| Remove r7 | |
| Read the status of job 9 | |

Then answer:

1. A create request times out with no response. What do you do before sending it again?
2. A later change returns 202 with a task URL. What has it established, and what has it not?
3. Name the format of each snippet: `<hostname>R7</hostname>`; `hostname: R7`; `{"hostname": "R7"}`.

:::solution Check the operations and their verification
`POST /devices`; `PUT /devices/r7`; `PATCH /devices/r7` with the documented patch body; `DELETE /devices/r7`; `GET /tasks/9`.

1. The create may have succeeded with only the reply lost, so check with a GET on `/devices` whether the new device already exists before you send the POST again. A repeated POST can create a duplicate.
2. 202 means the request was accepted for processing. Follow the task to a final state, then verify the device itself; the job is not complete, and the device is not proven changed.
3. XML, YAML and JSON.
:::

## Step 17: Extension: Compare the local service with real HTTPS

Before handling real credentials, identify which protections the loopback exercise did not demonstrate. Explain whether an HTTP 401, a certificate validation failure and connection refusal establish the same stage.

:::solution Check the boundary
This service demonstrated a fictional Basic login, bearer tokens and a role check over local HTTP. It did not implement TLS, an OAuth flow, token expiry or a production server. Real access needs the platform's supported authenticated HTTPS setup and credential/authorization policy.

A certificate error concerns TLS identity and trust, before any API response exists; a 401 is an HTTP response about credentials; a refusal means nothing is listening at that address and port. Disabling certificate validation does not repair an expired API token.
:::

## Step 18: Extension: Stop the service and submit the evidence

Hands-on learners press Ctrl+C in Terminal A, then repeat Step 3's inventory request in Terminal B. Worksheet learners state how that result differs from removing the request credential while the service was running.

:::expected
With no remaining lab process listening on that endpoint, the connection fails rather than returning a 401/403/404 document. Preserve that distinction in the record. Stop only the teaching process you started; do not terminate an unrelated listener.
:::

### Evidence to keep

Keep a request/response table containing method, path/query, credential role, status, body type and what the result actually establishes. Include each status you saw (200, 201, 204, 400, 401, 403, 404, 405, 409), your predictions, the decoded Basic header, and separate recovery evidence for both authentication and JSON faults. Identify the selected array entries, the syntax-versus-schema distinction, and one limit of the local service. State whether you executed the service or completed the supplied worksheet. Do not include real credentials in the record.

## Troubleshooting

- Connection refused: inspect the server terminal, bind address and port; there is no HTTP status until an HTTP server answers.
- 401 in this service: compare the Bearer scheme and exact fictional token. On the token path, check the username and password.
- 400 on a body you believe is correct: send it from a file with `--data-binary "@file.json"`. Typed inline, PowerShell removes the double quotes inside the JSON.
- 409 when creating R3: it already exists. Delete it, or restart the service to restore the original two devices.
- Parser sees leading HTTP text: do not save `-i` response headers into a JSON-body file.
- Valid JSON fails schema: inspect types and required fields; formatting cannot fix an incorrect value.
- Certificate failure on a real API: inspect trust/name/time independently of API authorization.

## Challenge

Use this new, supplied API contract; do not send writes to the local teaching service. An inventory read uses `GET /devices?site=west`. Its response is:

```json
{"devices":[{"id":"r7","ports":[{"name":"Gi0/0","enabled":true},{"name":"Gi0/1","enabled":false}]}],"next":null}
```

1. Separate the resource path from the query and give the zero-based path to Gi0/1's enabled value, including its type.
2. The API permits a partial update with `PATCH /devices/r7/ports/Gi0%2F1` and requires a boolean `enabled`. A colleague supplies `{"enabled":"true"}`. Explain both its syntax and its schema result; write the corrected body.
3. A submitted update returns 202 with task `/tasks/21`. The task later reports `{"state":"failed","reason":"device unreachable"}`. State what to record and which outcome remains unproved.
4. Separately, a documented DELETE returns 204. State what the client should do with its absent body.

:::solution Check the independent exchange
The path is `/devices`; `site=west` is the query. `devices[0].ports[1].enabled` selects boolean `false`. The supplied update is valid JSON but its value is a string; the required body is `{"enabled":true}`.

Record the accepted submission and its later explicit failure separately. No device update is established; investigate the reported reachability problem and follow the authorized retry/task-verification process before claiming the intended port state. A 204 is successful without a response body, so the client should not unconditionally parse JSON.
:::
