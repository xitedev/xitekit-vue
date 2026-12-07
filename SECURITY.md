# Security policy

## Supported versions

xitekit-vue is pre-1.0 and not published. Only the `main` branch is supported: fixes land there and are not backported. After 1.0, the latest 1.x release is supported.

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: on this repository, open **Security → Report a vulnerability** (GitHub private vulnerability reporting). Do not open a public issue, pull request or discussion for a vulnerability, and do not include real user data in a report.

Please include:

- what is affected (component, function, payload shape) and the commit you tested;
- the steps or a minimal payload that reproduces it, with synthetic data;
- what an attacker gains.

We aim to acknowledge a report within 5 working days and to give an assessment and a plan within 15 working days. We tell you when a fix lands and credit you in the advisory unless you ask us not to.

## Scope

The renderer is one layer of defence; authorization stays on the server (see "Security model" in [README.md](README.md)). We treat these as vulnerabilities in this package:

- the renderer showing, keeping or sending data it should not: a masked, revealed or secret value leaking into the DOM, the URL, history, storage, logs or another request;
- script execution from server-provided text, attributes, links or icons (XSS), including through `attrs`, inline markup or URLs;
- an open redirect or a request to another origin built from a payload;
- a check the spec requires of a renderer that fails open (for example a refused shape that still renders or sends);
- a leaked secret in the repository or its history.

Not in scope:

- a backend that skips its own authorization or scope checks (report that to the backend);
- behaviour the spec allows, or that needs a malicious host application or a compromised browser;
- denial of service by a server sending very large payloads to its own renderer;
- missing hardening headers of the playground, which is a local development tool.

The contract and backend rules live in [xitekit-spec](https://github.com/xitedev/xitekit-spec) (`docs/security.md`) and [xitekit-rs](https://github.com/xitedev/xitekit-rs); report issues there through the same channel.
