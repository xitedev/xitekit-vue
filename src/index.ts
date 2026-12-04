export { version } from './version'

export { createXitekit } from './plugin'
export type { Xitekit, XitekitOptions } from './plugin'

export { defineRegistry, mergeRegistries, resolveField, resolveKind, LAYOUT_NAMES } from './registry'
export type { KindComponentProps, LayoutName, Registry, RegistryInput } from './registry'
export { defaultRegistry } from './defaults'

export { LAYOUT_HEADING_KEY, XITEKIT_KEY, usePageHeadingTag, useXitekit, useXitekitI18n, usePageContext, providePageContext } from './context'
export type { PageContext, ResolvedXitekitOptions, XitekitContext, XitekitEndpoints } from './context'

export {
  builtinDictionaries,
  builtinLocales,
  createPageTranslator,
  createTranslator,
  resolveLocale,
} from './i18n/translator'
export type { TranslateParams, Translator } from './i18n/translator'

export { default as XitekitPage } from './components/XitekitPage.vue'
export { default as XitekitErrorPage } from './components/XitekitErrorPage.vue'
export { default as XitekitShell } from './components/XitekitShell.vue'
export { default as UnknownKind } from './components/UnknownKind.vue'

export { default as AppLayout } from './layouts/AppLayout.vue'
export { default as AuthLayout } from './layouts/AuthLayout.vue'
export { default as ErrorLayout } from './layouts/ErrorLayout.vue'
export { default as GuestLayout } from './layouts/GuestLayout.vue'
export { brandHref, breadcrumbItems, clientActionTarget, layoutFlags, navigationItems, pageChrome, pickLayout } from './layouts/chrome'
export type { LayoutFlags } from './layouts/chrome'
export { switchLocale } from './layouts/locale'
export { SHOWN_TOAST_LIMIT, claimToast, forgetShownToasts, toNuxtToast } from './layouts/toasts'
export type { NuxtToastInput } from './layouts/toasts'

export { SPEC_ATTR_NAME_PATTERN, fieldAttrs, isAllowedAttrName, safeAttrs } from './security/attrs'
export type { AttrValue } from './security/attrs'
export {
  SPEC_ENDPOINT_PATTERN,
  SPEC_HREF_PATTERN,
  SPEC_LOCAL_HREF_PATTERN,
  SPEC_NAV_HREF_HTTPS_PATTERN,
  SPEC_WIDGET_URL_PATTERN,
  computedTarget,
  isExternalHref,
  isSafeHref,
  isSafeKey,
  isSafeLocalHref,
  safeEndpoint,
  safeHref,
  safeLocalHref,
  safeNavHref,
  safeRedirect,
  safeWidgetUrl,
} from './security/href'

export { default as XitekitDialog } from './overlays/XitekitDialog.vue'
export { dialogComponent, dialogContentGuards, dialogWidthClass, drawerDirection } from './overlays/dialog'
export type { DialogComponent, DialogContentGuards } from './overlays/dialog'

export { default as FormRenderer } from './form/FormRenderer.vue'
export { default as FieldShell } from './form/FieldShell.vue'
export {
  confirmationName,
  fieldLabel,
  formTitle,
  initialValues,
  interpretSaveResponse,
  isAuthResponse,
  isPasswordField,
  isSaveResponse,
  saveRequest,
  saveTarget,
  sensitiveNames,
  submitLabel,
} from './form/model'
export type { AuthResponseBody, SaveOutcome } from './form/model'
export { useSchemaForm } from './form/useSchemaForm'
export type { FormAlert } from './form/useSchemaForm'
export type { FieldComponentEmits, FieldComponentProps, FormSaveRequestBody } from './form/types'

export {
  firstError,
  isAuthPreset,
  isFormSchema,
  isPageSchema,
  isValidationError,
  normalizeErrors,
  readSharedProps,
  schemaIdentity,
  schemaValue,
} from './spec'
export type * from './spec'
