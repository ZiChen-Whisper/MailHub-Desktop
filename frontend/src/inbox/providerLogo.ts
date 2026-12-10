import type { Account } from '../workspace';

export type ProviderIdentity = Pick<Account, 'providerKey' | 'imap'>;

const brands = new Map([
  ['qq', 'qq.png'],
  ['163', 'netease.png'],
  ['gmail', 'gmail.svg'],
]);

const mailServers = new Map([
  ['imap.qq.com', 'qq.png'],
  ['imap.163.com', 'netease.png'],
  ['imap.126.com', 'netease.png'],
  ['imap.gmail.com', 'gmail.svg'],
  ['outlook.office365.com', 'outlook.svg'],
  ['imap-mail.outlook.com', 'outlook.svg'],
]);

export function providerLogo(provider: ProviderIdentity) {
  const host = provider.imap?.host.trim().toLowerCase().replace(/\.$/, '');
  const file = brands.get(provider.providerKey) ?? (host && mailServers.get(host));
  return file ? `${import.meta.env.BASE_URL}providers/${file}` : undefined;
}
