<script setup lang="ts">
import { createElement as h } from 'react';
import { Meter } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{ label: string; value: number; total: number; valueLabel: string }>();
const host = useReactHost(() =>
  h(
    Meter,
    {
      'aria-label': props.label,
      value: props.value,
      maxValue: props.total,
      valueLabel: props.valueLabel,
      size: 'sm',
    },
    h(Meter.Track, null, h(Meter.Fill)),
  ),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
