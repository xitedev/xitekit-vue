import type { ModalOptions } from '../spec'

export type DialogComponent = 'modal' | 'drawer'

/** §8.7: `mode: slideover` is a drawer on `side` (default right); otherwise a modal. */
export function dialogComponent(options: ModalOptions | undefined): DialogComponent {
  return options?.mode === 'slideover' ? 'drawer' : 'modal'
}

export function drawerDirection(options: ModalOptions | undefined): 'left' | 'right' {
  return options?.side === 'left' ? 'left' : 'right'
}

// Tailwind needs literal class names.
const MODAL_WIDTHS: Record<NonNullable<ModalOptions['maxWidth']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
  '3xl': 'sm:max-w-3xl',
  '4xl': 'sm:max-w-4xl',
  '5xl': 'sm:max-w-5xl',
  '6xl': 'sm:max-w-6xl',
  '7xl': 'sm:max-w-7xl',
  full: 'sm:max-w-full',
}

const DRAWER_WIDTHS: Record<NonNullable<ModalOptions['maxWidth']>, string> = {
  sm: 'w-full max-w-sm',
  md: 'w-full max-w-md',
  lg: 'w-full max-w-lg',
  xl: 'w-full max-w-xl',
  '2xl': 'w-full max-w-2xl',
  '3xl': 'w-full max-w-3xl',
  '4xl': 'w-full max-w-4xl',
  '5xl': 'w-full max-w-5xl',
  '6xl': 'w-full max-w-6xl',
  '7xl': 'w-full max-w-7xl',
  full: 'w-full',
}

export function dialogWidthClass(options: ModalOptions | undefined): string {
  const width = options?.maxWidth ?? (dialogComponent(options) === 'drawer' ? 'md' : 'lg')
  return dialogComponent(options) === 'drawer' ? DRAWER_WIDTHS[width] : MODAL_WIDTHS[width]
}

export interface DialogContentGuards {
  onEscapeKeyDown?: (event: Event) => void
  onPointerDownOutside?: (event: Event) => void
  onInteractOutside?: (event: Event) => void
}

/** `closeOnEscape: false` / `closeOnClickAway: false` keep the dialog open. Both default to true. */
export function dialogContentGuards(options: ModalOptions | undefined): DialogContentGuards {
  const prevent = (event: Event) => event.preventDefault()
  const guards: DialogContentGuards = {}
  if (options?.closeOnEscape === false) {
    guards.onEscapeKeyDown = prevent
  }
  if (options?.closeOnClickAway === false) {
    guards.onPointerDownOutside = prevent
    guards.onInteractOutside = prevent
  }
  return guards
}
