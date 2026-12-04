import { messages } from "../messages.ts";
import { site } from "../site.ts";
import type {
  CredentialEditorial,
  EducationEditorial,
  JourneyEditorial,
  LanguageEditorial,
  ProfileDisplay,
  ProjectEditorial,
  ResearchEditorial,
  SkillEditorial,
} from "./types";

const fromIdentity = (
  key:
    "name" | "title" | "university" | "summary" | "aboutText" | "positioning",
) => ({
  en: messages.en[key],
  ar: messages.ar[key],
  tr: messages.tr[key],
});

/** The identity and contacts already published and approved in Phase 01. */
export const profile: ProfileDisplay = {
  name: fromIdentity("name"),
  headline: fromIdentity("title"),
  institution: fromIdentity("university"),
  summary: fromIdentity("summary"),
  biography: fromIdentity("aboutText"),
  positioning: fromIdentity("positioning"),
};

export const contactEmail = `mailto:${site.email}`;

// Editorial records start here only after review. Unreviewed handoff drafts
// stay in the private local recovery snapshot, outside this public source.
export const educationRecords: readonly EducationEditorial[] = [];
export const skillRecords: readonly SkillEditorial[] = [];
export const languageRecords: readonly LanguageEditorial[] = [];
export const projectRecords: readonly ProjectEditorial[] = [];
export const researchRecords: readonly ResearchEditorial[] = [];
export const credentialRecords: readonly CredentialEditorial[] = [];
export const journeyRecords: readonly JourneyEditorial[] = [];
