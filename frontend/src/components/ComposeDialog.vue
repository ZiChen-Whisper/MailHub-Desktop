<script setup lang="ts">
import AttachmentTags from '../inbox/AttachmentTags';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroSpinner from '../inbox/HeroSpinner.vue';
import { confirmAction } from '../inbox/confirmAction';
import HeroSelect from '../inbox/HeroSelect.vue';
import HeroCheck from '../inbox/HeroCheck.vue';
import HeroField from '../inbox/HeroField.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { computed, onUnmounted, ref, watch } from 'vue';
import HeroSheet from '../inbox/HeroSheet.vue';
import AppIcon from './AppIcon.vue';
import {
  state,
  json,
  request,
  toast,
  showError,
  errors,
  type Draft,
  type Schema,
} from '../workspace';
type DraftWithSubmission = Draft & { activeSubmissionId?: string };
const uploadInput = ref<HTMLInputElement | null>(null);
const props = defineProps<{ open: boolean; draft?: DraftWithSubmission | null }>();
const emit = defineEmits<{ close: []; done: [] }>();
const current = ref<DraftWithSubmission | null>(null);
const accountId = ref('');
const to = ref('');
const cc = ref('');
const bcc = ref('');
const subject = ref('');
const body = ref('');
const operation = ref<'send' | 'attachment' | 'resolve' | null>(null);
const busy = computed(() => operation.value !== null);
const dirty = ref(false);
const moreRecipients = ref(false);
const submission = ref<Schema['Submission'] | null>(null);
const duplicateAcknowledged = ref(false);
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let statusTimer: ReturnType<typeof setInterval> | undefined;
let savePromise: Promise<Draft> | null = null;
let filling = false;
const frozen = computed(
  () => current.value && !['editing', 'failed'].includes(current.value.state),
);
const title = computed(() =>
  current.value?.mode === 'reply'
    ? '回复邮件'
    : current.value?.mode === 'forward'
      ? '转发邮件'
      : '新邮件',
);
function addresses(value: string): Schema['Address'][] {
  return value
    .split(/[,;，；\n]/)
    .map((a) => a.trim())
    .filter(Boolean)
    .map((a) => {
      const match = a.match(/^(.*?)<([^>]+)>$/);
      return match ? { name: match[1].trim(), address: match[2].trim() } : { address: a };
    });
}
function display(value: Schema['Address'][]) {
  return value.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join('; ');
}
function fill(draft: DraftWithSubmission | null) {
  filling = true;
  current.value = draft;
  accountId.value = draft?.accountId ?? state.accounts.find((a) => a.enabled)?.accountId ?? '';
  to.value = draft ? display(draft.to) : '';
  cc.value = draft ? display(draft.cc) : '';
  bcc.value = draft ? display(draft.bcc) : '';
  subject.value = draft?.subject ?? '';
  body.value = draft?.bodyText ?? '';
  moreRecipients.value = !!(cc.value || bcc.value);
  dirty.value = false;
  submission.value = null;
  duplicateAcknowledged.value = false;
  queueMicrotask(() => {
    filling = false;
  });
}
watch(
  () => props.open,
  async (open) => {
    clearTimeout(saveTimer);
    clearInterval(statusTimer);
    if (!open) return;
    fill(props.draft ?? null);
    if (current.value?.activeSubmissionId) {
      try {
        submission.value = await request<Schema['Submission']>(
          `/submissions/${current.value.activeSubmissionId}`,
        );
      } catch (error) {
        showError(error);
      }
    }
  },
);
watch([to, cc, bcc, subject, body], () => {
  if (!props.open || filling || frozen.value) return;
  dirty.value = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void save().catch(showError);
  }, 1600);
});
async function save(): Promise<Draft> {
  if (savePromise) {
    await savePromise;
    if (!dirty.value && current.value) return current.value;
  }
  if (!dirty.value && current.value) return current.value;
  const content = {
    to: addresses(to.value),
    cc: addresses(cc.value),
    bcc: addresses(bcc.value),
    subject: subject.value,
    bodyText: body.value,
  };
  if (!accountId.value) throw new Error('请先添加并选择一个发件邮箱');
  dirty.value = false;
  savePromise = current.value
    ? json<Draft>(`/drafts/${current.value.draftId}`, 'PUT', content, {
        'If-Match': `"${current.value.version}"`,
      })
    : json<Draft>('/drafts', 'POST', { accountId: accountId.value, ...content });
  try {
    current.value = await savePromise;
    return current.value;
  } catch (error) {
    dirty.value = true;
    throw error;
  } finally {
    savePromise = null;
  }
}
async function close() {
  clearTimeout(saveTimer);
  if (dirty.value && !frozen.value) {
    try {
      await save();
    } catch (error) {
      showError(error);
      return;
    }
  }
  clearInterval(statusTimer);
  emit('done');
  emit('close');
}
async function send() {
  operation.value = 'send';
  clearTimeout(saveTimer);
  try {
    const draft = await save();
    submission.value = await json<Schema['Submission']>(
      `/drafts/${draft.draftId}/send`,
      'POST',
      { draftVersion: draft.version },
      { 'Idempotency-Key': crypto.randomUUID() },
    );
    current.value = await request<DraftWithSubmission>(`/drafts/${draft.draftId}`);
    clearInterval(statusTimer);
    statusTimer = setInterval(() => {
      void poll().catch(showError);
    }, 1000);
    await poll();
  } catch (error) {
    showError(error);
    operation.value = null;
  }
}
async function poll() {
  if (!submission.value) return;
  submission.value = await request<Schema['Submission']>(
    `/submissions/${submission.value.submissionId}`,
  );
  if (['accepted', 'failed', 'unknown'].includes(submission.value.state)) {
    clearInterval(statusTimer);
    operation.value = null;
    if (current.value)
      current.value = await request<DraftWithSubmission>(`/drafts/${current.value.draftId}`);
    emit('done');
    if (submission.value.state === 'accepted') {
      toast(state.demo ? '演示邮件已发送' : '邮件已发送', 'success');
      emit('close');
    }
  }
}
async function resolve(decision: 'confirm-accepted' | 'allow-new-submission') {
  if (!submission.value || !current.value) return;
  operation.value = 'resolve';
  try {
    await json(`/submissions/${submission.value.submissionId}/resolve`, 'POST', {
      decision,
      confirmPossibleDuplicate: duplicateAcknowledged.value,
    });
    current.value = await request<DraftWithSubmission>(`/drafts/${current.value.draftId}`);
    if (decision === 'confirm-accepted') {
      emit('done');
      emit('close');
    } else {
      submission.value = null;
      toast('可以继续编辑草稿');
    }
  } catch (error) {
    showError(error);
  } finally {
    operation.value = null;
  }
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (
    file.size + (current.value?.attachments.reduce((sum, f) => sum + f.byteSize, 0) ?? 0) >
    25_000_000
  ) {
    showError(new Error('整封邮件附件总量不能超过25MB'));
    input.value = '';
    return;
  }
  operation.value = 'attachment';
  try {
    const draft = await save();
    const form = new FormData();
    form.append('file', file);
    await request(`/drafts/${draft.draftId}/attachments`, {
      method: 'POST',
      headers: { 'If-Match': `"${draft.version}"` },
      body: form,
    });
    current.value = await request<Draft>(`/drafts/${draft.draftId}`);
  } catch (error) {
    showError(error);
  } finally {
    operation.value = null;
    input.value = '';
  }
}
async function removeFiles(ids: string[]) {
  if (!current.value || busy.value) return;
  operation.value = 'attachment';
  try {
    for (const id of ids) {
      await json(
        `/drafts/${current.value.draftId}/attachments/${id}`,
        'DELETE',
        {},
        { 'If-Match': `"${current.value.version}"` },
      );
      current.value = await request<Draft>(`/drafts/${current.value.draftId}`);
    }
  } catch (error) {
    showError(error);
  } finally {
    operation.value = null;
  }
}
async function discard() {
  if (!(await confirmAction('丢弃草稿', '草稿和附件将被删除，无法恢复。'))) return;
  clearTimeout(saveTimer);
  try {
    if (current.value)
      await json(
        `/drafts/${current.value.draftId}`,
        'DELETE',
        {},
        { 'If-Match': `"${current.value.version}"` },
      );
    dirty.value = false;
    emit('done');
    emit('close');
  } catch (error) {
    showError(error);
  }
}
onUnmounted(() => {
  clearTimeout(saveTimer);
  clearInterval(statusTimer);
});
</script>
<template>
  <HeroSheet
    :open="open"
    :title="title"
    close-label="关闭并保存草稿"
    :can-close="!busy"
    @close="close"
  >
    <HeroNotice
      v-if="submission?.state === 'unknown'"
      status="warning"
      class="notice warning unknown-notice compose-notice"
      title="邮件可能已提交，请先核对服务商的“已发送”"
      description="服务器确认丢失，系统不会自动重发，以免重复发送。"
    >
      <div class="submission-recovery">
        <div class="button-row">
          <HeroButton
            class="button secondary small"
            :disabled="busy"
            @click="resolve('confirm-accepted')"
          >
            我已核对：服务器已接受
          </HeroButton>
        </div>
        <HeroCheck
          v-model="duplicateAcknowledged"
          label="我已核对，理解再次发送可能产生重复邮件"
        /><HeroButton
          class="text-button"
          :disabled="!duplicateAcknowledged || busy"
          @click="resolve('allow-new-submission')"
        >
          允许重新编辑，稍后手动发送
        </HeroButton>
      </div>
    </HeroNotice>
    <HeroNotice
      v-else-if="submission?.state === 'failed'"
      status="danger"
      class="notice warning compose-notice"
      :description="
        (errors[submission.lastErrorCode ?? ''] ?? '发送失败，草稿和附件已保留') +
        '。可修改后重试。'
      "
    />
    <form id="compose-mail" @submit.prevent="send">
      <div class="compose-fields">
        <label
          ><span>发件人</span
          ><HeroSelect
            v-model="accountId"
            label="发件人"
            :disabled="!!current || !!frozen"
            :items="
              state.accounts
                .filter((a) => a.enabled)
                .map((a) => ({ value: a.accountId, label: a.address }))
            "
        /></label>
        <div class="compose-recipient-field">
          <div class="compose-recipient-head">
            <label for="mail-compose-to">收件人</label>
            <HeroButton
              class="text-button"
              type="button"
              :aria-expanded="moreRecipients"
              @click="moreRecipients = !moreRecipients"
              >抄送 / 密送</HeroButton
            >
          </div>
          <HeroField
            id="mail-compose-to"
            v-model="to"
            :disabled="!!frozen"
            :placeholder="state.demo ? 'name@example.invalid' : '多个地址用分号分隔'"
            aria-label="收件人"
          />
        </div>
        <template v-if="moreRecipients"
          ><label
            ><span>抄送</span
            ><HeroField v-model="cc" :disabled="!!frozen" aria-label="抄送" /></label
          ><label
            ><span>密送</span
            ><HeroField v-model="bcc" :disabled="!!frozen" aria-label="密送" /></label></template
        ><label
          ><span>主题</span
          ><HeroField v-model="subject" :disabled="!!frozen" maxlength="998" aria-label="邮件主题"
        /></label>
      </div>
      <label for="mail-compose-body" class="compose-body-label">正文</label
      ><HeroField
        id="mail-compose-body"
        v-model="body"
        multiline
        class="compose-body"
        :disabled="!!frozen"
        aria-label="邮件正文"
      />
      <AttachmentTags
        v-if="current?.attachments.length"
        :files="current.attachments"
        :disabled="!!frozen || busy"
        @remove="removeFiles"
      />
    </form>
    <template #footer
      ><div class="compose-footer">
        <HeroButton
          type="button"
          class="icon-button"
          size="sm"
          aria-label="添加附件"
          title="添加附件，合计不超过25MB"
          :disabled="busy || !!frozen"
          @click="uploadInput?.click()"
          ><AppIcon name="paperclip"
        /></HeroButton>
        <input ref="uploadInput" type="file" hidden :disabled="busy || !!frozen" @change="upload" />
        <span class="spacer" /><HeroButton
          type="button"
          class="icon-button"
          size="sm"
          title="丢弃草稿"
          :disabled="busy || !!frozen"
          @click="discard"
        >
          <AppIcon name="trash" /></HeroButton
        ><HeroButton type="button" variant="tertiary" size="sm" :disabled="busy" @click="close">
          {{ frozen ? '关闭' : '保存草稿' }}
        </HeroButton>
        <HeroButton
          type="submit"
          form="compose-mail"
          variant="primary"
          size="sm"
          aria-label="发送邮件"
          :disabled="busy || !!frozen"
        >
          <HeroSpinner v-if="operation === 'send'" label="发送中" /><AppIcon
            v-else
            name="send"
            :size="17"
          />
          {{ operation === 'send' ? '发送中…' : '发送' }}</HeroButton
        >
      </div>
    </template>
  </HeroSheet>
</template>
<style>
.compose-notice .mail-notice-actions {
  margin-top: 10px;
}
.compose-notice .alert__content {
  min-width: 0;
}
.compose-attachments .attachment-name {
  min-width: 0;
  overflow-wrap: anywhere;
  white-space: normal;
}
.compose-attachments .tag__remove-button {
  flex: none;
}
</style>
