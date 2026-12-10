<script setup lang="ts">
import { createElement as h } from 'react';
import { Avatar } from '@heroui/react';
import { useReactHost } from './useReactHost';
defineOptions({ inheritAttrs: false });
const props = defineProps<{ src: string; name: string; class?: string }>();
const host = useReactHost(() =>
  h(
    Avatar,
    { className: props.class },
    h(Avatar.Image, { src: props.src, alt: '' }),
    h(Avatar.Fallback, null, props.name.slice(0, 1)),
  ),
);
</script>
<template><span ref="host" class="react-slot-host" /></template>
