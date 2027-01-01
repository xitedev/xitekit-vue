export { version } from './version'

export { createXitekit } from './plugin'
export type { Xitekit, XitekitOptions } from './plugin'
export { themeCss } from './theme'
export { lucideIcons } from './icons/lucide'
export { commandIcon, submitIcon } from './icons/defaults'
export type { ThemeColors, ThemeDensity, ThemeRadius, XitekitTheme } from './theme'
export { documentTitle, headText, listenToHead, readHead } from './head'
export type { HeadPageOptions, HeadRouter, HeadSettings, TitleSources } from './head'

export { defineRegistry, mergeRegistries, resolveBlockComponent, resolveField, resolveColumnComponent, resolveFieldComponent, resolveKind, LAYOUT_NAMES } from './registry'
export type { KindComponentProps, LayoutName, Registry, RegistryInput } from './registry'
export { defaultRegistry } from './defaults'

export { LAYOUT_HEADING_KEY, XITEKIT_KEY, usePageHeadingTag, useXitekit, useXitekitI18n, usePageContext, providePageContext } from './context'
export type { PageContext, ResolvedXitekitOptions, XitekitAuthOptions, XitekitContext, XitekitEndpoints, XitekitUserMenuItem } from './context'
export type { RealtimeClient } from './realtime'

export {
  builtinDictionaries,
  builtinLocales,
  createPageTranslator,
  createTranslator,
  resolveLocale,
} from './i18n/translator'
export type { TranslateParams, Translator } from './i18n/translator'
export { rendererDictionaries } from './i18n/renderer'

export { default as XitekitPage } from './components/XitekitPage.vue'
export { default as XitekitErrorPage } from './components/XitekitErrorPage.vue'
export { default as XitekitShell } from './components/XitekitShell.vue'
export { default as UnknownKind } from './components/UnknownKind.vue'

export { default as AppLayout } from './layouts/AppLayout.vue'
export { default as AuthLayout } from './layouts/AuthLayout.vue'
export { default as ErrorLayout } from './layouts/ErrorLayout.vue'
export { default as GuestLayout } from './layouts/GuestLayout.vue'
// Pieces for a layout of your own (`defineRegistry({ layouts: { auth } })`).
export { default as XitekitBrand } from './layouts/parts/Brand.vue'
export { default as XitekitControls } from './layouts/parts/Controls.vue'
export { default as XitekitThemeToggle } from './layouts/parts/ThemeToggle.vue'
export { default as XitekitLocaleSwitcher } from './layouts/parts/LocaleSwitcher.vue'
export { useDarkMode } from './layouts/colorMode'
export { default as XitekitCommandPalette } from './layouts/parts/CommandPalette.vue'
export { PALETTE_KEY, createPaletteRegistry, usePaletteCommands, type PaletteCommand, type PalettePage, type PaletteRegistry } from './layouts/palette'
export { activeTrail, brandHref, breadcrumbItems, clientActionTarget, compactBreadcrumbItems, layoutFlags, navigationItems, pageChrome, pickLayout } from './layouts/chrome'
export type { LayoutFlags } from './layouts/chrome'
export { switchLocale } from './layouts/locale'
export { SHOWN_TOAST_LIMIT, claimToast, forgetShownToasts, toNuxtToast } from './layouts/toasts'
export type { NuxtToastInput } from './layouts/toasts'

export { SPEC_ATTR_NAME_PATTERN, fieldAttrs, isAllowedAttrName, safeAttrs } from './security/attrs'
export type { AttrValue } from './security/attrs'
export { isMasked } from './security/masked'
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
  notificationHref,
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

export { default as DashboardRenderer } from './dashboard/DashboardRenderer.vue'
export { default as XitekitStatWidget } from './dashboard/StatWidget.vue'
export { default as XitekitWidgetGrid } from './dashboard/WidgetGrid.vue'
export { default as DetailRenderer } from './detail/DetailRenderer.vue'
export { default as XitekitDetailHeader } from './detail/DetailHeader.vue'
export { default as XitekitDetailCommands } from './detail/DetailCommands.vue'
export { default as XitekitFieldsBlock } from './detail/FieldsBlock.vue'
export { default as XitekitMediaBlock } from './detail/MediaBlock.vue'
export { default as XitekitActivityBlock } from './detail/ActivityBlock.vue'
export { default as XitekitChangesBlock } from './detail/ChangesBlock.vue'
export { default as XitekitFlowBlock } from './detail/FlowBlock.vue'
export { default as XitekitBlockCard } from './detail/BlockCard.vue'
export { default as XitekitDetailBlocks } from './detail/DetailBlocks.vue'
export { default as XitekitDetailValue } from './detail/DetailValue.vue'
export { default as XitekitNotificationsBell } from './notifications/NotificationsBell.vue'
export { inboxTarget, isNotificationId, loadInbox, markInbox, readInboxPage, readNotification } from './notifications/inbox'
export type { InboxItem, InboxPage, InboxResult } from './notifications/inbox'
export { detailBody, detailSections, isEmptyView, itemColumn } from './detail/model'
export { flowLayout, flowList, flowView } from './detail/flow'
export type { FlowEdgeView, FlowLayout, FlowNodeView, FlowState, FlowView } from './detail/flow'
export type { ChangeEvent, DetailActivityView, DetailBlockView, DetailChangeView, DetailBody, DetailItemView, DetailMediaView, DetailSectionView, FieldsReveal } from './detail/model'
export { default as XitekitTableWidget } from './dashboard/TableWidget.vue'
export { default as ReadonlyTable } from './dashboard/ReadonlyTable.vue'
export { DECIMAL_PATTERN, TONE_COLORS, formatCellNumber, formatDelta, formatStatValue, isDecimalString, isMoneyValue, isStatValue } from './dashboard/format'
export type { FormattedDelta, MoneyValue } from './dashboard/format'
export {
  gridClass,
  gridCols,
  isDashboardSchema,
  isRow,
  isTableData,
  isTableSchema,
  isTableWidgetResponse,
  readonlyColumns,
  spanClass,
  widgetSpan,
  widgetView,
} from './dashboard/model'
export type { WidgetView } from './dashboard/model'
export { loadChartWidget, loadStatWidget, loadTableWidget } from './dashboard/lazy'
export type { LazyChartResult, LazyStatResult, LazyWidgetResult, LoadOptions } from './dashboard/lazy'
export { default as XitekitChart } from './chart/ChartWidget.vue'
export { CHART_KINDS, chartView, compareFigures, isEmptyChart, readChartData, showsLegend, sumFigures } from './chart/model'
export type { ChartData, ChartFormat, ChartHeight, ChartKind, ChartSpec, ChartView, ChartXType, ChartXUnit } from './chart/model'
export { chartOption } from './chart/options'
export type { ChartOption, ChartOptionContext } from './chart/options'
export { readChartTheme } from './chart/theme'
export type { ChartTheme } from './chart/theme'
export { MAX_WIDGET_REQUESTS, refreshDelay } from './chart/refresh'
export { STAT_VALUE_TYPES, statDisplay } from './dashboard/stat'
export type { StatDisplay } from './dashboard/stat'
export { badgeColor, cellView, formatDateValue, isIconToken } from './dashboard/cells'
export type { BadgeColor, CellItem, CellLabels, CellMedia, CellView } from './dashboard/cells'
export { XITEKIT_HEADER, getJson, xitekitHeaders } from './http'
export type { GetJsonOptions, JsonAnswer } from './http'

export { default as TableRenderer } from './table/TableRenderer.vue'
export { default as XitekitTableView } from './table/TableView.vue'
export { default as XitekitTableFilters } from './table/TableFilters.vue'
export {
  ALL_FEATURES,
  FILTER_TYPES,
  NO_FEATURES,
  columnSortKey,
  emptyQuery,
  encodePairs,
  featureGates,
  isNarrowed,
  maskedNames,
  optionsTarget,
  queryFromMeta,
  queryPairs,
  sanitizeSort,
  tableControls,
  tableVisitTarget,
  widgetQueryTarget,
} from './table/query'
export type {
  FilterChoice,
  FilterControl,
  FilterInput,
  FilterShape,
  FilterType,
  OptionsRequest,
  SearchFieldControl,
  TableControls,
  TableFeatures,
  TableQuery,
} from './table/query'
export { loadFilterOptions, readOptionsResponse } from './table/options'
export type { OptionsResult } from './table/options'
export {
  buttonTarget,
  detailCommands,
  globalCommands,
  globalLink,
  isCommandKey,
  readButtonResponse,
  readCommand,
  readConfirm,
  rowCommands,
  tableCommands,
} from './table/commands'
export type { ActionCommand, CommandConfirm, LinkCommand, ModalCommand, RowCommand, TableCommand, TableCommands } from './table/commands'
export { useTableCommands } from './table/useTableCommands'
export { IGNORED_REASONS, readIgnored } from './table/ignored'
export type { IgnoredNotice, IgnoredReason } from './table/ignored'

export { default as FormRenderer } from './form/FormRenderer.vue'
export { default as XitekitMcpSettings } from './form/XitekitMcpSettings.vue'
export { default as XitekitSessionSettings } from './form/XitekitSessionSettings.vue'
export { default as XitekitTwoFactorSettings } from './form/XitekitTwoFactorSettings.vue'
export { default as XitekitSocialSettings } from './form/XitekitSocialSettings.vue'
export { default as XitekitAuthLinks } from './form/AuthLinks.vue'
export { authLinks } from './form/authLinks'
export type { AuthLinkItem } from './form/authLinks'
export { default as FieldShell } from './form/FieldShell.vue'
export {
  confirmationName,
  duplicateInputNames,
  hasWellFormedFields,
  fieldLabel,
  fieldLabelWithSource,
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
  unlabelledPresetFields,
} from './form/model'
export type { AuthResponseBody, FieldLabelSource, SaveOutcome } from './form/model'
export { useSchemaForm } from './form/useSchemaForm'
export type { FormAlert, SchemaFormOptions } from './form/useSchemaForm'
export { default as XitekitModalCommandDialog } from './form/ModalCommandDialog.vue'
export { loadModalForm, modalLoadTarget, modalOptions, readFormRef, readLoadedForm } from './form/modal'
export type { FormRef, ModalLoad, ModalRequest } from './form/modal'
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
