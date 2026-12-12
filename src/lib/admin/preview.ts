import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "../locales";
import { adminRead } from "./data";
import { studioVersions, validateStudio } from "./studio";

const previewPage = z.enum([
  "home",
  "about",
  "professional",
  "academic",
  "card",
]);
const revisionId = z.uuid();

export const loadDraftAppearancePreview = cache(
  async (localeInput: string, pageInput: string, revisionInput: string) => {
    if (!isLocale(localeInput)) notFound();
    const page = previewPage.safeParse(pageInput);
    const revision = revisionId.safeParse(revisionInput);
    if (!page.success || !revision.success) notFound();

    const { client } = await adminRead(localeInput);
    const result = await client.rpc("admin_studio_versions", {
      p_studio: "appearance",
    });
    if (result.error)
      throw new Error("Unable to load the private appearance preview.");
    const versions = studioVersions.safeParse(result.data);
    if (!versions.success)
      throw new Error("The private appearance versions are invalid.");

    const selected = versions.data.versions.find(
      (version) => version.id === revision.data,
    );
    if (
      !selected ||
      selected.status !== "draft" ||
      selected.id === versions.data.live.id
    )
      notFound();

    const configuration = validateStudio("appearance", selected.config);
    if (!configuration.success || !("defaultTheme" in configuration.data))
      throw new Error("The saved appearance draft failed validation.");

    return {
      locale: localeInput,
      page: page.data,
      revision: selected.revision,
      revisionId: selected.id,
      appearance: configuration.data,
    };
  },
);
