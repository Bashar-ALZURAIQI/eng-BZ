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
    assert.match(html, /<h1 id="intro">/);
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
  for (const path of ["/fr", "/en/admin", "/en/projects"]) {
    assert.equal(
      (await fetch(base + path, { signal: AbortSignal.timeout(15000) })).status,
      404,
    );
  }
  console.log(`HTTP smoke passed in ${mode} mode at ${base}.`);
} catch (error) {
  console.error(serverLog);
  throw error;
} finally {
  server.kill();
  await stopped;
}
