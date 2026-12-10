<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { mailDocument } from '../inbox/mailDocument';
const props = defineProps<{ html?: string; text?: string; plain?: boolean }>();
let observer: ResizeObserver | undefined;
function measure(event: Event) {
  observer?.disconnect();
  const frame = event.currentTarget as HTMLIFrameElement;
  const body = frame.contentDocument?.body;
  if (!body) return;
  body.addEventListener('click', (event) => {
    const link = (event.target as Element)?.closest?.('a[href]');
    if (!link) return;
    event.preventDefault();
    const href = link.getAttribute('href') || '';
    if (event.isTrusted && /^https?:\/\//i.test(href))
      window.open(href, '_blank', 'noopener,noreferrer');
  });
  const resize = () => {
    frame.style.height = Math.ceil(body.getBoundingClientRect().height) + 'px';
  };
  observer = new ResizeObserver(resize);
  observer.observe(body);
  resize();
}
onBeforeUnmount(() => observer?.disconnect());
const preview = computed(() => (props.html && !props.plain ? mailDocument(props.html) : null));
</script>
<template>
  <div class="safe-body">
    <iframe
      v-if="preview && (preview.visible || !text)"
      title="邮件正文（安全阅读）"
      :srcdoc="preview.source"
      sandbox="allow-same-origin"
      referrerpolicy="no-referrer"
      class="mail-frame"
      @load="measure"
      @vue:before-unmount="observer?.disconnect()"
    />
    <div v-else class="plain-body">{{ text || '这封邮件没有可显示的正文。' }}</div>
  </div>
</template>
