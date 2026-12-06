"use client";

import { useSyncExternalStore } from "react";
import {
  defaultTheme,
  isTheme,
  themeEvent,
  themeStorageKey,
  themes,
  type Theme,
} from "../lib/theme";

function currentTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : defaultTheme;
}

function subscribe(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key !== themeStorageKey && event.key !== null) return;
    document.documentElement.dataset.theme = isTheme(event.newValue)
      ? event.newValue
      : defaultTheme;
    listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(themeEvent, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(themeEvent, listener);
  };
}

function setTheme(value: Theme) {
  document.documentElement.dataset.theme = value;
  try {
    localStorage.setItem(themeStorageKey, value);
  } catch {
    // Keep the current page usable when the browser denies storage.
  }
  window.dispatchEvent(new Event(themeEvent));
}

function ThemeIcon({ theme }: { theme: Theme }) {
  if (theme === "light") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" />
        <path
          d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (theme === "system") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="4"
          width="18"
          height="12"
          rx="1.6"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M9 20h6M12 16v4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a7 7 0 0 0 10.7 10.7Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ThemeSelect({
  label,
  options,
}: {
  label: string;
  options: Record<Theme, string>;
}) {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);
  const active = theme ?? defaultTheme;
  return (
    <details
      className="theme-control"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary
        aria-label={`${label}: ${options[active]}`}
        title={`${label}: ${options[active]}`}
      >
        <ThemeIcon theme={active} />
      </summary>
      <fieldset className="theme-control-panel">
        <legend>{label}</legend>
        {themes.map((value) => (
          <label key={value} className="theme-option" data-theme-value={value}>
            <input
              type="radio"
              name="eng-bz-theme-choice"
              value={value}
              checked={active === value}
              disabled={theme === null}
              onChange={() => setTheme(value)}
            />
            <ThemeIcon theme={value} />
            <span>{options[value]}</span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
