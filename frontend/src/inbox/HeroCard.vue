<script setup lang="ts">
import { createElement } from 'react';
import { Card } from '@heroui/react';
import { shallowRef } from 'vue';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{ class?: string }>();
const target = shallowRef<HTMLDivElement | null>(null);
const attach = (el: HTMLDivElement | null) => {
  target.value = el;
};
const host = useReactHost(() => createElement(Card, { className: props.class, ref: attach, children: null }));
</script>
<template>
  <div ref="host" class="react-slot-host" />
  <Teleport v-if="target" :to="target"><slot /></Teleport>
</template>
