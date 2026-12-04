export type PortraitPlacement = {
  focalPoint: { x: number; y: number };
  offset: { x: number; y: number };
  scale: number;
  opacity: number;
  glow: number;
};

type PortraitPage =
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
