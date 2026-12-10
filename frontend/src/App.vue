<script setup lang="ts">
import ConfirmationHost from './inbox/ConfirmationHost.vue';
import { pendingAction } from './inbox/confirmAction';
import ToastHost from './inbox/ToastHost';
import { inject, onMounted } from 'vue';
import AuthView from './components/AuthView.vue';
import StatusView from './views/StatusView.vue';
import { state, initialize } from './workspace';
const code = inject<string | null>('bootstrapCode', null);
onMounted(() => {
  void initialize(code);
});
</script>
<template>
  <StatusView v-if="state.engineering" />
  <RouterView v-else-if="state.user" />
  <AuthView v-else />
  <ConfirmationHost v-if="pendingAction" :action="pendingAction" />
  <ToastHost />
</template>
