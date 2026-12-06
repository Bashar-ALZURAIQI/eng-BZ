import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";

export type ButtonVariant =
  "primary" | "secondary" | "outline" | "ghost" | "icon" | "destructive";

function buttonClass(variant: ButtonVariant) {
  return `ui-button ui-button--${variant}`;
}

export function Button({
  variant = "primary",
  type = "button",
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      type={type}
      className={[buttonClass(variant), props.className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}

export function ActionLink({
  variant = "primary",
  ...props
}: ComponentPropsWithoutRef<"a"> & {
  variant?: Exclude<ButtonVariant, "destructive">;
}) {
  return (
    <a
      {...props}
      className={[buttonClass(variant), props.className]
        .filter(Boolean)
        .join(" ")}
    />
  );
}

export function TextLink({
  className,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  return (
    <a
      {...props}
      className={["ui-link", className].filter(Boolean).join(" ")}
    />
  );
}

export function Container({
  as: Tag = "div",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  as?: "div" | "main" | "header" | "footer";
}) {
  return (
    <Tag
      {...props}
      className={["shell", className].filter(Boolean).join(" ")}
    />
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={["ui-eyebrow", className].filter(Boolean).join(" ")}>
      {children}
    </p>
  );
}

export function SectionHeading({
  children,
  level = 2,
  id,
}: {
  children: ReactNode;
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  id?: string;
}) {
  const Tag: ElementType = `h${level}`;
  return (
    <Tag id={id} className={`ui-heading ui-heading--${level}`}>
      {children}
    </Tag>
  );
}

export function ContentSection(props: ComponentPropsWithoutRef<"section">) {
  return (
    <section
      {...props}
      className={["ui-section", props.className].filter(Boolean).join(" ")}
    />
  );
}

export function Surface({
  as: Tag = "div",
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "article" | "aside" }) {
  return (
    <Tag
      {...props}
      className={["ui-surface", props.className].filter(Boolean).join(" ")}
    />
  );
}

type ContentCardProps = {
  label: string;
  title: string;
  summary: string;
  href?: string;
  children?: ReactNode;
};

function ContentCard({
  label,
  title,
  summary,
  href,
  children,
  family,
}: ContentCardProps & { family: "project" | "credential" | "research" }) {
  return (
    <Surface as="article" className={`ui-card ui-card--${family}`}>
      <Eyebrow>{label}</Eyebrow>
      <SectionHeading level={3}>
        {href ? <TextLink href={href}>{title}</TextLink> : title}
      </SectionHeading>
      <p>{summary}</p>
      {children}
    </Surface>
  );
}

export function ProjectCard(props: ContentCardProps) {
  return <ContentCard {...props} family="project" />;
}
export function CredentialCard(props: ContentCardProps) {
  return <ContentCard {...props} family="credential" />;
}
export function ResearchCard(props: ContentCardProps) {
  return <ContentCard {...props} family="research" />;
}

export function TimelineItem({
  date,
  dateTime,
  title,
  children,
}: {
  date: string;
  dateTime: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="ui-timeline-item">
      <time dateTime={dateTime}>{date}</time>
      <SectionHeading level={3}>{title}</SectionHeading>
      <p>{children}</p>
    </li>
  );
}

export function SkillTag({ children }: { children: ReactNode }) {
  return <span className="ui-tag">{children}</span>;
}

export function StatusIndicator({
  tone = "info",
  children,
}: {
  tone?: "success" | "warning" | "error" | "info";
  children: ReactNode;
}) {
  return <span className={`ui-status ui-status--${tone}`}>{children}</span>;
}

export function SocialLinks({
  links,
  label,
}: {
  links: ReadonlyArray<{ href: string; label: string }>;
  label: string;
}) {
  return (
    <ul className="ui-social" aria-label={label}>
      {links.map(({ href, label }) => (
        <li key={href}>
          <TextLink href={href}>
            <bdi>{label}</bdi>
          </TextLink>
        </li>
      ))}
    </ul>
  );
}

export function Navigation({
  label,
  links,
}: {
  label: string;
  links: ReadonlyArray<{
    href: string;
    label: string;
    accessibleLabel?: string;
    lang?: string;
    dir?: "ltr" | "rtl";
    current?: "page";
  }>;
}) {
  return (
    <nav className="ui-nav" aria-label={label}>
      <ul>
        {links.map(({ href, label, accessibleLabel, lang, dir, current }) => (
          <li key={href}>
            <a
              href={href}
              hrefLang={lang}
              lang={lang}
              dir={dir}
              aria-label={accessibleLabel}
              aria-current={current}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function MobileMenu({
  label,
  accessibleLabel,
  children,
}: {
  label: string;
  accessibleLabel?: string;
  children: ReactNode;
}) {
  return (
    <details className="ui-mobile-menu">
      <summary aria-label={accessibleLabel}>{label}</summary>
      {children}
    </details>
  );
}

export function StatePanel({
  kind,
  title,
  children,
}: {
  kind: "empty" | "loading" | "error";
  title: string;
  children: ReactNode;
}) {
  return (
    <Surface className={`ui-state ui-state--${kind}`}>
      <SectionHeading level={3}>{title}</SectionHeading>
      <p>{children}</p>
    </Surface>
  );
}

export function AdminLayout({
  navigation,
  children,
}: {
  navigation: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ui-admin">
      <aside>{navigation}</aside>
      <div>{children}</div>
    </div>
  );
}

export function DataTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: readonly string[];
  rows: ReadonlyArray<{ key: string; cells: ReadonlyArray<ReactNode> }>;
}) {
  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells }) => (
            <tr key={key}>
              {cells.map((cell, index) => (
                <td key={headers[index]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
