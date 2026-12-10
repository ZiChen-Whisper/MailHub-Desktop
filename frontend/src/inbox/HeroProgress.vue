<script setup lang="ts">
import { createElement as h } from 'react';
import { ProgressBar } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{ label: string; value: number; total: number; valueLabel: string }>();
const host = useReactHost(() =>
  h(
    ProgressBar,
    {
      'aria-label': props.label,
      value: props.value,
      maxValue: props.total,
      valueLabel: props.valueLabel,
      size: 'sm',
    },
    h(ProgressBar.Track, null, h(ProgressBar.Fill)),
  ),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
