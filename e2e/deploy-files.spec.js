import { test, expect } from "@playwright/test";
import { normalizeBasePath } from "../preview-hardening.js";

test("built files contain no host config files and use the configured base", async ({
  request,
}) => {
  const basePath = normalizeBasePath(process.env.BASE_PATH);

  const headersFile = await request.get("_headers");
  expect(headersFile.status()).toBe(404);

  const redirectsFile = await request.get("_redirects");
  expect(redirectsFile.status()).toBe(404);

  const html = await request.get("./");
  const body = await html.text();
  expect(body).toContain(`src="${basePath}assets/`);
  expect(body).toContain(`href="${basePath}assets/`);
});
