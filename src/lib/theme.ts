export const themes = ["dark", "light", "system"] as const;
export type Theme = (typeof themes)[number];
export const defaultTheme: Theme = "dark";
export const themeStorageKey = "eng-bz-theme";
export const themeEvent = "eng-bz-theme-change";

export function isTheme(value: unknown): value is Theme {
  return themes.some((theme) => theme === value);
}

// Static, trusted bootstrap runs before paint. CSS resolves the system option.
export const themeBootstrap = `try{const theme=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(${JSON.stringify(themes)}.includes(theme))document.documentElement.dataset.theme=theme}catch{}`;
