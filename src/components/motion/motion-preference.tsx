"use client";

import { useSyncExternalStore } from "react";
import {
  isMotionPreference,
  motionEvent,
  motionPreferences,
  motionStorageKey,
  reducedMotionQuery,
  resolveMotion,
  type MotionPreference,
} from "../../lib/motion";
import type { motionCopy } from "../../lib/motion-copy";

function currentPreference() {
  const value = document.documentElement.dataset.motion;
  return isMotionPreference(value) ? value : "system";
}

function subscribe(listener: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  function onStorage(event: StorageEvent) {
    if (event.key !== motionStorageKey && event.key !== null) return;
    document.documentElement.dataset.motion = isMotionPreference(event.newValue)
      ? event.newValue
      : "system";
    listener();
  }
  media.addEventListener("change", listener);
  window.addEventListener("storage", onStorage);
  window.addEventListener(motionEvent, listener);
  return () => {
    media.removeEventListener("change", listener);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(motionEvent, listener);
  };
}

export function useMotionLevel() {
  return useSyncExternalStore(
    subscribe,
    () =>
      resolveMotion(
        currentPreference(),
        window.matchMedia(reducedMotionQuery).matches,
      ),
    () => "reduced" as const,
  );
}

export function setMotionPreference(value: MotionPreference) {
  document.documentElement.dataset.motion = value;
  try {
    localStorage.setItem(motionStorageKey, value);
  } catch {
    /* use the current document preference */
  }
  window.dispatchEvent(new Event(motionEvent));
}

export function MotionPreferenceControl({
  copy,
}: {
  copy: (typeof motionCopy)[keyof typeof motionCopy];
}) {
  const preference = useSyncExternalStore(
    subscribe,
    currentPreference,
    () => null,
  );
  return (
    <details className="motion-settings">
      <summary aria-label={copy.label} title={copy.label}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2 12h4l3-6 5 12 3-6h5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      <label className="motion-settings-panel">
        <span>{copy.preference}</span>
        <select
          value={preference ?? "system"}
          disabled={preference === null}
          onChange={(event) => {
            if (isMotionPreference(event.currentTarget.value))
              setMotionPreference(event.currentTarget.value);
          }}
        >
          {motionPreferences.map((value) => (
            <option value={value} key={value}>
              {copy.options[value]}
            </option>
          ))}
        </select>
      </label>
    </details>
  );
}
