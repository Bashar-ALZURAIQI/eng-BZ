import assert from "node:assert/strict";
import test from "node:test";
import {
  contactTransport,
  emailMessage,
} from "../src/lib/integrations/contact-delivery.ts";

const sender = "synthetic-sender@example.invalid";
const message = {
  to: "synthetic-recipient@example.invalid",
  subject: "Turkish and Arabic · Türkçe والعربية",
  body: "Synthetic message",
};
const id = "3d12bf39-c561-47bb-9a50-0b53c189ab56";

test("synthetic contact sending is restricted to loopback and reserved addresses", async () => {
  const configuration = {
    ENG_BZ_CONTACT_SENDER: sender,
    ENG_BZ_CONTACT_TRANSPORT: "synthetic",
  };
  assert.equal(contactTransport(configuration), null);
  const transport = contactTransport(
    { ...configuration, ENG_BZ_AUTH_ORIGIN: "http://127.0.0.1:3015" },
    () => assert.fail("Synthetic transport must never use the network"),
  );
  assert.deepEqual(await transport.send(message, id), { status: "delivered" });
  assert.deepEqual(
    await transport.send({ ...message, subject: "Synthetic failure" }, id),
    { status: "failed" },
  );
  assert.deepEqual(
    await transport.send({ ...message, to: "ineligible@example.com" }, id),
    { status: "failed" },
  );
  assert.equal(
    emailMessage.safeParse({ ...message, subject: "Title\r\nBCC: injected" })
      .success,
    false,
  );
});

test("provider acknowledgement is accepted and retains one idempotency key on retry", async () => {
  const ref = "181a4168-67ae-45d6-ba62-6d10189a9a82";
  const attempted = [];
  const transport = contactTransport(
    {
      ENG_BZ_CONTACT_SENDER: sender,
      ENG_BZ_CONTACT_TRANSPORT: "resend",
      ENG_BZ_CONTACT_PROVIDER_KEY: "synthetic-provider-fixture",
    },
    (url, options) => {
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(options.redirect, "error");
      assert.equal(options.cache, "no-store");
      assert.deepEqual(JSON.parse(options.body).to, [message.to]);
      attempted.push(options.headers["Idempotency-Key"]);
      return Promise.resolve(
        attempted.length === 1
          ? new Response(null, { status: 503 })
          : Response.json({ id: ref }),
      );
    },
  );
  assert.deepEqual(await transport.send(message, id), { status: "unknown" });
  assert.deepEqual(await transport.send(message, id), {
    status: "accepted",
    reference: ref,
  });
  assert.deepEqual(attempted, [`eng-bz-contact-${id}`, `eng-bz-contact-${id}`]);
});
