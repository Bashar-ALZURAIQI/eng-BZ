import type { ReactNode } from "react";
import { SectionHeading } from "./ui";

export function SectionIntro({
  index,
  title,
  action,
  id,
}: {
  index: string;
  title: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="section-intro">
      <span className="section-index" aria-hidden="true">
        {index}
      </span>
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
