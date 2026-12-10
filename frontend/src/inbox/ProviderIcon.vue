<script setup lang="ts">
import { computed } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import { providerLogo, type ProviderIdentity } from './providerLogo';

const props = withDefaults(defineProps<{ provider: ProviderIdentity; size?: number }>(), {
  size: 24,
});
const src = computed(() => providerLogo(props.provider));
</script>

<template>
  <img v-if="src" :src="src" alt="" :width="size" :height="size" />
  <AppIcon v-else name="mail" :size="size" />
</template>
