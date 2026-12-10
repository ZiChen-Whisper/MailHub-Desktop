<script setup lang="ts" generic="T extends string">
import { createElement } from 'react';
import { MailSelect } from './FormChoices';
import { useReactHost } from './useReactHost';
const props = defineProps<{
  modelValue: T;
  label: string;
  items: { value: T; label: string }[];
  disabled?: boolean;
  placeholder?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: T] }>();
const host = useReactHost(() =>
  createElement(MailSelect, {
    ...props,
    value: props.modelValue,
    onChange: (key) => {
      const item = props.items.find((item) => item.value === key);
      if (item) emit('update:modelValue', item.value);
    },
  }),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
