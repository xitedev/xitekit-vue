<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import { computed, inject, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useXitekit, useXitekitI18n } from '../../context'
import { safeHref } from '../../security/href'
import { isMasked } from '../../security/masked'
import FieldShell from '../FieldShell.vue'
import { useFormChild } from '../child'
import { parentHeaders } from '../modal'
import type { FieldComponentEmits, FieldComponentProps } from '../types'
import {
  acceptsFile,
  existingMedia,
  fileItems,
  fileLimit,
  fileValue,
  formatBytes,
  isFileList,
  FORM_UPLOADS,
  itemKey,
  uploadFile,
  uploadTarget,
  type FileField as FileFieldSpec,
  type FileItem,
  type UploadInfo,
} from '../upload'

/**
 * `type: "file"` and `type: "media_gallery"` (D69). Each chosen or dropped
 * file is checked against `accept` and `maxSize` (a courtesy; the server
 * checks again), then uploaded alone with `POST {endpoint}/upload/{name}`,
 * one at a time; the answer's `token` joins the value as `{token}`. Stored
 * media stay as `{id}` and show their `existing` name, size and thumbnail
 * (display links only). A single file is replaced by a new upload; a list
 * stops at `maxFiles` (or 1000), and a `sortable` gallery reorders with
 * move up / move down. Removing an item drops it from the value (the server
 * detaches it on save). A refused upload shows its message on that file; a
 * `429` shows its message and nothing is retried. Errors under
 * `<name>.<index>` show on that item, `<name>` on the field. Readonly or
 * disabled: the list only. A masked field (not defined for these types)
 * shows its mask, readonly.
 */
const props = defineProps<FieldComponentProps<FileFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()
const { options } = useXitekit()
const busyFields = inject(FORM_UPLOADS, undefined)
const child = useFormChild()
const busyKey = Symbol(props.field.name)

interface Pending {
  id: number
  name: string
  state: 'waiting' | 'uploading' | 'failed'
  message?: string
  file: File
}

const masked = computed(() => isMasked(props.field.masked))
const locked = computed(() => props.field.disabled === true || props.field.readonly === true || masked.value)
const list = computed(() => isFileList(props.field))
const sortable = computed(() => props.field.type === 'media_gallery' && props.field.sortable === true && !locked.value)
const items = computed(() => fileItems(props.values[props.field.name]))
const media = computed(() => new Map(existingMedia(props.field).map((entry) => [String(entry.id), entry])))
const limit = computed(() => fileLimit(props.field))
const target = computed(() => uploadTarget(props.form.endpoint, props.field.name))
const pending = ref<Pending[]>([])
const previews = reactive(new Map<string, string>())
// Display data of this field's uploads, by token; in memory only (D66, D69 item 5).
const infos = reactive(new Map<string, UploadInfo>())
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const dragging = ref(false)
const throttledUntil = ref(0)
const base = computed(() => `xk-${props.form.id}-${props.field.name}`)
let nextId = 0
let running = false
let unmounted = false
let controller = new AbortController()
let throttleTimer: ReturnType<typeof setTimeout> | undefined

const waiting = computed(() => pending.value.filter((entry) => entry.state !== 'failed').length)
const throttled = computed(() => throttledUntil.value > 0)
const canAdd = computed(() => !locked.value && !throttled.value && target.value !== undefined && (!list.value || items.value.length + waiting.value < limit.value))
const showDrop = computed(() => !locked.value && target.value !== undefined && (canAdd.value || (!list.value && !throttled.value)))
// Galleries take any media the server accepts (the schema gives no `accept`).
const accept = computed(() => (props.field.type === 'file' && Array.isArray(props.field.accept) ? props.field.accept.join(',') : undefined))
// `.pdf` and `application/pdf` read as PDF, `image/svg+xml` as SVG; wildcards
// and vendor types stay as given.
function acceptLabel(entry: string): string {
  if (entry.startsWith('.')) {
    return entry.slice(1).toUpperCase()
  }
  const subtype = entry.split('/')[1]?.split('+')[0]
  if (!subtype || subtype === '*' || subtype.startsWith('vnd.') || subtype.startsWith('x-')) {
    return entry
  }
  return subtype.toUpperCase()
}

const limitsText = computed(() => {
  const parts = props.field.type === 'file' && Array.isArray(props.field.accept)
    ? [[...new Set(props.field.accept.map(acceptLabel))].join(', ')]
    : []
  const maxSize = props.field.type === 'file' ? props.field.maxSize : undefined
  if (typeof maxSize === 'number' && Number.isSafeInteger(maxSize) && maxSize > 0) {
    parts.push(t('ui.form.max_file_size', { size: formatBytes(maxSize) }))
  }
  return parts.filter((part) => part !== '').join(' · ')
})
const maskText = computed(() => {
  const value = props.values[props.field.name]
  return typeof value === 'string' ? value : ''
})
const itemErrorKeys = computed(() => new Set(items.value.map((_, index) => `${props.field.name}.${index}`)))
const fieldErrorKeys = computed(() => [props.field.name, ...Object.keys(props.errors).filter((key) => key.startsWith(`${props.field.name}.`) && !itemErrorKeys.value.has(key))])

interface Row {
  item: FileItem
  key: string
  name: string
  size?: string
  href?: string
  thumbnail?: string
}

const rows = computed<Row[]>(() =>
  items.value.map((item) => {
    if ('id' in item) {
      const stored = media.value.get(String(item.id))
      return {
        item,
        key: itemKey(item),
        name: stored?.name || String(item.id),
        size: typeof stored?.size === 'number' ? formatBytes(stored.size) : undefined,
        href: safeHref(stored?.url),
        thumbnail: safeHref(stored?.thumbnail),
      }
    }
    const info = infos.get(item.token)
    return {
      item,
      key: itemKey(item),
      name: info?.name || t('ui.form.uploaded_file'),
      size: typeof info?.size === 'number' ? formatBytes(info.size) : undefined,
      thumbnail: previews.get(item.token),
    }
  }),
)

function itemError(index: number): string | undefined {
  return props.errors[`${props.field.name}.${index}`]?.[0] || undefined
}

function commit(next: FileItem[]): void {
  emit('update', props.field.name, fileValue(props.field, next))
}

function remove(index: number): void {
  commit(items.value.filter((_, at) => at !== index))
  // The removed row's button is gone: keep focus in the field.
  void nextTick(() => {
    const buttons = root.value?.querySelectorAll<HTMLElement>('[data-xk="file-remove"]')
    const next = buttons?.[Math.min(index, buttons.length - 1)] ?? root.value?.querySelector<HTMLElement>('[data-xk="file-choose"]')
    next?.focus()
  })
}

function move(index: number, by: -1 | 1): void {
  const next = [...items.value]
  const to = index + by
  if (to < 0 || to >= next.length) {
    return
  }
  ;[next[index], next[to]] = [next[to], next[index]]
  commit(next)
}

function choose(): void {
  input.value?.click()
}

function add(files: FileList | readonly File[] | null | undefined): void {
  if (!files || locked.value || throttled.value || target.value === undefined) {
    return
  }
  const chosen = list.value ? [...files] : [...files].slice(0, 1)
  for (const file of chosen) {
    const entry: Pending = { id: (nextId += 1), name: file.name, state: 'waiting', file }
    const refused = acceptsFile(props.field, file)
    if (refused) {
      entry.state = 'failed'
      entry.message = t(refused === 'type' ? 'ui.form.file_type' : 'ui.form.file_too_large')
    } else if (list.value && items.value.length + waiting.value >= limit.value) {
      entry.state = 'failed'
      entry.message = t('ui.form.too_many_files')
    }
    pending.value = [...pending.value, entry]
  }
  void drain()
}

function onPicked(event: Event): void {
  const element = event.target as HTMLInputElement
  add(element.files)
  element.value = ''
}

// The whole field takes the drop (a file dropped next to a full list must
// not open in the browser); only the zone accepts it.
function onDrop(event: DragEvent): void {
  dragging.value = false
  if (showDrop.value) {
    add(event.dataTransfer?.files)
  }
}

function onDragLeave(event: DragEvent): void {
  const into = event.relatedTarget
  if (!(into instanceof Node) || !(event.currentTarget as HTMLElement).contains(into)) {
    dragging.value = false
  }
}

function failWaiting(message: string): void {
  pending.value = pending.value.map((other) => (other.state === 'waiting' ? { ...other, state: 'failed', message } : other))
}

function throttle(seconds: number | undefined): void {
  clearTimeout(throttleTimer)
  throttledUntil.value = Date.now() + (seconds ?? 1) * 1000
  throttleTimer = setTimeout(() => {
    throttledUntil.value = 0
  }, (seconds ?? 1) * 1000)
}

function dismiss(id: number): void {
  pending.value = pending.value.filter((entry) => entry.id !== id)
}

function patch(id: number, changes: Partial<Pending>): void {
  pending.value = pending.value.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry))
}

// One upload at a time, in the order the files were chosen.
async function drain(): Promise<void> {
  if (running) {
    return
  }
  running = true
  try {
    for (;;) {
      const entry = pending.value.find((candidate) => candidate.state === 'waiting')
      const url = target.value
      if (!entry || unmounted) {
        return
      }
      if (url === undefined) {
        failWaiting(t('ui.form.upload_failed'))
        return
      }
      patch(entry.id, { state: 'uploading' })
      let result
      const signal = controller.signal
      try {
        result = await uploadFile(url, entry.file, props.field.name, { signal, headers: parentHeaders(child.parent), prompt: true })
      } catch {
        return
      }
      if (unmounted || signal.aborted) {
        return
      }
      if (result.type === 'expired') {
        failWaiting(t('ui.form.upload_failed'))
        patch(entry.id, { state: 'failed', message: t('ui.form.upload_failed') })
        options.onSessionExpired(result.status)
        return
      }
      if (result.type === 'locked') {
        // D253: a refused password confirmation ends the queue; the next file must not prompt again.
        const message = result.message ?? t('ui.form.upload_failed')
        patch(entry.id, { state: 'failed', message })
        failWaiting(message)
        return
      }
      if (result.type === 'uploaded') {
        infos.set(result.token, result.info)
        if (entry.file.type.startsWith('image/') && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          previews.set(result.token, URL.createObjectURL(entry.file))
        }
        dismiss(entry.id)
        const next = list.value ? [...items.value, { token: result.token }] : [{ token: result.token }]
        commit(next)
        continue
      }
      const message =
        result.type === 'refused' || result.type === 'throttled' ? result.message : result.type === 'too_large' ? t('ui.form.file_too_large') : undefined
      patch(entry.id, { state: 'failed', message: message ?? t('ui.form.upload_failed') })
      if (result.type === 'throttled') {
        // D50: nothing is retried before `Retry-After`; the files still waiting fail too.
        failWaiting(message ?? t('ui.form.upload_failed'))
        throttle(result.retryAfter)
        return
      }
    }
  } finally {
    running = false
  }
}

// The save waits while this field has files to upload.
watch(
  waiting,
  (count) => {
    if (count > 0) {
      busyFields?.add(busyKey)
    } else {
      busyFields?.delete(busyKey)
    }
  },
  { immediate: true },
)

// Tokens and previews no longer in the value are let go.
watch(items, (next) => {
  const kept = new Set(next.flatMap((item) => ('token' in item ? [item.token] : [])))
  for (const [token, url] of previews) {
    if (!kept.has(token)) {
      URL.revokeObjectURL?.(url)
      previews.delete(token)
    }
  }
  for (const token of infos.keys()) {
    if (!kept.has(token)) {
      infos.delete(token)
    }
  }
})

// A token belongs to its form and field (D69 item 5): a reused component
// for another form drops what was running for the old one.
watch(target, () => {
  controller.abort()
  controller = new AbortController()
  pending.value = []
  running = false
})

onBeforeUnmount(() => {
  unmounted = true
  controller.abort()
  clearTimeout(throttleTimer)
  busyFields?.delete(busyKey)
  for (const url of previews.values()) {
    URL.revokeObjectURL?.(url)
  }
})
</script>

<template>
  <FieldShell
    :field="field"
    :label="label"
    :errors="errors"
    :error-keys="fieldErrorKeys"
  >
    <UInput
      v-if="masked"
      :id="base"
      :model-value="maskText"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <div
      v-else
      :id="showDrop ? undefined : base"
      ref="root"
      role="group"
      :aria-label="label"
      class="w-full space-y-2"
      :data-xk-files="field.name"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      <ul
        v-if="rows.length > 0"
        class="divide-y divide-default rounded-md border border-default"
      >
        <li
          v-for="(row, index) in rows"
          :key="row.key"
          class="space-y-1 p-2"
          data-xk="file-item"
          :data-xk-kind="'id' in row.item ? 'kept' : 'new'"
        >
          <div class="flex items-center gap-2">
            <img
              v-if="row.thumbnail"
              :src="row.thumbnail"
              alt=""
              class="size-10 shrink-0 rounded object-cover"
            >
            <UIcon
              v-else
              name="i-lucide-file"
              class="size-5 shrink-0 text-muted"
            />
            <a
              v-if="row.href"
              :href="row.href"
              target="_blank"
              rel="noopener noreferrer"
              class="min-w-0 truncate text-primary"
            >{{ row.name }}</a>
            <span
              v-else
              class="min-w-0 truncate"
            >{{ row.name }}</span>
            <span
              v-if="row.size"
              class="shrink-0 text-sm text-muted"
            >{{ row.size }}</span>
            <span class="ms-auto flex shrink-0 items-center gap-1">
              <template v-if="sortable">
                <UButton
                  icon="i-lucide-arrow-up"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  :disabled="index === 0"
                  :aria-label="`${t('ui.table.move_up')}: ${row.name}`"
                  data-xk="file-move-up"
                  @click="move(index, -1)"
                />
                <UButton
                  icon="i-lucide-arrow-down"
                  color="neutral"
                  variant="ghost"
                  size="sm"
                  :disabled="index === rows.length - 1"
                  :aria-label="`${t('ui.table.move_down')}: ${row.name}`"
                  data-xk="file-move-down"
                  @click="move(index, 1)"
                />
              </template>
              <UButton
                v-if="!locked"
                icon="i-lucide-x"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="`${t('ui.form.remove_file')}: ${row.name}`"
                :aria-describedby="itemError(index) ? `${base}-item-${index}` : undefined"
                data-xk="file-remove"
                @click="remove(index)"
              />
            </span>
          </div>
          <p
            v-if="itemError(index)"
            :id="`${base}-item-${index}`"
            class="text-sm text-error"
            data-xk="file-item-error"
          >
            {{ itemError(index) }}
          </p>
        </li>
      </ul>
      <ul
        v-if="pending.length > 0"
        class="space-y-1"
        aria-live="polite"
      >
        <li
          v-for="entry in pending"
          :key="entry.id"
          class="flex items-center gap-2 text-sm"
          data-xk="file-pending"
          :data-xk-state="entry.state"
        >
          <UIcon
            :name="entry.state === 'failed' ? 'i-lucide-circle-alert' : 'i-lucide-loader-circle'"
            :class="entry.state === 'failed' ? 'size-4 text-error' : 'size-4 animate-spin text-muted'"
          />
          <span class="min-w-0 truncate">{{ entry.name }}</span>
          <span
            :class="entry.state === 'failed' ? 'text-error' : 'text-muted'"
            data-xk="file-pending-message"
          >{{ entry.state === 'failed' ? entry.message : t('ui.form.uploading') }}</span>
          <UButton
            v-if="entry.state === 'failed'"
            class="ms-auto"
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="`${t('ui.action.close')}: ${entry.name}`"
            data-xk="file-dismiss"
            @click="dismiss(entry.id)"
          />
        </li>
      </ul>
      <div
        v-if="showDrop"
        :class="['flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-5 text-center transition-colors', dragging ? 'border-primary bg-primary/5' : 'border-accented bg-elevated/30']"
        data-xk="file-drop"
        @dragover.prevent="dragging = true"
        @dragleave="onDragLeave"
      >
        <input
          ref="input"
          type="file"
          class="sr-only"
          :name="field.name"
          :accept="accept"
          :multiple="list || undefined"
          :disabled="field.disabled"
          tabindex="-1"
          aria-hidden="true"
          data-xk="file-input"
          @change="onPicked"
        >
        <UIcon
          name="i-lucide-upload"
          class="size-6 text-dimmed max-sm:hidden"
          aria-hidden="true"
        />
        <span class="text-sm text-muted max-sm:hidden">{{ t('ui.form.drop_files') }}</span>
        <UButton
          :id="base"
          icon="i-lucide-folder-open"
          color="neutral"
          variant="outline"
          size="sm"
          :label="t('ui.form.choose_file')"
          :aria-describedby="limitsText ? `${base}-limits` : undefined"
          data-xk="file-choose"
          @click="choose"
        />
        <span
          v-if="limitsText"
          :id="`${base}-limits`"
          class="text-xs text-dimmed"
          data-xk="file-limits"
        >{{ limitsText }}</span>
      </div>
    </div>
  </FieldShell>
</template>
