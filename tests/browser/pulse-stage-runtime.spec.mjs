import { test, expect } from "@playwright/test";

for (const stage of ["home", "connect", "my-pulse"]) {
  test(stage + " retains the account boundary on a guest visit", async ({ page }) => {
    const calls = [];
    await page.addInitScript(() => {
      window.Clerk = { isSignedIn: false, session: null, load: async () => {}, addListener() {} };
    });
    await page.route("https://esm.sh/@stream-io/feeds-client@**", route =>
      route.fulfill({contentType:"application/javascript",body:"export class FeedsClient {}"}));
    await page.route("**/functions/v1/**", route => {
      calls.push(route.request().url());
      return route.abort();
    });
    await page.goto("/pulse/" + stage + "/");
    await expect(page.locator("#signIn")).toBeVisible();
    if (stage === "home") await expect(page.locator("#socialStatus")).toContainText("Sign in");
    else if (stage === "connect") await expect(page.locator("#socialStatus")).toBeHidden();
    else {
      await expect(page.locator("[data-platform]")).toHaveCount(19);
      await expect(page.locator("[data-recheck]").first()).toBeHidden();
    }
    expect(calls).toEqual([]);
  });
}
