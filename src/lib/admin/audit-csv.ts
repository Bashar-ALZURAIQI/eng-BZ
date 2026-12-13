type AuditRow = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor: string | null;
  created_at: string;
};

const columns = [
  "id",
  "action",
  "entity_type",
  "entity_id",
  "actor",
  "created_at",
] as const;

function csvCell(value: string | null) {
  const text = value ?? "";
  // A visible text prefix survives spreadsheet saves that strip quote escapes.
  const safe = /^\s*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)
    ? "Text: " + text
    : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function auditCsv(events: readonly AuditRow[]) {
  return (
    "\uFEFF" +
    [
      columns.join(","),
      ...events.map((event) =>
        columns.map((key) => csvCell(event[key])).join(","),
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
