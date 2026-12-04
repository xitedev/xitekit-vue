/**
 * Whether the host app runs a development build. The library build keeps
 * `import.meta.env.DEV` as is (see `define` in vite.config.ts), so the
 * host's Vite build decides; a host bundler without `import.meta.env`
 * counts as production.
 */
export function isDevBuild(): boolean {
  try {
    return import.meta.env.DEV === true
  } catch {
    return false
  }
}
