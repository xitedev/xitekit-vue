# MCP consent and access pages

An application that exposes its own MCP server (spec D241–D243) sends two preset forms; the renderer draws both, there is nothing to register. The server side (the OAuth endpoints, token storage, the handlers that build these pages) is the backend's: xitekit-rs ships it.

## Consent page (`auth.consent`)

The authorization endpoint stores the OAuth request, redirects to its own consent URL and serves a `kind: "form"` page with `preset: "auth.consent"`, an endpoint under `/_xk/auth/` and the `consent` state. The page renders in the auth layout and shows:

- the agent's name, its host and a "Verified app" or "Unverified app" badge (an agent whose answer goes to a loopback address is always unverified);
- the account it will act as, and the host the answer goes to, in large type;
- a warning when the agent runs on this computer (loopback), and always the line "Continue only if you started connecting this app yourself just now";
- a radio of the three levels (`read`, `write`, `full`); a level above the actor's cap is shown disabled; the lifetime of the chosen level;
- the re-authentication field (`code` or the current password) only while the chosen level needs it;
- Deny and Allow.

Allow and Deny post `{values, request, decision, level}` as plain JSON with `X-Xitekit: 1` to the form's endpoint; the password or code travels only with an approval that needs it. The answer `{redirect}` is checked again by the renderer before it goes anywhere: an `https` URL on the default port, or `http` on `127.0.0.1`, `localhost` or `[::1]`, without userinfo or fragment, and on exactly the host the page showed. It is opened with `window.location.replace`, never an Inertia visit, so the code is not kept in history and Back does not return to the spent request. Any other answer shows an error and goes nowhere. A `409` (the request expired or was already used) shows "This request has expired" and reloads; a `422` shows under the field or the level; a `429` counts down.

A state the renderer cannot trust (an unknown key such as an OAuth parameter, a Unicode or malformed host, a request id that is too short, a `requested` level that is not allowed, a re-authenticating level without the field) shows an error and no buttons.

## MCP access in the profile (`profile.mcp`)

A `kind: "form"` page with `preset: "profile.mcp"`, an endpoint under `/_xk/profile/` and the `mcp` state. It shows:

- "How to connect": the server address (`mcpUrl`) with a copy button;
- personal tokens: name, level badge, the visible prefix (`xkmcp_pat_` and at most 4 more characters), created, last used and expiry dates, and one button per offered action (Change access, Revoke); Create token while the server offers it and the actor is under the limit;
- connected apps (OAuth grants): name, host, verified mark, level and dates, with the same actions.

Create and Change access open a dialog (name, level with its description, lifetime within `limits.maxDays` for a new token). The re-authentication field shows inside the dialog for a create or a raise; lowering a level needs none. Revoke asks first. The calls are the spec's: `POST {endpoint}/tokens`, `{endpoint}/tokens/{id}/level`, `{endpoint}/connections/{id}/level`, `{endpoint}/tokens/{id}/revoke`, `{endpoint}/connections/{id}/revoke`.

A new token's secret, and the new secret after a raise, show once in a dialog that only its Close button closes, with "Copy this token now" (or the rotated notice), a copy button and the value marked private for session-replay tools. The secret lives only in the component's memory: never in a toast, history state, the URL or storage. The page reloads after the dialog closes. An answer that does not belong to the call (a secret with a lower level, a token with another id or prefix) is not shown; the page reloads. `403`, `404` and `409` mean the page is stale: it reloads.

At `maxLevel: "none"` only Revoke is offered. A state that carries a secret, a long prefix, an unknown action, a duplicate id or a non-`https` address shows an error and no actions.

## Profile blocks on your own page

An application with its own profile page embeds one block instead of the xitekit profile page. The server sends the form as it would for a xitekit page (for example `McpServer::profile_form` in xitekit-rs) and keeps its action routes; the block posts to them, so re-authentication, the level cap, impersonation refusals and the show-once secret stay on the server.

```vue
<script setup lang="ts">
import { XitekitMcpSettings, XitekitSessionSettings, XitekitTwoFactorSettings, type Form } from '@xitedev/xitekit'

defineProps<{ mcp: Form; sessions: Form; twoFactor: Form }>()
</script>

<template>
  <MyProfileHeader />
  <XitekitTwoFactorSettings :form="twoFactor" />
  <XitekitSessionSettings :form="sessions" />
  <XitekitMcpSettings :form="mcp" />
</template>
```

`XitekitSessionSettings` shows the [active sign-ins](active-sessions.md). `XitekitSocialSettings` does the same for `profile.social`. A block given a form of another preset, or a non-page form, shows an error and nothing that submits (development builds also warn).

The page must be an Inertia page of an app with the xitekit plugin installed (`createXitekit`, Nuxt UI and the xitekit CSS), as for any xitekit page: after an action the blocks reload the current URL with an Inertia visit, and a social sign-in leaves through a full navigation. Outside `XitekitPage` the block shows its own card title and the page supplies its own heading, breadcrumbs and back link. `FormRenderer` renders any form, these presets included, but without the preset check: use it only when the preset is not known in advance.
