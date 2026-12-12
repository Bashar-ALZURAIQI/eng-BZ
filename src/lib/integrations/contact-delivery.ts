import { z } from "zod";

export const emailMessage = z.object({
  to: z.email().max(254),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[^\u0000-\u001f\u007f]+$/),
  body: z.string().trim().min(1).max(8000),
});
type Message = z.infer<typeof emailMessage>;
type Result = {
  status: "accepted" | "delivered" | "failed" | "unknown";
  reference?: string;
};
type Env = Readonly<Record<string, string | undefined>>;

export function contactTransport(
  env: Env = process.env,
  fetcher: typeof fetch = fetch,
) {
  const sender = z.email().max(254).safeParse(env.ENG_BZ_CONTACT_SENDER);
  if (!sender.success) return null;
  if (
    env.ENG_BZ_CONTACT_TRANSPORT === "synthetic" &&
    /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(
      env.ENG_BZ_AUTH_ORIGIN ?? "",
    ) &&
    sender.data.endsWith("@example.invalid")
  ) {
    return {
      mode: "synthetic" as const,
      async send(message: Message): Promise<Result> {
        if (!message.to.endsWith("@example.invalid"))
          return { status: "failed" };
        if (message.subject === "Synthetic failure")
          return { status: "failed" };
        if (message.subject === "Synthetic unknown")
          return { status: "unknown" };
        return { status: "delivered" };
      },
    };
  }
  const key = env.ENG_BZ_CONTACT_PROVIDER_KEY;
  if (env.ENG_BZ_CONTACT_TRANSPORT !== "resend" || !key || /[\r\n]/.test(key))
    return null;
  return {
    mode: "resend" as const,
    async send(message: Message, id: string): Promise<Result> {
      try {
        const response = await fetcher("https://api.resend.com/emails", {
          method: "POST",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(8000),
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `eng-bz-contact-${id}`,
          },
          body: JSON.stringify({
            from: sender.data,
            to: [message.to],
            subject: message.subject,
            text: message.body,
          }),
        });
        if (!response.ok)
          return {
            status:
              response.status >= 500 || response.status === 409
                ? "unknown"
                : "failed",
          };
        const reference = z
          .object({ id: z.uuid() })
          .safeParse(await response.json());
        return reference.success
          ? { status: "accepted", reference: reference.data.id }
          : { status: "unknown" };
      } catch {
        return { status: "unknown" };
      }
    },
  };
}
