import { readFileSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { defineConfig } from "vite";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const FALLBACK_NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>Page not found — Project Checklist</title>
  </head>
  <body>
    <main>
      <h1>Page not found</h1>
      <p>The page you requested doesn't exist.</p>
      <p><a href="/">Go to Project Checklist</a></p>
    </main>
  </body>
</html>
`;

/**
 * Makes `vite preview` behave like the static production host should:
 * real 404s for unknown paths/assets, security headers, and path-based caching.
 * Production hosting still needs the same rules at the host/CDN level.
 */
function previewHardeningPlugin() {
  return {
    name: "preview-hardening",
    configurePreviewServer(server) {
      const distDir = resolve(server.config.root, server.config.build.outDir);
      let notFoundHtml;
      try {
        notFoundHtml = readFileSync(resolve(distDir, "404.html"), "utf8");
      } catch {
        notFoundHtml = FALLBACK_NOT_FOUND_HTML;
      }

      server.middlewares.use((req, res, next) => {
        applySecurityHeaders(res);

        const pathname = getPathname(req.url);
        if (pathname === null || !resolveExistingFile(pathname, distDir)) {
          sendNotFound(req, res, notFoundHtml);
          return;
        }

        const method = req.method || "GET";
        if (method !== "GET" && method !== "HEAD") {
          next();
          return;
        }

        res.setHeader("Cache-Control", cacheControlFor(pathname));
        next();
      });
    },
  };
}

function applySecurityHeaders(res) {
  res.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
}

function getPathname(rawUrl) {
  try {
    return decodeURIComponent(new URL(rawUrl || "/", "http://localhost").pathname);
  } catch {
    return null;
  }
}

function resolveExistingFile(pathname, distDir) {
  if (pathname.includes("\0")) return null;

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^[/\\]+/, "");
  const candidate = resolve(distDir, relativePath);
  const distPrefix = distDir.endsWith(sep) ? distDir : distDir + sep;
  if (!candidate.startsWith(distPrefix)) return null;

  try {
    return statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

function cacheControlFor(pathname) {
  return pathname.startsWith("/assets/")
    ? "public, max-age=31536000, immutable"
    : "no-cache";
}

function sendNotFound(req, res, html) {
  const body = Buffer.from(html);
  res.statusCode = 404;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Content-Length", body.length);
  if (req.method === "HEAD") {
    res.end();
  } else {
    res.end(body);
  }
}

export default defineConfig({
  plugins: [previewHardeningPlugin()],
  test: {
    include: ["tests/**/*.test.js"],
  },
});
