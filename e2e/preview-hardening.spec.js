import { test, expect } from "@playwright/test";
import { normalizeBasePath } from "../preview-hardening.js";

test("preview returns security headers, meta CSP, caching, private indexing, and real 404s", async ({
  request,
}) => {
  const basePath = normalizeBasePath(process.env.BASE_PATH);
  const html = await request.get("./");
  expect(html.status()).toBe(200);
  const headers = html.headers();
  const headerCsp = headers["content-security-policy"];
  expect(headerCsp).toContain("default-src 'self'");
  expect(headerCsp).toContain("script-src 'self'");
  expect(headerCsp).toContain("style-src 'self'");
  expect(headerCsp).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["cache-control"]).toBe("no-cache");

  const body = await html.text();
  expect(body).toContain('<meta name="robots" content="noindex"');
  const metaCspTag = body.match(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]*>/i)?.[0];
  const metaCsp = metaCspTag
    ?.match(/content="([^"]+)"/i)?.[1]
    ?.replaceAll("&#39;", "'");
  expect(metaCsp).toBeTruthy();
  expect(metaCsp).toBe(headerCsp.replace(/; frame-ancestors 'none'$/, ""));

  const assetPath = body.match(/src="([^"]*\/assets\/[^"]+\.js)"/)?.[1];
  expect(assetPath).toBeTruthy();
  const asset = await request.get(assetPath);
  expect(asset.status()).toBe(200);
  expect(asset.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");

  const robots = await request.get("robots.txt");
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toMatch(/^Disallow: \/$/m);
  expect(robotsText).not.toMatch(/^Allow:/m);
  expect(robotsText).not.toMatch(/^Sitemap:/m);

  const missing = await request.get("does-not-exist");
  expect(missing.status()).toBe(404);
  expect(missing.headers()["content-type"]).toContain("text/html");
  expect(missing.headers()["cache-control"]).toBe("no-cache");
  const missingBody = await missing.text();
  expect(missingBody).toContain("Page not found");
  expect(missingBody).toContain(`href="${basePath}"`);

  const missingAsset = await request.get("assets/missing.js");
  expect(missingAsset.status()).toBe(404);

  if (basePath !== "/") {
    const outside = await request.get("/outside-base");
    expect(outside.status()).toBe(404);

    const baseWithoutSlash = basePath.slice(0, -1);
    const redirect = await request.get(baseWithoutSlash, { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);
    expect(redirect.headers()["location"]).toBe(basePath);
  }
});
