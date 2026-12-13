const paths: Record<string, string> = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  content: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7m-7 4h7",
  github:
    "M6 3v12m12-9v2a4 4 0 0 1-4 4H6m-2 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0m12-13a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  contact: "M3 5h18v14H3zM3 6l9 7 9-7",
  card: "M3 5h18v14H3zM7 10h3m-3 4h3m4-4h3m-3 4h3",
  portfolio: "M3 7h18v13H3zM8 7V4h8v3M3 12h18",
  cv: "M5 3h14v18H5zM8 12h8m-8 4h6m-6-9h3",
  appearance:
    "M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-4h3a4 4 0 0 0 4-4v-1a9 9 0 0 0-9-9zM7 12h.01M10 8h.01M15 8h.01",
  portrait: "M3 3h18v18H3zM8 17a4 4 0 0 1 8 0M10 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  vault: "M3 5h18v14H3zM3 10h18m-14 5h.01m4 0h.01",
  seo: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-2 4 6 6",
  activity: "M3 12h4l3-7 4 14 3-7h4",
  security: "M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6zM8 12l3 3 5-6",
  settings: "M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4",
  published: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
  drafts: "M4 20l4-1 12-12-3-3L5 16zm10-13 3 3",
  translations:
    "M3 5h12M9 3v2M5 8c2 5 5 7 9 8m-2-8c-2 5-5 7-9 8m12 4 3-8 3 8m-5-2h4",
  pendingReview: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4v5l3 2",
  ready: "M5 12l4 4L19 6",
  projects: "M3 7h7l2 2h9v11H3zM3 7V4h7l2 2h7v3",
  credentials: "M7 14v7l5-3 5 3v-7m-5-11a6 6 0 1 0 0 12 6 6 0 1 0 0-12z",
  research: "M9 3h6m-5 0v7L5 19a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-9V3M8 15h8",
  sidebar: "M3 4h18v16H3zM9 4v16",
};

export function AdminIcon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={Object.hasOwn(paths, name) ? paths[name] : paths.overview} />
    </svg>
  );
}
