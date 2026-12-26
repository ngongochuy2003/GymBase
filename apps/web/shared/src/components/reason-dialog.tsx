import { useState, type FormEvent, type ReactNode } from 'react';
import { toApiError } from '../api/api-error';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Textarea } from '../ui/textarea';
import { FormField } from './form-field';
import { FormAlert } from './state-views';

type Props = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  label?: string;
  /** Lý do hay dùng: bấm để điền sẵn, vẫn sửa được. */
  suggestions?: readonly string[];
  destructive?: boolean;
  maxLength?: number;
  onClose(): void;
  /** Thành công thì hộp tự đóng; lỗi thì hiện câu lỗi và giữ lại chữ đã nhập. */
  onConfirm(reason: string): Promise<unknown>;
};

const DEFAULT_MAX_LENGTH = 500;

/** Hộp xác nhận một thao tác bắt buộc ghi lý do. Gắn vào cây khi mở, gỡ khi đóng. */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  label = 'Lý do',
  suggestions = [],
  destructive = true,
  maxLength = DEFAULT_MAX_LENGTH,
  onClose,
  onConfirm,
}: Props) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const change = (value: string) => {
    setReason(value);
    setFieldError(undefined);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = reason.trim();
    if (!text) {
      setFieldError(`Nhập ${label.toLowerCase()}.`);
      return;
    }
    setPending(true);
    setFormError(null);
    try {
      await onConfirm(text);
      onClose();
    } catch (error) {
      setFormError(toApiError(error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormAlert message={formError} />
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion}
                  variant="outline"
                  size="sm"
                  className="h-auto whitespace-normal py-1.5 text-left"
                  onClick={() => change(suggestion)}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          )}
          <FormField label={label} required error={fieldError}>
            {(control) => (
              <Textarea
                rows={4}
                autoFocus
                maxLength={maxLength}
                value={reason}
                onChange={(event) => change(event.target.value)}
                {...control}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              loading={pending}
            >
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
