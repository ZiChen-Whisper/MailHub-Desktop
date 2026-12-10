<script setup lang="ts">
import { createElement as h } from 'react';
import { Chip } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{
  label: string;
  color?: 'default' | 'success' | 'danger' | 'warning' | 'accent';
}>();
const host = useReactHost(() =>
  h(Chip, {
    size: 'sm',
    variant: 'soft',
    color: props.color,
    children: h(Chip.Label, null, props.label),
  }),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
