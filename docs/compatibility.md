# Compatibility

Each release of `@xitedev/xitekit` renders one version of the xitekit contract: the spec version in `spec.lock` at the release commit. The backend must speak a spec version this renderer accepts (within 1.x a newer minor only adds keys; see the spec's `docs/versioning.md`).

| `@xitedev/xitekit` | xitekit-spec | Vue | Inertia | Nuxt UI |
| --- | --- | --- | --- | --- |
| 1.10.0 | 1.13.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.9.0 | 1.12.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.8.0 | 1.10.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.7.1 | 1.9.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.7.0 | 1.9.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.6.0 | 1.7.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.5.0 | 1.6.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.4.0 | 1.5.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.3.0 | 1.4.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.2.2 | 1.1.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.1.0 | 1.1.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.0.1 | 1.0.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |
| 1.0.0 | 1.0.0 | `^3.5.47` | `^3.11.0` | `^4.13.1` (reka-ui `^2.11.0`) |

1.2.0 and 1.2.1 were tagged but never published (`CHANGELOG.md`, 1.2.2).

A release adds its row here (`docs/release.md`). The peer ranges and how they are tested: [`guide/installation.md`](guide/installation.md), "Peers".

No GitHub Release exists for the tag `v1.2.0`: the release runs of `v1.2.0` and `v1.2.1` failed, and npm got 1.2.2 (its release is on GitHub). The tag stays; a GitHub Release for it is an owner step.

Backends: xitekit-rs lists each of its releases with the spec version it conforms to (its `docs/compatibility.md`); a backend on spec 1.N works with a renderer on spec 1.N or later within 1.x. xitekit-php lists its releases with their spec versions in its README, "Conformance".

## Packages by spec version

As of 2027-01-01. Sources: this table, xitekit-rs `docs/compatibility.md`, xitekit-php `spec.lock`.

| xitekit-spec | xitekit-rs | `@xitedev/xitekit` | xitekit-php |
| --- | --- | --- | --- |
| 1.0.0 | 1.0.0, 1.1.0 | 1.0.0, 1.0.1 | — |
| 1.1.0 | 1.2.0 | 1.1.0, 1.2.2 | — |
| 1.2.0 | 1.3.0 | — | — |
| 1.3.0 | 1.4.0 | — | — |
| 1.4.0 | 1.5.0 | 1.3.0 | — |
| 1.5.0 | 1.6.0, 1.6.1 | 1.4.0 | — |
| 1.6.0 | 1.6.2, 1.6.3, 1.7.0 | 1.5.0 | 1.0.0, 1.0.1 |
| 1.7.0 | 1.7.1 | 1.6.0 | 1.1.0, 1.2.0 |
| 1.8.0 | — | — | — |
| 1.9.0 | 1.7.3, 1.8.0, 1.8.1, 1.8.2 (1.7.2 not published) | 1.7.0 (not published), 1.7.1 | 1.3.0 |
| 1.10.0 | 1.8.3, 1.9.0 | 1.8.0 | — |
| 1.11.0 | — | — | 1.4.0 |
| 1.12.0 | 1.9.1, 1.9.2 | 1.9.0 | — |
| 1.13.0 | 1.9.3 | 1.10.0 | — |

## Version policy

`@xitedev/xitekit` versions by Semantic Versioning and by the spec it speaks (the table above), not by laravel-rust; xitekit-php does the same. Only xitekit-rs ties its minor to laravel-rust (1.0 with laravel-rust 0.2, 1.1 to 1.6 with 0.3, 1.7 with 0.4, 1.8 with 0.5, 1.9 with 0.7; its `docs/compatibility.md`, "Version policy").
