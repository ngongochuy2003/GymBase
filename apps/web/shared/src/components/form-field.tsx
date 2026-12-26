import { useId, type ReactNode } from 'react';
import { Label } from '../ui/label';

type ControlProps = { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string };

type Props = {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Nhận các thuộc tính nối nhãn và lỗi với ô nhập; trải vào `Input`, `Select`… */
  children: (control: ControlProps) => ReactNode;
};

/** Nhãn, ô nhập và dòng lỗi của một trường, đã nối với nhau cho trình đọc màn hình. */
export function FormField({ label, error, hint, required, children }: Props) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': message ? messageId : undefined,
      })}
      {message && (
        <p
          id={messageId}
          className={error ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'}
        >
          {message}
        </p>
      )}
    </div>
  );
}
