<script setup lang="ts">
import { createElement as h } from 'react';
import { Button, EmptyState } from '@heroui/react';
import { Clock, Envelope, FileText, Signal } from '@gravity-ui/icons';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  icon: 'mail' | 'draft' | 'clock' | 'offline';
  title: string;
  heading?: 'h2' | 'h3';
  description?: string;
  actionLabel?: string;
  actionVariant?: 'primary' | 'secondary';
  class?: string;
}>();
const emit = defineEmits<{ action: [] }>();
const icons = { mail: Envelope, draft: FileText, clock: Clock, offline: Signal };
const host = useReactHost(() =>
  h(
    EmptyState,
    { className: props.class },
    h(
      'span',
      { className: props.icon === 'mail' ? 'empty-letter' : 'empty-icon', 'aria-hidden': true },
      h(icons[props.icon], { className: 'mail-icon mh-state-glyph', width: 24, height: 24 }),
    ),
    h(props.heading ?? 'h3', null, props.title),
    props.description && h('p', null, props.description),
    props.actionLabel &&
      h(Button, { variant: props.actionVariant, onPress: () => emit('action') }, props.actionLabel),
  ),
);
</script>
<template><div ref="host" class="react-slot-host" /></template>
<style>
.empty-state .mh-state-glyph {
  display: block;
  background: none;
}
</style>
