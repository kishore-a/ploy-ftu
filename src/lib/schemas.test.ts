import { describe, expect, it } from "vitest";
import { PageContent } from "./schemas";

describe("PageContent", () => {
  it("rejects an empty page", () => {
    expect(() => PageContent.parse({ sections: [] })).toThrow();
  });

  it("accepts hero + cta", () => {
    const page = PageContent.parse({
      sections: [
        { type: "hero", headline: "Hand-poured. Gift-ready.", subheadline: "Soy candles", ctaLabel: "Shop now" },
        { type: "cta", headline: "Ready?", buttonLabel: "Shop" },
      ],
    });
    expect(page.sections).toHaveLength(2);
  });

  it("rejects an unknown section type", () => {
    expect(() => PageContent.parse({ sections: [{ type: "video", url: "x" }] })).toThrow();
  });
});
