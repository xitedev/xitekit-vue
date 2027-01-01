# Active sign-ins

A `kind: "form"` page with `preset: "profile.sessions"`, an endpoint under `/_xk/profile/` and the `sessions` state (spec D254). The renderer draws it; there is nothing to register. The registry of sign-ins, the page and the two calls are the backend's: xitekit-rs ships them.

The page shows:

- one row per sign-in, the current one first with the "This browser" mark and no button: an icon for the device, browser and system ("Chrome on macOS"; one of them alone when the server knows only that one, "Unknown browser" when neither), the address and the place, when it was last active and when it signed in. Times are relative ("2 hours ago"); the exact one shows on hover and focus. A remembered browser (spec D255) also says "Remembered until …": it comes back signed in until that day, and "Sign out" ends that too. All of it is plain text, never a link;
- "Not shown: N" when the server left some out;
- "API tokens and connected apps are not signed out", with a link to the page that manages them when the server names one (`accessHref`);
- "Sign out" on every other row and "Sign out everywhere else" below.

Both actions open one dialog that names what will end and holds the re-authentication field: the code (`reauth: "code"`) or the current password (`"password"`). An actor with neither (`"signin"`) has no field; when their sign-in is older than 5 minutes the server's "Sign in again" message shows in the dialog. The calls are `POST {endpoint}/{id}/end` and `POST {endpoint}/end-others` with `{values}`, plain JSON with `X-Xitekit: 1`. The value is cleared after every attempt and when the dialog closes, and it is never kept. An empty field is not sent, so it does not count as a failed try.

| Answer | The page |
|---|---|
| `{status: "ended"}` | says so and reloads |
| `403`, `404` | out of date (ended already, or the session is impersonated): says so and reloads |
| `422` | the message under the field, or in the dialog when no field carries its key |
| `429` | the message; both actions wait until `Retry-After` has passed |
| `401`, `419` | the session is over: handed to `onSessionExpired` |
| anything else | an error; any other `2xx` also reloads, and nothing is said to have ended |

A state the renderer cannot trust shows an error and no buttons: an unknown key (a session id or a user agent string included), not exactly one current row in the first place, a repeated or too long id, an address that is not one, control or bidi characters, or a re-authentication field other than the one `reauth` names.

On your own profile page use the exported block `XitekitSessionSettings` with the server's form, as described in [Profile blocks on your own page](mcp-pages.md#profile-blocks-on-your-own-page).
