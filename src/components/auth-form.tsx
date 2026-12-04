'use client';

import { useActionState, useEffect } from 'react';
import type { AuthFormState } from '@/app/(auth)/actions';
import { inputLgClass } from '@/components/form-controls';
import { buttonClass } from '@/components/ui/button';
import { TextSwap, useShake } from '@/components/ui/motion';

type Field = {
  name: string;
  label: string;
  type: string;
  placeholder?: string;
  autoComplete?: string;
  defaultValue?: string;
};

export function AuthForm({
  action,
  fields,
  submitLabel,
  hidden,
  rememberMe = false,
}: {
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  fields: Field[];
  submitLabel: string;
  /** Carried along with the fields (e.g. where to go after signing in). */
  hidden?: Record<string, string>;
  rememberMe?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [fieldsRef, shake] = useShake();

  // Each rejected submit returns a fresh state object, so a repeat failure shakes again.
  // (shake only touches a ref, so it's safe to leave out of the deps.)
  useEffect(() => {
    if (state?.error) shake();
  }, [state]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div ref={fieldsRef} className="flex flex-col gap-4">
        {fields.map((f) => (
          <label key={f.name} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{f.label}</span>
            <input
              name={f.name}
              type={f.type}
              required
              placeholder={f.placeholder}
              autoComplete={f.autoComplete}
              defaultValue={f.defaultValue}
              className={inputLgClass}
            />
          </label>
        ))}
      </div>

      {rememberMe && <label className="flex items-start gap-2 text-sm text-ink-2"><input type="checkbox" name="rememberMe" className="mt-1"/><span>Remember me on this device (up to 30 days; inactivity timeout still applies)</span></label>}
      {state?.error ? (
        <p
          role="alert"
          className="animate-fade-rise rounded-field bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className={buttonClass({ variant: 'primary', size: 'lg', className: 'mt-2 w-full' })}
      >
        <TextSwap>{pending ? 'Working…' : submitLabel}</TextSwap>
      </button>
    </form>
  );
}
