import { useState } from 'react';
import { AlertDialog, Button, Input, Label, TextField } from '@heroui/react';
import { shallowRef } from 'vue';

type Action = { title: string; message: string; password?: boolean };
export const pendingAction = shallowRef<Action | null>(null);
let complete: ((value: string | null) => void) | undefined;

export function closeAction(value: string | null = null) {
  complete?.(value);
  complete = undefined;
  pendingAction.value = null;
}

export function confirmAction(title: string, message: string, password = false) {
  closeAction();
  pendingAction.value = { title, message, password };
  return new Promise<string | null>((resolve) => {
    complete = resolve;
  });
}

export function Confirmation({ action }: { action: Action }) {
  const [password, setPassword] = useState('');
  return (
    <AlertDialog
      isOpen
      onOpenChange={(open) => {
        if (!open) closeAction();
      }}
    >
      <AlertDialog.Backdrop isKeyboardDismissDisabled={false}>
        <AlertDialog.Container size="sm">
          <AlertDialog.Dialog aria-label={action.title}>
            <AlertDialog.Header>
              <AlertDialog.Heading>{action.title}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="confirm-body">
              <p>{action.message}</p>
              {action.password && (
                <TextField value={password} onChange={setPassword}>
                  <Label>本地用户密码</Label>
                  <Input type="password" autoComplete="current-password" />
                </TextField>
              )}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="tertiary" autoFocus onPress={() => closeAction()}>
                取消
              </Button>
              <Button
                variant="danger"
                isDisabled={action.password && !password}
                onPress={() => closeAction(action.password ? password : 'confirmed')}
              >
                {action.title}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  );
}
