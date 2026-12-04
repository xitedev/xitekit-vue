export const version = '0.0.0'

export type Xitekit = {
  version: string
}

export function createXitekit(): Xitekit {
  return { version }
}
