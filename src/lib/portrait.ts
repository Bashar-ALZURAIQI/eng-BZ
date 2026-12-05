export type PortraitPlacement = {
  focalPoint: { x: number; y: number };
  offset: { x: number; y: number };
  scale: number;
  opacity: number;
  glow: number;
};

export type PortraitPage =
  "home" | "about" | "professional" | "academic" | "card" | "cv";

export type PortraitPresentation = {
  pages: Partial<Record<PortraitPage, boolean>>;
  desktop: PortraitPlacement;
  mobile: PortraitPlacement;
  effects: {
    rings: boolean;
    binary: boolean;
    particles: boolean;
    parallax: boolean;
    entrance: "none" | "fade" | "reveal";
  };
};

export type PublicPortrait =
  | { kind: "placeholder" }
  | {
      kind: "approved-derivative";
      src: string;
      alt: string;
      width: number;
      height: number;
    };

const placement: PortraitPlacement = {
  focalPoint: { x: 50, y: 42 },
  offset: { x: 0, y: 0 },
  scale: 1,
  opacity: 1,
  glow: 0.4,
};

export const defaultPortraitPresentation: PortraitPresentation = {
  pages: { home: true },
  desktop: placement,
  mobile: { ...placement, focalPoint: { x: 50, y: 38 } },
  effects: {
    rings: true,
    binary: true,
    particles: true,
    parallax: false,
    entrance: "reveal",
  },
};

// Pages stay hidden unless the presentation explicitly enables them.
export function isPortraitVisible(
  presentation: PortraitPresentation,
  page: PortraitPage,
) {
  return presentation.pages[page] === true;
}
