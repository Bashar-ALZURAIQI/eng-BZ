"use client";

import { useState, type ReactNode } from "react";
import { phrase } from "../../lib/admin/labels";
import type { Locale } from "../../lib/locales";
import { AdminIcon } from "./admin-icon";
import { useWorkspaceSplit } from "./workspace-split";

export function ContactWorkspace({
  locale,
  inbox,
  message,
}: {
  locale: Locale;
  inbox: ReactNode;
  message: ReactNode;
}) {
  const [mode, setMode] = useState<"split" | "inbox" | "reading">("split");
  const split = useWorkspaceSplit(mode === "split");
  const modes = [
    ["split", "Split view", "عرض مقسوم", "Bölünmüş görünüm", "sidebar"],
    ["inbox", "Inbox only", "الوارد فقط", "Yalnızca gelen kutusu", "contact"],
    ["reading", "Reading mode", "وضع القراءة", "Okuma modu", "content"],
  ] as const;
  return (
    <>
      <div
        className="studio-switch communication-modes"
        role="group"
        aria-label={phrase(
          locale,
          "Workspace view",
          "عرض مساحة العمل",
          "Çalışma alanı görünümü",
        )}
      >
        {modes.map(([key, en, ar, tr, icon]) => (
          <button
            type="button"
            className="ui-button ui-button--outline"
            key={key}
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            <AdminIcon name={icon} />
            {phrase(locale, en, ar, tr)}
          </button>
        ))}
      </div>
      <div className="communication-panes" data-mode={mode} ref={split}>
        <div className="communication-pane" hidden={mode === "reading"}>
          {inbox}
        </div>
        <div className="communication-pane" hidden={mode === "inbox"}>
          {message}
        </div>
      </div>
    </>
  );
}

export function ContactSections({
  locale,
  message,
  reply,
  followUp,
}: {
  locale: Locale;
  message: ReactNode;
  reply: ReactNode;
  followUp: ReactNode;
}) {
  const [section, setSection] = useState("message");
  const sections = [
    ["message", "Message", "الرسالة", "Mesaj", message],
    ["reply", "Reply", "الرد", "Yanıt", reply],
    ["follow-up", "Follow-up", "المتابعة", "Takip", followUp],
  ] as const;
  return (
    <>
      <div
        className="studio-switch communication-modes"
        role="group"
        aria-label={phrase(
          locale,
          "Message sections",
          "أقسام الرسالة",
          "Mesaj bölümleri",
        )}
      >
        {sections.map(([key, en, ar, tr]) => (
          <button
            type="button"
            className="ui-button ui-button--outline"
            key={key}
            aria-pressed={section === key}
            onClick={() => setSection(key)}
          >
            {phrase(locale, en, ar, tr)}
          </button>
        ))}
      </div>
      {sections.map(([key, , , , content]) => (
        <div
          className="communication-section"
          key={key}
          hidden={section !== key}
        >
          {content}
        </div>
      ))}
    </>
  );
}
