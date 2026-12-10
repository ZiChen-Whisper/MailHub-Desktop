<script setup lang="ts">
import { createElement, type ComponentPropsWithRef } from 'react';
import { Surface } from '@heroui/react';
import { shallowRef } from 'vue';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  class?: string;
  as?: 'div' | 'section';
  variant?: 'default' | 'secondary' | 'tertiary' | 'transparent';
}>();
const target = shallowRef<HTMLElement | null>(null);
const attach = (el: HTMLElement | null) => {
  target.value = el;
};
const host = useReactHost(() =>
  createElement(Surface<'section'>, {
    className: props.class,
    ref: attach,
    variant: props.variant,
    children: null,
    render:
      props.as === 'section'
        ? (surfaceProps: ComponentPropsWithRef<'section'>) => createElement('section', surfaceProps)
        : undefined,
  }),
);
</script>
<template>
  <div ref="host" class="react-slot-host" />
  <Teleport v-if="target" :to="target"><slot /></Teleport>
</template>
