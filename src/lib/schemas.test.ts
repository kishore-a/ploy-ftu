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

  it("only allows https competitor links", () => {
    const page = (competitorUrl: string) => ({
      sections: [{ type: "comparison", competitor: "X", competitorUrl, rows: [{ feature: "a", us: "b", them: "c" }, { feature: "d", us: "e", them: "f" }], sourceNote: "s" }],
    });
    expect(() => PageContent.parse(page("javascript:alert(1)"))).toThrow();
    expect(() => PageContent.parse(page("http://x.com"))).toThrow();
    expect(() => PageContent.parse(page("https://x.com"))).not.toThrow();
  });

  it("rejects an unknown section type", () => {
    expect(() => PageContent.parse({ sections: [{ type: "video", url: "x" }] })).toThrow();
  });
});
