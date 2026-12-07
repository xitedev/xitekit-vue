<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UProgress from '@nuxt/ui/components/Progress.vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useXitekitI18n } from '../context'
import { useMotionEnabled } from '../motion'
import { dialogContentGuards } from '../overlays/dialog'
import type { NormalizedErrors } from '../spec'
import BulkFieldsForm from './BulkFieldsForm.vue'
import type { BulkCommand, RunProgress, SelectionState } from './protocol'

/**
 * The right-side panel of a `selectable` table: the selection (count,
 * "select all matching rows", "clear selection", "show selected only"),
 * the bulk commands as full-width rows with their description, the run
 * progress, and the fields step of a command that asks for them. Every
 * text is escaped; a command `description` is inline text (§8.2).
 */
const props = defineProps<{
  selection: SelectionState
  total?: number
  commands: readonly BulkCommand[]
  /** A selection call or any command is on its way. */
  busy: boolean
  running?: string
  progress?: RunProgress
  /** The command whose fields are asked, and the 422 errors of its last run. */
  asking?: BulkCommand
  askErrors: NormalizedErrors
  endpoint: string
  /** The fields step cannot run now (empty selection, another command on its way). */
  blocked: boolean
}>()

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  selectAll: []
  clear: []
  toggleShowSelected: []
  run: [command: BulkCommand]
  submitFields: [values: Record<string, unknown>]
  back: []
}>()

const { t } = useXitekitI18n()
const motionOn = useMotionEnabled()
// Read once per opening: Nuxt UI's slideover animation has no reduced-motion variant.
const transition = ref(motionOn)

const canSelectAll = computed(() => props.total !== undefined && props.total > props.selection.count)
const percent = computed(() => (props.progress && props.progress.total > 0 ? Math.round((props.progress.done / props.progress.total) * 100) : undefined))

// `size` (1–12 grid columns) of a command's fields widens the panel for that step.
const WIDTHS = ['sm:max-w-md', 'sm:max-w-md', 'sm:max-w-md', 'sm:max-w-md', 'sm:max-w-lg', 'sm:max-w-xl', 'sm:max-w-2xl', 'sm:max-w-3xl', 'sm:max-w-4xl', 'sm:max-w-5xl', 'sm:max-w-6xl', 'sm:max-w-7xl']
// `data-xk` goes on the content element: USlideover renders no root element of its own
// (spread over the guards object so it type-checks as DialogContent props).
const content = computed(() => ({ ...dialogContentGuards(undefined), 'data-xk': 'bulk-aside' }))
const ui = computed(() => ({
  content: props.asking?.size === undefined ? 'sm:max-w-md' : (WIDTHS[props.asking.size - 1] ?? 'sm:max-w-md'),
  body: 'space-y-6',
}))

watch(
  open,
  (value) => {
    if (value) {
      transition.value = motionOn && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    }
  },
  { flush: 'sync', immediate: true },
)

/** Closed with a step open: the step is left once the panel has slid out, so it does not flip while leaving. */
function afterLeave(): void {
  if (props.asking && !open.value) {
    emit('back')
  }
}

// Back from a step: focus returns to the command that was asked.
watch(
  () => props.asking,
  (now, before) => {
    if (now === undefined && before !== undefined && open.value) {
      void nextTick(() => {
        const aside = document.querySelector<HTMLElement>('[data-xk="bulk-aside"]')
        const command = aside?.querySelector<HTMLButtonElement>(`[data-xk-bulk="${CSS.escape(before.key)}"]`)
        // A disabled command cannot take the focus: the panel does.
        ;(command && !command.disabled ? command : aside)?.focus()
      })
    }
  },
)

</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :title="asking?.title ?? t('ui.table.bulk_actions')"
    :description="t('ui.table.selected', { count: selection.count })"
    :transition="transition"
    :ui="ui"
    :content="content"
    :close="{ 'aria-label': t('ui.action.close') }"
    :dismissible="running === undefined || asking === undefined"
    @after:leave="afterLeave"
  >
    <template #body>
      <BulkFieldsForm
        v-if="asking"
        :command="asking"
        :errors="askErrors"
        :processing="running !== undefined"
        :endpoint="endpoint"
        :blocked="blocked"
        @submit="(values) => emit('submitFields', values)"
        @cancel="emit('back')"
      />
      <template v-else>
        <section
          class="space-y-3"
          data-xk="bulk-selection"
        >
          <h3 class="text-xs font-semibold tracking-wide text-muted uppercase">
            {{ t('ui.table.bulk_selection') }}
          </h3>
          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="canSelectAll"
              :label="t('ui.table.select_all', { total: total ?? 0 })"
              icon="i-lucide-check-check"
              color="neutral"
              variant="outline"
              size="sm"
              :disabled="busy"
              data-xk="table-select-all"
              @click="emit('selectAll')"
            />
            <UButton
              v-if="selection.count > 0"
              :label="t('ui.table.clear_selection')"
              icon="i-lucide-x"
              color="neutral"
              variant="outline"
              size="sm"
              :disabled="busy"
              data-xk="table-clear-selection"
              @click="emit('clear')"
            />
          </div>
          <USwitch
            :model-value="selection.showSelected"
            :label="t('ui.table.show_selected')"
            :disabled="busy || (selection.count === 0 && !selection.showSelected)"
            data-xk="table-show-selected"
            @update:model-value="emit('toggleShowSelected')"
          />
        </section>

        <section
          class="space-y-2"
          data-xk="bulk-progress"
        >
          <UProgress
            v-if="progress"
            :model-value="percent"
            :max="100"
            size="sm"
            aria-hidden="true"
          />
          <!-- Always mounted, so screen readers announce the text when a run starts. -->
          <p
            class="text-sm text-muted"
            aria-live="polite"
          >
            <span
              v-if="progress"
              data-xk="table-run-progress"
            >{{ t('ui.table.run_progress', { done: progress.done, total: progress.total }) }}</span>
          </p>
        </section>

        <section
          v-if="commands.length > 0"
          class="space-y-3"
        >
          <h3 class="text-xs font-semibold tracking-wide text-muted uppercase">
            {{ t('ui.table.actions') }}
          </h3>
          <p
            v-if="selection.count === 0"
            id="xk-bulk-hint"
            class="text-sm text-muted"
            data-xk="bulk-hint"
          >
            {{ t('ui.table.bulk_hint') }}
          </p>
          <div
            class="space-y-2"
            role="group"
            :aria-label="t('ui.table.bulk_actions')"
            :aria-describedby="selection.count === 0 ? 'xk-bulk-hint' : undefined"
            data-xk="table-bulk"
          >
            <UButton
              v-for="command in commands"
              :key="command.key"
              :color="command.color ?? 'neutral'"
              variant="soft"
              block
              :class="['items-start justify-start gap-3 p-3 text-start', command.className]"
              :loading="running === command.key"
              :disabled="busy || running !== undefined || selection.count === 0"
              :data-xk-bulk="command.key"
              @click="emit('run', command)"
            >
              <UIcon
                v-if="running !== command.key"
                :name="command.icon ?? 'i-lucide-zap'"
                class="mt-0.5 size-5 shrink-0"
              />
              <span class="min-w-0 flex-1">
                <span class="block font-medium">{{ command.title }}</span>
                <span
                  v-if="command.tooltip"
                  class="mt-0.5 block text-xs font-normal opacity-75"
                >{{ command.tooltip }}</span>
              </span>
              <UIcon
                :name="command.fields.length > 0 ? 'i-lucide-chevron-right' : 'i-lucide-play'"
                class="mt-0.5 size-4 shrink-0 opacity-60 rtl:-scale-x-100"
              />
            </UButton>
          </div>
        </section>
      </template>
    </template>
  </USlideover>
</template>
