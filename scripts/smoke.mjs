import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";

const host = "127.0.0.1";
const listener = createServer().listen(0, host);
await once(listener, "listening");
const { port } = listener.address();
await new Promise((resolve, reject) =>
  listener.close((error) => (error ? reject(error) : resolve())),
);

const mode = process.argv.includes("--dev") ? "dev" : "start";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    mode,
    "--hostname",
    host,
    "--port",
    String(port),
  ],
  { stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
);
const base = `http://${host}:${port}`;
const stopped = once(server, "close");
let serverLog = "";
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", (data) => {
    serverLog = (serverLog + data).slice(-12000);
  });
}

try {
  let page;
  const deadline = Date.now() + 45_000;
  while (!page && server.exitCode === null && Date.now() < deadline) {
    page = await fetch(base, {
      redirect: "manual",
      signal: AbortSignal.timeout(2500),
    }).catch(() => undefined);
    if (!page) await setTimeout(250);
  }
  assert.equal(page?.status, 307);
  assert.equal(page.headers.get("location"), "/en");

  for (const [language, direction] of [
    ["en", "ltr"],
    ["ar", "rtl"],
    ["tr", "ltr"],
  ]) {
    const response = await fetch(`${base}/${language}`, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, language);
    const html = await response.text();
    assert.match(
      html,
      new RegExp(`<html lang="${language}" dir="${direction}"`),
    );
    assert.match(html, /<h1\b[^>]*\bid="intro"/);
    for (const id of ["home", "about", "contact"]) {
      assert.match(html, new RegExp(`href="#${id}"`));
      assert.match(html, new RegExp(`id="${id}"`));
    }
    assert.match(html, /class="portrait" aria-hidden="true"/);
    assert.match(html, /name="robots" content="noindex, nofollow"/);
    if (language === "en") {
      const stylesheet = html
        .match(/<link\b(?=[^>]*\brel="stylesheet")[^>]*>/)?.[0]
        .match(/\bhref="([^"]+)"/)?.[1];
      assert.ok(stylesheet, "The preview should load its stylesheet");
      const css = await fetch(base + stylesheet, {
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(css.status, 200);
      assert.match(await css.text(), /--color-eng-cyan:\s*#00d9ff/i);
    }
  }
  const showcase = await fetch(`${base}/en/design`, {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(showcase.status, mode === "dev" ? 200 : 404, "showcase");
  if (mode === "dev") {
    const html = await showcase.text();
    assert.match(html, /data-design-showcase/);
    assert.match(html, /ui-button--primary/);
    assert.match(html, /data-demo-theme="light"/);
    for (const path of ["/ar/design", "/tr/design"]) {
      assert.equal(
        (await fetch(base + path, { signal: AbortSignal.timeout(15000) }))
          .status,
        404,
      );
    }
  }
  for (const path of ["/fr", "/en/admin", "/en/projects"]) {
    assert.equal(
      (await fetch(base + path, { signal: AbortSignal.timeout(15000) })).status,
      404,
    );
  }
  const favicon = await fetch(base + "/brand/favicon.svg");
  assert.equal(favicon.status, 200);
  assert.match(favicon.headers.get("content-type"), /image\/svg\+xml/);
  for (const [path, width, height] of [
    ["/brand-icons/180", 180, 180],
    ["/brand-icons/192", 192, 192],
    ["/brand-icons/512", 512, 512],
    ["/social-preview", 1200, 630],
  ]) {
    const response = await fetch(base + path, {
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /image\/png/);
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
  console.log(`HTTP smoke passed in ${mode} mode at ${base}.`);
} catch (error) {
  console.error(serverLog);
  throw error;
} finally {
  server.kill();
  await stopped;
}
