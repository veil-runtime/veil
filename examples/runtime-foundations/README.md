# Runtime Foundations protocol example

Credential-free Python client example for the Enterprise Runtime Foundations
HTTP profile. Supply the URL and bearer token through the environment:

```sh
VEIL_RUNTIME_URL=http://127.0.0.1:3333 VEIL_RUNTIME_TOKEN=alice \
  python3 examples/runtime-foundations/python-http-client.py
```

The host remains responsible for authentication, ownership, policy and Core
admission.
