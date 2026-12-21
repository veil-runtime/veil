#!/usr/bin/env python3
"""Minimal independent client for the v1.2 runtime-service HTTP profile."""

import json
import os
import urllib.error
import urllib.request

base = os.environ.get("VEIL_RUNTIME_URL", "http://127.0.0.1:3333").rstrip("/")
token = os.environ.get("VEIL_RUNTIME_TOKEN")
if not token:
    raise SystemExit("Set VEIL_RUNTIME_TOKEN through the host environment")

plan = {"version": "1.0", "steps": [{"id": "read", "capability": "qualification.http.read", "input": {}}]}
request = urllib.request.Request(
    f"{base}/v1/jobs",
    data=json.dumps({"requestId": "python-example-1", "plan": plan}).encode(),
    headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"}, method="POST")
with urllib.request.urlopen(request) as response:
    job = json.load(response)
print(json.dumps({"status": job.get("status"), "jobId": job.get("id")}))
with urllib.request.urlopen(urllib.request.Request(
        f"{base}/v1/jobs/{job['id']}", headers={"Authorization": f"Bearer {token}"})) as response:
    print(json.dumps({"statusLookup": json.load(response).get("status")}))
try:
    urllib.request.urlopen(urllib.request.Request(
        f"{base}/v1/jobs", headers={"Authorization": "Bearer intentionally-different-caller"}))
except urllib.error.HTTPError as error:
    print(json.dumps({"crossCallerStatus": error.code}))
else:
    raise SystemExit("cross-caller request unexpectedly succeeded")
