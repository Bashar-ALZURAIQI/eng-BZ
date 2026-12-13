"use client";

import { useSyncExternalStore } from "react";
import type { Locale } from "../../lib/locales";

const subscribe = () => () => {};
const clientZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "UTC";

export function ActivityTime({
  locale,
  value,
}: {
  locale: Locale;
  value: string;
}) {
  const zone = useSyncExternalStore(subscribe, clientZone, serverZone);
  const date = new Date(value);
  const options = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  } as const;
  const utc = new Intl.DateTimeFormat(locale, {
    ...options,
    timeZone: "UTC",
  }).format(date);
  return (
    <time dateTime={value} title={utc}>
      {new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }).format(
        date,
      )}
      {zone !== "UTC" && <small> · {utc}</small>}
    </time>
  );
}
