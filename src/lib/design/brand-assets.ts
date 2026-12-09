export const brandImages = [
  "/brand/wordmark-light.svg",
  "/brand/wordmark-dark.svg",
  "/brand/wordmark-mono.svg",
  "/brand/monogram.svg",
  "/brand/favicon.svg",
] as const;
export const socialImages = ["/social-preview", ...brandImages] as const;
export const isBrandImage = (path: string) =>
  brandImages.some((entry) => entry === path);
export const isSocialImage = (path: string) =>
  socialImages.some((entry) => entry === path);
