import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLogo } from "../../../components/brand-logo";
import {
  Choice,
  SelectField,
  TextInput,
  Textarea,
} from "../../../components/fields";
import { Dialog, NotificationDemo } from "../../../components/overlays";
import { PortraitStage } from "../../../components/portrait-stage";
import {
  ActionLink,
  AdminLayout,
  Button,
  Container,
  ContentSection,
  CredentialCard,
  DataTable,
  Eyebrow,
  MobileMenu,
  Navigation,
  ProjectCard,
  ResearchCard,
  SectionHeading,
  SkillTag,
  SocialLinks,
  StatePanel,
  StatusIndicator,
  Surface,
  TextLink,
  TimelineItem,
} from "../../../components/ui";
import { isLocale } from "../../../lib/locales";
import { messages } from "../../../lib/messages";
import { site } from "../../../lib/site";
import styles from "./showcase.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Design system showcase | eng.BZ",
  robots: { index: false, follow: false },
};

const swatches = [
  ["Ink", "--color-eng-ink"],
  ["Navy", "--color-eng-navy"],
  ["Cyan", "--color-eng-cyan"],
  ["Gold", "--color-eng-gold"],
  ["Paper", "--color-eng-paper"],
  ["Page", "--color-page"],
  ["Surface", "--color-surface"],
  ["Link", "--color-link"],
  ["Muted", "--color-muted"],
  ["Border", "--color-border"],
] as const;

const navLinks = [
  { href: "#showcase-actions", label: "Actions" },
  { href: "#showcase-forms", label: "Fields" },
  { href: "#showcase-content", label: "Content" },
  { href: "#showcase-portrait", label: "Portrait" },
];

type Route = { params: Promise<{ locale: string }> };

export default async function DesignShowcase({ params }: Route) {
  const { locale } = await params;
  if (
    process.env.NODE_ENV === "production" ||
    !isLocale(locale) ||
    locale !== "en"
  ) {
    notFound();
  }
  const arabic = messages.ar;

  return (
    <Container
      as="main"
      id="main"
      tabIndex={-1}
      className={styles.page}
      data-design-showcase
    >
      <header className={styles.intro}>
        <div>
          <Eyebrow>Development only</Eyebrow>
          <SectionHeading level={1}>eng.BZ design system</SectionHeading>
          <p className={styles.lead}>
            The Phase 01 component and token inventory. This route is removed
            from production responses and exists to verify theme, typography,
            state and portrait primitives in one place.
          </p>
        </div>
        <nav aria-label="Showcase sections" className={styles.index}>
          <ul>
            {navLinks.map(({ href, label }) => (
              <li key={href}>
                <TextLink href={href}>{label}</TextLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <ContentSection aria-labelledby="showcase-brand">
        <SectionHeading id="showcase-brand" level={2}>
          Brand assets
        </SectionHeading>
        <div className={styles.brandRow}>
          <Surface>
            <span className={styles.caption}>Wordmark</span>
            <BrandLogo />
          </Surface>
          <Surface className={styles.brandMark}>
            <span className={styles.caption}>Monogram</span>
            <BrandLogo variant="monogram" />
          </Surface>
          <Surface className={styles.brandText}>
            <span className={styles.caption}>Compact lockup</span>
            <span dir="ltr">
              <strong>eng.BZ</strong>
              <small>Engineering portfolio</small>
            </span>
          </Surface>
        </div>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-colour">
        <SectionHeading id="showcase-colour" level={2}>
          Colour and themes
        </SectionHeading>
        <p className={styles.lead}>
          Semantic tokens resolve for the active theme. The two preview panels
          below pin a colour scheme so dark and light treatments can be compared
          side by side.
        </p>
        <div className={styles.themeGrid}>
          {(["dark", "light"] as const).map((scheme) => (
            <div
              key={scheme}
              className={styles.themePanel}
              data-demo-theme={scheme}
            >
              <span className={styles.caption}>{scheme} scheme</span>
              <p>Readable body copy with a strong engineering tone.</p>
              <p className={styles.muted}>
                Secondary copy stays legible on the page and surface colours.
              </p>
              <div className={styles.actions}>
                <Button>Primary action</Button>
                <Button variant="outline">Outline</Button>
                <TextLink href="#showcase-colour">Text link</TextLink>
              </div>
            </div>
          ))}
        </div>
        <ul className={styles.swatches}>
          {swatches.map(([label, token]) => (
            <li key={token} className={styles.swatch}>
              <span
                className={styles.swatchChip}
                style={{ background: `var(${token})` }}
                aria-hidden="true"
              />
              <span>{label}</span>
              <code>{token}</code>
            </li>
          ))}
        </ul>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-type">
        <SectionHeading id="showcase-type" level={2}>
          Typography
        </SectionHeading>
        <div className={styles.typeGrid}>
          <Surface className={styles.specimen}>
            <span className={styles.caption}>Manrope display</span>
            <p className={styles.display}>Engineering clarity</p>
            <p className={styles.heading}>Precise by design</p>
            <p>
              Manrope carries Latin navigation, body copy and interface labels.
            </p>
            <p className={styles.muted}>
              Supporting text uses the muted semantic token at a smaller size.
            </p>
            <code>const focus = &quot;engineering&quot;;</code>
          </Surface>
          <Surface className={styles.specimen} lang="ar" dir="rtl">
            <span className={styles.caption}>IBM Plex Sans Arabic</span>
            <p className={styles.arabicDisplay}>{arabic.name}</p>
            <p className={styles.heading}>{arabic.title}</p>
            <p>{arabic.summary}</p>
            <p className={styles.muted}>{arabic.positioning}</p>
          </Surface>
        </div>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-actions">
        <SectionHeading id="showcase-actions" level={2}>
          Actions and links
        </SectionHeading>
        <Surface className={styles.stack}>
          <div className={styles.actions}>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="icon" aria-label="Icon action">
              +
            </Button>
            <Button variant="destructive">Destructive</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className={styles.actions}>
            <ActionLink href="#showcase-actions">
              Primary link <span aria-hidden="true">↗</span>
            </ActionLink>
            <ActionLink variant="outline" href="#showcase-actions">
              Outline link
            </ActionLink>
            <TextLink href="#showcase-actions">Inline text link</TextLink>
          </div>
          <div className={styles.actions}>
            <SkillTag>TypeScript</SkillTag>
            <SkillTag>Systems</SkillTag>
            <StatusIndicator tone="success">Verified</StatusIndicator>
            <StatusIndicator tone="info">In progress</StatusIndicator>
            <StatusIndicator tone="warning">Review</StatusIndicator>
            <StatusIndicator tone="error">Blocked</StatusIndicator>
          </div>
        </Surface>
        <div className={styles.navDemo}>
          <Surface>
            <span className={styles.caption}>Navigation primitive</span>
            <Navigation label="Example primary navigation" links={navLinks} />
          </Surface>
          <Surface>
            <span className={styles.caption}>Disclosure navigation</span>
            <MobileMenu label="Example menu">
              <Navigation label="Example primary navigation" links={navLinks} />
            </MobileMenu>
          </Surface>
          <Surface>
            <span className={styles.caption}>Social links</span>
            <SocialLinks
              label="Example professional links"
              links={[
                { href: site.github, label: "GitHub" },
                { href: site.linkedin, label: "LinkedIn" },
                { href: `mailto:${site.email}`, label: site.email },
              ]}
            />
          </Surface>
        </div>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-forms">
        <SectionHeading id="showcase-forms" level={2}>
          Fields and choices
        </SectionHeading>
        <Surface className={styles.formGrid}>
          <TextInput
            label="Example text field"
            name="showcase-text"
            placeholder="Synthetic value"
          />
          <SelectField
            label="Example select"
            name="showcase-select"
            defaultValue="draft"
          >
            <option value="draft">Draft</option>
            <option value="review">In review</option>
            <option value="published">Published</option>
          </SelectField>
          <Textarea
            label="Example textarea"
            name="showcase-textarea"
            rows={3}
            placeholder="Synthetic supporting text"
          />
          <fieldset className={styles.fieldset}>
            <legend>Checkbox and switch</legend>
            <Choice
              kind="checkbox"
              label="Example checkbox"
              name="showcase-checkbox"
            />
            <Choice
              kind="switch"
              label="Example switch"
              name="showcase-switch"
            />
          </fieldset>
          <fieldset className={styles.fieldset}>
            <legend>Radio group</legend>
            <Choice
              kind="radio"
              label="First option"
              name="showcase-radio"
              value="first"
              defaultChecked
            />
            <Choice
              kind="radio"
              label="Second option"
              name="showcase-radio"
              value="second"
            />
          </fieldset>
        </Surface>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-content">
        <SectionHeading id="showcase-content" level={2}>
          Content patterns
        </SectionHeading>
        <div className={styles.cardGrid}>
          <ProjectCard
            label="Project example"
            title="Synthetic engineering record"
            summary="Placeholder copy demonstrates the project card without presenting unapproved work."
            href="#showcase-content"
          />
          <CredentialCard
            label="Credential example"
            title="Synthetic credential record"
            summary="The gold accent is reserved for credentials, honours and focus treatments."
          />
          <ResearchCard
            label="Research example"
            title="Synthetic research record"
            summary="Status and maturity labels remain explicit in the future research surfaces."
          />
        </div>
        <div className={styles.detailGrid}>
          <Surface>
            <SectionHeading level={3}>Timeline</SectionHeading>
            <ul className={styles.timeline}>
              <TimelineItem
                date="2026"
                dateTime="2026"
                title="Synthetic milestone"
              >
                Example timeline copy with no personal claims.
              </TimelineItem>
              <TimelineItem
                date="2025"
                dateTime="2025"
                title="Earlier synthetic milestone"
              >
                A second sample row verifies rhythm and alignment.
              </TimelineItem>
            </ul>
          </Surface>
          <div className={styles.stateStack}>
            <StatePanel kind="empty" title="Empty state">
              No records are available in this synthetic example.
            </StatePanel>
            <StatePanel kind="loading" title="Loading state">
              Content is being prepared.
            </StatePanel>
            <StatePanel kind="error" title="Error state">
              The example action could not be completed.
            </StatePanel>
          </div>
        </div>
        <DataTable
          caption="Synthetic record table"
          headers={["Record", "State", "Updated"]}
          rows={[
            {
              key: "one",
              cells: ["Example project", "Draft", "Synthetic date"],
            },
            {
              key: "two",
              cells: ["Example credential", "Verified", "Synthetic date"],
            },
          ]}
        />
        <AdminLayout
          navigation={
            <nav aria-label="Example administration navigation">
              <ul className={styles.adminNav}>
                <li>Overview</li>
                <li>Content</li>
                <li>Settings</li>
              </ul>
            </nav>
          }
        >
          <Surface>
            <SectionHeading level={3}>Future admin shell</SectionHeading>
            <p className={styles.muted}>
              A layout primitive only. Authentication and persistence belong to
              later authorized phases.
            </p>
          </Surface>
        </AdminLayout>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-overlays">
        <SectionHeading id="showcase-overlays" level={2}>
          Overlays and feedback
        </SectionHeading>
        <Surface className={styles.overlayDemo}>
          <Dialog
            trigger="Open dialog"
            title="Example dialog"
            closeLabel="Close dialog"
          >
            Synthetic dialog content for focus and dismissal checks.
          </Dialog>
          <NotificationDemo
            button="Show notification"
            dismiss="Dismiss notification"
            message="Synthetic confirmation message."
          />
        </Surface>
      </ContentSection>

      <ContentSection aria-labelledby="showcase-portrait">
        <SectionHeading id="showcase-portrait" level={2}>
          Portrait stage
        </SectionHeading>
        <p className={styles.lead}>
          The decorative placeholder keeps the approved geometry while the
          presentation contract reserves transparent image delivery, focal
          point, scale, glow and independent mobile placement.
        </p>
        <div className={styles.portraitGrid}>
          <Surface className={styles.portraitFrame}>
            <PortraitStage />
          </Surface>
          <Surface className={styles.portraitNotes}>
            <SectionHeading level={3}>Presentation contract</SectionHeading>
            <ul>
              <li>Approved derivative with descriptive alt text.</li>
              <li>Independent desktop and mobile focal point and scale.</li>
              <li>Page visibility disabled unless explicitly enabled.</li>
              <li>
                Decorative placeholder stays out of the accessibility tree.
              </li>
            </ul>
            <p className={styles.muted}>
              Effects such as particles and parallax remain contract flags for
              the later motion phase; this foundation only draws static layers.
            </p>
          </Surface>
        </div>
      </ContentSection>

      <footer className={styles.footer}>
        <BrandLogo />
        <p>
          <span dir="ltr">{site.brand}</span> · development showcase · not
          indexed
        </p>
      </footer>
    </Container>
  );
}
