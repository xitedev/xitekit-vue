<script setup lang="ts">
import type { Form } from '../spec'
import ProfilePresetBlock from './ProfilePresetBlock.vue'

/** The `profile.sessions` block on an application's own profile page; see ProfilePresetBlock. */
defineProps<{
  form: Form
  errors?: Record<string, string | string[]>
}>()
</script>

<template>
  <ProfilePresetBlock
    :form="form"
    preset="profile.sessions"
    :errors="errors"
  />
</template>
