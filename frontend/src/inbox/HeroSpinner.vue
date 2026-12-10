<script setup lang="ts">
import { createElement as h } from 'react';
import { Spinner } from '@heroui/react';
import { useReactHost } from './useReactHost';
const props = defineProps<{ label: string }>();
const host = useReactHost(() => h(Spinner, { size: 'sm', 'aria-label': props.label }));
</script>
<template><span ref="host" class="react-slot-host" /></template>
