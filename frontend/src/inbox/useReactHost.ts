import { ref, onMounted, onUpdated, onBeforeUnmount } from 'vue';
import { createRoot, type Root } from 'react-dom/client';
import type { ReactNode } from 'react';

// The Vue controller owns mail state. React Aria owns each control's DOM and focus.
export function useReactHost(view: () => ReactNode) {
  const host = ref<HTMLElement | null>(null);
  let root: Root | undefined;
  onMounted(() => {
    root = createRoot(host.value!);
    root.render(view());
  });
  onUpdated(() => root?.render(view()));
  onBeforeUnmount(() => root?.unmount());
  return host;
}
