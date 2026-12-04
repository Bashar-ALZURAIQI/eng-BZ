import type { Locale } from "../lib/locales";
import { localeHref } from "../lib/site";
import type { PublicProject, PublicSkillGroup } from "../lib/content/types";
import { TextLink } from "./ui";

export function SkillEvidence({
  groups,
  projects,
  locale,
}: {
  groups: readonly PublicSkillGroup[];
  projects: readonly PublicProject[];
  locale: Locale;
}) {
  const projectBySlug = new Map(
    projects.map((project) => [project.slug, project]),
  );
  return (
    <div className="expertise-grid">
      {groups.map((group) => (
        <div className="expertise-group" key={group.id}>
          <h3>{group.title[locale]}</h3>
          <p>{group.description[locale]}</p>
          <ul>
            {group.skills.map((skill) => {
              const evidence = skill.evidence.flatMap((slug) => {
                const project = projectBySlug.get(slug);
                return project ? [project] : [];
              });
              return (
                <li key={skill.name}>
                  {evidence.length > 0 ? (
                    <details>
                      <summary className="skill-name">
                        <bdi>{skill.name}</bdi>
                      </summary>
                      <ul className="skill-evidence">
                        {evidence.map((project) => (
                          <li key={project.slug}>
                            <TextLink
                              href={localeHref(
                                locale,
                                `/projects/${project.slug}`,
                              )}
                            >
                              {project.title[locale]}
                            </TextLink>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <span className="skill-name">
                      <bdi>{skill.name}</bdi>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
