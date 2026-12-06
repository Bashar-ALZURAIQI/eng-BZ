"use client";

import { useMemo, useState } from "react";
import type { ProjectCategory, ProjectMaturity } from "../lib/content/types";
import { StatusIndicator, TextLink } from "./ui";

export type ProjectSummary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: ProjectCategory;
  maturity: ProjectMaturity;
  technologies: readonly string[];
  featured: boolean;
  repository?: string;
  verified?: boolean;
};

export type ProjectExplorerLabels = {
  search: string;
  searchPlaceholder: string;
  category: string;
  technology: string;
  all: string;
  results: string;
  noResults: string;
  clearFilters: string;
  readMore: string;
  repository?: string;
  verified?: string;
  maturity: Record<"completed" | "inProgress" | "maintained", string>;
  categories: Record<ProjectCategory, string>;
};

const maturityTone = {
  completed: "success",
  "in-progress": "warning",
  maintained: "info",
} as const;

export function ProjectExplorer({
  locale,
  projects,
  labels,
}: {
  locale: string;
  projects: readonly ProjectSummary[];
  labels: ProjectExplorerLabels;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | ProjectCategory>("all");
  const [technology, setTechnology] = useState("all");

  const technologies = useMemo(
    () =>
      [...new Set(projects.flatMap((project) => project.technologies))].sort(
        (left, right) => left.localeCompare(right),
      ),
    [projects],
  );

  const filtered = useMemo(() => {
    const normalize = (value: string) =>
      value.normalize("NFC").toLocaleLowerCase(locale);
    const needle = normalize(query.trim());
    return projects.filter((project) => {
      if (category !== "all" && project.category !== category) return false;
      if (technology !== "all" && !project.technologies.includes(technology)) {
        return false;
      }
      if (!needle) return true;
      return normalize(
        [project.title, project.summary, ...project.technologies].join(" "),
      ).includes(needle);
    });
  }, [projects, query, category, technology, locale]);

  const clear = () => {
    setQuery("");
    setCategory("all");
    setTechnology("all");
  };

  const maturityLabel = (maturity: ProjectMaturity) =>
    maturity === "completed"
      ? labels.maturity.completed
      : maturity === "maintained"
        ? labels.maturity.maintained
        : labels.maturity.inProgress;

  return (
    <div className="project-explorer">
      <div className="filter-bar" role="search">
        <label className="filter-field filter-field--search">
          <span>{labels.search}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder={labels.searchPlaceholder}
          />
        </label>
        <label className="filter-field">
          <span>{labels.category}</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.currentTarget.value as "all" | ProjectCategory)
            }
          >
            <option value="all">{labels.all}</option>
            {Object.entries(labels.categories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>{labels.technology}</span>
          <select
            value={technology}
            onChange={(event) => setTechnology(event.currentTarget.value)}
          >
            <option value="all">{labels.all}</option>
            {technologies.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="filter-status">
        <p role="status" aria-live="polite">
          <span className="motion-result-count" key={filtered.length}>
            {filtered.length}
          </span>{" "}
          {labels.results}
        </p>
        <button type="button" className="filter-clear" onClick={clear}>
          {labels.clearFilters}
        </button>
      </div>

      {filtered.length > 0 ? (
        <div className="project-index">
          {filtered.map((project) => {
            const href = `/${locale}/projects/${project.slug}`;
            return (
              <article className="project-index-item" key={project.id}>
                <div className="project-index-body">
                  <div className="project-index-meta">
                    <StatusIndicator tone={maturityTone[project.maturity]}>
                      {maturityLabel(project.maturity)}
                    </StatusIndicator>
                    {project.verified && labels.verified ? (
                      <StatusIndicator tone="success">
                        {labels.verified}
                      </StatusIndicator>
                    ) : null}
                    <span>{labels.categories[project.category]}</span>
                  </div>
                  <h3>
                    <TextLink href={href}>{project.title}</TextLink>
                  </h3>
                  <p>{project.summary}</p>
                  <ul className="tech-list">
                    {project.technologies.map((item) => (
                      <li key={item}>
                        <bdi>{item}</bdi>
                      </li>
                    ))}
                  </ul>
                  {project.repository && labels.repository ? (
                    <TextLink href={project.repository}>
                      {labels.repository}
                    </TextLink>
                  ) : null}
                </div>
                <TextLink
                  className="project-index-link"
                  href={href}
                  aria-label={`${labels.readMore}: ${project.title}`}
                >
                  <span aria-hidden="true">→</span>
                </TextLink>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-inline">
          <p>{labels.noResults}</p>
          <button type="button" className="filter-clear" onClick={clear}>
            {labels.clearFilters}
          </button>
        </div>
      )}
    </div>
  );
}
