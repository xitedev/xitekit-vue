# Compatibility

Each release of `@xitedev/xitekit` renders one version of the xitekit contract: the spec version in `spec.lock` at the release commit. The backend must speak a spec version this renderer accepts (within 1.x a newer minor only adds keys; see the spec's `docs/versioning.md`).

| `@xitedev/xitekit` | xitekit-spec | Vue | Inertia | Nuxt UI |
| --- | --- | --- | --- | --- |
| 1.4.0 | 1.5.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.3.0 | 1.4.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.2.2 | 1.1.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.1.0 | 1.1.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.0.1 | 1.0.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.0.0 | 1.0.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |

1.2.0 and 1.2.1 were tagged but never published (`CHANGELOG.md`, 1.2.2).

Backends: xitekit-rs lists each of its releases with the spec version it conforms to (its README, "Conformance"); a backend on spec 1.N works with a renderer on spec 1.N or later within 1.x. xitekit-php is deferred.

A release adds its row here (`docs/release.md`). The peer ranges and how they are tested: [`guide/installation.md`](guide/installation.md), "Peers".
