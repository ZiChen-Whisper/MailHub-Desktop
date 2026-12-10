<script setup lang="ts">
import { createElement as h } from 'react';
import { SearchField, Kbd } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{ modelValue: string; shortcut: string }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; submit: [value: string] }>();
const host = useReactHost(() =>
  h(
    SearchField,
    {
      'aria-label': '搜索所有邮箱',
      value: props.modelValue,
      onChange: (value: string) => emit('update:modelValue', value),
      onSubmit: (value: string) => emit('submit', value),
    },
    h(
      SearchField.Group,
      null,
      h(SearchField.SearchIcon),
      h(SearchField.Input, { placeholder: '搜索所有邮箱中的邮件' }),
      h(SearchField.ClearButton, { 'aria-label': '清除搜索' }),
      h(Kbd, { 'aria-hidden': true, children: h(Kbd.Content, { children: props.shortcut }) }),
    ),
  ),
);
</script>
<template><div ref="host" class="global-search" /></template>
