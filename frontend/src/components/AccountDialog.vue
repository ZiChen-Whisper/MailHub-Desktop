<script setup lang="ts">
import HeroConnectionSteps from '../inbox/HeroConnectionSteps.vue';
import HeroProviderChoices from '../inbox/HeroProviderChoices.vue';
import HeroDisclosure from '../inbox/HeroDisclosure.vue';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroSpinner from '../inbox/HeroSpinner.vue';
import { ApiError } from '../api/client';
import HeroSelect from '../inbox/HeroSelect.vue';
import HeroField from '../inbox/HeroField.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { computed, onUnmounted, ref, watch } from 'vue';
import HeroSheet from '../inbox/HeroSheet.vue';
import AppIcon from './AppIcon.vue';
import {
  json,
  request,
  state,
  showError,
  refreshWorkspace,
  type Schema,
  type Account,
} from '../workspace';
const props = defineProps<{ open: boolean; account?: Account | null }>();
const emit = defineEmits<{ close: []; done: [] }>();
const step = ref(0);
const providers = ref<Schema['Provider'][]>([]);
const chosen = ref(0);
const loadingProviders = ref(false);
const connectionError = ref('');
let loadGeneration = 0;
const address = ref('');
const secret = ref('');
const auth = ref('authorization-code');
const imap = ref<Schema['ServerConfig']>({ host: '', port: 993, security: 'tls' });
const smtp = ref<Schema['ServerConfig']>({ host: '', port: 465, security: 'tls' });
const busy = ref(false);
const oauthFlow = ref('');
const oauthReady = ref(false);
const oauthBusy = ref(false);
const advanced = ref(false);
const provider = computed(() => providers.value[chosen.value]);
let oauthTimer: ReturnType<typeof setInterval> | undefined;
function authLabel(type: string) {
  return (
    (
      {
        oauth2: 'Google OAuth 2.0（推荐）',
        'app-password': '应用专用密码',
        'authorization-code': '客户端授权码',
      } as Record<string, string>
    )[type] || '服务商允许的密码'
  );
}
function choose(index: number) {
  connectionError.value = '';
  chosen.value = index;
  const p = providers.value[index];
  if (!p) return;
  imap.value = { ...p.imap };
  smtp.value = { ...p.smtp };
  auth.value = p.authTypes[0];
  oauthReady.value = false;
  oauthFlow.value = '';
  if (state.demo) {
    auth.value = 'authorization-code';
    secret.value = 'demo';
    address.value = `${p.providerKey}.new.${crypto.randomUUID().slice(0, 4)}@example.invalid`;
  }
}
async function loadProviders() {
  const generation = ++loadGeneration;
  loadingProviders.value = true;
  providers.value = [];
  connectionError.value = '';
  try {
    const items = await request<Schema['Provider'][]>('/providers');
    if (generation !== loadGeneration) return;
    if (!items.length) throw new Error('没有可用的邮箱模板。');
    providers.value = items;
    const account = props.account;
    const index = account ? items.findIndex((p) => p.imap.host === account.imap?.host) : 0;
    choose(index < 0 ? items.length - 1 : index);
    if (account) {
      address.value = account.address;
      imap.value = { ...account.imap! };
      smtp.value = { ...account.smtp! };
      auth.value = account.authType;
      secret.value = state.demo ? 'demo' : '';
    }
  } catch (error) {
    if (generation === loadGeneration)
      connectionError.value = error instanceof Error ? error.message : '无法加载邮箱模板。';
  } finally {
    if (generation === loadGeneration) loadingProviders.value = false;
  }
}
watch(
  () => props.open,
  (open) => {
    ++loadGeneration;
    clearInterval(oauthTimer);
    secret.value = '';
    if (!open) return;
    step.value = props.account ? 1 : 0;
    advanced.value = false;
    address.value = '';
    oauthBusy.value = false;
    oauthReady.value = false;
    oauthFlow.value = '';
    busy.value = false;
    void loadProviders();
  },
);
async function authorize() {
  oauthBusy.value = true;
  try {
    const flow = await json<Schema['OAuthFlow']>('/oauth/flows', 'POST', {
      providerKey: 'gmail',
      address: address.value,
      ...(props.account ? { accountId: props.account.accountId } : {}),
    });
    oauthFlow.value = flow.flowId;
    if (flow.authorizationUrl) window.open(flow.authorizationUrl, '_blank', 'noopener,noreferrer');
    clearInterval(oauthTimer);
    oauthTimer = setInterval(async () => {
      try {
        const result = await request<Schema['OAuthFlow']>(`/oauth/flows/${flow.flowId}`);
        if (result.status === 'authorized') {
          oauthReady.value = true;
          oauthBusy.value = false;
          clearInterval(oauthTimer);
        } else if (result.status !== 'pending') {
          oauthBusy.value = false;
          clearInterval(oauthTimer);
          showError(new Error('Google授权未完成或已过期，请重新尝试'));
        }
      } catch (error) {
        clearInterval(oauthTimer);
        oauthBusy.value = false;
        showError(error);
      }
    }, 1500);
  } catch (error) {
    oauthBusy.value = false;
    showError(error);
  }
}
async function connect() {
  if (!provider.value) return;
  connectionError.value = '';
  busy.value = true;
  try {
    const credential =
      auth.value === 'oauth2'
        ? { type: 'oauth2', oauthFlowId: oauthFlow.value }
        : { type: auth.value, secret: secret.value };
    if (props.account)
      await json(`/accounts/${props.account.accountId}/reauthorize`, 'POST', credential);
    else {
      const validation = await json<Schema['AccountValidation']>('/accounts/validations', 'POST', {
        providerKey: provider.value.providerKey,
        address: address.value,
        imap: imap.value,
        smtp: smtp.value,
        credential,
      });
      await json('/accounts', 'POST', { validationId: validation.validationId });
    }
    secret.value = '';
    step.value = 2;
    await refreshWorkspace();
  } catch (error) {
    connectionError.value =
      error instanceof ApiError
        ? [error.message, error.action].filter(Boolean).join('。')
        : error instanceof Error
          ? error.message
          : '连接失败，请检查邮箱配置。';
  } finally {
    busy.value = false;
  }
}
onUnmounted(() => clearInterval(oauthTimer));
</script>
<template>
  <HeroSheet
    :open="open"
    :title="account ? '重新授权邮箱' : '添加邮箱'"
    :can-close="!busy"
    @close="emit('close')"
  >
    <HeroConnectionSteps :current="step" :reauthorize="!!account" />
    <div v-if="loadingProviders" role="status" class="account-loading">
      <span aria-hidden="true"><HeroSpinner label="正在加载邮箱模板" /></span>正在加载邮箱模板…
    </div>
    <HeroNotice v-else-if="!providers.length" status="warning" :description="connectionError">
      <HeroButton class="button secondary small" @click="loadProviders">重试</HeroButton>
    </HeroNotice>
    <HeroProviderChoices
      v-else-if="step === 0"
      :providers="providers"
      :selected="chosen"
      @select="choose"
    />
    <template v-else-if="step === 1">
      <HeroNotice
        v-if="state.demo"
        class="account-demo-notice"
        description="演示地址以 @example.invalid 结尾，授权码为 demo。"
      />
      <div v-if="!state.demo" class="guide-box">
        <h4>{{ provider?.label }} · 连接指引</h4>
        <ol>
          <li v-for="guide in provider?.guideSteps" :key="guide">{{ guide }}</li>
        </ol>
      </div>
      <form id="connect-account" class="account-form" @submit.prevent="connect">
        <label
          >邮箱地址<HeroField
            v-model="address"
            type="email"
            autocomplete="off"
            placeholder="你的完整邮箱地址"
            required
            :disabled="!!account" /></label
        ><label v-if="provider && provider.authTypes.length > 1 && !state.demo"
          >认证方式<HeroSelect
            v-model="auth"
            label="认证方式"
            :items="provider.authTypes.map((value) => ({ value, label: authLabel(value) }))"
        /></label>
        <template v-if="auth === 'oauth2' && !state.demo"
          ><HeroButton
            class="button secondary"
            type="button"
            :disabled="oauthBusy || oauthReady || !address"
            @click="authorize"
          >
            <AppIcon :name="oauthReady ? 'check' : 'shield'" />{{
              oauthReady
                ? 'Google授权已完成'
                : oauthBusy
                  ? '等待浏览器授权…'
                  : '在浏览器中授权 Google'
            }}
          </HeroButton>
          <p v-if="!state.settings?.hasGoogleOAuthClient" class="field-note">
            请先在设置中导入 Google 桌面客户端 JSON。
          </p></template
        >
        <label v-else
          >{{ auth === 'password' ? '邮箱密码' : '授权码 / 应用专用密码'
          }}<HeroField
            v-model="secret"
            type="password"
            autocomplete="new-password"
            required
            maxlength="4096"
        /></label>
        <HeroNotice v-if="connectionError" status="warning" :description="connectionError" />
        <HeroDisclosure
          v-if="!account"
          v-model:expanded="advanced"
          :label="advanced ? '收起服务器参数' : '查看 / 修改服务器参数'"
        >
          <div v-if="advanced" class="server-grid">
            <fieldset v-for="kind in ['imap', 'smtp'] as const" :key="kind" class="server-section">
              <legend>{{ kind === 'imap' ? '收件服务器 · IMAP' : '发件服务器 · SMTP' }}</legend>
              <div class="server-fields">
                <label
                  >服务器<HeroField
                    v-model="(kind === 'imap' ? imap : smtp).host"
                    required
                    :placeholder="kind === 'imap' ? 'imap.example.com' : 'smtp.example.com'"
                /></label>
                <div class="two-fields">
                  <label
                    >端口<HeroField
                      v-model.number="(kind === 'imap' ? imap : smtp).port"
                      type="number"
                      min="1"
                      max="65535"
                      required /></label
                  ><label
                    >安全连接<HeroSelect
                      v-model="(kind === 'imap' ? imap : smtp).security"
                      label="安全连接"
                      :items="[
                        { value: 'tls', label: 'TLS' },
                        { value: 'starttls', label: 'STARTTLS' },
                      ]"
                  /></label>
                </div>
              </div>
            </fieldset>
          </div>
        </HeroDisclosure>
      </form>
    </template>
    <div v-else class="connection-success">
      <div class="success-circle"><AppIcon name="check" :size="30" /></div>
      <h3>邮箱已连接</h3>
      <p class="muted">{{ address }}</p>
    </div>
    <template #footer
      ><div v-if="!loadingProviders && providers.length" class="dialog-footer connection-actions">
        <HeroButton
          v-if="step === 1 && !account"
          class="button ghost"
          :disabled="busy"
          @click="step = 0"
        >
          上一步</HeroButton
        ><HeroButton v-if="step === 0" class="button primary" @click="step = 1">
          下一步<AppIcon name="arrow" :size="16" /></HeroButton
        ><HeroButton
          v-else-if="step === 1"
          class="button primary"
          type="submit"
          form="connect-account"
          :disabled="busy || (auth === 'oauth2' && !state.demo && !oauthReady)"
        >
          <HeroSpinner v-if="busy" label="正在验证连接" />{{
            busy ? '正在验证连接…' : '校验并连接'
          }}</HeroButton
        ><HeroButton
          v-else
          class="button primary"
          @click="
            emit('done');
            emit('close');
          "
        >
          完成，查看邮件<AppIcon name="arrow" :size="16" />
        </HeroButton></div
    ></template>
  </HeroSheet>
</template>

<style>
.account-loading {
  display: flex;
  align-items: center;
  gap: 8px;
}
@media (max-width: 650px) {
  .connection-actions .button {
    min-height: 44px;
  }
}
</style>
