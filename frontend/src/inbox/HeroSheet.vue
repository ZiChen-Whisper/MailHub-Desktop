<script setup lang="ts">
import { shallowRef, useSlots } from 'vue';
import { createElement as h } from 'react';
import { Drawer } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{
  open: boolean;
  title: string;
  closeLabel?: string;
  canClose?: boolean;
}>();
const emit = defineEmits<{ close: [] }>();
const slots = useSlots();
const footer = shallowRef<HTMLDivElement | null>(null);
const attachFooter = (node: HTMLDivElement | null) => {
  footer.value = node;
};
const body = shallowRef<HTMLDivElement | null>(null);
const attachBody = (node: HTMLDivElement | null) => {
  body.value = node;
};
const host = useReactHost(() =>
  h(
    Drawer,
    {
      children: null,
      isOpen: props.open,
      onOpenChange: (open: boolean) => {
        if (!open && props.canClose) emit('close');
      },
    },
    h(
      Drawer.Backdrop,
      { isDismissable: false, isKeyboardDismissDisabled: !props.canClose },
      h(
        Drawer.Content,
        { placement: 'right', className: 'mail-sheet' },
        h(
          Drawer.Dialog,
          { 'aria-label': props.title },
          h(
            Drawer.Header,
            {},
            h(
              'div',
              { className: 'compose-title' },
              h(Drawer.Heading, {}, props.title),
              h(Drawer.CloseTrigger, {
                className: 'icon-button compose-close',
                'aria-label': props.closeLabel || '关闭',
                isDisabled: !props.canClose,
              }),
            ),
          ),
          h(Drawer.Body, {}, h('div', { ref: attachBody })),
          slots.footer ? h(Drawer.Footer, {}, h('div', { ref: attachFooter })) : null,
        ),
      ),
    ),
  ),
);
</script>
<template>
  <span ref="host" class="react-slot-host" />
  <Teleport v-if="body" :to="body"><slot /></Teleport>
  <Teleport v-if="footer" :to="footer"><slot name="footer" /></Teleport>
</template>
<style>
.mail-sheet .drawer__close-trigger {
  position: static;
}
</style>
