export async function selectTheme(page, theme, scope = "header") {
  const control = page.locator(`${scope} .theme-control`);
  if (!(await control.evaluate((element) => element.open === true))) {
    await control.locator("summary").click();
  }
  await control.locator(`.theme-option[data-theme-value="${theme}"]`).click();
}

export function themeChoice(page, theme, scope = "header") {
  return page.locator(
    `${scope} .theme-option[data-theme-value="${theme}"] input[type="radio"]`,
  );
}
