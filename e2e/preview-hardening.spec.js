import { test, expect } from "@playwright/test";

test("preview returns security headers, caching, and real 404s", async ({ request }) => {
  const html = await request.get("/");
  expect(html.status()).toBe(200);
  const headers = html.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("script-src 'self'");
  expect(headers["content-security-policy"]).toContain("style-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["cache-control"]).toBe("no-cache");

  const body = await html.text();
  const assetPath = body.match(/\/assets\/[^"]+\.js/)?.[0];
  expect(assetPath).toBeTruthy();
  const asset = await request.get(assetPath);
  expect(asset.status()).toBe(200);
  expect(asset.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");

  const missing = await request.get("/does-not-exist");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["content-type"]).toContain("text/html");
  expect(missing.headers()["cache-control"]).toBe("no-cache");
  expect(await missing.text()).toContain("Page not found");

  const missingAsset = await request.get("/assets/missing.js");
  expect(missingAsset.status()).toBe(404);
});
