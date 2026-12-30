import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";

export const BASE_PATH_PLACEHOLDER = "__BASE_PATH__";

export const CONTENT_SECURITY_POLICY_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
];

// Meta CSP cannot enforce frame-ancestors, so the header policy adds it.
export const CONTENT_SECURITY_POLICY_META = CONTENT_SECURITY_POLICY_DIRECTIVES.join("; ");
export const CONTENT_SECURITY_POLICY = `${CONTENT_SECURITY_POLICY_META}; frame-ancestors 'none'`;
export const REFERRER_POLICY = "strict-origin-when-cross-origin";
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=()";
export const CROSS_ORIGIN_OPENER_POLICY = "same-origin";
export const CROSS_ORIGIN_RESOURCE_POLICY = "same-origin";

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
      <p><a href="${BASE_PATH_PLACEHOLDER}">Go to Project Checklist</a></p>
    </main>
  </body>
</html>
`;

/**
 * Normalizes a base path to "/" or "/some-path/" with one leading and trailing slash.
 */
export function normalizeBasePath(rawBase) {
  if (typeof rawBase !== "string") return "/";
  const trimmed = rawBase.trim();
  if (!trimmed || trimmed === "/") return "/";

  let path = trimmed.replace(/\/{2,}/g, "/");
  if (!path.startsWith("/")) path = `/${path}`;
  if (!path.endsWith("/")) path = `${path}/`;
  return path;
}

/**
 * Maps a request pathname onto the configured base path.
 * Returns status "ok" with the stripped pathname, "redirect" when the base is
 * missing its trailing slash, or "outside" when the path is not under the base.
 */
export function resolveBaseRequest(pathname, rawBase) {
  const base = normalizeBasePath(rawBase);
  if (base === "/") return { status: "ok", pathname };

  const baseWithoutTrailingSlash = base.slice(0, -1);
  if (pathname === baseWithoutTrailingSlash) {
    return { status: "redirect", location: base };
  }
  if (!pathname.startsWith(base)) return { status: "outside" };

  return { status: "ok", pathname: pathname.slice(baseWithoutTrailingSlash.length) || "/" };
}

/**
 * Makes `vite preview` behave like a hardened static host: real 404s for
 * unknown paths/assets, security headers, base-aware routing, and path-based
 * caching. GitHub Pages does not support custom response headers; those are
 * approximated by meta tags in the build.
 */
export function previewHardeningPlugin() {
  let resolvedConfig;

  return {
    name: "preview-hardening",
    configResolved(config) {
      resolvedConfig = config;
    },
    transformIndexHtml: {
      order: "head-prepend",
      handler(html, ctx) {
        if (ctx.server) return html;
        return [
          {
            tag: "meta",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content: CONTENT_SECURITY_POLICY_META,
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
    writeBundle() {
      if (!resolvedConfig) return;
      const distDir = resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      const notFoundPath = resolve(distDir, "404.html");
      try {
        const source = readFileSync(notFoundPath, "utf8");
        const rendered = source.replaceAll(
          BASE_PATH_PLACEHOLDER,
          normalizeBasePath(resolvedConfig.base),
        );
        if (rendered !== source) writeFileSync(notFoundPath, rendered);
      } catch {
        // 404.html is optional; preview falls back to its built-in body.
      }
    },
    configurePreviewServer(server) {
      const distDir = resolve(server.config.root, server.config.build.outDir);
      const base = normalizeBasePath(server.config.base);
      let notFoundHtml;
      try {
        notFoundHtml = readFileSync(resolve(distDir, "404.html"), "utf8");
      } catch {
        notFoundHtml = FALLBACK_NOT_FOUND_HTML;
      }
      notFoundHtml = notFoundHtml.replaceAll(BASE_PATH_PLACEHOLDER, base);

      server.middlewares.use((req, res, next) => {
        applySecurityHeaders(res);

        const pathname = getPathname(req.url);
        if (pathname === null) {
          sendNotFound(req, res, notFoundHtml);
          return;
        }

        const baseRequest = resolveBaseRequest(pathname, base);
        if (baseRequest.status === "redirect") {
          sendRedirect(res, baseRequest.location);
          return;
        }
        if (
          baseRequest.status === "outside" ||
          !resolveExistingFile(baseRequest.pathname, distDir)
        ) {
          sendNotFound(req, res, notFoundHtml);
          return;
        }

        const method = req.method || "GET";
        if (method !== "GET" && method !== "HEAD") {
          next();
          return;
        }

        res.setHeader("Cache-Control", cacheControlFor(baseRequest.pathname));
        next();
      });
    },
  };
}

function applySecurityHeaders(res) {
  res.setHeader("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", REFERRER_POLICY);
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", PERMISSIONS_POLICY);
  res.setHeader("Cross-Origin-Opener-Policy", CROSS_ORIGIN_OPENER_POLICY);
  res.setHeader("Cross-Origin-Resource-Policy", CROSS_ORIGIN_RESOURCE_POLICY);
}

function getPathname(rawUrl) {
  try {
    return decodeURIComponent(new URL(rawUrl || "/", "http://localhost").pathname);
  } catch {
    return null;
  }
}

export function resolveExistingFile(pathname, distDir) {
  if (typeof pathname !== "string" || pathname.includes("\0")) return null;

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^[/\\]+/, "");
  const candidate = resolve(distDir, relativePath);
  const distPrefix = distDir.endsWith(sep) ? distDir : distDir + sep;
  if (!candidate.startsWith(distPrefix)) return null;

  try {
    const realDist = realpathSync(distDir);
    const realCandidate = realpathSync(candidate);
    const realDistPrefix = realDist.endsWith(sep) ? realDist : realDist + sep;
    if (!realCandidate.startsWith(realDistPrefix)) return null;
    return statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

export function cacheControlFor(pathname) {
  return pathname.startsWith("/assets/")
    ? "public, max-age=31536000, immutable"
    : "no-cache";
}

function sendRedirect(res, location) {
  res.statusCode = 308;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Content-Length", 0);
  res.end();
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
