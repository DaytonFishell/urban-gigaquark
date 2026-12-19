import { test, expect, type Page } from "@playwright/test";
import { build } from "vite";
import { resolve } from "node:path";
import {
  createPet,
  LifeStage,
  PetSpecies,
  generatePetSignature,
} from "../../dist/index.js";

async function adopt(page: Page) {
  await page.goto("/");
  await page.getByLabel("Pet name").fill("Clover 猫");
  await page.getByRole("button", { name: "Adopt companion" }).click();
  await expect(page.getByRole("heading", { name: "Clover 猫" })).toBeVisible();
}

// Read or replace the raw wire record, independently of the app's adapter.
async function record(page: Page, replacement?: string) {
  return page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("urban-gigaquark");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return new Promise<string>((resolve, reject) => {
      const tx = db.transaction(
        "pets",
        value === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("pets");
      const request = store.openCursor();
      let saved: string;
      request.onsuccess = () => {
        saved = request.result!.value;
        if (value !== undefined) request.result!.update(value);
      };
      tx.oncomplete = () => {
        db.close();
        resolve(saved);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  }, replacement);
}

test("adopt, play and reopen the installed shell offline", async ({
  page,
  context,
}) => {
  await adopt(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Feed", exact: true }),
  ).toBeEnabled();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect
    .poll(async () => JSON.parse(await record(page)).timesFed)
    .toBe(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Clover 猫" })).toBeVisible();
  await expect(page.locator(".portrait")).toHaveJSProperty("complete", true);
  expect(
    await page
      .locator(".portrait")
      .evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
});

test("two tabs commit both actions and future saves survive a rejected load", async ({
  page,
  context,
}) => {
  await adopt(page);
  const other = await context.newPage();
  await other.goto("/");
  await Promise.all(
    [other, page].map((tab) =>
      tab.getByRole("button", { name: "Play", exact: true }).click(),
    ),
  );
  await expect
    .poll(async () => JSON.parse(await record(page)).timesPlayed)
    .toBe(2);
  await other.close();
  const future = JSON.stringify({
    ...JSON.parse(await record(page)),
    saveFormatVersion: 222,
  });
  await record(page, future);
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("version");
  expect(await record(page)).toBe(future);
  await expect(
    page.getByRole("button", { name: "Adopt companion" }),
  ).toHaveCount(0);
});

test("a legacy pet returns after a month and its next visit counts only the new interval", async ({
  page,
}) => {
  await adopt(page);
  const old = JSON.parse(await record(page));
  delete old.saveFormatVersion;
  old.lastUpdated = new Date(Date.now() - 30 * 86400000).toISOString();
  old.isDead = true;
  await record(page, JSON.stringify(old));
  await page.reload();
  await expect(page.getByRole("heading", { name: old.name })).toBeVisible();
  await expect(page.locator(".placard")).toContainText("Adult");
  const caughtUp = JSON.parse(await record(page));
  expect(caughtUp.saveFormatVersion).toBe(1);
  expect(caughtUp.ageMinutes).toBeCloseTo(old.ageMinutes + 7 * 1440, 3);
  expect(caughtUp.isDead).toBe(false);
  await page.reload();
  await expect(page.getByRole("heading", { name: old.name })).toBeVisible();
  expect(
    JSON.parse(await record(page)).ageMinutes - caughtUp.ageMinutes,
  ).toBeLessThan(2);
});

test("public packaged engine signs and exchanges Unicode records in the browser", async ({
  page,
}) => {
  const output = await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      lib: {
        entry: resolve("dist/index.js"),
        name: "PetEngine",
        formats: ["iife"],
      },
    },
  });
  const bundle = (Array.isArray(output) ? output[0] : output).output[0];
  await page.goto("/");
  await page.addScriptTag({ content: bundle.code });
  const pet = createPet("Clover 猫", PetSpecies.Cat);
  const result = await page.evaluate((p) => {
    const engine = (window as any).PetEngine;
    const saved = engine.decodePet(engine.encodePet(p)).data;
    return {
      name: saved.name,
      signature: engine.generatePetSignature(saved, "🍀"),
    };
  }, pet);
  expect(result).toEqual({
    name: pet.name,
    signature: generatePetSignature(pet, "🍀"),
  });
});

test("an aborted write can be retried and the clock cannot move backwards", async ({
  page,
}) => {
  await adopt(page);
  const saved = JSON.parse(await record(page));
  saved.lastUpdated = "2099-01-01T00:00:00.000Z";
  await record(page, JSON.stringify(saved));
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = original;
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Storage full");
  expect(JSON.parse(await record(page))).toEqual(saved);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect
    .poll(async () => JSON.parse(await record(page)).timesFed)
    .toBe(1);
  expect(JSON.parse(await record(page)).lastUpdated).toBe(saved.lastUpdated);
});

test("every species and stage has an offline-ready sprite and a static alternative", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await adopt(page);
  const pet = JSON.parse(await record(page));
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  for (const species of Object.values(PetSpecies)) {
    for (const lifeStage of Object.values(LifeStage)) {
      await record(
        page,
        JSON.stringify({
          ...pet,
          species,
          lifeStage,
          lastUpdated: "2099-01-01T00:00:00.000Z",
        }),
      );
      await page.reload();
      await expect(page.getByRole("heading", { name: pet.name })).toBeVisible();
      const image = page.locator(".portrait");
      await expect(image).toHaveJSProperty("naturalWidth", 32);
      await expect(image).toHaveCSS("animation-name", "none");
    }
  }
  await page.locator(".portrait").evaluate((img: HTMLImageElement) => {
    img.src = "data:image/png,broken";
  });
  await expect(page.locator(".sprite-fallback")).toHaveText("Lizard · Elder");
});

test("adoption and care work with a keyboard and the controls fit the viewport", async ({
  page,
}) => {
  await page.goto("/");
  const name = page.getByLabel("Pet name");
  await expect(name).toBeVisible();
  const choice = page.getByRole("radio", { name: "Cat", exact: true });
  await choice.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("radio", { name: "Bird", exact: true }),
  ).toBeChecked();
  await name.focus();
  await page.keyboard.type("Pip");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Pip" })).toBeVisible();
  const grooming = page.getByRole("button", { name: "Groom", exact: true });
  await grooming.focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => JSON.parse(await record(page)).timesCleaned)
    .toBe(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("care queued behind refresh commits and automatic achievements are announced", async ({ page }) => {
  await adopt(page);
  await page.getByRole("button", { name: "Feed", exact: true }).evaluate((button) => {
    window.dispatchEvent(new Event("focus"));
    (button as HTMLButtonElement).click();
  });
  await expect.poll(async () => JSON.parse(await record(page)).timesFed).toBe(1);
  await expect(page.getByRole("button", { name: "Feed", exact: true })).toBeEnabled();
  const saved = JSON.parse(await record(page));
  await record(page, JSON.stringify({
    ...saved,
    lifeStage: LifeStage.Adult,
    ageMinutes: 10000,
    experience: 499,
    lastUpdated: new Date().toISOString(),
  }));
  await page.reload();
  await expect(page.locator(".placard")).toContainText("Adult");
  const before = JSON.parse(await record(page));
  await record(page, JSON.stringify({
    ...before,
    lastUpdated: new Date(Date.now() - 120 * 60000).toISOString(),
  }));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("status")).toContainText("New keepsake · xp 500");
});
