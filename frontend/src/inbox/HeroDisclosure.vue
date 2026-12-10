<script setup lang="ts">
import { shallowRef } from 'vue';
import { createElement as h } from 'react';
import { Disclosure } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{ expanded: boolean; label: string }>();
const emit = defineEmits<{ 'update:expanded': [value: boolean] }>();
const target = shallowRef<HTMLDivElement | null>(null);
const attach = (node: HTMLDivElement | null) => {
  target.value = node;
};
const host = useReactHost(() =>
  h(
    Disclosure,
    {
      isExpanded: props.expanded,
      onExpandedChange: (value: boolean) => emit('update:expanded', value),
    },
    h(
      Disclosure.Heading,
      null,
      h(Disclosure.Trigger, { className: 'server-trigger' }, props.label, h(Disclosure.Indicator)),
    ),
    h(Disclosure.Content, null, h(Disclosure.Body, null, h('div', { ref: attach }))),
  ),
);
</script>
<template>
  <span ref="host" class="react-slot-host" /><Teleport v-if="target" :to="target"
    ><slot
  /></Teleport>
</template>
<style>
.server-trigger {
  display: flex;
  align-items: center;
  min-height: 40px;
  width: 100%;
  justify-content: space-between;
}
</style>
