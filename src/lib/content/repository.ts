import {
  contactEmail,
  credentialRecords,
  educationRecords,
  journeyRecords,
  languageRecords,
  profile,
  projectRecords,
  researchRecords,
  skillRecords,
} from "./data.ts";
import { collect, editorialView, projectView } from "./projection.ts";
import type { ContentRepository, PublicContactChannel } from "./types";

const education = collect(educationRecords, (record) =>
  editorialView(
    record,
    ({ verification, startYear, endYear, ongoing, provenance }) => ({
      verification,
      startYear,
      endYear,
      ongoing,
      provenance,
    }),
    ["institution", "programme", "location"],
    ["highlights"],
    [],
  ),
);
const skills = collect(skillRecords, (record) =>
  editorialView(
    record,
    ({ skills }) => ({ skills }),
    ["title", "description"],
    [],
    [],
  ),
);
const languages = collect(languageRecords, (record) =>
  editorialView(record, () => ({}), ["name"], [], ["level"]),
);
const projects = collect(projectRecords, projectView).sort(
  (a, b) => a.order - b.order,
);
const research = collect(researchRecords, (record) =>
  editorialView(
    record,
    ({ slug, kind, verification, year, externalUrl, provenance }) => ({
      slug,
      kind,
      verification,
      year,
      externalUrl,
      provenance,
    }),
    ["title", "summary"],
    [],
    [],
  ),
);
const credentials = collect(credentialRecords, (record) =>
  editorialView(
    record,
    ({ verification, kind, issuedOn, verificationUrl, provenance }) => ({
      verification,
      kind,
      issuedOn,
      verificationUrl,
      provenance,
    }),
    ["title", "issuer", "summary"],
    [],
    [],
  ),
);
const journey = collect(journeyRecords, (record) =>
  editorialView(
    record,
    ({ verification, category, startYear, endYear, ongoing, provenance }) => ({
      verification,
      category,
      startYear,
      endYear,
      ongoing,
      provenance,
    }),
    ["title", "summary"],
    [],
    ["organization", "location"],
  ),
);

const contactChannels: readonly PublicContactChannel[] = [
  {
    id: "professional-email",
    kind: "email",
    label: { en: "Email", ar: "البريد الإلكتروني", tr: "E-posta" },
    description: {
      en: "Work and research inquiries",
      ar: "استفسارات العمل والبحث",
      tr: "İş ve araştırma iletişimi",
    },
    href: contactEmail,
  },
];

/** Local adapter. Its public views contain only explicit reviewed fields. */
export const contentRepository: ContentRepository = {
  getProfile: () => profile,
  listEducation: () => education,
  listSkillGroups: () => skills,
  listLanguages: () => languages,
  listProjects: () => projects,
  getProject: (slug) => projects.find((project) => project.slug === slug),
  listResearch: () => research,
  listCredentials: () => credentials,
  listJourney: () => journey,
  listContactChannels: () => contactChannels,
};
