<script setup lang="ts">
import HeroCard from '../inbox/HeroCard.vue';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroAvatar from '../inbox/HeroAvatar.vue';
import HeroSpinner from '../inbox/HeroSpinner.vue';
import HeroSelect from '../inbox/HeroSelect.vue';
import HeroField from '../inbox/HeroField.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { ref, computed, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import { state, signIn, register, enterDemo, showError } from '../workspace';
const registering = ref(false);
const creating = computed(() => registering.value || (!state.users.length && !state.demo));
const name = ref('');
const password = ref('');
const selected = ref('');
watch(
  () => state.users,
  (users) => {
    if (!users.some((user) => user.userId === selected.value))
      selected.value = users[0]?.userId || '';
  },
  { immediate: true },
);
const busy = ref(false);
async function submit() {
  busy.value = true;
  try {
    if (creating.value) await register(name.value, password.value);
    else await signIn(selected.value || state.users[0]?.userId || '', password.value);
    password.value = '';
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
async function demo() {
  busy.value = true;
  try {
    await enterDemo();
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <main class="auth-layout">
    <section class="auth-entry">
      <HeroCard class="auth-card">
        <div class="auth-brand">
          <HeroAvatar src="/avatars/blue-light.jpg" class="auth-avatar" name="邮汇" /><span
            >邮汇 MailHub</span
          >
        </div>
        <h2>
          {{
            state.startupError
              ? '重新打开工作台'
              : creating
                ? '创建本地用户'
                : state.demo
                  ? '演示邮箱'
                  : '解锁工作台'
          }}
        </h2>
        <HeroNotice v-if="state.startupError" status="warning" :description="state.startupError" />
        <div v-if="state.initializing" class="auth-loading">
          <HeroSpinner label="正在连接本地程序" /> 正在连接本地程序…
        </div>
        <template v-else-if="state.ready">
          <template v-if="state.demo && !registering"
            ><HeroButton class="button primary demo-enter" :disabled="busy" @click="demo">
              {{ busy ? '正在准备演示…' : '进入演示工作台' }}<AppIcon name="arrow" :size="17" />
            </HeroButton>
            <div v-if="state.users.length" class="or-divider">
              <span>本地用户登录</span>
            </div></template
          >
          <form v-if="creating || state.users.length" @submit.prevent="submit">
            <label v-if="creating"
              >本地用户名<HeroField
                v-model="name"
                autocomplete="nickname"
                maxlength="40"
                placeholder="例如：林同学"
                required
            /></label>
            <label v-else
              >选择本地用户<HeroSelect
                v-model="selected"
                label="选择本地用户"
                placeholder="选择用户"
                :items="state.users.map((u) => ({ value: u.userId, label: u.displayName }))"
            /></label>
            <label
              >本地用户密码<HeroField
                v-model="password"
                type="password"
                :autocomplete="creating ? 'new-password' : 'current-password'"
                :minlength="creating ? 10 : 1"
                maxlength="128"
                :placeholder="creating ? '至少 10 个字符' : undefined"
                required
            /></label>
            <HeroButton
              class="button"
              :class="state.demo ? 'secondary' : 'primary'"
              type="submit"
              :disabled="busy || (!state.users.length && !creating)"
            >
              {{
                busy
                  ? creating
                    ? '正在创建…'
                    : '正在解锁…'
                  : creating
                    ? '创建并进入工作台'
                    : '解锁工作台'
              }}<AppIcon name="arrow" :size="17" />
            </HeroButton>
          </form>
          <p v-if="state.users.length || state.demo" class="auth-switch">
            <HeroButton
              class="text-button"
              @click="
                registering = !registering;
                password = '';
              "
            >
              {{ registering ? '返回登录' : '创建本地用户' }}
            </HeroButton>
          </p>
        </template>
      </HeroCard>
    </section>
  </main>
</template>
