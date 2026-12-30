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
  expect(headers["permissions-policy"]).toBe(
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["cross-origin-resource-policy"]).toBe("same-origin");
  expect(headers["cache-control"]).toBe("no-cache");

  const body = await html.text();
  expect(body).toContain('<meta name="robots" content="noindex"');
  expect(body).toContain('<meta name="theme-color" content="#dde5df" />');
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

  const fontPreloadPath = body.match(
    /<link[^>]+rel="preload"[^>]+href="([^"]+\.woff2)"/i,
  )?.[1];
  expect(fontPreloadPath).toBeTruthy();
  const font = await request.get(fontPreloadPath);
  expect(font.status()).toBe(200);
  expect(font.headers()["content-type"]).toContain("font/woff2");
  expect(font.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");

  const cssPath = body.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/i)?.[1];
  if (cssPath) {
    const css = await request.get(cssPath);
    expect(css.status()).toBe(200);
    expect(await css.text()).toContain(".woff2");
  }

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
  expect(missing.headers()["permissions-policy"]).toBe(
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  expect(missing.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  expect(missing.headers()["cross-origin-resource-policy"]).toBe("same-origin");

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
