<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { useRoute } from 'vue-router';
import { createElement } from 'react';
import { useReactHost } from './useReactHost';
import { Confirmation, closeAction, pendingAction } from './confirmAction';
import { state } from '../workspace';
const route = useRoute();
watch(
  () => [state.user?.userId, route.path],
  () => closeAction(),
);
onBeforeUnmount(() => closeAction());
const props = defineProps<{ action: NonNullable<typeof pendingAction.value> }>();
const host = useReactHost(() => createElement(Confirmation, { action: props.action }));
</script>
<template><span ref="host" class="react-slot-host" /></template>
