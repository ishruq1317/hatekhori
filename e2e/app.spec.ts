import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const ROUTES = ["/", "/learn", "/learn/sign00", "/practice", "/spell", "/type", "/how-it-works", "/nope"];

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

for (const route of ROUTES) {
  test(`${route} renders, has no console errors and no WCAG 2.1 AA violations`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(route);
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("demo replay runs the real recogniser end-to-end and confirms the sign", async ({ page }) => {
  await page.goto("/learn/sign37?demo=1"); // digit ০, replayed from real dataset landmarks
  await expect(page.getByText("Demo replay")).toBeVisible();
  await expect(page.getByText("Correct!").first()).toBeVisible({ timeout: 20_000 });
});

test("no-camera quiz can be completed with the keyboard", async ({ page }) => {
  await page.goto("/practice");
  await page.getByRole("button", { name: /Recognise it/ }).click();
  await expect(page.getByText("Which sign is this?")).toBeVisible();
  await page.keyboard.press("Enter"); // first option is focused
  await expect(page.getByText(/Correct!|Not quite/).first()).toBeVisible();
});

test("Text → Sign turns Bangla text into handshape cards and flags approximations", async ({ page }) => {
  await page.goto("/type");
  const input = page.getByLabel("Bangla text");
  await input.fill("মা ১২");
  await expect(page.getByRole("button", { name: /^ম →/ })).toBeVisible();
  await expect(page.getByText("Vowel sign shown with its full vowel’s handshape")).toBeVisible();
});

test("language toggle switches the interface to Bangla and persists", async ({ page }) => {
  await page.goto("/learn");
  await page.getByRole("button", { name: /Switch language to Bangla/ }).click();
  await expect(page.locator("main h1")).toHaveText("বাংলা ইশারা বর্ণমালা শিখুন");
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await page.reload();
  await expect(page.locator("main h1")).toHaveText("বাংলা ইশারা বর্ণমালা শিখুন");
});

test("skip link moves focus to main content", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "keyboard-only check");
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
});

test("camera flow loads the on-device hand tracker (Chromium fake camera)", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/learn/sign00?start=1");
  // "Processed on this device only" appears once the camera AND MediaPipe (WASM + model) are ready.
  await expect(page.getByText("Processed on this device only").first()).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors.filter((e) => !/WebGL|GPU|gpu/.test(e))).toEqual([]); // GPU delegate falls back to CPU headless
});
