import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { setTimeout as delay } from "node:timers/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { strFromU8, unzipSync } from "fflate";
import { ownerCopy } from "../src/lib/owner/copy.ts";
import { themeStorageKey } from "../src/lib/theme.ts";
import { syntheticTotp } from "./synthetic-totp.mjs";
import { exerciseAdminBrowser } from "./admin-browser-exercise.mjs";
import {
  exerciseAdminThemeMatrix,
  exerciseAdminWorkspace,
} from "./admin-workspace-exercise.mjs";
import {
  provisionSyntheticContactKey,
  provisionSyntheticGitHubKey,
  provisionSyntheticVaultKey,
} from "./vault-attestation-fixture.mjs";

const status = JSON.parse(await text(process.stdin));
assert.equal(status.runtime, "native");
assert.ok(!status.linked_project);
const api = new URL(status.env.API_URL);
const db = new URL(status.env.DB_URL);
assert.equal(api.origin, "http://127.0.0.1:54321");
assert.equal(db.hostname, "127.0.0.1");
assert.equal(db.port, "54322");
assert.ok(process.env.PSQL, "Point PSQL at the isolated runtime's client");
const anonKey = status.env.ANON_KEY ?? status.env.PUBLISHABLE_KEY;
const serviceKey = status.env.SERVICE_ROLE_KEY ?? status.env.SECRET_KEY;
assert.ok(anonKey && serviceKey);
const service = createClient(api.origin, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const run = randomUUID();
const browserPort = process.env.ENG_BZ_AUTH_TEST_PORT ?? "3015";
assert.match(browserPort, /^30[0-9]{2}$/);
const browserOrigin = `http://127.0.0.1:${browserPort}`;
const adminMode = process.env.ENG_BZ_TEST_ADMIN === "true";
const vaultMode = process.env.ENG_BZ_TEST_VAULT === "true";
const cvMode = process.env.ENG_BZ_TEST_CV === "true";
const contactMode = process.env.ENG_BZ_TEST_CONTACT === "true";
const githubMode = process.env.ENG_BZ_TEST_GITHUB === "true";
const evidence = vaultMode
  ? "test-results/phase07-native"
  : adminMode
    ? "test-results/phase06-native"
    : "test-results/phase05-native";
const adminRecords = [];

function sql(statement) {
  return execFileSync(
    process.env.PSQL,
    [
      "-XAtq",
      "-h",
      db.hostname,
      "-p",
      db.port,
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    {
      input: statement,
      env: { ...process.env, PGPASSWORD: decodeURIComponent(db.password) },
      stdio: ["pipe", "pipe", "pipe"],
      encoding: "utf8",
    },
  ).trim();
}

const created = [];
const adminStudioRevisionIds = [];
let adminBaselineAppearanceId = null;
let adminBaselineAppearancePublication = null;
let adminOwnerId = null;
async function actor(label) {
  const email = `${label}-${run}@example.com`;
  const password = randomBytes(32).toString("base64url");
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assert.ok(!error && data.user, "Create fictional browser test identity");
  const id = data.user.id;
  assert.match(id, /^[a-f0-9-]{36}$/);
  created.push(id);
  return { email, password, id };
}

async function screenshot(page, name, mask = []) {
  if (process.env.ENG_BZ_AUTH_SCREENSHOTS === "true") {
    await page.screenshot({
      path: `${evidence}/${name}.png`,
      fullPage: true,
      mask,
      animations: "disabled",
    });
  }
}

let browser;
let next;
let stage = "local startup";
let adminDiagnostic = false;
try {
  if (process.env.ENG_BZ_AUTH_SCREENSHOTS === "true")
    await mkdir(evidence, { recursive: true });
  const owner = await actor("phase05-owner");
  const unrelated = await actor("phase05-unrelated");
  sql(
    `insert into app.owner_account (auth_user_id, display_name) values ('${owner.id}', 'Fictional Browser Owner');`,
  );
  if (adminMode) {
    adminOwnerId = sql(
      `select id from app.owner_account where auth_user_id='${owner.id}';`,
    );
    assert.match(adminOwnerId, /^[a-f0-9-]{36}$/);
  }
  using vaultKey = vaultMode || cvMode ? provisionSyntheticVaultKey(sql) : null;
  using contactKey = contactMode ? provisionSyntheticContactKey(sql) : null;
  using githubKey = githubMode ? provisionSyntheticGitHubKey(sql) : null;
  const schedulerToken = githubMode ? randomBytes(32).toString("hex") : null;
  const appEnvironment = {
    ...process.env,
    ENG_BZ_OWNER_AUTH_ENABLED: "true",
    ENG_BZ_AUTH_LOCAL: "true",
    ENG_BZ_AUTH_ORIGIN: browserOrigin,
    ...(process.env.ENG_BZ_TEST_CARD === "true" || contactMode
      ? { NEXT_PUBLIC_SITE_URL: browserOrigin }
      : {}),
    ...(githubMode
      ? {
          ENG_BZ_GITHUB_EVIDENCE_KEY: githubKey.value,
          ENG_BZ_GITHUB_SCHEDULER_TOKEN: schedulerToken,
          NODE_OPTIONS: `--import="${new URL("./github-fetch-fixture.mjs", import.meta.url).pathname}"`,
        }
      : {}),
    ...(contactMode
      ? {
          ENG_BZ_CONTACT_INTAKE_KEY: contactKey.value,
          ENG_BZ_CONTACT_TRANSPORT: "synthetic",
          ENG_BZ_CONTACT_SENDER: "synthetic-sender@example.invalid",
          ENG_BZ_CONTACT_NOTIFY: "synthetic-notice@example.invalid",
        }
      : {}),
    ENG_BZ_LOCAL_SUPABASE_URL: api.origin,
    ENG_BZ_LOCAL_SUPABASE_ANON_KEY: anonKey,
    ENG_BZ_CONTENT_PROVIDER: adminMode || vaultMode ? "supabase" : "local",
    NEXT_TELEMETRY_DISABLED: "1",
    ENG_BZ_VAULT_PROCESSING_KEY: vaultKey?.value ?? "",
  };
  if (adminMode || vaultMode || contactMode || githubMode) {
    stage = "build for the isolated browser exercise";
    execFileSync(
      process.execPath,
      ["node_modules/next/dist/bin/next", "build"],
      { env: appEnvironment, stdio: "ignore" },
    );
  }
  next = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      browserPort,
    ],
    {
      env: appEnvironment,
      stdio: cvMode ? ["ignore", "ignore", "pipe"] : "ignore",
    },
  );
  next.stderr?.on("data", (chunk) => {
    for (const line of chunk.toString().split("\n")) {
      if (/^CV PDF export failed: [a-z ]+$/.test(line)) console.error(line);
    }
  });
  const sessionUrl = `${browserOrigin}/api/owner/session`;
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const response = await fetch(sessionUrl).catch(() => null);
    if (response?.status === 401) break;
    assert.equal(
      next.exitCode,
      null,
      "Local application exited during startup",
    );
    assert.ok(attempt < 89, "Local application must report anonymous Auth");
    await delay(1000);
  }

  browser = await chromium.launch();
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  stage = "anonymous localized routes";
  const policyFailures = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      message.text().includes("Content Security Policy")
    )
      policyFailures.push("CSP");
  });
  for (const [locale, copy] of Object.entries(ownerCopy)) {
    await page.goto(`${browserOrigin}/${locale}/owner/security`);
    await expect(
      page.getByRole("heading", { name: copy.signIn, exact: true }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    assert.equal((await context.request.get(sessionUrl)).status(), 401);
    await screenshot(page, `${locale}-sign-in`);
  }

  async function signIn(locale, identity) {
    const copy = ownerCopy[locale];
    await page.goto(
      `${browserOrigin}/${locale}/owner/sign-in?next=https://example.invalid`,
    );
    await page.getByLabel(copy.email).fill(identity.email);
    await page
      .getByLabel(copy.password, { exact: true })
      .fill(identity.password);
    await page.getByRole("button", { name: copy.proceed, exact: true }).click();
  }

  stage = "unrelated and forged-session denial";
  await signIn("tr", unrelated);
  await expect(page.getByText(ownerCopy.tr.signInFailed)).toBeVisible();
  assert.equal((await context.request.get(sessionUrl)).status(), 401);
  // Save the localized denial screen after clearing fields.
  await page.getByLabel(ownerCopy.tr.email).fill("");
  await page.getByLabel(ownerCopy.tr.password, { exact: true }).fill("");
  await screenshot(page, "tr-denied");
  await context.addCookies([
    {
      name: "eng-bz-owner-auth",
      value: "malformed",
      url: browserOrigin,
      httpOnly: true,
    },
  ]);
  await page.goto(`${browserOrigin}/en/owner/security`);
  await expect(page.getByText(ownerCopy.en.expired)).toBeVisible();
  assert.equal((await context.request.get(sessionUrl)).status(), 401);
  await screenshot(page, "en-expired");
  await context.clearCookies();

  stage = "Arabic first-factor sign-in and setup";
  await signIn("ar", owner);
  const ar = ownerCopy.ar;
  await expect(page).toHaveURL(`${browserOrigin}/ar/owner/mfa`);
  const cookies = (await context.cookies()).filter(({ name }) =>
    name.startsWith("eng-bz-owner-auth"),
  );
  assert.ok(
    cookies.length > 0 &&
      cookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === "Lax"),
  );
  assert.equal((await context.request.get(sessionUrl)).status(), 403);
  assert.equal(
    (
      await context.request.get(
        `${browserOrigin}/api/owner/search?locale=ar&q=اختبار`,
      )
    ).status(),
    403,
  );
  await page.goto(`${browserOrigin}/ar/owner/security`);
  await expect(page).toHaveURL(`${browserOrigin}/ar/owner/mfa`);
  await page.getByRole("button", { name: ar.create, exact: true }).click();
  const key = page.locator(".owner-enrollment-key");
  const qr = page.locator(".owner-enrollment-qr");
  await expect(qr).toBeVisible();
  await expect(qr).toHaveJSProperty("complete", true);
  assert.ok(await qr.evaluate((image) => image.naturalWidth > 0));
  const secret = await key.textContent();
  assert.ok(secret, "Setup returns a one-time setup key");
  await screenshot(page, "ar-enrollment-masked", [key, qr]);
  const code = page.getByLabel(ar.code);
  let primaryCode;
  async function nextPrimaryCode() {
    let candidate = syntheticTotp(secret);
    while (candidate === primaryCode) {
      await delay(30_000 - (Date.now() % 30_000) + 100);
      candidate = syntheticTotp(secret);
    }
    primaryCode = candidate;
    return candidate;
  }
  await code.fill(await nextPrimaryCode());
  await page.getByRole("button", { name: ar.verify, exact: true }).click();
  await expect(page).toHaveURL(
    `${browserOrigin}/ar/owner/admin?notice=verified`,
  );
  await expect(page.getByText(ar.verified)).toBeVisible();
  const protectedStatus = await context.request.get(sessionUrl);
  assert.equal(protectedStatus.status(), 200);
  assert.deepEqual(await protectedStatus.json(), { status: "verified" });
  assert.match(protectedStatus.headers()["cache-control"], /private.*no-store/);
  assert.equal(await page.locator(".owner-enrollment-key").count(), 0);
  if (githubMode) {
    stage = "Phase 10 GitHub review and scheduled sync";
    adminDiagnostic = true;
    const { exerciseGitHubBrowser } =
      await import("./github-browser-exercise.mjs");
    await exerciseGitHubBrowser({
      page,
      origin: browserOrigin,
      sql,
      schedulerToken,
      screenshot,
    });
    adminDiagnostic = false;
    await page.goto(`${browserOrigin}/ar/owner/security`);
  }
  if (contactMode) {
    stage = "Phase 10 synthetic Contact Center";
    adminDiagnostic = true;
    const { exerciseContactBrowser } =
      await import("./contact-browser-exercise.mjs");
    await exerciseContactBrowser({
      page,
      browser,
      origin: browserOrigin,
      sql,
      screenshot,
    });
    adminDiagnostic = false;
    await page.goto(`${browserOrigin}/ar/owner/security`);
  }
  if (vaultMode) {
    stage = "Phase 07 authenticated upload integrity";
    adminDiagnostic = true;
    const viewport = page.viewportSize();
    const theme = await page.evaluate(
      (key) => localStorage.getItem(key),
      themeStorageKey,
    );
    const { exerciseVaultUpload } =
      await import("./vault-browser-exercise.mjs");
    await exerciseVaultUpload({
      page,
      context,
      origin: browserOrigin,
      ownerId: owner.id,
      freshCode: nextPrimaryCode,
      screenshot,
      service,
      sql,
    });
    await page.evaluate(
      ({ key, value }) => {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      },
      { key: themeStorageKey, value: theme },
    );
    if (viewport) await page.setViewportSize(viewport);
    adminDiagnostic = false;
    if (!adminMode) await page.goto(`${browserOrigin}/ar/owner/security`);
  }
  if (adminMode) {
    adminDiagnostic = true;
    stage = "Phase 10.1 responsive administration workspace";
    await exerciseAdminWorkspace(page, browserOrigin);
    await exerciseAdminThemeMatrix(page, browserOrigin);
    stage = "Phase 06 authenticated administration";
    adminBaselineAppearancePublication = JSON.parse(
      sql(
        "select json_build_object('revision_id', revision_id, 'published_by', published_by, 'published_at', published_at)::text from app.appearance_publication where id=1;",
      ),
    );
    adminBaselineAppearanceId = adminBaselineAppearancePublication.revision_id;
    assert.match(adminBaselineAppearanceId, /^[a-f0-9-]{36}$/);
    await exerciseAdminBrowser({
      page,
      context,
      origin: browserOrigin,
      screenshot,
      records: adminRecords,
      studioRevisionIds: adminStudioRevisionIds,
      setStage: (value) => {
        stage = value;
      },
    });
    if (cvMode) {
      stage = "CV Studio owner profile lifecycle";
      const root = `${browserOrigin}/tr/owner/admin/cv`;
      try {
        await page.setViewportSize({ width: 390, height: 850 });
        await page.goto(`${browserOrigin}/ar/owner/admin/cv`);
        const mobileCv = await new AxeBuilder({ page })
          .include("main")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          mobileCv.violations.map(({ id }) => id),
          [],
          "Arabic mobile CV workspace accessibility",
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        await page.setViewportSize({ width: 1440, height: 950 });
        const fixtureSlug = `cv-reviewed-${run}`;
        await page.goto(`${browserOrigin}/en/owner/admin/content?create=1`);
        const sourceId = await page
          .locator('form input[name="id"]')
          .inputValue();
        adminRecords.push(sourceId);
        await page.getByLabel("URL identifier").fill(fixtureSlug);
        await page
          .getByRole("button", { name: "Create draft", exact: true })
          .click();
        await expect(page).toHaveURL(new RegExp(`/content/${sourceId}$`));
        await page
          .getByLabel("Title", { exact: true })
          .fill("Fictional project");
        await page
          .getByLabel("Summary", { exact: true })
          .fill("Synthetic catalog evidence.");
        await page
          .getByRole("button", { name: "Save draft", exact: true })
          .click();
        await expect(page).toHaveURL(/saved=save$/);
        await page
          .getByRole("button", { name: "Approve this language", exact: true })
          .click();
        await expect(page).toHaveURL(/saved=review$/);
        await page.goto(root);
        await page.getByLabel("Özgeçmiş adı").fill("Sentetik özgeçmiş");
        await page
          .getByLabel("Hedef şirket veya üniversite")
          .fill("Örnek üniversite");
        const summary = page.getByLabel("Mesleki özet");
        await summary.fill("Örnek  mesleki özet .");
        await page.getByRole("button", { name: "Metin öner" }).click();
        await expect(summary).toHaveValue("Örnek  mesleki özet .");
        await page.getByRole("button", { name: "Öneriyi kullan" }).click();
        await expect(summary).toHaveValue("Örnek mesleki özet.");
        await page
          .getByLabel("Hedef pozisyon veya program")
          .fill("Örnek program");
        await page.getByLabel("Özel bölüm ayarlarını kullan").check();
        await page.getByLabel("Şablon").selectOption("ats");
        await page.getByRole("button", { name: "Profil oluştur" }).click();
        await expect(page).toHaveURL(/cv\?id=/);
        const original = page.url();
        await page.getByLabel(fixtureSlug, { exact: true }).check();
        const manual = page.getByRole("group", {
          name: "Bu kaydı seçili özgeçmiş dilinde tamamlayın",
        });
        await manual.getByLabel("Başlık").fill("Kurgusal proje");
        await manual.getByLabel("Açıklama").fill("Sentetik kayıt açıklaması.");
        await manual.getByLabel("Bu dildeki metni inceledim").check();
        await page
          .getByRole("button", { name: "Taslağı kaydet", exact: true })
          .click();
        await page
          .getByRole("link", { name: "Kaydedilmiş taslağı önizle" })
          .click();
        await expect(
          page
            .frameLocator("iframe.admin-cv-preview")
            .getByText("Kurgusal proje", { exact: true }),
        ).toBeVisible();
        await page.goto(original);
        await page
          .getByRole("button", { name: "Kaydedilmiş taslağı onayla" })
          .click();
        await expect(page.getByText(/Sürüm 1/)).toBeVisible();
        const pdfPath = await page
          .getByRole("button", { name: "PDF indir" })
          .locator("..")
          .getAttribute("action");
        assert.match(
          pdfPath ?? "",
          /^\/api\/owner\/cv\/[a-f0-9-]+\/[a-f0-9-]+$/,
        );
        const pdfUrl = new URL(pdfPath, browserOrigin).href;
        const word = await page.request.get(`${pdfUrl}/docx`);
        assert.equal(word.status(), 200);
        assert.equal(
          word.headers()["content-type"],
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        );
        assert.match(
          word.headers()["content-disposition"],
          /attachment; filename="cv-tr-[a-z]+\.docx"/,
        );
        const wordFiles = unzipSync(await word.body());
        assert.match(
          strFromU8(wordFiles["word/document.xml"]),
          /Kurgusal proje/,
        );
        assert.equal((await fetch(`${pdfUrl}/docx`)).status, 403);
        assert.equal((await page.request.get(pdfUrl)).status(), 404);
        const rejected = await page.request.post(pdfUrl, { maxRedirects: 0 });
        assert.equal(rejected.status(), 403);
        const parallel = await Promise.all(
          Array.from({ length: 2 }, () =>
            page.request.post(pdfUrl, {
              headers: { Origin: browserOrigin },
              maxRedirects: 0,
            }),
          ),
        );
        assert.deepEqual(
          parallel.map((response) => response.status()),
          [303, 303],
        );
        const saved = await page.request.get(pdfUrl);
        assert.equal(saved.status(), 200);
        const bytes = await saved.body();
        assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
        assert.deepEqual(await (await page.request.get(pdfUrl)).body(), bytes);
        const print = await page.request.get(`${pdfUrl}?output=print`);
        assert.match(print.headers()["content-disposition"], /^inline;/);
        assert.deepEqual(await print.body(), bytes);
        assert.equal(
          sql(
            `select count(*) from app.media_asset where created_by='${adminOwnerId}' and kind='cv_export';`,
          ),
          "1",
        );
        await page.goto(original);
        await page.getByRole("link", { name: "Paylaşımı yönet" }).click();
        const verifyUrl = `${browserOrigin}/api/cv-verify`;
        const checksum = createHash("sha256").update(bytes).digest("hex");
        const checkPdf = async (code, sha256 = checksum) => {
          const response = await fetch(verifyUrl, {
            method: "POST",
            body: `${code}.${sha256}`,
          });
          assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
          return response.json();
        };
        assert.deepEqual(await checkPdf("a".repeat(43)), { valid: false });
        await page
          .getByRole("button", { name: "Doğrulama kodu oluştur" })
          .click();
        const codeInput = page.getByLabel("Doğrulama kodunu kopyala");
        await expect(codeInput).toBeVisible();
        const code = await codeInput.inputValue();
        assert.match(code, /^[A-Za-z0-9_-]{43}$/);
        assert.deepEqual(await checkPdf(code), { valid: true });
        assert.deepEqual(await checkPdf(code, "0".repeat(64)), {
          valid: false,
        });
        const verifier = await page.context().newPage();
        try {
          await verifier.goto(`${browserOrigin}/tr/cv-verify`);
          const verificationAxe = await new AxeBuilder({ page: verifier })
            .include("main")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze();
          assert.deepEqual(
            verificationAxe.violations.map(({ id }) => id),
            [],
            "Public CV verifier accessibility",
          );
          await verifier.getByLabel("Doğrulama kodu").fill(code);
          await verifier.getByLabel("PDF dosyası").setInputFiles({
            name: "synthetic.pdf",
            mimeType: "application/pdf",
            buffer: bytes,
          });
          await verifier
            .getByRole("button", { name: "PDF’yi doğrula" })
            .click();
          await expect(
            verifier.getByText("PDF, onaylı dışa aktarımla eşleşiyor."),
          ).toBeVisible();
        } finally {
          await verifier.close();
        }
        await page.getByRole("button", { name: "Doğrulamayı kapat" }).click();
        await expect(codeInput).toHaveCount(0);
        assert.deepEqual(await checkPdf(code), { valid: false });
        await page.getByRole("button", { name: "Bağlantı oluştur" }).click();
        const urlInput = page.getByLabel(/Bu bağlantıyı şimdi kopyalayın/);
        await expect(urlInput).toBeVisible();
        const token = new URL(await urlInput.inputValue()).hash.slice(1);
        assert.match(token, /^[A-Za-z0-9_-]{43}$/);
        const redeem = (access) =>
          fetch(`${browserOrigin}/api/shared-media`, {
            method: "POST",
            headers: {
              Origin: browserOrigin,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ token, access }),
          });
        assert.equal((await redeem("view")).status, 404);
        const shared = await redeem("download");
        assert.equal(
          shared.status,
          200,
          "Approved export is readable through its restricted link",
        );
        assert.deepEqual(Buffer.from(await shared.arrayBuffer()), bytes);
        assert.equal((await fetch(pdfUrl)).status, 403);
        await page.getByRole("button", { name: "Bağlantıyı iptal et" }).click();
        await expect(
          page.getByText("İptal edildi", { exact: true }),
        ).toBeVisible();
        assert.equal((await redeem("download")).status, 404);
        await page.goto(original);
        await page
          .getByRole("button", { name: "Sürümü taslak olarak geri yükle" })
          .click();
        await expect(
          page.getByRole("button", { name: "Kaydedilmiş taslağı onayla" }),
        ).toBeVisible();
        assert.deepEqual(await (await page.request.get(pdfUrl)).body(), bytes);
        await page
          .getByRole("button", { name: "Sürümü taslak olarak çoğalt" })
          .click();
        await expect(page).not.toHaveURL(original);
        await page.getByRole("button", { name: "Profili arşivle" }).click();
        const permanent = page.getByRole("button", {
          name: "Taslağı kalıcı olarak sil",
        });
        await expect(permanent).toBeVisible();
        await page.getByLabel("Onaylamak için DELETE yazın").fill("DELETE");
        await page
          .getByLabel("Yeni doğrulama kodu")
          .fill(await nextPrimaryCode());
        await permanent.click();
        await expect(page).toHaveURL(root);
        await page.goto(original);
        await page.getByRole("button", { name: "Profili çoğalt" }).click();
        await expect(page).not.toHaveURL(original);
        await page.getByRole("button", { name: "Profili arşivle" }).click();
        await expect(
          page.getByRole("button", { name: "Profili geri yükle" }),
        ).toBeVisible();
        await page.getByRole("button", { name: "Profili geri yükle" }).click();
        await expect(
          page.getByRole("button", { name: "Taslağı kaydet" }),
        ).toBeVisible();
        console.log(
          "Native Chromium verified CV creation, approval, private export, verification, sharing, version restore and duplication, archive, restore and fresh-MFA draft deletion.",
        );
      } finally {
        const exports = service.storage.from("eng-bz-private-exports");
        const entries = await exports.list(owner.id);
        assert.ok(!entries.error, "Enumerate synthetic CV PDF fixtures");
        const paths = entries.data.map(({ name }) => `${owner.id}/${name}`);
        if (paths.length) {
          const removed = await exports.remove(paths);
          assert.ok(!removed.error, "Remove synthetic CV PDFs by exact path");
        }
        const remaining = await exports.list(owner.id);
        assert.deepEqual(remaining.data, []);
        sql(`begin;
          delete from app.audit_event where actor_account_id='${adminOwnerId}' and entity_type in ('cv_profile','cv_version','cv_export','share_link');
          delete from app.share_redemption where share_link_id in (
            select link.id from app.share_link link join app.document doc on doc.id=link.document_id
            join app.media_asset asset on asset.id=doc.media_asset_id where asset.created_by='${adminOwnerId}' and asset.kind='cv_export');
          delete from app.share_link where document_id in (
            select doc.id from app.document doc join app.media_asset asset on asset.id=doc.media_asset_id
            where asset.created_by='${adminOwnerId}' and asset.kind='cv_export');
          delete from app.document where media_asset_id in (
            select id from app.media_asset where created_by='${adminOwnerId}' and kind='cv_export');
          delete from app.cv_export where cv_profile_id in (select id from app.cv_profile where created_by='${adminOwnerId}');
          delete from app.media_asset where created_by='${adminOwnerId}' and kind='cv_export';
          delete from app.cv_version where approved_by='${adminOwnerId}';
          delete from app.cv_profile where created_by='${adminOwnerId}';
          commit;`);
      }
    }
  }
  if (!adminMode) {
    stage = "separately verified backup authenticator";
    await page.goto(`${browserOrigin}/ar/owner/admin/security`);
    const factorPanel = page.locator("section").filter({
      has: page.getByRole("heading", { name: ar.factor, exact: true }),
    });
    await factorPanel
      .locator("summary")
      .filter({ hasText: "إعداد عامل احتياطي" })
      .click();
    await factorPanel.getByLabel(ar.code).fill(await nextPrimaryCode());
    await factorPanel
      .getByRole("button", { name: ar.backup, exact: true })
      .click();
    const backupKey = factorPanel.locator(".owner-enrollment-key");
    await expect(backupKey).toBeVisible();
    const backupSecret = await backupKey.textContent();
    assert.ok(
      backupSecret && backupSecret !== secret,
      "Backup has its own synthetic setup key",
    );
    await factorPanel.getByLabel(ar.code).fill(syntheticTotp(backupSecret));
    await factorPanel
      .getByRole("button", { name: ar.verify, exact: true })
      .click();
    await expect(
      factorPanel.locator("summary").filter({ hasText: ar.remove }),
    ).toBeVisible();
    stage = "localized Security Center and accessibility";
    for (const [locale, copy] of Object.entries(ownerCopy)) {
      await page.setViewportSize({
        width: locale === "en" ? 1440 : locale === "tr" ? 768 : 390,
        height: 900,
      });
      await page.goto(`${browserOrigin}/${locale}/owner/security`);
      await expect(
        page.getByRole("heading", { name: copy.security, exact: true }),
      ).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        violations.map(({ id }) => id),
        [],
        `Security Center ${locale}`,
      );
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      );
      await screenshot(page, `${locale}-security-center`);
    }
    stage = "password change with fresh TOTP and current password";
    await page.goto(`${browserOrigin}/en/owner/security`);
    const en = ownerCopy.en;
    const passwordForm = page.locator("section").filter({
      has: page.getByRole("heading", { name: en.change, exact: true }),
    });
    await passwordForm
      .locator("summary")
      .filter({ hasText: "Open password form" })
      .click();
    const replacement = randomBytes(32).toString("base64url");
    async function submitPassword(current) {
      await passwordForm
        .getByLabel(en.currentPassword, { exact: true })
        .fill(current);
      await passwordForm
        .getByLabel(en.newPassword, { exact: true })
        .fill(replacement);
      await passwordForm
        .getByLabel(en.confirmation, { exact: true })
        .fill(replacement);
      await passwordForm.getByLabel(en.code).fill(await nextPrimaryCode());
      await passwordForm
        .getByRole("button", { name: en.change, exact: true })
        .click();
    }
    await submitPassword(randomBytes(32).toString("base64url"));
    await expect(passwordForm.getByText(en.verifyFailed)).toBeVisible();
    await submitPassword(owner.password);
    await expect(page).toHaveURL(
      `${browserOrigin}/en/owner/admin/security?notice=changed`,
    );
    await expect(page.getByText(en.saved)).toBeVisible();

    stage = "verified landing and current-session sign-out";
    await page.goto(`${browserOrigin}/en/owner`);
    await expect(
      page.getByRole("heading", { name: ownerCopy.en.home, exact: true }),
    ).toBeVisible();
    await screenshot(page, "en-owner-workspace");
    await page
      .getByRole("button", { name: ownerCopy.en.signOut, exact: true })
      .click();
    await expect(page).toHaveURL(`${browserOrigin}/en/owner/sign-in`);
    assert.equal((await context.request.get(sessionUrl)).status(), 401);
    await page.goto(`${browserOrigin}/ar/owner/recovery`);
    await screenshot(page, "ar-recovery");
    await signIn("en", { email: owner.email, password: replacement });
    await expect(page).toHaveURL(`${browserOrigin}/en/owner/mfa`);
    await screenshot(page, "en-mfa-challenge");
    assert.deepEqual(policyFailures, []);
    console.log(
      "Isolated native production-build browser Auth: anonymous, unrelated and forged-session denial; EN/AR/TR; HttpOnly Lax; AAL1 blocked; independent primary/backup TOTP and AAL2; three localized axe scans; private API; wrong-current-password denial, valid password change and current-session logout.",
    );
  }
} catch (error) {
  // Playwright's detailed errors can contain enrollment DOM and form values.
  // Keep only the stage and error category in verification output.
  console.error(
    `Synthetic owner browser verification failed during ${stage} (${error.name}).`,
  );
  if (adminDiagnostic)
    console.error(
      String(error.message).split("\n").slice(0, 8).join("\n").slice(0, 900),
    );
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (next) next.kill();
  if (adminOwnerId && process.env.ENG_BZ_TEST_PORTFOLIO === "true") {
    sql(`begin;
      delete from app.portfolio_audience_live where revision_id in (select id from app.portfolio_audience_revision where created_by='${adminOwnerId}');
      delete from app.audit_event where actor_account_id='${adminOwnerId}' and entity_type='portfolio_audience';
      delete from app.portfolio_audience_revision where created_by='${adminOwnerId}';
      commit;`);
  }
  for (const id of adminRecords) {
    assert.match(id, /^[a-f0-9-]{36}$/);
    sql(
      `begin; delete from app.content_publication where content_item_id='${id}'; delete from app.content_version where content_item_id='${id}'; delete from app.content_item where id='${id}'; delete from app.audit_event where entity_id='${id}'; commit;`,
    );
  }
  if (
    adminOwnerId &&
    adminBaselineAppearanceId &&
    adminBaselineAppearancePublication
  ) {
    assert.match(adminBaselineAppearanceId ?? "", /^[a-f0-9-]{36}$/);
    assert.match(adminOwnerId ?? "", /^[a-f0-9-]{36}$/);
    const previousPublisher = adminBaselineAppearancePublication.published_by;
    if (previousPublisher) assert.match(previousPublisher, /^[a-f0-9-]{36}$/);
    const previousPublishedAt = adminBaselineAppearancePublication.published_at;
    if (previousPublishedAt)
      assert.ok(Number.isFinite(Date.parse(previousPublishedAt)));
    const publisherSql = previousPublisher
      ? `'${previousPublisher}'::uuid`
      : "null";
    const publishedAtSql = previousPublishedAt
      ? `'${new Date(previousPublishedAt).toISOString()}'::timestamptz`
      : "null";
    const revisions = [
      ...new Set([
        ...adminStudioRevisionIds,
        ...sql(
          `select id from app.appearance_revision where created_by='${adminOwnerId}' and id<>'${adminBaselineAppearanceId}';`,
        )
          .split(/\r?\n/)
          .filter(Boolean),
      ]),
    ];
    for (const id of revisions) assert.match(id, /^[a-f0-9-]{36}$/);
    if (revisions.length > 0) {
      const revisionList = revisions.map((id) => `'${id}'`).join(",");
      sql(
        `begin; update app.appearance_revision set status='published' where id='${adminBaselineAppearanceId}'; update app.appearance_publication set revision_id='${adminBaselineAppearanceId}', published_by=${publisherSql}, published_at=${publishedAtSql} where id=1; delete from app.appearance_revision where id in (${revisionList}); delete from app.audit_event where entity_id in (${revisionList}); commit;`,
      );
      assert.equal(
        sql(
          `select count(*) from app.appearance_revision where id in (${revisionList});`,
        ),
        "0",
      );
    }
    assert.equal(
      sql(`select revision_id from app.appearance_publication where id=1;`),
      adminBaselineAppearanceId,
    );
  }
  for (const id of created) {
    sql(`delete from app.owner_account where auth_user_id = '${id}';`);
    const removed = await service.auth.admin.deleteUser(id);
    assert.ok(!removed.error, "Remove fictional browser test identity");
    assert.equal(
      sql(`select count(*) from auth.users where id = '${id}';`),
      "0",
    );
  }
}
