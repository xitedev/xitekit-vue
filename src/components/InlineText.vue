<script setup lang="ts">
import { computed, h, type VNode } from 'vue'
import { inlineNodes, type InlineNode } from '../security/inline'

/**
 * Inline text (§8.2): `<b>`, `<i>` and `<a href>` (display links only,
 * `safeHref`, opened in a new tab so unsaved input beside the text
 * survives) rendered as elements, everything else as escaped text.
 */
const props = defineProps<{
  text?: string | null
}>()

function render(nodes: InlineNode[]): (VNode | string)[] {
  return nodes.map((node) => {
    if ('text' in node) {
      return node.text
    }
    if (node.tag === 'a') {
      return node.href === undefined
        ? h('span', render(node.children))
        : h('a', { href: node.href, target: '_blank', rel: 'noopener noreferrer', class: 'text-primary underline' }, render(node.children))
    }
    return h(node.tag, render(node.children))
  })
}

const content = computed(() => render(inlineNodes(props.text)))
const Content = () => content.value
</script>

<template>
  <Content />
</template>
