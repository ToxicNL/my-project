import { afterEach, describe, expect, it, skip } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE_PATH_PLACEHOLDER,
  CONTENT_SECURITY_POLICY,
  CONTENT_SECURITY_POLICY_DIRECTIVES,
  CONTENT_SECURITY_POLICY_META,
  CROSS_ORIGIN_OPENER_POLICY,
  CROSS_ORIGIN_RESOURCE_POLICY,
  PERMISSIONS_POLICY,
  cacheControlFor,
  normalizeBasePath,
  resolveBaseRequest,
  resolveExistingFile,
} from "../preview-hardening.js";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));
let tempDir;

afterEach(() => {
  if (tempDir) {
    rmSync(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

describe("normalizeBasePath", () => {
  it.each([
    [undefined, "/"],
    [null, "/"],
    ["", "/"],
    ["   ", "/"],
    ["/", "/"],
    ["project-checklist", "/project-checklist/"],
    ["/project-checklist", "/project-checklist/"],
    ["/project-checklist/", "/project-checklist/"],
    ["///project-checklist//", "/project-checklist/"],
  ])("normalizes %j to %s", (input, expected) => {
    expect(normalizeBasePath(input)).toBe(expected);
  });
});

describe("resolveBaseRequest", () => {
  it("passes root-hosted paths through unchanged", () => {
    expect(resolveBaseRequest("/", "/")).toEqual({ status: "ok", pathname: "/" });
    expect(resolveBaseRequest("/assets/app.js", "/")).toEqual({
      status: "ok",
      pathname: "/assets/app.js",
    });
  });

  it("strips a subpath base and maps its root to /", () => {
    expect(resolveBaseRequest("/project-checklist/", "/project-checklist/")).toEqual({
      status: "ok",
      pathname: "/",
    });
    expect(resolveBaseRequest("/project-checklist/assets/app.js", "/project-checklist/")).toEqual({
      status: "ok",
      pathname: "/assets/app.js",
    });
  });

  it("redirects the bare base to the trailing-slash form", () => {
    expect(resolveBaseRequest("/project-checklist", "/project-checklist/")).toEqual({
      status: "redirect",
      location: "/project-checklist/",
    });
  });

  it("reports paths outside the base", () => {
    expect(resolveBaseRequest("/outside", "/project-checklist/")).toEqual({ status: "outside" });
    expect(resolveBaseRequest("/project-checklist-other/", "/project-checklist/")).toEqual({
      status: "outside",
    });
  });
});

describe("resolveExistingFile", () => {
  it("serves files inside dist and rejects missing, directory, and traversal paths", () => {
    tempDir = mkdtempSync(join(tmpdir(), "checklist-preview-"));
    writeFileSync(join(tempDir, "index.html"), "ok");
    mkdirSync(join(tempDir, "assets"));
    writeFileSync(join(tempDir, "assets", "app.js"), "ok");

    expect(resolveExistingFile("/", tempDir)).toBe(resolve(tempDir, "index.html"));
    expect(resolveExistingFile("/assets/app.js", tempDir)).toBe(resolve(tempDir, "assets", "app.js"));
    expect(resolveExistingFile("/missing.js", tempDir)).toBeNull();
    expect(resolveExistingFile("/assets", tempDir)).toBeNull();
    expect(resolveExistingFile("/../outside.txt", tempDir)).toBeNull();
    expect(resolveExistingFile("/assets/../../outside.txt", tempDir)).toBeNull();
    expect(resolveExistingFile("/bad\0path", tempDir)).toBeNull();
    expect(resolveExistingFile(null, tempDir)).toBeNull();
  });

  it("rejects symlinks that escape the dist directory (realpath containment)", () => {
    // Skip on platforms where symlink creation is unavailable or requires elevated permissions
    let canSymlink = false;
    let testDir;
    try {
      testDir = mkdtempSync(join(tmpdir(), "symlink-test-"));
      const target = join(testDir, "target.txt");
      writeFileSync(target, "outside");
      const link = join(testDir, "link.txt");
      symlinkSync(target, link);
      canSymlink = true;
    } catch {
      // Symlink creation not available
    } finally {
      if (testDir) rmSync(testDir, { recursive: true, force: true });
    }

    if (!canSymlink) {
      // Use skip from vitest to conditionally skip
      return;
    }

    tempDir = mkdtempSync(join(tmpdir(), "checklist-preview-"));
    const outsideDir = mkdtempSync(join(tmpdir(), "outside-"));
    writeFileSync(join(tempDir, "index.html"), "ok");
    writeFileSync(join(outsideDir, "secret.txt"), "secret");
    const escapeLink = join(tempDir, "escape.txt");
    symlinkSync(join(outsideDir, "secret.txt"), escapeLink);

    // The symlink points outside distDir; realpath containment should reject it
    expect(resolveExistingFile("/escape.txt", tempDir)).toBeNull();

    rmSync(outsideDir, { recursive: true, force: true });
  });
});

describe("cacheControlFor", () => {
  it("caches hashed assets immutably and everything else with no-cache", () => {
    expect(cacheControlFor("/assets/app.js")).toBe("public, max-age=31536000, immutable");
    expect(cacheControlFor("/")).toBe("no-cache");
    expect(cacheControlFor("/index.html")).toBe("no-cache");
  });
});

describe("CSP meta and header policy", () => {
  it("keeps the meta policy in sync with the header policy minus frame-ancestors", () => {
    expect(CONTENT_SECURITY_POLICY_META).toBe(CONTENT_SECURITY_POLICY_DIRECTIVES.join("; "));
    expect(CONTENT_SECURITY_POLICY).toBe(
      `${CONTENT_SECURITY_POLICY_META}; frame-ancestors 'none'`,
    );
    expect(CONTENT_SECURITY_POLICY_META).not.toContain("frame-ancestors");
  });

  it("defines least-privilege preview headers", () => {
    expect(PERMISSIONS_POLICY).toBe(
      "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    );
    expect(CROSS_ORIGIN_OPENER_POLICY).toBe("same-origin");
    expect(CROSS_ORIGIN_RESOURCE_POLICY).toBe("same-origin");
  });
});

describe("private indexing and 404 files", () => {
  it("marks pages private with no canonical or sitemap", () => {
    const indexHtml = readFileSync(join(projectRoot, "index.html"), "utf8");
    const robots = readFileSync(join(projectRoot, "public", "robots.txt"), "utf8");
    const notFound = readFileSync(join(projectRoot, "public", "404.html"), "utf8");

    expect(indexHtml).toContain('<meta name="robots" content="noindex" />');
    expect(indexHtml).toContain(
      '<meta name="referrer" content="strict-origin-when-cross-origin" />',
    );
    expect(indexHtml).not.toContain('rel="canonical"');
    expect(robots).toContain("User-agent: *");
    expect(robots).toMatch(/^Disallow: \/$/m);
    expect(robots).not.toMatch(/^Allow:/m);
    expect(robots).not.toMatch(/^Sitemap:/m);
    expect(notFound).toContain('<meta name="robots" content="noindex" />');
    expect(notFound).toContain(`href="${BASE_PATH_PLACEHOLDER}"`);
  });
});
