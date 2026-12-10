<script setup lang="ts">
import { shallowRef, useAttrs } from 'vue';
import { createElement, type ComponentProps } from 'react';
import { Button } from '@heroui/react';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  size?: ComponentProps<typeof Button>['size'];
  variant?: ComponentProps<typeof Button>['variant'];
}>();
const emit = defineEmits<{ click: [] }>();
const attrs = useAttrs();
const target = shallowRef<HTMLButtonElement | null>(null);
const attach = (node: HTMLButtonElement | null) => {
  target.value = node;
};
const host = useReactHost(() => {
  const { class: classes, ...rest } = Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== 'style'),
  );
  const className = String(classes || '');
  return createElement(Button, {
    ...rest,
    'aria-label':
      typeof rest['aria-label'] === 'string'
        ? rest['aria-label']
        : typeof rest.title === 'string'
          ? rest.title
          : undefined,
    ref: attach,
    className,
    type: props.type || 'button',
    isDisabled: props.disabled,
    size: props.size,
    variant:
      props.variant ??
      (className.split(' ').includes('primary')
        ? 'primary'
        : className.split(' ').includes('secondary')
          ? 'secondary'
          : 'ghost'),
    isIconOnly: className.includes('icon-button'),
    onPress: () => emit('click'),
  });
});
</script>
<template>
  <span ref="host" class="react-slot-host" /><Teleport v-if="target" :to="target"
    ><slot
  /></Teleport>
</template>
