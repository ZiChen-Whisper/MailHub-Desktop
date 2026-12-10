import { Envelope } from '@gravity-ui/icons';
import { providerLogo, type ProviderIdentity } from './providerLogo';

export function ProviderMark({
  provider,
  size = 24,
}: {
  provider: ProviderIdentity;
  size?: number;
}) {
  const src = providerLogo(provider);
  return src ? (
    <img src={src} width={size} height={size} alt="" />
  ) : (
    <Envelope width={size} height={size} aria-hidden="true" />
  );
}
