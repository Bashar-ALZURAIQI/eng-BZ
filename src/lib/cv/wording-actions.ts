"use server";

import { z } from "zod";
import { ownerMutation } from "../owner/authorization";
import { formatCvWording, localCvWording, preservesCvWords } from "./wording";

export async function suggestCvWording(locale: unknown, text: unknown) {
  const input = z
    .object({
      locale: z.enum(["en", "ar", "tr"]),
      text: z.string().trim().min(1).max(4000),
    })
    .safeParse({ locale, text });
  if (!input.success || !(await ownerMutation("aal2"))) return null;
  const model =
    process.env.ENG_BZ_CV_LOCAL_WORDING_OFFLINE === "true"
      ? process.env.ENG_BZ_CV_LOCAL_WORDING_MODEL
      : undefined;
  const provider = model ? localCvWording(model) : formatCvWording;
  try {
    const result = await provider(input.data.text, input.data.locale);
    return preservesCvWords(input.data.text, result) ? result : null;
  } catch {
    return null;
  }
}
