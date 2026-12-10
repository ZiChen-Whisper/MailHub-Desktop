<script setup lang="ts">
import { confirmAction } from '../inbox/confirmAction';
import HeroSurface from '../inbox/HeroSurface.vue';
import HeroMeter from '../inbox/HeroMeter.vue';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroField from '../inbox/HeroField.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { computed, ref, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import {
  state,
  json,
  request,
  toast,
  showError,
  refreshWorkspace,
  forgetUser,
  bytes,
  type Schema,
} from '../workspace';
const clientFile = ref<HTMLInputElement | null>(null);
const minutes = ref(10);
const cacheMb = ref(500);
const busy = ref(false);
const currentPassword = ref('');
const newPassword = ref('');
const storedMinutes = computed(() => state.settings?.syncIntervalMinutes);
const storedLimit = computed(() => state.settings && state.settings.cacheLimitBytes / 1_000_000);
watch(
  storedMinutes,
  (next, previous) => {
    if (next != null && (previous == null || minutes.value === previous)) minutes.value = next;
  },
  { immediate: true },
);
watch(
  storedLimit,
  (next, previous) => {
    if (next != null && (previous == null || cacheMb.value === previous)) cacheMb.value = next;
  },
  { immediate: true },
);
const changed = computed(
  () => minutes.value !== storedMinutes.value || cacheMb.value !== storedLimit.value,
);
async function save() {
  busy.value = true;
  try {
    state.settings = await json<Schema['Settings']>('/settings', 'PATCH', {
      syncIntervalMinutes: minutes.value,
      cacheLimitBytes: Math.round(cacheMb.value * 1_000_000),
    });
    toast('同步与缓存设置已保存', 'success');
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
async function clear(all: boolean) {
  if (
    !(await confirmAction(
      all ? '清除已同步邮件' : '清除阅读缓存',
      all
        ? '清除本用户已同步的邮件、附件缓存与搜索索引？账号配置和草稿会保留，并暂停自动补拉。'
        : '清除已缓存的阅读正文？邮件头、搜索索引和草稿都会保留，断网时这些正文将无法阅读。',
    ))
  )
    return;
  busy.value = true;
  try {
    await json(all ? '/settings/mail-data/clear' : '/settings/body-cache', all ? 'POST' : 'DELETE');
    await refreshWorkspace();
    toast(all ? '本地邮件已清除，自动同步已暂停' : '阅读缓存已清除，搜索索引仍保留', 'success');
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
async function importClient(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  busy.value = true;
  try {
    if (file.size > 65536) throw new Error('客户端配置文件应小于64KB');
    const body: unknown = JSON.parse(await file.text());
    await json('/settings/oauth-client', 'PUT', body);
    await refreshWorkspace();
    toast('Google 客户端配置已保存', 'success');
  } catch (error) {
    showError(error);
  } finally {
    input.value = '';
    busy.value = false;
  }
}
async function changePassword() {
  busy.value = true;
  try {
    await json('/users/current/password', 'PUT', {
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
    });
    currentPassword.value = '';
    newPassword.value = '';
    forgetUser();
    state.users = await request<Schema['User'][]>('/users', {}, 'bridge');
    toast('密码已更新，请使用新密码重新登录', 'success');
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
async function deleteUser() {
  const password = await confirmAction(
    '删除本地用户',
    '删除本地用户会清除该用户的账号、草稿和邮件，无法撤销。',
    true,
  );
  if (!password) return;
  busy.value = true;
  try {
    await json('/users/current', 'DELETE', { userId: state.user?.userId, password });
    forgetUser();
    state.users = await request<Schema['User'][]>('/users', {}, 'bridge');
    toast('该本地用户及其数据已删除');
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="page-content settings-page">
    <div class="page-heading">
      <h1>设置与隐私</h1>
    </div>
    <div class="settings-columns">
      <div class="settings-main">
        <HeroSurface as="section" variant="transparent" class="settings-card">
          <div class="section-title">
            <AppIcon name="sync" />
            <div>
              <h2>同步与缓存</h2>
            </div>
          </div>
          <form @submit.prevent="save">
            <div class="setting-row">
              <div>
                <strong>自动同步间隔</strong>
                <p>锁定后暂停同步，解锁后恢复。</p>
              </div>
              <HeroField
                v-model.number="minutes"
                aria-label="自动同步间隔"
                type="number"
                min="5"
                max="60"
                required
                suffix="分钟"
              />
            </div>
            <div class="setting-row">
              <div>
                <strong>正文缓存上限</strong>
                <p>先清理久未阅读的正文，保留邮件头和索引。</p>
              </div>
              <HeroField
                v-model.number="cacheMb"
                aria-label="正文缓存上限"
                type="number"
                min="0.001"
                step="0.001"
                required
                suffix="MB"
              />
            </div>
            <div class="cache-meter">
              <HeroMeter
                label="正文缓存用量"
                :value="state.settings?.cacheUsedBytes ?? 0"
                :total="state.settings?.cacheLimitBytes || 500_000_000"
                :value-label="
                  bytes(state.settings?.cacheUsedBytes ?? 0) +
                  ' / ' +
                  bytes(state.settings?.cacheLimitBytes || 500_000_000)
                "
              />
              <p>
                已用 {{ bytes(state.settings?.cacheUsedBytes ?? 0)
                }}<span>上限 {{ bytes(state.settings?.cacheLimitBytes ?? 500_000_000) }}</span>
              </p>
            </div>
            <HeroNotice
              v-if="state.settings?.autoSyncPaused"
              status="accent"
              description="自动同步已暂停。点击工作台的“同步”可恢复补拉。"
            />
            <HeroButton class="button primary small" type="submit" :disabled="busy || !changed"
              >保存设置</HeroButton
            >
          </form>
        </HeroSurface>
        <HeroSurface as="section" variant="transparent" class="settings-card">
          <div class="section-title">
            <AppIcon name="shield" />
            <div>
              <h2>Google 授权配置</h2>
            </div>
          </div>
          <p
            v-if="!state.demo && !state.settings?.hasGoogleOAuthClient"
            class="setting-description"
          >
            在 Google Cloud 创建桌面应用 OAuth 客户端，将邮箱加入测试用户，再导入下载的 JSON 文件。
          </p>
          <div class="button-row">
            <HeroButton
              class="button secondary small"
              :disabled="state.demo || busy"
              @click="clientFile?.click()"
              ><AppIcon name="file" :size="16" />{{
                state.settings?.hasGoogleOAuthClient ? '替换客户端 JSON' : '导入客户端 JSON'
              }}</HeroButton
            >
            <input
              ref="clientFile"
              type="file"
              hidden
              accept=".json,application/json"
              :disabled="state.demo || busy"
              @change="importClient"
            />
            <span class="field-note">{{
              state.demo
                ? '仅正式版可导入'
                : state.settings?.hasGoogleOAuthClient
                  ? '已配置'
                  : '未配置'
            }}</span>
          </div>
        </HeroSurface>
        <HeroSurface as="section" variant="transparent" class="settings-card">
          <div class="section-title">
            <AppIcon name="lock" />
            <div>
              <h2>本地用户密码</h2>
              <p>更换后所有旧会话立即失效。</p>
            </div>
          </div>
          <form class="password-form" @submit.prevent="changePassword">
            <label
              >当前密码<HeroField
                v-model="currentPassword"
                type="password"
                autocomplete="current-password"
                required /></label
            ><label
              >新密码<HeroField
                v-model="newPassword"
                type="password"
                autocomplete="new-password"
                minlength="10"
                maxlength="128"
                placeholder="至少 10 个字符"
                required /></label
            ><HeroButton
              class="button secondary small"
              type="submit"
              :disabled="busy || !currentPassword || newPassword.length < 10"
            >
              更新密码并锁定
            </HeroButton>
          </form>
        </HeroSurface>
      </div>
      <aside class="settings-aside">
        <HeroSurface as="section" variant="transparent" class="settings-card compact">
          <h3>本机空间占用</h3>
          <dl>
            <div>
              <dt>阅读正文缓存</dt>
              <dd>{{ bytes(state.settings?.cacheUsedBytes ?? 0) }}</dd>
            </div>
            <div>
              <dt>索引文本</dt>
              <dd>{{ bytes(state.settings?.indexBytes ?? 0) }}</dd>
            </div>
            <div>
              <dt>附件文件</dt>
              <dd>{{ bytes(state.settings?.attachmentBytes ?? 0) }}</dd>
            </div>
            <div>
              <dt>用户数据库</dt>
              <dd>{{ bytes(state.settings?.databaseBytes ?? 0) }}</dd>
            </div>
            <div>
              <dt>数据库日志</dt>
              <dd>{{ bytes(state.settings?.walBytes ?? 0) }}</dd>
            </div>
          </dl>
          <p class="field-note">搜索索引已计入数据库大小。</p>
        </HeroSurface>
        <HeroSurface as="section" variant="transparent" class="settings-card compact data-actions">
          <h3>管理本地数据</h3>
          <HeroButton class="text-button" :disabled="busy" @click="clear(false)"
            ><AppIcon name="file" :size="16" />清除阅读缓存</HeroButton
          ><HeroButton class="text-button" :disabled="busy" @click="clear(true)"
            ><AppIcon name="mail" :size="16" />清除已同步邮件</HeroButton
          ><HeroButton class="text-button danger" :disabled="busy" @click="deleteUser">
            <AppIcon name="trash" :size="16" />删除当前本地用户
          </HeroButton>
        </HeroSurface>
      </aside>
    </div>
  </section>
</template>
<style>
.settings-page .mail-unit-field {
  width: 118px;
  flex: none;
}
.mail-unit-field .input-group__input {
  min-width: 0;
  text-align: end;
}
</style>
