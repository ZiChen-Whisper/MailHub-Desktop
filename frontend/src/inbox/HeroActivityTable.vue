<script setup lang="ts">
import { createElement } from 'react';
import type { Account, Schema } from '../workspace';
import { ActivityTable } from './ActivityTable';
import { useReactHost } from './useReactHost';
const props = defineProps<{
  jobs: Schema['Job'][];
  accounts: Account[];
  shortDate: (date: string) => string;
}>();
const emit = defineEmits<{ retry: [id: string] }>();
const host = useReactHost(() =>
  createElement(ActivityTable, {
    jobs: props.jobs,
    accounts: props.accounts,
    shortDate: props.shortDate,
    onRetry: (id) => emit('retry', id),
  }),
);
</script>
<template><div ref="host" class="activity-table-host" /></template>
