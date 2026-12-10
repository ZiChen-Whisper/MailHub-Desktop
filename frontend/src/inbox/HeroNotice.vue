<script setup lang="ts">
import { createElement as h } from 'react';
import { Alert } from '@heroui/react';
import { shallowRef, useAttrs, useSlots } from 'vue';
import { useReactHost } from './useReactHost';

defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    status?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
    title?: string;
    description?: string;
  }>(),
  { status: 'default', title: '', description: '' },
);
const attrs = useAttrs();
const slots = useSlots();
const actions = shallowRef<HTMLDivElement | null>(null);
const attach = (node: HTMLDivElement | null) => {
  actions.value = node;
};
const host = useReactHost(() =>
  h(
    Alert,
    { children: null, status: props.status, className: String(attrs.class || '') },
    h(Alert.Indicator, { 'aria-hidden': true }),
    h(
      Alert.Content,
      null,
      h(
        'div',
        { role: attrs.role || (['warning', 'danger'].includes(props.status) ? 'alert' : 'status') },
        props.title ? h(Alert.Title, null, props.title) : null,
        props.description ? h(Alert.Description, null, props.description) : null,
      ),
      slots.default ? h('div', { ref: attach, className: 'mail-notice-actions' }) : null,
    ),
  ),
);
</script>
<template>
  <span ref="host" class="react-slot-host" />
  <Teleport v-if="actions" :to="actions"><slot /></Teleport>
</template>
