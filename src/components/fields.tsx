import type { ComponentPropsWithoutRef, ReactNode } from "react";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ui-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function TextInput({
  label,
  ...props
}: ComponentPropsWithoutRef<"input"> & { label: string }) {
  return (
    <Field label={label}>
      <input {...props} />
    </Field>
  );
}

export function SelectField({
  label,
  ...props
}: ComponentPropsWithoutRef<"select"> & { label: string }) {
  return (
    <Field label={label}>
      <select {...props} />
    </Field>
  );
}

export function Textarea({
  label,
  ...props
}: ComponentPropsWithoutRef<"textarea"> & { label: string }) {
  return (
    <Field label={label}>
      <textarea {...props} />
    </Field>
  );
}

export function Choice({
  label,
  kind,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "role" | "type"> & {
  label: string;
  kind: "checkbox" | "radio" | "switch";
}) {
  return (
    <label className={`ui-choice ui-choice--${kind}`}>
      <input
        {...props}
        type={kind === "radio" ? "radio" : "checkbox"}
        role={kind === "switch" ? "switch" : undefined}
      />
      <span>{label}</span>
    </label>
  );
}
