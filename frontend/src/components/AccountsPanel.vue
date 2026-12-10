<script setup lang="ts">
import { confirmAction } from '../inbox/confirmAction';
import HeroChip from '../inbox/HeroChip.vue';
import ProviderIcon from '../inbox/ProviderIcon.vue';
import HeroEmpty from '../inbox/HeroEmpty.vue';
import HeroCard from '../inbox/HeroCard.vue';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { ref } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  state,
  json,
  refreshWorkspace,
  showError,
  toast,
  providerName,
  errors,
  type Account,
} from '../workspace';
defineEmits<{ add: []; reauthorize: [account: Account] }>();
const busy = ref('');
const statuses: Record<string, string> = {
  authorized: '连接正常',
  syncing: '正在同步',
  retry: '等待重试',
  'auth-required': '需要重新授权',
  disabled: '已停用',
  removing: '正在移除',
};
async function toggle(account: Account) {
  busy.value = account.accountId;
  try {
    await json(`/accounts/${account.accountId}`, 'PATCH', { enabled: !account.enabled });
    await refreshWorkspace();
    toast(
      account.enabled ? '邮箱已停用，配置与缓存保留' : '邮箱已启用',
      'success',
      'enabled:' + account.accountId,
    );
  } catch (error) {
    showError(error);
  } finally {
    busy.value = '';
  }
}
async function remove(account: Account) {
  if (
    !(await confirmAction(
      '移除账号',
      `移除 ${account.address}？本机的该账号邮件、凭据与草稿将被清除，服务器邮件不受影响。`,
    ))
  )
    return;
  busy.value = account.accountId;
  try {
    const result = await json<{ state: string }>(`/accounts/${account.accountId}`, 'DELETE');
    await refreshWorkspace();
    toast(
      result.state === 'done'
        ? '邮箱已移除，本机数据已清除'
        : '邮箱已移除，文件占用解除后将继续清理缓存',
      'success',
    );
  } catch (error) {
    showError(error);
  } finally {
    busy.value = '';
  }
}
async function sync(account: Account) {
  busy.value = account.accountId;
  try {
    await json('/sync', 'POST', { accountId: account.accountId });
    await refreshWorkspace();
    toast('已加入同步队列');
  } catch (error) {
    showError(error);
  } finally {
    busy.value = '';
  }
}
</script>
<template>
  <section class="page-content accounts-page" :class="{ 'accounts-empty': !state.accounts.length }">
    <div class="page-heading">
      <h1>我的邮箱</h1>
      <HeroButton v-if="state.accounts.length" class="button primary" @click="$emit('add')">
        <AppIcon name="plus" :size="18" />添加邮箱
      </HeroButton>
    </div>
    <HeroCard v-if="state.accounts.length" class="account-list">
      <ul aria-label="已连接的邮箱">
        <li v-for="account in state.accounts" :key="account.accountId" class="account-card">
          <div class="account-card-header">
            <ProviderIcon :provider="account" :size="40" />
            <div class="account-identity">
              <div class="account-name">
                <h2>{{ providerName(account) }}</h2>
                <HeroChip
                  :label="statuses[account.status]"
                  :color="
                    !account.enabled
                      ? 'default'
                      : ['retry', 'auth-required'].includes(account.status)
                        ? 'warning'
                        : 'success'
                  "
                />
              </div>
              <div class="account-details">
                <span class="account-address">{{ account.address }}</span>
                <span v-if="account.authType === 'oauth2'">OAuth 2.0</span>
                <span
                  >{{
                    state.folders
                      .filter((f) => f.accountId === account.accountId && f.role === 'inbox')
                      .reduce((sum, f) => sum + f.unreadCount, 0)
                  }}
                  封未读</span
                >
              </div>
            </div>
          </div>
          <HeroNotice
            v-if="account.lastErrorCode"
            class="account-error"
            status="warning"
            :description="errors[account.lastErrorCode] ?? '连接待恢复，请核对配置或重新授权'"
          />
          <div class="account-card-actions">
            <HeroButton
              class="text-button"
              :disabled="!!busy || !account.enabled"
              @click="sync(account)"
            >
              <AppIcon name="sync" :size="15" />同步</HeroButton
            ><HeroButton
              class="text-button"
              :disabled="!!busy"
              @click="$emit('reauthorize', account)"
            >
              重新授权</HeroButton
            ><HeroButton
              class="text-button muted"
              :disabled="!!busy"
              :aria-label="account.enabled ? '停用' : '启用'"
              :title="account.enabled ? '暂停同步，保留本机邮件' : '恢复同步'"
              @click="toggle(account)"
            >
              {{ account.enabled ? '停用' : '启用' }}</HeroButton
            ><HeroButton
              class="icon-button danger"
              :disabled="!!busy"
              title="移除账号"
              @click="remove(account)"
            >
              <AppIcon name="trash" :size="16" />
            </HeroButton>
          </div>
        </li>
      </ul>
    </HeroCard>
    <HeroEmpty
      v-else
      class="full-empty"
      icon="mail"
      title="尚未连接邮箱"
      action-label="添加邮箱"
      @action="$emit('add')"
    />
  </section>
</template>
