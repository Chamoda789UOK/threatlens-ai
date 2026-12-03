import type { ReactNode } from "react";

type Props = {
  title: string;
  subtitle?: string;
  className?: string;
  children: ReactNode;
};

export default function Panel({ title, subtitle, className = "", children }: Props) {
  return (
    <section className={`glass rounded-2xl border border-line p-5 ${className}`}>
      <h2 className="font-medium">{title}</h2>
      {subtitle && <p className="mt-0.5 text-xs text-dim">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}