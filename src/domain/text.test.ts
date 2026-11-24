import { describe, expect, it } from "vitest";
import { extractUrl, normalizeDomain, slugify } from "./text";

describe("extractUrl", () => {
  it("finds a bare domain inside a sentence", () => {
    expect(extractUrl("we're at mayascandles.com, we sell candles")).toBe("https://mayascandles.com");
  });

  it("keeps a full URL with path", () => {
    expect(extractUrl("https://cal.com/pricing")).toBe("https://cal.com/pricing");
  });

  it("returns null for a plain description", () => {
    expect(extractUrl("I run a dental clinic in Austin")).toBeNull();
  });

  it("returns null for gibberish", () => {
    expect(extractUrl("hi")).toBeNull();
    expect(extractUrl("asdf")).toBeNull();
  });

  it("does not treat a sentence-ending period as a domain", () => {
    expect(extractUrl("We sell candles. Mostly online.")).toBeNull();
  });
});

describe("normalizeDomain", () => {
  it("lowercases and strips www and path", () => {
    expect(normalizeDomain("https://WWW.Maya.com/shop")).toBe("maya.com");
  });
});

describe("slugify", () => {
  it("makes a url-safe slug", () => {
    expect(slugify("Maya's Candles!")).toBe("mayas-candles");
  });

  it("falls back when nothing is left", () => {
    expect(slugify("!!!")).toBe("site");
  });
});
