<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UEditor from '@nuxt/ui/components/Editor.vue'
import UEditorToolbar from '@nuxt/ui/components/EditorToolbar.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'
import { computed, ref } from 'vue'
import { useXitekitI18n } from '../../context'
import type { Field } from '../../spec'
import { isMasked } from '../../security/masked'
import { EDITOR_SIZE_CLASS, editorAttributes, editorSizeStyle, editorText, markdownToolbar, pixels } from '../editor'
import FieldShell from '../FieldShell.vue'
import type { FieldComponentEmits, FieldComponentProps } from '../types'

/**
 * `type: "markdown"`: the value is Markdown source (a string). Two modes,
 * starting with `initialEditType` (default `markdown`): the source in a
 * textarea with a preview (`previewStyle`: `tab`, the default, switches
 * between writing and preview; `vertical` shows both side by side), and a
 * visual editor (Nuxt UI `UEditor` in Markdown mode, toolbar from
 * `toolbarItems`). The preview is the same editor, read-only: Markdown and
 * any HTML in it are parsed into the editor's schema, never inserted as
 * markup. `height` is in pixels. A readonly or disabled field shows the
 * source read-only and its preview; a masked field its mask.
 */
type MarkdownFieldSpec = Extract<Field, { type: 'markdown' }>

const props = defineProps<FieldComponentProps<MarkdownFieldSpec>>()
const emit = defineEmits<FieldComponentEmits>()
const { t } = useXitekitI18n()

const masked = computed(() => isMasked(props.field.masked))
const editable = computed(() => props.field.disabled !== true && props.field.readonly !== true)
const mode = ref<'markdown' | 'wysiwyg'>(props.field.initialEditType === 'wysiwyg' ? 'wysiwyg' : 'markdown')
const visual = computed(() => mode.value === 'wysiwyg' && editable.value)
const vertical = computed(() => props.field.previewStyle === 'vertical')
const previewing = ref(false)
const items = computed(() => markdownToolbar(props.field))
const height = computed(() => pixels(props.field.height))
const size = computed(() => editorSizeStyle({ height: props.field.height }))
const source = computed(() => editorText(props.values[props.field.name]))
const id = computed(() => `xk-${props.form.id}-${props.field.name}`)

function update(value: unknown): void {
  const next = typeof value === 'string' ? value : ''
  if (next !== source.value) {
    emit('update', props.field.name, next)
  }
}

function toggleVisual(): void {
  mode.value = mode.value === 'wysiwyg' ? 'markdown' : 'wysiwyg'
  previewing.value = false
}

// UEditor hands its attributes to the editable element once, when the
// editor is created: a change of them remounts it.
function attrs(invalid: boolean): Record<string, string> {
  return editorAttributes({ id: id.value, label: props.label, invalid, editable: true })
}

function previewAttrs(): Record<string, string> {
  return { ...editorAttributes({ id: `${id.value}-preview`, label: `${props.label} (${t('ui.form.markdown_preview')})`, invalid: false, editable: false }), role: 'document' }
}
</script>

<template>
  <FieldShell
    v-slot="{ invalid }"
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
      :style="size"
      :data-xk-mode="visual ? 'wysiwyg' : 'markdown'"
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
          data-xk="markdown-visual"
          @click="toggleVisual"
        />
      </div>
      <UEditor
        v-if="visual"
        v-slot="{ editor }"
        :key="JSON.stringify(attrs(invalid))"
        :model-value="source"
        content-type="markdown"
        :image="false"
        :mention="false"
        :placeholder="field.placeholder ?? undefined"
        v-bind="attrs(invalid)"
        class="w-full rounded-md border border-default"
        :ui="{ base: EDITOR_SIZE_CLASS }"
        data-xk="markdown-editor"
        @update:model-value="update"
      >
        <UEditorToolbar
          v-if="items.length > 0"
          :editor="editor"
          :items="items"
          class="border-b border-default px-1 py-1"
          data-xk="editor-toolbar"
        />
      </UEditor>
      <div
        v-else
        :class="vertical ? 'grid gap-2 sm:grid-cols-2' : ''"
      >
        <UTextarea
          v-if="vertical || !previewing || !editable"
          v-show="vertical || !previewing"
          :id="id"
          :model-value="source"
          :name="field.name"
          :rows="10"
          :placeholder="field.placeholder ?? undefined"
          :required="field.required"
          :disabled="field.disabled"
          :readonly="!editable || undefined"
          :aria-invalid="invalid || undefined"
          :style="height ? { height } : undefined"
          class="w-full font-mono"
          :ui="{ base: 'font-mono' }"
          data-xk="markdown-source"
          @update:model-value="update"
        />
        <UEditor
          v-if="vertical || previewing || !editable"
          :key="JSON.stringify(previewAttrs())"
          :model-value="source"
          content-type="markdown"
          :editable="false"
          :image="false"
          :mention="false"
          v-bind="previewAttrs()"
          class="w-full rounded-md border border-default"
          :ui="{ base: EDITOR_SIZE_CLASS }"
          data-xk="markdown-rendered"
        />
      </div>
    </div>
  </FieldShell>
</template>
