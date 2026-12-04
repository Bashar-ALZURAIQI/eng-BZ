"use client";

import { useMemo, useState } from "react";
import type { JourneyCategory } from "../lib/content/types";

export type JourneySummary = {
  id: string;
  category: JourneyCategory;
  title: string;
  organization?: string;
  summary: string;
  period?: string;
  year?: number;
  location?: string;
};

export type JourneyLabels = {
  category: string;
  organization: string;
  year: string;
  all: string;
  noResults: string;
  clearFilters: string;
  categories: Record<JourneyCategory, string>;
};

export function JourneyExplorer({
  records,
  labels,
}: {
  records: readonly JourneySummary[];
  labels: JourneyLabels;
}) {
  const [category, setCategory] = useState<"all" | JourneyCategory>("all");
  const [organization, setOrganization] = useState("all");
  const [year, setYear] = useState<"all" | number>("all");

  const organizations = useMemo(
    () =>
      [...new Set(records.map((record) => record.organization).filter(Boolean))]
        .filter((value): value is string => Boolean(value))
        .sort((left, right) => left.localeCompare(right)),
    [records],
  );
  const years = useMemo(
    () =>
      [
        ...new Set(
          records
            .map((record) => record.year)
            .filter((value): value is number => typeof value === "number"),
        ),
      ].sort((left, right) => right - left),
    [records],
  );

  const filtered = useMemo(
    () =>
      records.filter((record) => {
        if (category !== "all" && record.category !== category) return false;
        if (organization !== "all" && record.organization !== organization) {
          return false;
        }
        if (year !== "all" && record.year !== year) return false;
        return true;
      }),
    [records, category, organization, year],
  );

  const clear = () => {
    setCategory("all");
    setOrganization("all");
    setYear("all");
  };

  return (
    <div className="journey-explorer">
      <div className="filter-bar" role="search">
        <label className="filter-field">
          <span>{labels.category}</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.currentTarget.value as "all" | JourneyCategory)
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
        {organizations.length > 1 ? (
          <label className="filter-field">
            <span>{labels.organization}</span>
            <select
              value={organization}
              onChange={(event) => setOrganization(event.currentTarget.value)}
            >
              <option value="all">{labels.all}</option>
              {organizations.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {years.length > 0 ? (
          <label className="filter-field">
            <span>{labels.year}</span>
            <select
              value={year}
              onChange={(event) =>
                setYear(
                  event.currentTarget.value === "all"
                    ? "all"
                    : Number(event.currentTarget.value),
                )
              }
            >
              <option value="all">{labels.all}</option>
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button type="button" className="filter-clear" onClick={clear}>
          {labels.clearFilters}
        </button>
      </div>

      {filtered.length > 0 ? (
        <ol className="journey-timeline">
          {filtered.map((record) => (
            <li key={record.id}>
              <span className="journey-period">{record.period ?? ""}</span>
              <div className="journey-entry">
                <p className="journey-category">
                  {labels.categories[record.category]}
                </p>
                <h2>{record.title}</h2>
                {record.organization ? (
                  <p className="journey-organization">{record.organization}</p>
                ) : null}
                <p>{record.summary}</p>
                {record.location ? (
                  <p className="journey-location">{record.location}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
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
