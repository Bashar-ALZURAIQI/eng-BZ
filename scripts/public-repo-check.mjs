import { isUtf8 } from "node:buffer";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const publicEmails = new Set([
  "eng.bashar.alzuraiqi@gmail.com",
  "245630842+bashar-alzuraiqi@users.noreply.github.com",
]);
const sensitivePath =
  /(?:^|\/)(?:\.env[^/]*|\.npmrc|\.mcp\.json|id_(?:rsa|ed25519)|private|uploads|dumps|attachments|backups)(?:\/|$)|\.(?:pdf|docx?|xlsx?|csv|pem|key|p12|pfx|dump|sqlite\d*|bak|zip|7z|tar(?:\.gz)?|log)$|(?:^|[/_-])(?:cv|resume|certificate|portrait)[_-](?:original|private|upload)/i;
// Preserve the applied migration filename. Only its reviewed SQL matches this
// exception, and it still runs through the normal content checks below.
const reviewedMigration = {
  path: "supabase/migrations/20261212002430_cv_private_exports.sql",
  sha256: "1ec7cbb60dbe9807680829426948ffa7874b49d5b7b6a679725bb16d0cdee771",
};
const markers = [
  ["private key", /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  [
    "provider credential",
    /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sb_secret_[\w-]{12,}|sk-(?:proj-)?[\w-]{20,}|re_[\w-]{20,}|AKIA[A-Z0-9]{16})\b/,
  ],
  ["JWT", /\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]{12,}\b/],
  ["database credentials", /postgres(?:ql)?:\/\/[^\s@]+:[^\s@]+@/i],
  ["signed URL", /[?&](?:token|signature|x-amz-signature)=[\w%.-]{12,}/i],
  [
    "credential assignment",
    /(?:password|api[_-]?key|(?:access|auth)[_-]?token|service[_-]?role[_-]?key)\s*["']?\s*[:=]\s*["']?[\w!@#$%+./-]{12,}(?=["'\s,;]|$)/im,
  ],
  ["phone number", /(?:^|[\s"'(:,])\+\d{1,3}(?:[ .()-]*\d){8,13}(?!\w)/m],
  [
    "private source material",
    /ENG\.BZ\s*[—-]\s*(?:MASTER DEVELOPMENT INSTRUCTIONS|MANDATORY MASTER SPECIFICATION ADDENDUM)|Pasted text\.txt/i,
  ],
];

function allowedEmail(email) {
  return (
    publicEmails.has(email.toLowerCase()) ||
    /^[^@]+@example\.(?:com|org|net|invalid)$/i.test(email)
  );
}

export function inspectBlob(path, bytes, mode = "100644") {
  if (mode !== "100644" && mode !== "100755")
    return "unsupported Git object mode";
  if (
    path !== ".env.example" &&
    sensitivePath.test(path) &&
    !(
      path === reviewedMigration.path &&
      createHash("sha256").update(bytes).digest("hex") ===
        reviewedMigration.sha256
    )
  )
    return "sensitive path";
  if (bytes.includes(0) || !isUtf8(bytes)) return "binary or non-UTF-8 file";
  const content = bytes.toString("utf8");
  for (const [label, pattern] of markers) {
    if (pattern.test(content)) return label;
  }
  const emails = content.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
  return emails.some((email) => !allowedEmail(email))
    ? "unapproved email address"
    : null;
}

function git(...args) {
  const result = spawnSync("git", args, { maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0)
    throw new Error(`Git inspection failed (${args[0]}).`);
  return result.stdout;
}

function records(...args) {
  return git(...args)
    .toString("utf8")
    .split("\0")
    .filter(Boolean);
}

function scanEntries(entries, scanned) {
  for (const entry of entries) {
    const tab = entry.indexOf("\t");
    const [mode, typeOrOid, treeOid] = entry.slice(0, tab).split(" ");
    const oid = treeOid?.length === 1 ? typeOrOid : treeOid;
    const path = entry.slice(tab + 1);
    const key = `${mode} ${oid} ${path}`;
    if (scanned.has(key)) continue;
    scanned.add(key);
    const regular = mode === "100644" || mode === "100755";
    const issue = inspectBlob(
      path,
      regular ? git("cat-file", "blob", oid) : Buffer.alloc(0),
      mode,
    );
    if (issue)
      throw new Error(`${JSON.stringify(path)}: ${issue}. Contents omitted.`);
  }
}

function scanHistory(revisions, scanned) {
  for (const commit of git("rev-list", ...revisions)
    .toString()
    .trim()
    .split(/\s+/)
    .filter(Boolean)) {
    const emails = git("show", "-s", "--format=%ae%n%ce", commit)
      .toString()
      .trim()
      .split(/\r?\n/);
    if (emails.some((email) => !allowedEmail(email)))
      throw new Error(`Unapproved commit email in ${commit}.`);
    const message = git("show", "-s", "--format=%B", commit);
    const issue = inspectBlob("commit-message", message);
    if (issue)
      throw new Error(`Commit message ${commit}: ${issue}. Contents omitted.`);
    scanEntries(records("ls-tree", "-rz", commit), scanned);
  }
}

function main(mode) {
  const scanned = new Set();
  if (mode === "staged") {
    scanEntries(records("ls-files", "--stage", "-z"), scanned);
  } else if (mode === "history") {
    scanHistory(["--all"], scanned);
  } else if (mode === "push") {
    const refs = readFileSync(0, "utf8").trim().split(/\r?\n/).filter(Boolean);
    for (const ref of refs) {
      const [, oid, remoteRef] = ref.split(" ");
      if (!remoteRef.startsWith("refs/heads/"))
        throw new Error("Review non-branch refs before publishing.");
      if (!/^0+$/.test(oid)) scanHistory([oid], scanned);
    }
  } else {
    throw new Error("Use staged, history, or push.");
  }
  console.log(
    `Public repository scan passed (${mode}, ${scanned.size} unique entries).`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
