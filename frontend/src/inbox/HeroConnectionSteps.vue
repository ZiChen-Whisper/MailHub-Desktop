<script setup lang="ts">
import { createElement } from 'react';
import { ConnectionSteps } from './AccountWizard';
import { useReactHost } from './useReactHost';
const props = defineProps<{ current: number; reauthorize: boolean }>();
const host = useReactHost(() => createElement(ConnectionSteps, props));
</script>
<template><span ref="host" class="react-slot-host" /></template>
<style>
.connection-steps.stepper {
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-border: var(--border);
  --color-muted: var(--muted);
  margin: 4px 0 24px;
}
</style>
