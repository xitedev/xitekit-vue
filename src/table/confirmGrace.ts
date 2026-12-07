/**
 * D87: milliseconds after a confirmation opens during which its confirm
 * button does nothing, so the second click of a double click on a command
 * cannot confirm it. A setting object so tests of other behaviour can set it
 * to 0; not part of the public API.
 */
export const confirmGrace = { ms: 300 }
