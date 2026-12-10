<script setup lang="ts">
import { createElement } from 'react';
import type { Schema } from '../workspace';
import { ProviderChoices } from './AccountWizard';
import { useReactHost } from './useReactHost';
const props = defineProps<{
  providers: Schema['Provider'][];
  selected: number;
}>();
const emit = defineEmits<{ select: [index: number] }>();
const host = useReactHost(() =>
  createElement(ProviderChoices, {
    items: props.providers,
    selected: props.selected,
    onSelect: (index) => emit('select', index),
  }),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
<style>
.mail-providers {
  gap: 4px;
}
.mail-providers .radio__content {
  display: flex;
  flex-direction: row;
  align-items: center;
  width: 100%;
  justify-content: space-between;
  min-height: 44px;
  padding: 8px 12px;
}
.mail-provider-name {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
</style>
