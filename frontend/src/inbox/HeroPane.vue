<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watchEffect } from 'vue';
import { createRoot, type Root } from 'react-dom/client';
import { createElement } from 'react';
import { MailQueue, NavigationPane, type Navigation, type Queue } from './MailPanes';
const props = defineProps<{ model: Navigation | Queue }>();
const host = ref<HTMLElement | null>(null);
let root: Root | undefined;
let stop: (() => void) | undefined;
onMounted(() => {
  root = createRoot(host.value!);
  stop = watchEffect(() => {
    const p = props.model;
    root!.render(
      p.kind === 'navigation'
        ? createElement(NavigationPane, { p })
        : createElement(MailQueue, { p }),
    );
  });
});
onBeforeUnmount(() => {
  stop?.();
  root?.unmount();
});
</script>
<template><div ref="host" class="mh-react" :class="'mh-' + model.kind + '-host'" /></template>
