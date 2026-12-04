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

export function ThemeSelect({
  label,
  options,
}: {
  label: string;
  options: Record<Theme, string>;
}) {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);
  return (
    <label className="theme-control">
      <span>{label}</span>
      <select
        value={theme ?? defaultTheme}
        disabled={theme === null}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (!isTheme(value)) return;
          document.documentElement.dataset.theme = value;
          try {
            localStorage.setItem(themeStorageKey, value);
          } catch {
            // Keep the current page usable when the browser denies storage.
          }
          window.dispatchEvent(new Event(themeEvent));
        }}
      >
        {themes.map((value) => (
          <option key={value} value={value}>
            {options[value]}
          </option>
        ))}
      </select>
    </label>
  );
}
