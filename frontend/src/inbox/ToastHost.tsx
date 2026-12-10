import { Toast } from '@heroui/react';
import './toast.css';
import { defineComponent, h } from 'vue';
import { useReactHost } from './useReactHost';

function MailToasts() {
  return (
    <Toast.Provider aria-label="通知" placement="bottom end" width="min(380px, calc(100vw - 32px))">
      {({ toast }) => (
        <Toast toast={toast} variant={toast.content.variant}>
          <Toast.Indicator variant={toast.content.variant} />
          <Toast.Content>
            <Toast.Title>{toast.content.title}</Toast.Title>
          </Toast.Content>
          <Toast.CloseButton aria-label="关闭提示" />
        </Toast>
      )}
    </Toast.Provider>
  );
}

export default defineComponent({
  setup() {
    const host = useReactHost(() => <MailToasts />);
    return () => h('div', { ref: host, class: 'react-slot-host' });
  },
});
