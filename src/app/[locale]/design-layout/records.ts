import { syntheticProject } from "../../../lib/content/demo";
import { projectView } from "../../../lib/content/projection";
import type {
  PublicCredential,
  PublicJourney,
  PublicProject,
  PublicResearch,
  PublicSkillGroup,
  LocalizedText,
} from "../../../lib/content/types";

const title: LocalizedText = {
  en: "Signal processing and interface layout sample",
  ar: "مثال تخطيط واجهة لتحليل الإشارات وقراءة القياسات ضمن مساحات عرض مختلفة",
  tr: "Sinyal işleme ve arayüz yerleşimi örneği",
};
const short: LocalizedText = {
  en: "Layout sample",
  ar: "مثال تخطيط",
  tr: "Yerleşim örneği",
};
const summary: LocalizedText = {
  en: "A fictional record for checking long lines, mixed-script values and layout behavior when many records are available.",
  ar: "سجل تجريبي لقياس سهولة القراءة عند عرض عدد كبير من السجلات. يتضمن مصطلحات مثل TypeScript وSignalPipelineConfig داخل السطر نفسه للتحقق من اتجاه النص، كما يساعد على فحص التفاف الفقرات الطويلة وبقاء المعلومات الأساسية واضحة على الشاشات الصغيرة.",
  tr: "Çok sayıda kayıt olduğunda uzun satırların, karma metnin ve yerleşimin nasıl göründüğünü denetlemek için kurgusal bir kayıt.",
};
const organization: LocalizedText = {
  en: "Sample laboratory",
  ar: "مختبر تجريبي",
  tr: "Örnek laboratuvar",
};
const technologies = [
  "TypeScript",
  "CSS",
  "SVG",
  "Canvas 2D",
  "Intl",
  "Web Components",
  "SignalPipelineConfiguration",
  "Markdown",
  "WCAG",
  "RSC",
];
const researchKinds = [
  "interest",
  "experiment",
  "ongoing",
  "completed",
  "publication",
  "article",
] as const;
const journeyKinds = [
  "education",
  "technical",
  "leadership",
  "volunteering",
  "conference",
] as const;
const credentialKinds = [
  "certification",
  "training",
  "honor",
  "award",
] as const;

export function designRecords(count: number) {
  const project = projectView(syntheticProject());
  if (!project)
    throw new Error("The development case study fixture is invalid.");
  const projects: PublicProject[] = [];
  const research: PublicResearch[] = [];
  const credentials: PublicCredential[] = [];
  const journey: PublicJourney[] = [];
  const skills: PublicSkillGroup[] = [];
  for (let index = 0; index < count; index++) {
    const labels = index % 3 ? short : title;
    const name = {
      en: `${labels.en} ${index + 1}`,
      ar: `${labels.ar} ${new Intl.NumberFormat("ar").format(index + 1)}`,
      tr: `${labels.tr} ${index + 1}`,
    };
    const shared = {
      id: `layout-${index + 1}`,
      title: name,
      summary,
      verification: "unverified" as const,
      provenance: [],
    };
    if (index < 3) {
      skills.push({
        id: shared.id,
        title: name,
        description: summary,
        skills: technologies.slice(0, index === 0 ? 3 : 6).map((name) => ({
          name,
          evidence: [],
        })),
      });
    }
    projects.push({
      ...project,
      ...shared,
      repository: "",
      technologies: index % 2 ? technologies : technologies.slice(0, 3),
    });
    research.push({
      ...shared,
      slug: shared.id,
      kind: researchKinds[index % researchKinds.length],
      year: 2024,
    });
    credentials.push({
      ...shared,
      kind: credentialKinds[index % credentialKinds.length],
      issuer: organization,
      issuedOn: index % 2 ? "2024-04-12" : undefined,
    });
    const year = 2026 - Math.floor((count - 1 - index) / 5);
    journey.push({
      ...shared,
      category: journeyKinds[index % journeyKinds.length],
      organization: index % 2 ? organization : undefined,
      startYear: year,
    });
  }
  return { projects, skills, research, credentials, journey };
}
