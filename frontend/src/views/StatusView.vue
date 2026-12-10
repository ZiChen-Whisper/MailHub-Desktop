<script setup lang="ts">
import HeroSurface from '../inbox/HeroSurface.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { inject, ref } from 'vue';
import { ApiError, createApiClient } from '@/api/client';

const code = inject<string | null>('bootstrapCode', null);
let token: string | undefined;
const request = createApiClient({ bridgeToken: () => token, sessionToken: () => undefined });
const rows = ref<{ subject: string }[]>([]);
const status = ref('等待检查');
const detail = ref('');
const busy = ref(false);
async function check() {
  busy.value = true;
  try {
    if (!token) {
      if (!code)
        throw new ApiError(
          'BOOTSTRAP_MISSING',
          '启动链接缺少临时引导码',
          '请运行启动脚本，不要手工刷新旧链接',
        );
      const access = await request<{ bridgeToken: string }>(
        '/_engineering/bootstrap',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        },
        'none',
      );
      token = access.bridgeToken;
    }
    const result = await request<{ items: { subject: string }[]; sqliteVersion: string }>(
      '/_engineering/items',
      {},
      'bridge',
    );
    rows.value = result.items;
    detail.value = `SQLite ${result.sqliteVersion} · 仅合成数据`;
    status.value = '工程联通成功';
  } catch (error) {
    status.value = error instanceof ApiError ? error.message : '本地请求失败';
    detail.value = error instanceof ApiError ? error.action : '请查看脱敏检查记录';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <main>
    <HeroSurface class="engine-status">
      <h1>邮汇 MailHub</h1>
      <p>本地服务连接检查</p>
      <HeroButton class="button primary" :disabled="busy" @click="check">检查工程联通</HeroButton>
      <p role="status">{{ status }}</p>
      <p>{{ detail }}</p>
      <ul>
        <li v-for="row in rows" :key="row.subject">{{ row.subject }}</li>
      </ul>
    </HeroSurface>
  </main>
</template>

<style scoped>
main {
  max-width: 48rem;
  margin: 4rem auto;
  padding-inline: 16px;
}
:global(.engine-status) {
  padding: clamp(16px, 4vw, 32px);
  font-family: system-ui, sans-serif;
  color: var(--foreground);
  border-radius: 16px;
  box-shadow: var(--surface-shadow);
  display: grid;
  gap: 16px;
  justify-items: start;
}
</style>
