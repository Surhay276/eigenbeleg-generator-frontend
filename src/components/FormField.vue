<script setup lang="ts">
// Ein Feld aller Formulare: Name im Feld, Eingabe im Slot, darunter Hilfetext oder Fehlermeldung
defineProps<{ label: string; name: string; hint?: string; error?: string }>()
</script>

<template>
  <label class="field">
    <span class="name">{{ label }}</span>
    <slot />
    <span v-if="error" class="field-error" :data-test="`error-${name}`">
      {{ error }} <slot name="error-link" />
    </span>
    <small v-else-if="hint || $slots.hint"
      ><slot name="hint">{{ hint }}</slot></small
    >
  </label>
</template>

<style scoped>
.field {
  position: relative;
  display: grid;
  align-content: start;
  gap: 6px;
  min-width: 0;
}

/* deckt beim Scrollen im mehrzeiligen Feld den Text darunter ab */
.name {
  position: absolute;
  top: 1px;
  left: 1px;
  z-index: 1;
  max-width: calc(100% - 2px);
  padding: 7px 15px 0;
  border-radius: var(--radius-field) var(--radius-field) 0 0;
  background: var(--surface);
  color: var(--text-2);
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field :slotted(:is(input, select, textarea)) {
  width: 100%;
  min-width: 0;
  min-height: 56px;
  padding: 23px 15px 7px;
  border: 1px solid var(--field-border);
  border-radius: var(--radius-field);
  background: var(--surface);
  color: var(--text);
  font-size: 1rem;
  line-height: 1.5rem;
  transition: border-color 120ms var(--ease);
}

.field :slotted(textarea) {
  display: block;
  resize: vertical;
}

.field :slotted(select) {
  appearance: none;
  padding-right: 40px;
  background: var(--surface)
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%237d8680' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")
    right 12px center / 20px no-repeat;
  cursor: pointer;
}

.field :slotted(input[type='file']) {
  padding: 27px 15px 11px;
  font-size: 0.875rem;
  color: var(--muted);
  cursor: pointer;
}

.field :slotted(input[type='file'])::file-selector-button {
  margin-right: 12px;
  padding: 6px 14px;
  border: 0;
  border-radius: var(--radius-full);
  background: var(--surface-3);
  color: var(--accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.field :slotted(::placeholder) {
  color: var(--muted);
  opacity: 1;
}

.field :slotted(:is(input, select, textarea):focus-visible) {
  outline: 2px solid transparent;
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.field :slotted([aria-invalid='true']) {
  border-color: var(--error);
}

.field :slotted([aria-invalid='true']:focus-visible) {
  border-color: var(--error);
  box-shadow: 0 0 0 1px var(--error);
}

small,
.field-error {
  padding-left: 16px;
  font-size: 0.875rem;
  line-height: 1.43;
  color: var(--muted);
}

.field-error {
  color: var(--error);
}
</style>
