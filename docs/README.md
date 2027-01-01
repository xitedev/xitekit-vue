# xitekit-vue docs

## Using the renderer

- [Installation and setup](guide/installation.md): stack, install, peers, git builds, Vite and CSS setup, registering your own page kinds
- [What the renderer renders](guide/rendering.md): the Inertia props, page kinds and layouts, every built-in feature, and what is not built yet
- [Auth pages and colour mode](guide/auth-pages.md): the split sign-in layout, its brand panel, your own auth layout
- [Active sign-ins](guide/active-sessions.md): where the user is signed in, and signing out there
- [MCP consent and access pages](guide/mcp-pages.md): the agent consent page and MCP tokens in the profile
- [App chrome](guide/app-chrome.md): user menu, page tabs, confirmations, time zone, version, document head, accessibility helpers, command palette
- [Icons](guide/icons.md): the bundled Lucide subset, default icons, server icons offline
- [Realtime](guide/realtime.md): pushing run progress and notifications instead of polling
- [Theme](theme.md): gradient primary, theme tokens, refused values, contrast, motion

## Reference

- [Security model](security.md): what the renderer guarantees and what the server must do
- [Inertia protocol](inertia-compat.md): what the renderer expects from an Inertia backend, decision by decision
- [Compatibility](compatibility.md): package, spec and peer versions
- [Accessibility](a11y.md): checks, keyboard matrix, right to left

## npm alias

The unscoped package [`xitekit`](https://www.npmjs.com/package/xitekit) is an alias that re-exports [`@xitedev/xitekit`](https://www.npmjs.com/package/@xitedev/xitekit). Install `@xitedev/xitekit`. The alias lives in [`../stub/`](../stub/) and is published from `release.yml` (`publish-stub`) when `stub/package.json` version is bumped and is not already on npm.

## Maintaining

- [`../CONTRIBUTING.md`](../CONTRIBUTING.md): setup, checks, scripts, the playground, spec sync
- [Release](release.md): publishing and the release checklist
- [CI](ci.md): jobs, the self-hosted runner and its threat model
- [Backlog](backlog.md): planned work as self-sufficient briefs
- [`../playground/vue-mock/README.md`](../playground/vue-mock/README.md): the mock Inertia host

Coding agents: [`../AGENTS.md`](../AGENTS.md) and [`agents/`](agents/).
