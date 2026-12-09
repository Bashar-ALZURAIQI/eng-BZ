import { PortraitStage } from "./portrait-stage";
import {
  defaultPortraitPresentation,
  type PortraitPage,
} from "../lib/portrait";
import type { MotionPreset } from "../lib/motion";

export function PortraitPlaceholder({
  page = "home",
  monogram,
  motion,
  enabled,
}: {
  page?: Extract<PortraitPage, "home" | "about">;
  monogram?: string;
  motion?: MotionPreset;
  enabled?: boolean;
}) {
  const presentation =
    page === "home"
      ? defaultPortraitPresentation
      : {
          ...defaultPortraitPresentation,
          pages: { ...defaultPortraitPresentation.pages, about: true },
        };
  return (
    <PortraitStage
      page={page}
      presentation={presentation}
      monogram={monogram}
      motion={motion}
      enabled={enabled}
    />
  );
}
