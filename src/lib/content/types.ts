import type { Locale } from "../locales";
import type { CanonicalRecord, PublicationStatus, Visibility } from "./manual";
import type { RichBlock } from "./rich";

export type LocalizedText = Readonly<Record<Locale, string>>;
export type LocalizedList = Readonly<Record<Locale, readonly string[]>>;

export type VerificationState = "verified" | "source-derived" | "unverified";

/** Stable source trace kept next to each public record. */
export type Provenance = {
  readonly kind: "approved-identity" | "public-repository" | "owner-record";
  readonly label: string;
  readonly url?: string;
  readonly accessed: string;
};

export type ProfileRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly name: LocalizedText;
  readonly headline: LocalizedText;
  readonly institution: LocalizedText;
  readonly location: LocalizedText;
  readonly summary: LocalizedText;
  readonly biography: LocalizedText;
  readonly positioning: LocalizedText;
  readonly interests: LocalizedList;
  readonly goals: LocalizedList;
  readonly provenance: readonly Provenance[];
};

export type EducationRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly institution: LocalizedText;
  readonly programme: LocalizedText;
  readonly location: LocalizedText;
  readonly startYear?: number;
  readonly endYear?: number;
  readonly ongoing?: boolean;
  readonly highlights: LocalizedList;
  readonly provenance: readonly Provenance[];
};

export type SkillEvidence = {
  readonly name: string;
  /** Project slugs that demonstrate the technology. */
  readonly evidence: readonly string[];
};

export type SkillGroupRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly skills: readonly SkillEvidence[];
};

export type LanguageRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly name: LocalizedText;
  readonly level?: LocalizedText;
};

export type ProjectCategory =
  | "artificial-intelligence"
  | "web-platform"
  | "education"
  | "data-structures"
  | "software-systems";

export type ProjectMaturity = "completed" | "in-progress" | "maintained";

export type ProjectRecord = {
  readonly id: string;
  readonly slug: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly featured: boolean;
  readonly order: number;
  readonly category: ProjectCategory;
  readonly maturity: ProjectMaturity;
  readonly technologies: readonly string[];
  readonly repository: string;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly role: LocalizedText;
  readonly highlights: LocalizedList;
  readonly caseStudy: Readonly<Record<Locale, readonly RichBlock[]>>;
  readonly provenance: readonly Provenance[];
};

export type ResearchKind =
  | "interest"
  | "proposal"
  | "experiment"
  | "ongoing"
  | "completed"
  | "publication"
  | "article";

export type ResearchRecord = {
  readonly id: string;
  readonly slug: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly kind: ResearchKind;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly year?: number;
  readonly externalUrl?: string;
  readonly provenance: readonly Provenance[];
};

export type CredentialKind =
  "certification" | "honor" | "training" | "award" | "achievement";

export type CredentialRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly kind: CredentialKind;
  readonly title: LocalizedText;
  readonly issuer: LocalizedText;
  readonly summary: LocalizedText;
  readonly issuedOn?: string;
  readonly verificationUrl?: string;
  readonly provenance: readonly Provenance[];
};

export type JourneyCategory =
  | "education"
  | "experience"
  | "technical"
  | "leadership"
  | "volunteering"
  | "community"
  | "conference"
  | "milestone";

export type JourneyRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly category: JourneyCategory;
  readonly title: LocalizedText;
  readonly organization?: LocalizedText;
  readonly summary: LocalizedText;
  readonly startYear?: number;
  readonly endYear?: number;
  readonly ongoing?: boolean;
  readonly location?: LocalizedText;
  readonly provenance: readonly Provenance[];
};

export type ContactKind = "email" | "github" | "linkedin";

export type ContactChannelRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly kind: ContactKind;
  readonly label: LocalizedText;
  readonly description: LocalizedText;
  readonly href: string;
};

export type FeaturedRecord = {
  readonly type: "project" | "research" | "credential";
  readonly id: string;
  readonly order: number;
};

export type PublicationRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly title: LocalizedText;
  readonly venue: LocalizedText;
  readonly year?: number;
  readonly externalUrl?: string;
};

export type ExperienceRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly verification: VerificationState;
  readonly title: LocalizedText;
  readonly organization: LocalizedText;
  readonly summary: LocalizedText;
  readonly startYear?: number;
  readonly endYear?: number;
  readonly ongoing?: boolean;
};

export type LeadershipRecord = ExperienceRecord;
export type VolunteeringRecord = ExperienceRecord;

export type ConferenceRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly title: LocalizedText;
  readonly venue: LocalizedText;
  readonly year?: number;
};

export type GalleryItemRecord = {
  readonly id: string;
  readonly status: PublicationStatus;
  readonly visibility: Visibility;
  readonly src: string;
  readonly alt: LocalizedText;
};

export type PublicRecord<
  T extends { status: PublicationStatus; visibility: Visibility },
> = Omit<T, "status" | "visibility">;

export type PublicProfile = PublicRecord<ProfileRecord>;
export type PublicEducation = PublicRecord<EducationRecord>;
export type PublicProject = PublicRecord<ProjectRecord>;
export type PublicResearch = PublicRecord<ResearchRecord>;
export type PublicCredential = PublicRecord<CredentialRecord>;
export type PublicJourney = PublicRecord<JourneyRecord>;
export type PublicContactChannel = PublicRecord<ContactChannelRecord>;
export type PublicSkillGroup = PublicRecord<SkillGroupRecord>;
export type PublicLanguage = PublicRecord<LanguageRecord>;

type LocalizedFields<T, K extends keyof T> = {
  [P in K]: NonNullable<T[P]> extends Readonly<Record<Locale, infer V>>
    ? V
    : never;
};
type Editorial<T, K extends Exclude<keyof T, "id">> = CanonicalRecord<
  Omit<T, K | "id">,
  LocalizedFields<T, K>
>;

export type ProfileDisplay = Pick<
  PublicProfile,
  "name" | "headline" | "institution" | "summary" | "biography" | "positioning"
> &
  Partial<Pick<PublicProfile, "interests" | "goals">>;
export type EducationEditorial = Editorial<
  PublicEducation,
  "institution" | "programme" | "location" | "highlights"
>;
export type SkillEditorial = Editorial<
  PublicSkillGroup,
  "title" | "description"
>;
export type LanguageEditorial = Editorial<PublicLanguage, "name" | "level">;
export type ProjectEditorial = Editorial<
  PublicProject,
  "title" | "summary" | "role" | "highlights" | "caseStudy"
>;
export type ProjectVersionFields = LocalizedFields<
  PublicProject,
  "title" | "summary" | "role" | "highlights" | "caseStudy"
>;
export type ResearchEditorial = Editorial<PublicResearch, "title" | "summary">;
export type CredentialEditorial = Editorial<
  PublicCredential,
  "title" | "issuer" | "summary"
>;
export type JourneyEditorial = Editorial<
  PublicJourney,
  "title" | "organization" | "summary" | "location"
>;

export type ContentRepository = {
  getProfile(): ProfileDisplay;
  listEducation(): readonly PublicEducation[];
  listSkillGroups(): readonly PublicSkillGroup[];
  listLanguages(): readonly PublicLanguage[];
  listProjects(): readonly PublicProject[];
  getProject(slug: string): PublicProject | undefined;
  listResearch(): readonly PublicResearch[];
  listCredentials(): readonly PublicCredential[];
  listJourney(): readonly PublicJourney[];
  listContactChannels(): readonly PublicContactChannel[];
};
