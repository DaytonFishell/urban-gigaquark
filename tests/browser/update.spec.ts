import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { join, extname, relative } from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";

test("a newly activated shell reopens the same companion offline", async ({
  page,
  context,
}) => {
  // Serve two revisions from an isolated origin. Change the shell and its
  // Workbox revision exactly as a new production build would.
  const root = "app/dist";
  const assets = new Map<string, Buffer>();
  for (const entry of await readdir(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isFile()) {
      const path = join(entry.parentPath, entry.name);
      assets.set(
        "/" + relative(root, path).replaceAll("\\", "/"),
        await readFile(path),
      );
    }
  }
  const mime: Record<string, string> = {
    ".js": "application/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
  let updated = false;
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    const key = path === "/" ? "/index.html" : path;
    const data = assets.get(key);
    if (!data) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      mime[extname(key)] ?? "application/octet-stream",
    );
    res.setHeader("Cache-Control", "no-store");
    if (updated && key === "/sw.js") {
      res.end(
        data
          .toString()
          .replace(/(url:"index\.html",revision:")[^"]+/, "$1updated-release"),
      );
    } else if (updated && key === "/index.html") {
      res.end(
        data
          .toString()
          .replace(
            '<html lang="en">',
            '<html lang="en" data-release="second">',
          ),
      );
    } else res.end(data);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  try {
    await page.goto(url);
    await page.getByLabel("Pet name").fill("Juniper");
    await page.getByRole("button", { name: "Adopt companion" }).click();
    await expect(page.getByRole("heading", { name: "Juniper" })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    updated = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.waitForFunction(
      async () => !!(await navigator.serviceWorker.ready).waiting,
    );
    await page.close();
    const next = await context.newPage();
    await expect(async () => {
      await next.goto(url);
      await expect(next.locator("html")).toHaveAttribute(
        "data-release",
        "second",
        { timeout: 1000 },
      );
    }).toPass();
    await context.setOffline(true);
    await next.reload();
    await expect(next.locator("html")).toHaveAttribute(
      "data-release",
      "second",
    );
    await expect(next.getByRole("heading", { name: "Juniper" })).toBeVisible();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
