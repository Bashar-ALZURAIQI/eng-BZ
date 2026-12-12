import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCvWording,
  localCvWording,
  preservesCvWords,
} from "../src/lib/cv/wording.ts";

test("wording keeps dates, identities and claims in order", async () => {
  const text = "Deniz Örnek  2024  çalıştı .";
  const nudge = await formatCvWording(text, "tr");
  assert.equal(nudge, "Deniz Örnek 2024 çalıştı.");
  assert(preservesCvWords(text, nudge));
  assert(!preservesCvWords(text, "Deniz Örnek 2025 çalıştı."));
  assert(!preservesCvWords(text, "Deniz Örnek 2024 yönetici olarak çalıştı."));
  assert(!preservesCvWords("عملت في ٢٠٢٤", "عملت في ٢٠٢٥"));
  assert(!preservesCvWords("Load −2.5 kN.", "Load +2.5 kN."));
  assert(!preservesCvWords("Budget €2,500.", "Budget $2,500."));
  assert(!preservesCvWords("From 2022–2024.", "From 2022/2024."));
  assert(!preservesCvWords("Dial extension #42.", "Dial extension 42."));
  assert(!preservesCvWords("Use C++ and F#.", "Use C and F."));
  assert(
    !preservesCvWords("Keep alice@example.com.", "Keep alice@example.org."),
  );
});

test("local provider refuses remote models and altered facts", async () => {
  const local = "Örnek 2024.";
  const invoked = [];
  const adapter = localCvWording("local-model", async (url, options) => {
    invoked.push({ url, body: JSON.parse(options.body) });
    return invoked.length === 1
      ? Response.json({ model_info: { "general.architecture": "synthetic" } })
      : Response.json({ response: "Örnek 2025." });
  });
  await assert.rejects(() => adapter(local, "tr"), /changed source words/);
  assert.deepEqual(
    invoked.map(({ url }) => new URL(url).hostname),
    ["127.0.0.1", "127.0.0.1"],
  );
  assert.deepEqual(invoked[0].body, { model: "local-model" });
  assert.deepEqual(JSON.parse(invoked[1].body.prompt), {
    locale: "tr",
    text: local,
  });

  const remote = localCvWording("local-alias", async () =>
    Response.json({
      remote_host: "example.com",
      model_info: { "general.architecture": "test" },
    }),
  );
  await assert.rejects(() => remote(local, "tr"), /offline inference/);
});
