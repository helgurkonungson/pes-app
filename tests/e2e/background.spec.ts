import { expect, test } from "@playwright/test";
import { btn, createSkillsetWithText, mockApis, onboard, skipCountdown } from "./helpers";

test.describe("lesson preparation (2.1)", () => {
  test("skipping the placement test from inside it shows the preparation, then the first lesson (2.1.1: it went blank)", async ({ page }) => {
    await mockApis(page, "ok");
    await onboard(page, { key: "sk-ant-api03-test-key-000000000000000000000000" });
    await createSkillsetWithText(page, undefined, { keepTest: true });
    // a slow AI: the first lesson is still being written ahead when the test is skipped
    await page.route("https://api.anthropic.com/v1/messages", async (r) => {
      await new Promise((res) => setTimeout(res, 1500));
      await r.fallback();
    });
    await btn(page, "Пройти входной тест").click();
    await skipCountdown(page);
    await expect(page.getByRole("heading", { name: "Определим ваш стартовый уровень" })).toBeVisible({ timeout: 20_000 });
    await page.locator(".session").getByRole("button", { name: "Пропустить тест" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Пропустить тест" }).click();
    // the waiting screen, not an empty one
    await expect(page.locator(".preparing")).toBeVisible();
    await expect(page.getByRole("button", { name: "Закрыть" })).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.locator(".session")).not.toBeEmpty();
    // then the lesson
    await skipCountdown(page);
    await expect(page.locator(".session-top")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: "Определим ваш стартовый уровень" })).toHaveCount(0);
  });
});
