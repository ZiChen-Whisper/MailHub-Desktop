<script setup lang="ts">
import { createElement } from 'react';
import { MailCheck } from './FormChoices';
import { useReactHost } from './useReactHost';
const props = defineProps<{ modelValue: boolean; label: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
const host = useReactHost(() =>
  createElement(MailCheck, {
    label: props.label,
    value: props.modelValue,
    onChange: (value) => emit('update:modelValue', value),
  }),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
