import type { ReactNode } from "react";
import { SectionHeading } from "./ui";

export function SectionIntro({
  title,
  action,
  id,
}: {
  title: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="section-intro">
      <SectionHeading level={2} id={id}>
        {title}
      </SectionHeading>
      {action ? <div className="section-action">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  lead,
  children,
}: {
  kicker?: string;
  title: string;
  lead: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      {kicker ? <p className="ui-eyebrow">{kicker}</p> : null}
      <SectionHeading level={1}>{title}</SectionHeading>
      <p className="page-lead">{lead}</p>
      {children}
    </header>
  );
}

export function PageEmpty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="page-empty">
      <SectionHeading level={2}>{title}</SectionHeading>
      {children ? <p>{children}</p> : null}
      {action}
    </section>
  );
}
