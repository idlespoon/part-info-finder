import type { InputHTMLAttributes, ReactNode } from 'react';

export const inputClass = 'mt-1 w-full rounded-md border border-slate-300 bg-white p-2 font-normal';

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {hint && <span className="block font-normal text-slate-600">{hint}</span>}
      <input className={inputClass} {...input} />
    </label>
  );
}

export function Checkbox({
  children,
  ...input
}: { children: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" {...input} />
      <span>{children}</span>
    </label>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-semibold text-navy-800">{title}</h2>
      {children}
    </section>
  );
}
