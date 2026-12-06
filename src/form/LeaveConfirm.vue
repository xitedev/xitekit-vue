<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useXitekitI18n } from '../context'
import CommandConfirm from '../table/CommandConfirm.vue'
import { confirmLeave, leaveConfirm, pendingLeave, stayOnPage } from './leaveGuard'

/**
 * The "leave this page?" question of the unsaved-changes guard (D73 item
 * 11). Several forms may mount one; only the first mounted shows it.
 */
const { t } = useXitekitI18n()
const id = Symbol('leave-confirm')
// On mount only: a server render never unmounts, so it must not register.
onMounted(() => owners.push(id))
onBeforeUnmount(() => owners.splice(owners.indexOf(id), 1))
const confirm = computed(() => (owners[0] === id && pendingLeave.value !== undefined ? leaveConfirm(t) : undefined))
</script>

<script lang="ts">
import { reactive } from 'vue'

const owners = reactive<symbol[]>([])
</script>

<template>
  <CommandConfirm
    :confirm="confirm"
    @confirm="confirmLeave"
    @cancel="stayOnPage"
  />
</template>
