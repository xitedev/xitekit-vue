<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UEditor from '@nuxt/ui/components/Editor.vue'
import UEditorToolbar from '@nuxt/ui/components/EditorToolbar.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'
import { computed, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import { EDITOR_BASE_CLASS, EDITOR_SIZE_CLASS, EDITOR_TOOLBAR_CLASS, editorAttributes, editorSizeStyle, editorText, markdownToolbar, previewAttributes, unsupportedMarkdown } from '../editor'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'
import { EDITOR_STARTER_KIT, guardEditorLinks, useFieldEditor } from '../useFieldEditor'

/**
 * `type: "markdown"`: the value is Markdown source (a string). Two modes,
 * starting with `initialEditType` (default `markdown`): the source in a
 * textarea with a preview (`previewStyle`: `tab`, the default, switches
 * between writing and preview; `vertical` shows both side by side), and a
 * visual editor (Nuxt UI `UEditor` in Markdown mode, toolbar from
 * `toolbarItems`). The editor's schema has no tables, task lists, images or
 * HTML: a source with any of them (`unsupportedMarkdown`) stays in the
 * source editor, where nothing is lost, and the preview says it is
 * incomplete. The preview is the same editor, read-only: Markdown and any
 * HTML in it are parsed into the schema, never inserted as markup, and links
 * are kept only when safe. Only the user's edits change the value. `height`
 * is in pixels. A readonly or disabled field shows the source read-only and
 * its preview; a masked field its mask.
 */
type MarkdownFieldSpec = Extract<Field, { type: 'markdown' }>

const props = defineProps<FieldComponentProps<MarkdownFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const editable = computed(() => props.field.disabled !== true && props.field.readonly !== true)
const source = computed(() => editorText(props.values[props.field.name]))
const partial = computed(() => unsupportedMarkdown(source.value))
const mode = ref<'markdown' | 'wysiwyg'>(props.field.initialEditType === 'wysiwyg' ? 'wysiwyg' : 'markdown')
const visual = computed(() => mode.value === 'wysiwyg' && editable.value && !partial.value)
const vertical = computed(() => props.field.previewStyle === 'vertical')
const previewing = ref(false)
const showSource = computed(() => vertical.value || !previewing.value || !editable.value)
const showPreview = computed(() => vertical.value || previewing.value || !editable.value)
const items = computed(() => markdownToolbar(props.field, t))
const size = computed(() => editorSizeStyle({ height: props.field.height }))
const id = computed(() => `xk-${props.form.id}-${props.field.name}`)
const invalid = computed(() => (props.errors[props.field.name]?.length ?? 0) > 0)
const attrs = computed(() =>
  editorAttributes({ id: id.value, label: props.label, invalid: invalid.value, editable: true, required: props.field.required === true }),
)
const preview = computed(() => previewAttributes({ id: `${id.value}-preview`, label: `${props.label} (${t('ui.form.markdown_preview')})` }))
const { editorRef, fromUser, handlers } = useFieldEditor(attrs, () => props.values[props.field.name])

function update(value: unknown): void {
  const next = typeof value === 'string' ? value : ''
  if (next !== source.value) {
    emit('update', props.field.name, next)
  }
}

function updateVisual(value: unknown): void {
  if (fromUser()) {
    update(value)
  }
}

function toggleVisual(): void {
  mode.value = visual.value ? 'markdown' : 'wysiwyg'
  previewing.value = false
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid: shellInvalid }"
    :field="field"
    :label="label"
    :errors="errors"
  >
    <UInput
      v-if="masked"
      :id="id"
      :model-value="source"
      :name="field.name"
      readonly
      class="w-full"
      data-xk-masked=""
    />
    <div
      v-else
      class="w-full space-y-2"
      :data-xk-markdown="field.name"
      :data-xk-mode="visual ? 'wysiwyg' : 'markdown'"
      :style="size"
      @click.capture="guardEditorLinks"
    >
      <div
        v-if="editable"
        class="flex flex-wrap items-center gap-1"
      >
        <template v-if="!visual && !vertical">
          <UButton
            :label="t('ui.form.markdown_write')"
            size="xs"
            :color="previewing ? 'neutral' : 'primary'"
            :variant="previewing ? 'ghost' : 'soft'"
            :aria-pressed="!previewing"
            data-xk="markdown-write"
            @click="previewing = false"
          />
          <UButton
            :label="t('ui.form.markdown_preview')"
            size="xs"
            :color="previewing ? 'primary' : 'neutral'"
            :variant="previewing ? 'soft' : 'ghost'"
            :aria-pressed="previewing"
            data-xk="markdown-preview"
            @click="previewing = true"
          />
        </template>
        <UButton
          class="ms-auto"
          icon="i-lucide-wand-sparkles"
          :label="t('ui.form.markdown_visual')"
          size="xs"
          :color="visual ? 'primary' : 'neutral'"
          :variant="visual ? 'soft' : 'ghost'"
          :aria-pressed="visual"
          :disabled="partial"
          data-xk="markdown-visual"
          @click="toggleVisual"
        />
      </div>
      <UAlert
        v-if="partial"
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        :description="t('ui.form.markdown_partial')"
        data-xk="markdown-partial"
      />
      <UEditor
        v-if="visual"
        ref="editorRef"
        v-slot="{ editor }"
        :model-value="source"
        content-type="markdown"
        :starter-kit="EDITOR_STARTER_KIT"
        :image="false"
        :mention="false"
        :handlers="handlers"
        :placeholder="field.placeholder ?? undefined"
        v-bind="attrs"
        class="w-full rounded-md border border-default"
        :ui="{ base: EDITOR_BASE_CLASS }"
        data-xk="markdown-editor"
        @update:model-value="updateVisual"
      >
        <UEditorToolbar
          v-if="items.length > 0"
          :editor="editor"
          :items="items"
          :class="EDITOR_TOOLBAR_CLASS"
          data-xk="editor-toolbar"
        />
      </UEditor>
      <div
        v-else
        :class="vertical ? 'grid gap-2 sm:grid-cols-2' : 'space-y-2'"
      >
        <UTextarea
          v-show="showSource"
          :id="id"
          :model-value="source"
          :name="field.name"
          :rows="10"
          :placeholder="field.placeholder ?? undefined"
          :required="field.required"
          :disabled="field.disabled"
          :readonly="!editable || undefined"
          :aria-invalid="shellInvalid || undefined"
          class="w-full"
          :ui="{ base: `font-mono ${EDITOR_SIZE_CLASS}` }"
          data-xk="markdown-source"
          @update:model-value="update"
        />
        <UEditor
          v-if="showPreview"
          :model-value="source"
          content-type="markdown"
          :editable="false"
          :starter-kit="EDITOR_STARTER_KIT"
          :image="false"
          :mention="false"
          v-bind="preview"
          class="w-full rounded-md border border-default"
          :ui="{ base: EDITOR_BASE_CLASS }"
          data-xk="markdown-rendered"
        />
      </div>
    </div>
  </FieldShell>
</template>
