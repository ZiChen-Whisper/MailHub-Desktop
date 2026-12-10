<script setup lang="ts">
import HeroWorkspaceSearch from '../inbox/HeroWorkspaceSearch.vue';
import HeroChip from '../inbox/HeroChip.vue';
import HeroActivityTable from '../inbox/HeroActivityTable.vue';
import HeroNotice from '../inbox/HeroNotice.vue';
import HeroButton from '../inbox/HeroButton.vue';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { senderImage } from '../inbox/avatar';
import { attachmentIcon } from '../inbox/attachmentIcon';
import HeroPane from '../inbox/HeroPane.vue';
import HeroEmpty from '../inbox/HeroEmpty.vue';
import HeroAvatar from '../inbox/HeroAvatar.vue';
import HeroSpinner from '../inbox/HeroSpinner.vue';
import type { Navigation, Queue } from '../inbox/MailPanes';
import AppIcon from '../components/AppIcon.vue';
import SafeBody from '../components/SafeBody.vue';
import AccountDialog from '../components/AccountDialog.vue';
import ComposeDialog from '../components/ComposeDialog.vue';
import AccountsPanel from '../components/AccountsPanel.vue';
import SettingsPanel from '../components/SettingsPanel.vue';
import {
  state,
  request,
  json,
  toast,
  showError,
  refreshWorkspace,
  lockWorkspace,
  downloadAttachment,
  bytes,
  errors,
  type Schema,
  type Mail,
  type MailPage,
  type Account,
  type Draft,
} from '../workspace';
const route = useRoute();
const router = useRouter();
const page = computed(() => route.path);
const accountsOpen = ref(false);
const reauthAccount = ref<Account | null>(null);
const composeOpen = ref(false);
const editingDraft = ref<Draft | null>(null);
const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
const searchText = ref('');
const globalSearchText = ref('');
const activeSearch = ref('');
const accountFilter = ref('');
const folderId = ref('');
const onlyUnread = ref(false);
const onlyAttachments = ref(false);
const fromDate = ref('');
const toDate = ref('');
const mails = ref<Mail[]>([]);
const nextCursor = ref<string | null>(null);
const hasMore = ref(false);
const coverage = ref<Schema['Coverage'] | null>(null);
const listBusy = ref(false);
const moreBusy = ref(false);
const selectedId = ref('');
const detail = ref<Schema['MessageDetail'] | null>(null);
const body = ref<Schema['Body'] | null>(null);
const reading = ref(false);
const mutationBusy = ref(false);
const downloadBusy = ref('');
const drafts = ref<Draft[]>([]);
const draftRows = computed(() =>
  drafts.value.map((draft) => {
    const text = draft.bodyText.trim();
    if (draft.mode === 'new') return { draft, preview: text };
    const marker =
      draft.mode === 'forward'
        ? '---------- 转发的邮件 ----------'
        : '---------- 原邮件 ----------';
    const lines = text.split(/\r?\n/);
    const quoteStart = lines.indexOf(marker);
    const preview = quoteStart < 0 ? text : lines.slice(0, quoteStart).join(' ').trim();
    return { draft, preview };
  }),
);

const draftNextCursor = ref<string | null>(null);
const draftHasMore = ref(false);
const syncing = ref(false);
const headerExpanded = ref(false);
const plainBody = ref(false);
let pollTimer: ReturnType<typeof setInterval> | undefined;
let polling = false;
let listGeneration = 0;
let readingGeneration = 0;
let stopped = false;
let loadedExtra = false;
const unreadTotal = computed(() =>
  state.folders.filter((f) => f.role === 'inbox').reduce((sum, f) => sum + f.unreadCount, 0),
);
const currentFolder = computed(() => state.folders.find((f) => f.folderId === folderId.value));
const folderLabels: Record<string, string> = {
  inbox: '收件箱',
  sent: '已发送',
  drafts: '服务端草稿',
  trash: '垃圾箱',
  other: '其他文件夹',
};
const heading = computed(() =>
  activeSearch.value
    ? '搜索结果'
    : currentFolder.value
      ? (folderLabels[currentFolder.value.role] ?? currentFolder.value.name)
      : '统一收件箱',
);
const currentAccount = computed(() =>
  state.accounts.find((a) => a.accountId === detail.value?.accountId),
);
const activeJobs = computed(() =>
  state.jobs.filter((j) => ['pending', 'running'].includes(j.state)),
);
const offline = computed(() =>
  state.accounts.some((a) => a.status === 'retry' && a.lastErrorCode === 'NETWORK_UNREACHABLE'),
);
function sender(mail: Mail) {
  return mail.from[0]?.name || mail.from[0]?.address.split('@')[0] || '未知发件人';
}

function shortDate(value: string) {
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString())
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return date.toDateString() === yesterday.toDateString()
    ? '昨天'
    : date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
}
function longDate(value: string) {
  return new Date(value).toLocaleString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
function clearReading() {
  readingGeneration++;
  selectedId.value = '';
  detail.value = null;
  body.value = null;
  reading.value = false;
}
function query(cursor?: string | null) {
  const p = new URLSearchParams({ limit: '50' });
  if (activeSearch.value) p.set('q', activeSearch.value);
  if (accountFilter.value) p.set('accountId', accountFilter.value);
  if (folderId.value && !activeSearch.value) p.set('folderId', folderId.value);
  if (onlyUnread.value) p.set('isRead', 'false');
  if (onlyAttachments.value) p.set('hasAttachments', 'true');
  if (fromDate.value) p.set('from', new Date(fromDate.value + 'T00:00:00').toISOString());
  if (toDate.value) p.set('to', new Date(toDate.value + 'T23:59:59.999').toISOString());
  if (cursor) p.set('cursor', cursor);
  return (activeSearch.value ? '/search?' : '/messages?') + p;
}
async function loadMails(silent = false, more = false) {
  const generation = ++listGeneration;
  if (more) loadedExtra = true;
  else if (!silent) loadedExtra = false;
  if (!silent) listBusy.value = true;
  if (more) moreBusy.value = true;
  try {
    const result = await request<MailPage>(query(more ? nextCursor.value : null));
    if (generation !== listGeneration || stopped || page.value !== '/') return;
    mails.value = more
      ? [
          ...mails.value,
          ...result.items.filter(
            (item) => !mails.value.some((m) => m.messageId === item.messageId),
          ),
        ]
      : result.items;
    nextCursor.value = result.nextCursor;
    hasMore.value = result.hasMore;
    coverage.value = result.coverage ?? null;
    if (selectedId.value && !mails.value.some((m) => m.messageId === selectedId.value)) {
      clearReading();
    } else if (detail.value) {
      const summary = mails.value.find((m) => m.messageId === detail.value?.messageId);
      if (summary) detail.value = { ...detail.value, ...summary };
    }
  } catch (error) {
    if (!silent) showError(error);
  } finally {
    if (generation === listGeneration) {
      listBusy.value = false;
      moreBusy.value = false;
    }
  }
}
async function openMail(mail: Mail) {
  const generation = ++readingGeneration;
  selectedId.value = mail.messageId;
  detail.value = null;
  body.value = null;
  reading.value = true;
  headerExpanded.value = false;
  plainBody.value = false;
  try {
    const [message, content] = await Promise.all([
      request<Schema['MessageDetail']>(`/messages/${mail.messageId}`),
      request<Schema['Body']>(`/messages/${mail.messageId}/body`),
    ]);
    if (generation !== readingGeneration || stopped) return;
    detail.value = message;
    body.value = content;
  } catch (error) {
    if (generation === readingGeneration && !stopped) {
      clearReading();
      showError(error);
    }
  } finally {
    if (generation === readingGeneration) reading.value = false;
  }
}
async function navigate(path: string) {
  await router.push(path);
}
function inbox() {
  folderId.value = '';
  accountFilter.value = '';
  activeSearch.value = '';
  searchText.value = '';
  onlyUnread.value = false;
  onlyAttachments.value = false;
  fromDate.value = '';
  toDate.value = '';
  clearReading();
  void navigate('/');
  void loadMails();
}
function chooseFolder(id: string, accountId: string) {
  folderId.value = id;
  accountFilter.value = accountId;
  activeSearch.value = '';
  searchText.value = '';
  clearReading();
  void navigate('/');
  void loadMails();
}
async function search(text: string) {
  searchText.value = text;
  activeSearch.value = text.trim();
  folderId.value = '';
  accountFilter.value = '';
  clearReading();
  await navigate('/');
  await loadMails();
}
function filter() {
  clearReading();
  void loadMails();
}
async function sync() {
  syncing.value = true;
  try {
    await json('/sync', 'POST', accountFilter.value ? { accountId: accountFilter.value } : {});
    await refreshWorkspace();
    toast('正在同步，进度可在同步记录查看');
  } catch (error) {
    showError(error);
  } finally {
    syncing.value = false;
  }
}
async function waitJob(job: Schema['Job']) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (stopped) return;
    await new Promise((resolve) => setTimeout(resolve, 350));
    const result = await request<Schema['Job']>(`/sync/jobs/${job.jobId}`);
    if (result.state === 'completed') return;
    if (['retry', 'failed', 'auth-required', 'canceled', 'paused'].includes(result.state))
      throw new Error(
        errors[result.lastErrorCode ?? ''] ?? '操作尚未得到服务器确认，请查看同步记录',
      );
  }
  throw new Error('操作仍在处理中，请稍后查看同步记录');
}
async function mutate(trash = false) {
  if (!detail.value) return;
  mutationBusy.value = true;
  try {
    const id = detail.value.messageId;
    const job = await json<Schema['Job']>(
      `/messages/${id}/${trash ? 'trash' : 'read'}`,
      trash ? 'POST' : 'PATCH',
      trash ? {} : { isRead: !detail.value.isRead },
    );
    await waitJob(job);
    await refreshWorkspace();
    if (trash) clearReading();
    await loadMails(true);
    toast(trash ? '已移至服务端垃圾箱' : '已读状态已由服务器确认', 'success');
  } catch (error) {
    showError(error);
  } finally {
    mutationBusy.value = false;
  }
}
async function derive(forward: boolean) {
  if (!detail.value) return;
  try {
    editingDraft.value = await json<Draft>(
      `/messages/${detail.value.messageId}/${forward ? 'forward' : 'reply'}`,
      'POST',
      { accountId: detail.value.accountId },
    );
    composeOpen.value = true;
  } catch (error) {
    showError(error);
  }
}
function compose() {
  if (!state.accounts.some((a) => a.enabled)) {
    toast('先添加一个邮箱，再写第一封邮件');
    openAccount();
    return;
  }
  editingDraft.value = null;
  composeOpen.value = true;
}
function openAccount(account?: Account) {
  reauthAccount.value = account ?? null;
  accountsOpen.value = true;
}
async function loadDrafts(more = false) {
  try {
    const result = await request<{ items: Draft[]; nextCursor: string | null; hasMore: boolean }>(
      '/drafts?limit=50' +
        (more && draftNextCursor.value
          ? '&cursor=' + encodeURIComponent(draftNextCursor.value)
          : ''),
    );
    drafts.value = more ? [...drafts.value, ...result.items] : result.items;
    draftNextCursor.value = result.nextCursor;
    draftHasMore.value = result.hasMore;
  } catch (error) {
    showError(error);
  }
}
async function editDraft(draft: Draft) {
  try {
    editingDraft.value = await request<Draft>(`/drafts/${draft.draftId}`);
    composeOpen.value = true;
  } catch (error) {
    showError(error);
  }
}
async function done() {
  await refreshWorkspace();
  if (page.value === '/drafts') await loadDrafts();
  else if (page.value === '/') await loadMails(true);
}
async function download(id: string, name: string) {
  downloadBusy.value = id;
  try {
    if (await downloadAttachment(id, name)) toast('附件已保存', 'success');
  } catch (error) {
    showError(error);
  } finally {
    downloadBusy.value = '';
  }
}
async function retry(id: string) {
  try {
    await json(`/sync/jobs/${id}/retry`, 'POST');
    await refreshWorkspace();
    toast('已重新加入队列');
  } catch (error) {
    showError(error);
  }
}
async function lock() {
  try {
    await lockWorkspace();
  } catch (error) {
    showError(error);
  }
}
function previous(delta: number) {
  const index = mails.value.findIndex((m) => m.messageId === selectedId.value);
  const target = mails.value[index + delta];
  if (target) void openMail(target);
}
async function key(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
  if (
    document
      .querySelector(
        'dialog[open], [aria-modal="true"], [data-slot="alert-dialog-dialog"], [data-slot="drawer-dialog"]',
      )
      ?.getClientRects().length
  )
    return;
  event.preventDefault();
  if (page.value !== '/') {
    document.querySelector<HTMLInputElement>('.global-search input')?.focus();
    return;
  }
  if (selectedId.value && window.matchMedia('(max-width: 850px)').matches) {
    clearReading();
    await nextTick();
  }
  document.querySelector<HTMLInputElement>('.mh-search input')?.focus();
}
watch(page, () => {
  globalSearchText.value = '';
  if (page.value === '/drafts') void loadDrafts();
  else if (page.value === '/') void loadMails();
});
onMounted(async () => {
  await refreshWorkspace();
  await loadMails();
  document.addEventListener('keydown', key);
  pollTimer = setInterval(async () => {
    if (polling || stopped || !state.user) return;
    polling = true;
    try {
      await refreshWorkspace();
      if (page.value === '/' && !moreBusy.value && !loadedExtra) await loadMails(true);
    } catch {
      /* Keep the last local snapshot while the host is temporarily unavailable. */
    } finally {
      polling = false;
    }
  }, 2500);
  await nextTick();
});
onUnmounted(() => {
  stopped = true;
  listGeneration++;
  readingGeneration++;
  clearInterval(pollTimer);
  document.removeEventListener('keydown', key);
});
const navigationModel = computed<Navigation>(() => ({
  kind: 'navigation',
  page: page.value,
  user: state.user?.displayName ?? '',
  demo: state.demo,
  unread: unreadTotal.value,
  accounts: state.accounts,
  folders: state.folders,
  folder: folderId.value,
  account: accountFilter.value,
  activeJobs: activeJobs.value.length,
  onInbox: inbox,
  onRoute: navigate,
  onFolder: chooseFolder,
  onCompose: compose,
  onAdd: () => openAccount(),
  onLock: lock,
}));
const queueModel = computed<Queue>(() => ({
  kind: 'queue',
  heading: heading.value,
  accounts: state.accounts,
  messages: mails.value,
  selected: selectedId.value,
  busy: listBusy.value,
  more: hasMore.value,
  moreBusy: moreBusy.value,
  syncing: syncing.value || !!activeJobs.value.length,
  search: activeSearch.value,
  query: searchText.value,
  onQuery: (text) => {
    searchText.value = text;
  },
  filters: {
    account: accountFilter.value,
    unread: onlyUnread.value,
    attachments: onlyAttachments.value,
    from: fromDate.value,
    to: toDate.value,
  },
  onFilter: (f) => {
    if (accountFilter.value !== f.account) folderId.value = '';
    accountFilter.value = f.account;
    onlyUnread.value = f.unread;
    onlyAttachments.value = f.attachments;
    fromDate.value = f.from;
    toDate.value = f.to;
    filter();
  },
  onOpen: openMail,
  onMore: () => loadMails(false, true),
  onSync: sync,
  onSearch: (text) => {
    void search(text);
  },
  onAdd: () => openAccount(),
  shortDate,
  coverage:
    activeSearch.value && coverage.value && !coverage.value.complete
      ? `正文索引 ${coverage.value.bodyIndexed}/${coverage.value.totalMessages} · 搜索结果可能不全`
      : '',
}));
</script>
<template>
  <div class="workspace-shell mh-workspace" :class="{ 'mh-inbox': page === '/' }">
    <HeroPane :model="navigationModel" />
    <main class="workspace-main">
      <header v-if="page !== '/'" class="topbar">
        <HeroWorkspaceSearch v-model="globalSearchText" :shortcut="shortcut" @submit="search" />
      </header>
      <HeroNotice
        v-if="offline"
        status="warning"
        title="邮箱连接暂时中断"
        description="正在显示本地缓存。恢复网络后将自动重试。"
      />
      <template v-if="page === '/'">
        <section
          class="mail-layout mh-columns"
          :class="{ 'reading-open': !!selectedId, 'empty-queue': !mails.length && !selectedId }"
        >
          <HeroPane :model="queueModel" />
          <article class="reading-panel">
            <div v-if="selectedId" class="reading-toolbar">
              <HeroButton
                class="icon-button mobile-back"
                aria-label="返回邮件列表"
                @click="clearReading"
              >
                <AppIcon class="reader-close-icon" name="close" />
                <AppIcon class="reader-back-icon" name="back" />
              </HeroButton>
              <div class="reading-actions">
                <HeroButton
                  class="icon-button"
                  :title="detail?.isRead ? '标记未读' : '标记已读'"
                  aria-label="切换已读状态"
                  :disabled="!detail || mutationBusy"
                  @click="mutate(false)"
                >
                  <AppIcon :name="detail?.isRead ? 'mail' : 'check'" :size="18" /></HeroButton
                ><HeroButton
                  class="icon-button"
                  title="移至服务端垃圾箱"
                  aria-label="移至垃圾箱"
                  :disabled="!detail || mutationBusy || currentFolder?.role === 'trash'"
                  @click="mutate(true)"
                >
                  <AppIcon name="trash" :size="18" />
                </HeroButton>
              </div>
              <span class="spacer" /><span v-if="detail" class="reading-position"
                >{{ mails.findIndex((m) => m.messageId === selectedId) + 1 }} /
                {{ mails.length }}</span
              ><HeroButton
                class="icon-button"
                aria-label="上一封邮件"
                :disabled="mails.findIndex((m) => m.messageId === selectedId) <= 0"
                @click="previous(-1)"
              >
                <AppIcon name="back" :size="17" /></HeroButton
              ><HeroButton
                class="icon-button"
                aria-label="下一封邮件"
                :disabled="
                  !selectedId ||
                  mails.findIndex((m) => m.messageId === selectedId) >= mails.length - 1
                "
                @click="previous(1)"
              >
                <AppIcon name="chevron" :size="17" />
              </HeroButton>
            </div>
            <div v-if="reading" class="reading-loading">
              <HeroSpinner label="正在打开邮件" />
            </div>
            <div v-else-if="detail" class="reading-scroll">
              <div class="message-heading">
                <h2>{{ detail.subject || '（无主题）' }}</h2>
                <div class="sender-detail">
                  <HeroAvatar
                    class="sender-avatar large"
                    :src="senderImage(detail.from[0]?.address || sender(detail))"
                    :name="sender(detail)"
                  />
                  <div>
                    <strong>{{ sender(detail) }}</strong
                    ><span
                      v-if="detail.from[0]?.name && detail.from[0]?.address"
                      class="sender-email"
                      :title="detail.from[0].address"
                      >&lt;{{ detail.from[0]?.address }}&gt;</span
                    ><HeroButton
                      class="recipient-toggle"
                      :aria-expanded="headerExpanded"
                      aria-controls="message-recipients"
                      @click="headerExpanded = !headerExpanded"
                    >
                      <span class="recipient-summary"
                        >发送至
                        {{ detail.to.map((a) => a.name || a.address).join('，') || '我' }}</span
                      >
                      <AppIcon name="down" :size="12" />
                    </HeroButton>
                  </div>
                  <div class="sender-side">
                    <time :datetime="detail.receivedAt" :title="longDate(detail.receivedAt)">{{
                      shortDate(detail.receivedAt)
                    }}</time>
                    <div class="sender-actions">
                      <HeroButton
                        class="icon-button"
                        title="回复"
                        aria-label="回复邮件"
                        :disabled="!detail"
                        @click="derive(false)"
                      >
                        <AppIcon name="reply" :size="19" /></HeroButton
                      ><HeroButton
                        class="icon-button"
                        title="转发"
                        aria-label="转发邮件"
                        :disabled="!detail"
                        @click="derive(true)"
                      >
                        <AppIcon name="forward" :size="19"
                      /></HeroButton>
                    </div>
                  </div>
                </div>
                <div v-show="headerExpanded" id="message-recipients" class="message-extra">
                  <p><span>收件人</span>{{ detail.to.map((a) => a.address).join('; ') }}</p>
                  <p v-if="detail.cc.length">
                    <span>抄送</span>{{ detail.cc.map((a) => a.address).join('; ') }}
                  </p>
                  <p v-if="detail.replyTo.length">
                    <span>回复至</span>{{ detail.replyTo.map((a) => a.address).join('; ') }}
                  </p>
                  <p><span>来源账号</span>{{ currentAccount?.address }}</p>
                  <HeroButton
                    v-if="body?.html && body.text"
                    class="text-button body-toggle"
                    @click="plainBody = !plainBody"
                    >{{ plainBody ? '查看格式化正文' : '切换纯文本' }}</HeroButton
                  >
                </div>
              </div>
              <div class="message-body">
                <SafeBody
                  v-if="body?.state === 'ready'"
                  :key="selectedId"
                  :html="body.html"
                  :text="body.text"
                  :plain="plainBody"
                />
                <HeroEmpty
                  v-else
                  class="body-unavailable"
                  icon="offline"
                  title="这封邮件的正文还未缓存"
                  description="连接邮箱后可重新加载。"
                  action-label="重新加载"
                  action-variant="secondary"
                  @action="openMail(detail)"
                />
              </div>
              <section v-if="detail.attachments.length" class="message-attachments">
                <h4>
                  <AppIcon name="paperclip" :size="15" />{{ detail.attachments.length }} 个附件
                </h4>
                <div class="attachment-grid">
                  <HeroButton
                    v-for="attachment in detail.attachments"
                    :key="attachment.attachmentId"
                    class="attachment-tile"
                    :aria-label="'下载附件 ' + attachment.fileName"
                    :disabled="!!downloadBusy"
                    @click="download(attachment.attachmentId, attachment.fileName)"
                  >
                    <img :src="attachmentIcon(attachment)" alt="" width="32" height="32" class="shrink-0" />
                    <span>
                      <strong>{{ attachment.fileName }}</strong>
                      <small v-if="downloadBusy === attachment.attachmentId">正在下载…</small>
                      <small v-else-if="attachment.declaredBytes != null">{{
                        bytes(attachment.declaredBytes)
                      }}</small>
                    </span>
                    <AppIcon name="download" :size="17" />
                  </HeroButton>
                </div>
              </section>
            </div>
            <HeroEmpty
              v-else-if="mails.length"
              class="reading-empty"
              heading="h2"
              icon="mail"
              title="尚未打开邮件"
            />
          </article>
        </section>
      </template>
      <AccountsPanel
        v-else-if="page === '/accounts'"
        @add="openAccount()"
        @reauthorize="openAccount"
      />
      <SettingsPanel v-else-if="page === '/settings'" />
      <section v-else-if="page === '/drafts'" class="page-content drafts-page">
        <div class="page-heading">
          <div>
            <h1>草稿箱</h1>
          </div>
          <HeroButton class="button primary" @click="compose">
            <AppIcon name="compose" :size="17" />写邮件
          </HeroButton>
        </div>
        <HeroEmpty
          v-if="!drafts.length"
          class="full-empty"
          icon="draft"
          title="这里还没有草稿"
          description="写信时会自动保存草稿。"
        />
        <div v-else class="draft-list">
          <HeroButton
            v-for="{ draft, preview } in draftRows"
            :key="draft.draftId"
            class="draft-row"
            @click="editDraft(draft)"
          >
            <span class="draft-icon"><AppIcon name="draft" :size="22" /></span>
            <div>
              <h3>
                <span class="draft-subject">{{ draft.subject || '（无主题草稿）' }}</span>
                <HeroChip
                  v-if="draft.state === 'failed'"
                  color="danger"
                  label="发送失败 · 已保留"
                />
                <HeroChip
                  v-else-if="draft.state === 'unknown'"
                  color="warning"
                  label="发送结果待核对"
                />
                <HeroChip v-else-if="['queued', 'sending'].includes(draft.state)" label="提交中" />
              </h3>
              <p>
                {{
                  draft.to.length
                    ? '发送至 ' + draft.to.map((a) => a.address).join('，')
                    : '尚未填写收件人'
                }}
              </p>
              <p v-if="preview" class="draft-preview">{{ preview.slice(0, 100) }}</p>
            </div>
            <time :datetime="draft.updatedAt">{{ shortDate(draft.updatedAt) }}</time
            ><AppIcon name="chevron" :size="17" /></HeroButton
          ><HeroButton v-if="draftHasMore" class="load-more" @click="loadDrafts(true)">
            加载更多草稿
          </HeroButton>
        </div>
      </section>
      <section v-else class="page-content activity-page">
        <div class="page-heading">
          <div>
            <h1>同步记录</h1>
            <p v-if="activeJobs.length" class="jobs-count">{{ activeJobs.length }} 个任务待处理</p>
          </div>
          <HeroButton
            class="button secondary"
            :disabled="syncing || !state.accounts.some((account) => account.enabled)"
            @click="sync"
          >
            <AppIcon name="sync" :size="16" />同步全部邮箱
          </HeroButton>
        </div>
        <HeroEmpty
          v-if="!state.jobs.length"
          class="full-empty"
          icon="clock"
          title="还没有同步记录"
        />
        <HeroActivityTable
          v-else
          :jobs="state.jobs"
          :accounts="state.accounts"
          :short-date="shortDate"
          @retry="retry"
        />
      </section>
    </main>
    <AccountDialog
      :open="accountsOpen"
      :account="reauthAccount"
      @close="accountsOpen = false"
      @done="done"
    /><ComposeDialog
      :open="composeOpen"
      :draft="editingDraft"
      @close="composeOpen = false"
      @done="done"
    />
  </div>
</template>
