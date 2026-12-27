<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed } from 'vue'
import { usePhoneScreen } from '../screen'
import { commandIcon, commandIconRtlClass } from '../table/commandMenu'
import CommandsMenu from '../table/CommandsMenu.vue'
import type { RowCommand } from '../table/commands'
import { commandId } from '../table/useTableCommands'

/**
 * The record's commands as buttons; `compact` hides labels of icon buttons
 * on phones (the page-actions area). On a phone more than two commands fold
 * into one "More actions" menu, so they do not wrap and stretch the page;
 * one or two are icon buttons (a stand-in icon when the server sent none).
 */
const props = defineProps<{
  commands: readonly RowCommand[]
  disabled?: boolean
  running?: string
  compact?: boolean
}>()
const emit = defineEmits<{ activate: [item: RowCommand] }>()
const phone = usePhoneScreen()
const folded = computed(() => phone.value && props.commands.length > 2)
</script>

<template>
  <div
    class="flex flex-wrap items-center justify-end gap-2"
    data-xk="detail-commands"
  >
    <CommandsMenu
      v-if="folded"
      :commands="commands"
      :disabled="disabled"
      :running="running"
      @activate="emit('activate', $event)"
    />
    <template v-else>
      <template
        v-for="item in commands"
        :key="`${item.kind}:${item.command.key}`"
      >
        <!-- An action, or a link with confirm, is a button: nothing opens a confirmed link without the confirmation. -->
        <UButton
          v-if="item.kind !== 'link' || item.command.confirm"
          type="button"
          :label="phone ? undefined : item.command.title"
          :icon="phone ? commandIcon(item) : item.command.icon"
          :title="item.command.description"
          :class="[item.command.className, phone ? commandIconRtlClass(item) : undefined]"
          :color="item.command.color ?? 'primary'"
          :disabled="disabled"
          :loading="item.kind === 'action' && running === commandId(item)"
          :aria-label="compact || phone ? item.command.title : undefined"
          :ui="compact && item.command.icon ? { label: 'hidden sm:inline' } : undefined"
          size="sm"
          class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
          :data-xk-command="item.command.key"
          :data-xk-command-kind="item.kind"
          @click="emit('activate', item)"
        />
        <UButton
          v-else
          :to="item.href"
          :target="item.command.newTab ? '_blank' : undefined"
          :rel="item.command.newTab ? 'noopener noreferrer' : undefined"
          :label="phone ? undefined : item.command.title"
          :icon="phone ? commandIcon(item) : item.command.icon"
          :title="item.command.description"
          :class="[item.command.className, phone ? commandIconRtlClass(item) : undefined]"
          :color="item.command.color ?? 'neutral'"
          variant="outline"
          :disabled="disabled"
          :aria-label="compact || phone ? item.command.title : undefined"
          :ui="compact && item.command.icon ? { label: 'hidden sm:inline' } : undefined"
          size="sm"
          class="max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
          :data-xk-command="item.command.key"
          data-xk-command-kind="link"
        />
      </template>
    </template>
  </div>
</template>
