import { useEffect, useState } from 'react';
import {
  Avatar,
  Button,
  buttonVariants,
  Disclosure,
  Drawer,
  EmptyState,
  Input,
  ListBox,
  SearchField,
  Spinner,
  ToggleButton,
  ToggleButtonGroup,
} from '@heroui/react';
import {
  ArrowRotateRight,
  Bars,
  Clock,
  Tray,
  Envelope,
  FileText,
  Folder,
  Gear,
  Lock,
  Paperclip,
  PaperPlane,
  TrashBin,
  Pencil,
  Persons,
  Plus,
  Sliders,
} from '@gravity-ui/icons';
import type { Account, Folder as MailFolder, Mail } from '../workspace';
import { MailSelect, MailCheck } from './FormChoices';
import { senderImage } from './avatar';
import { ProviderMark } from './ProviderMark';
import { providerName } from '../workspace';
import './mail-controls.css';

export type Navigation = {
  kind: 'navigation';
  page: string;
  user: string;
  demo: boolean;
  unread: number;
  accounts: Account[];
  folders: MailFolder[];
  folder: string;
  account: string;
  activeJobs: number;
  onInbox: () => void;
  onRoute: (page: string) => void;
  onFolder: (id: string, account: string) => void;
  onCompose: () => void;
  onAdd: () => void;
  onLock: () => void;
};
export type Filters = {
  account: string;
  unread: boolean;
  attachments: boolean;
  from: string;
  to: string;
};
export type Queue = {
  kind: 'queue';
  heading: string;
  accounts: Account[];
  messages: Mail[];
  selected: string;
  busy: boolean;
  more: boolean;
  moreBusy: boolean;
  syncing: boolean;
  search: string;
  filters: Filters;
  onFilter: (filters: Filters) => void;
  onOpen: (mail: Mail) => void;
  onMore: () => void;
  onSearch: (text: string) => void;
  query: string;
  onQuery: (text: string) => void;
  onSync: () => void;
  onAdd: () => void;
  shortDate: (value: string) => string;
  coverage: string;
};

const roleNames: Record<string, string> = {
  inbox: '收件箱',
  sent: '已发送',
  drafts: '服务端草稿',
  trash: '垃圾箱',
};
const folderIcons = {
  inbox: Tray,
  sent: PaperPlane,
  drafts: FileText,
  trash: TrashBin,
  other: Folder,
};
function FolderIcon({ role }: { role: MailFolder['role'] }) {
  const Icon = folderIcons[role] ?? Folder;
  return <Icon aria-hidden="true" />;
}
function SenderAvatar({ name, identity }: { name: string; identity: string }) {
  return (
    <Avatar className="mh-avatar">
      <Avatar.Image src={senderImage(identity)} alt="" />
      <Avatar.Fallback>{name.slice(0, 1)}</Avatar.Fallback>
    </Avatar>
  );
}
export function NavigationPane({ p }: { p: Navigation }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sidebar = (mobile: boolean) => {
    const run = (fn: () => void) => () => {
      if (mobile) setDrawerOpen(false);
      fn();
    };
    const nav = (
      label: string,
      Icon: typeof Envelope,
      active: boolean,
      action: () => void,
      count?: number,
    ) => (
      <Button
        variant="ghost"
        className={'mh-nav-row' + (active ? ' chosen' : '')}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        onPress={run(action)}
      >
        <Icon />
        {label}
        {!!count && <span className="mh-nav-count">{count}</span>}
      </Button>
    );
    return (
      <>
        <div className="mh-identity">
          <Avatar className="mh-avatar">
            <Avatar.Image src="/avatars/blue-light.jpg" alt="" />
            <Avatar.Fallback>邮</Avatar.Fallback>
          </Avatar>
          <div>
            <strong className="mh-user-name">{p.user}</strong>
            {p.demo && <small>演示模式</small>}
          </div>
          <Button variant="ghost" isIconOnly aria-label="锁定或切换用户" onPress={run(p.onLock)}>
            <Lock />
          </Button>
          {mobile && <Drawer.CloseTrigger aria-label="关闭导航" className="mh-close-navigation" />}
        </div>
        <nav className="mh-mainnav" aria-label="工作台导航">
          {nav('统一收件箱', Tray, p.page === '/' && !p.account, p.onInbox, p.unread)}
          {nav('草稿箱', FileText, p.page === '/drafts', () => p.onRoute('/drafts'))}
          {nav(
            '同步记录',
            Clock,
            p.page === '/activity',
            () => p.onRoute('/activity'),
            p.activeJobs,
          )}
          {nav('管理邮箱', Persons, p.page === '/accounts', () => p.onRoute('/accounts'))}
          {nav('设置与隐私', Gear, p.page === '/settings', () => p.onRoute('/settings'))}
        </nav>
        <div className="mh-section-label">
          <span>我的邮箱</span>
          <Button
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label="添加邮箱账号"
            onPress={run(p.onAdd)}
          >
            <Plus />
          </Button>
        </div>
        <div className="mh-accounts">
          {p.accounts.map((a) => {
            const open = expanded.includes(a.accountId);
            const name = providerName(a);
            const needsAddress = p.accounts.some(
              (other) => other.accountId !== a.accountId && providerName(other) === name,
            );
            return (
              <Disclosure
                key={a.accountId}
                isExpanded={open}
                onExpandedChange={(isOpen) =>
                  setExpanded((old) =>
                    isOpen ? [...old, a.accountId] : old.filter((id) => id !== a.accountId),
                  )
                }
              >
                <Disclosure.Heading level={2}>
                  <Disclosure.Trigger
                    className={'mh-nav-account' + (needsAddress ? ' with-address' : '')}
                    aria-label={name + ' ' + a.address}
                  >
                    <ProviderMark provider={a} size={18} />
                    <span className="mh-account-name">
                      {name}
                      {needsAddress && <small>{a.address}</small>}
                    </span>
                    <Disclosure.Indicator />
                  </Disclosure.Trigger>
                </Disclosure.Heading>
                <Disclosure.Content>
                  <div className="mh-folders">
                    {p.folders
                      .filter((f) => f.accountId === a.accountId)
                      .map((f) => (
                        <Button
                          key={f.folderId}
                          variant="ghost"
                          aria-label={roleNames[f.role] || f.name}
                          aria-current={p.folder === f.folderId ? 'page' : undefined}
                          className={'mh-nav-row' + (p.folder === f.folderId ? ' chosen' : '')}
                          onPress={run(() => p.onFolder(f.folderId, a.accountId))}
                        >
                          <FolderIcon role={f.role} />
                          {roleNames[f.role] || f.name}
                          {f.unreadCount > 0 && <small>{f.unreadCount}</small>}
                        </Button>
                      ))}
                  </div>
                </Disclosure.Content>
              </Disclosure>
            );
          })}
        </div>
        <div className="mh-nav-bottom">
          <div className="mh-write-bar">
            <Button className="mh-write" onPress={run(p.onCompose)}>
              <Pencil />
              写邮件
            </Button>
          </div>
        </div>
      </>
    );
  };
  return (
    <>
      <aside className="mh-sidebar">{sidebar(false)}</aside>
      <div className="mh-mobile-bar">
        <Drawer isOpen={drawerOpen} onOpenChange={setDrawerOpen}>
          <Drawer.Trigger
            aria-label="打开导航"
            className={buttonVariants({ variant: 'ghost', isIconOnly: true })}
          >
            <Bars />
          </Drawer.Trigger>
          <Drawer.Backdrop>
            <Drawer.Content placement="left" className="mail-navigation-overlay">
              <Drawer.Dialog aria-label="工作台导航">
                <div className="mh-react mh-drawer-body">{sidebar(true)}</div>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer>
        <Avatar className="mobile-avatar">
          <Avatar.Image src="/avatars/blue-light.jpg" alt="" />
          <Avatar.Fallback>邮</Avatar.Fallback>
        </Avatar>
        <strong>{p.demo ? '邮汇演示' : '邮汇'}</strong>
        <Button variant="ghost" onPress={p.onCompose}>
          <Pencil />
          写邮件
        </Button>
      </div>
    </>
  );
}

export function MailQueue({ p }: { p: Queue }) {
  const [query, setQuery] = useState(p.query);
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => setQuery(p.query), [p.query]);
  const filtered = Boolean(
    p.filters.unread ||
      p.filters.account ||
      p.filters.attachments ||
      p.filters.from ||
      p.filters.to,
  );
  const change = (values: Partial<Filters>) => p.onFilter({ ...p.filters, ...values });
  return (
    <section className="mh-queue" aria-label="邮件列表">
      <div className="mh-queue-head">
        <h1 className="mail-sr-heading">{p.heading}</h1>
        <div className="mh-search-row">
          <SearchField
            aria-label="搜索所有邮箱"
            value={query}
            onChange={(text) => {
              setQuery(text);
              p.onQuery(text);
            }}
            onSubmit={p.onSearch}
            onClear={() => {
              setQuery('');
              p.onSearch('');
            }}
            className="mh-search"
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input aria-label="搜索所有邮箱" placeholder="搜索所有邮箱" />
              <SearchField.ClearButton aria-label="清除搜索" />
            </SearchField.Group>
          </SearchField>
          <div className="queue-tools">
            <Button
              size="sm"
              variant="ghost"
              isDisabled={p.syncing}
              isIconOnly
              aria-label={p.syncing ? '同步中' : '同步'}
              className="mh-sync sync-button"
              onPress={p.onSync}
            >
              <ArrowRotateRight />
              <span className="visually-hidden">{p.syncing ? '同步中' : '同步'}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              isIconOnly
              aria-label="筛选邮件"
              aria-expanded={showFilters}
              className={showFilters || filtered ? 'is-filtered' : ''}
              onPress={() => setShowFilters(!showFilters)}
            >
              <Sliders />
            </Button>
          </div>
        </div>
        {showFilters && (
          <div className="mh-filterbar">
            <ToggleButtonGroup
              aria-label="阅读状态"
              selectionMode="single"
              disallowEmptySelection
              size="sm"
              selectedKeys={[p.filters.unread ? 'unread' : 'all']}
              onSelectionChange={(keys) => change({ unread: keys.has('unread') })}
            >
              <ToggleButton id="all">全部</ToggleButton>
              <ToggleButton id="unread">未读</ToggleButton>
            </ToggleButtonGroup>
          </div>
        )}
        {showFilters && (
          <div className="mh-filters">
            <label>
              来源账号
              <MailSelect
                label="来源账号"
                value={p.filters.account || 'all'}
                items={[
                  { value: 'all', label: '全部邮箱' },
                  ...p.accounts.map((a) => ({ value: a.accountId, label: a.address })),
                ]}
                onChange={(account) => change({ account: account === 'all' ? '' : account })}
              />
            </label>
            <div>
              <label>
                开始日期
                <Input
                  type="date"
                  value={p.filters.from}
                  max={p.filters.to}
                  onChange={(e) => change({ from: e.target.value })}
                />
              </label>
              <label>
                结束日期
                <Input
                  type="date"
                  value={p.filters.to}
                  min={p.filters.from}
                  onChange={(e) => change({ to: e.target.value })}
                />
              </label>
            </div>
            <MailCheck
              label="仅显示有附件的邮件"
              value={p.filters.attachments}
              onChange={(attachments) => change({ attachments })}
            />
          </div>
        )}
      </div>
      {p.coverage && <p className="mh-coverage">{p.coverage}</p>}
      <div className="mh-rows">
        {p.messages.length > 0 && (
          <ListBox
            aria-label={p.heading}
            selectionMode="single"
            disallowEmptySelection
            className="mh-mail-list"
            selectedKeys={p.selected ? [p.selected] : []}
            onSelectionChange={(keys) => {
              if (keys === 'all') return;
              const message = p.messages.find((item) => keys.has(item.messageId));
              if (message) p.onOpen(message);
            }}
          >
            {p.messages.map((mail) => {
              const who = mail.from[0]?.name || mail.from[0]?.address || '未知发件人';
              const account = p.accounts.find((a) => a.accountId === mail.accountId);
              const selected = p.selected === mail.messageId;
              return (
                <ListBox.Item
                  key={mail.messageId}
                  id={mail.messageId}
                  textValue={who + ' ' + (mail.subject || '（无主题）')}
                  className={
                    'mh-mail mail-item' +
                    (selected ? ' selected' : '') +
                    (mail.isRead ? '' : ' unread')
                  }
                >
                  <SenderAvatar name={who} identity={mail.from[0]?.address || who} />
                  <span className="mh-line">
                    <span className="mh-from">
                      <strong>{who}</strong>
                      <time dateTime={mail.receivedAt}>{p.shortDate(mail.receivedAt)}</time>
                      {!mail.isRead && <i aria-label="未读" />}
                    </span>
                    <span className="mh-subject">{mail.subject || '（无主题）'}</span>
                    <span className="mh-meta">
                      <span className="account-label">
                        {account ? providerName(account) : '邮箱'}
                      </span>
                      <span>{mail.from[0]?.address}</span>
                      {mail.hasAttachments && <Paperclip aria-label="含附件" />}
                    </span>
                  </span>
                </ListBox.Item>
              );
            })}
          </ListBox>
        )}
        {!p.messages.length && (
          <EmptyState className="mh-list-empty" role="status">
            <span className="empty-letter" aria-hidden="true">
              {p.busy ? <Spinner size="sm" /> : <Envelope width={24} height={24} />}
            </span>
            <strong>
              {p.busy
                ? '正在读取邮件…'
                : p.search
                  ? '没有找到相关邮件'
                  : !p.accounts.length
                    ? '尚未连接邮箱'
                    : filtered
                      ? '暂无符合筛选条件的邮件'
                      : '暂无邮件'}
            </strong>
            {!p.busy && filtered && (
              <Button
                size="sm"
                variant="secondary"
                onPress={() =>
                  p.onFilter({ account: '', unread: false, attachments: false, from: '', to: '' })
                }
              >
                重置筛选
              </Button>
            )}
            {!p.busy && !p.accounts.length && (
              <Button variant="secondary" onPress={p.onAdd}>
                添加邮箱
              </Button>
            )}
          </EmptyState>
        )}
        {p.more && (
          <Button variant="ghost" className="mh-more" isDisabled={p.moreBusy} onPress={p.onMore}>
            {p.moreBusy ? '读取中…' : '加载更多邮件'}
          </Button>
        )}
      </div>
    </section>
  );
}
