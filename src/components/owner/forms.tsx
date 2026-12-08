"use client";

import Image from "next/image";
import { useActionState, type ReactNode } from "react";
import type { Outcome } from "../../lib/owner/actions";
import type { OwnerCopy } from "../../lib/owner/copy";

type FormAction = (state: Outcome, fields: FormData) => Promise<Outcome>;

export function OwnerForm({
  action,
  copy,
  label,
  children,
  secondary = false,
}: {
  action: FormAction;
  copy: OwnerCopy;
  label: string;
  children?: ReactNode;
  secondary?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="owner-form">
      {children}
      <button
        className={`ui-button${secondary ? " ui-button--outline" : ""}`}
        type="submit"
        disabled={pending}
      >
        {pending ? copy.busy : label}
      </button>
      <p className="owner-message" role="status">
        {state.message && copy[state.message]}
      </p>
    </form>
  );
}

export function CodeField({ copy }: { copy: OwnerCopy }) {
  return (
    <label>
      {copy.code}
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        dir="ltr"
        required
      />
    </label>
  );
}

export function FactorPicker({
  copy,
  factors,
}: {
  copy: OwnerCopy;
  factors: readonly string[];
}) {
  if (factors.length === 1)
    return <input type="hidden" name="factorId" value={factors[0]} />;
  return (
    <label>
      {copy.factor}
      <select name="factorId" required>
        {factors.map((id, index) => (
          <option key={id} value={id}>
            {copy.factor} {index + 1}
          </option>
        ))}
      </select>
    </label>
  );
}

export function EnrollmentForm({
  enroll,
  verify,
  copy,
  factors,
}: {
  enroll: (fields: FormData) => Promise<Outcome>;
  verify: FormAction;
  copy: OwnerCopy;
  factors: readonly string[];
}) {
  const [state, start, pending] = useActionState(
    (_state: Outcome, fields: FormData) => enroll(fields),
    {},
  );
  if (!state.enrollment)
    return (
      <form action={start} className="owner-form">
        {factors.length > 0 && (
          <>
            <FactorPicker copy={copy} factors={factors} />
            <CodeField copy={copy} />
          </>
        )}
        <button className="ui-button" type="submit" disabled={pending}>
          {pending ? copy.busy : factors.length > 0 ? copy.backup : copy.create}
        </button>
        <p className="owner-message" role="status">
          {state.message && copy[state.message]}
        </p>
      </form>
    );
  return (
    <div className="owner-form" aria-live="polite">
      <p>{copy.qrHelp}</p>
      <Image
        className="owner-enrollment-qr"
        src={state.enrollment.image}
        alt={copy.qrAlt}
        width={180}
        height={180}
        unoptimized
      />
      <p>
        {copy.manual}{" "}
        <code className="owner-enrollment-key" dir="ltr">
          {state.enrollment.manualKey}
        </code>
      </p>
      <OwnerForm action={verify} copy={copy} label={copy.verify}>
        <input type="hidden" name="factorId" value={state.enrollment.id} />
        <CodeField copy={copy} />
      </OwnerForm>
    </div>
  );
}
