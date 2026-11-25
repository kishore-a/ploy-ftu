"use client";

import type { AskUserOutput } from "@/agent/tools/askUser";
import type { DomainPreview } from "./UpgradeDialog";
import { AdGallery } from "./parts/AdGallery";
import { AskUserChips } from "./parts/AskUserChips";
import { PageCard } from "./parts/PageCard";
import { PlanCard } from "./parts/PlanCard";
import { PublishedCard } from "./parts/PublishedCard";
import { StatusRow } from "./parts/StatusRow";
import { FAILURE_COPY, isProgress, PERSONA_LABEL, toolName, type AskPart, type ToolOutputs, type ToolPart } from "./types";

export type PartActions = {
  answer: (toolCallId: string, output: AskUserOutput) => void;
  publish: () => void;
  upgrade: (offer: { headline: string; cta: string; price: string }, preview?: DomainPreview) => void;
  busy: boolean;
  published: boolean;
};

const RUNNING_LABEL: Record<string, (input: Record<string, unknown> | undefined) => string> = {
  researchWebsite: (i) => `Reading ${String(i?.url ?? "your website")}…`,
  saveProfile: () => "Saving your profile…",
  setGoal: () => "Locking in your goal…",
  findCompetitor: (i) => (i?.hint ? `Researching ${String(i.hint)}…` : "Finding your main competitor…"),
  generateAds: () => "Designing your ads…",
  createPage: () => "Building your page…",
  publishPage: () => "Publishing…",
  showPlan: () => "Putting together your plan…",
};

function failureText(out: { reason: string; message: string }) {
  return FAILURE_COPY[out.reason] ?? out.message;
}

export function ToolPartView({ part, actions }: { part: ToolPart; actions: PartActions }) {
  const name = toolName(part);
  const input = part.input as Record<string, unknown> | undefined;

  if (name === "askUser") {
    if (part.state === "input-streaming") return <StatusRow state="running" label="Thinking of a question…" />;
    return (
      <AskUserChips part={part as AskPart} disabled={actions.busy} onAnswer={(o) => actions.answer(part.toolCallId, o)} />
    );
  }

  if (part.state === "output-error") {
    return <StatusRow state="failed" label={FAILURE_COPY.error} />;
  }
  if (part.state !== "output-available" || isProgress(part.output)) {
    const p = isProgress(part.output) ? part.output : null;
    const label =
      name === "generateAds" && p?.total ? `Designing your ${p.total} ads in parallel… ${p.done ?? 0}/${p.total} ready` : (RUNNING_LABEL[name]?.(input) ?? "Working…");
    return <StatusRow state="running" label={label} />;
  }

  const out = part.output as ToolOutputs[typeof name];
  if (out && typeof out === "object" && "ok" in out && out.ok === false) {
    return <StatusRow state="failed" label={failureText(out)} />;
  }

  switch (name) {
    case "researchWebsite": {
      const r = out as Extract<ToolOutputs["researchWebsite"], { ok: true }>;
      const found = [
        r.productCount ? `${r.productCount} products` : null,
        r.brand.colorsFound ? "brand colours" : null,
        r.brand.hasLogo ? "logo" : null,
        r.brand.fonts.heading ? `${r.brand.fonts.heading} font` : null,
      ].filter(Boolean);
      return <StatusRow state="done" label={`Read ${new URL(r.url).hostname}`} detail={found.length ? `Found ${found.join(" · ")}` : undefined} />;
    }
    case "saveProfile": {
      const r = out as Extract<ToolOutputs["saveProfile"], { ok: true }>;
      return <StatusRow state="done" label={`Saved: ${r.businessName}`} detail={PERSONA_LABEL[r.persona]} />;
    }
    case "setGoal": {
      const r = out as Extract<ToolOutputs["setGoal"], { ok: true }>;
      return <StatusRow state="done" label={`Goal: ${r.goalLabel}`} />;
    }
    case "findCompetitor": {
      const r = out as Extract<ToolOutputs["findCompetitor"], { ok: true }>;
      return <StatusRow state="done" label={`Compared you with ${r.name}`} detail={new URL(r.url).hostname} />;
    }
    case "generateAds":
      return <AdGallery ads={out as Extract<ToolOutputs["generateAds"], { ok: true }>} />;
    case "createPage":
      return (
        <PageCard
          page={out as Extract<ToolOutputs["createPage"], { ok: true }>}
          published={actions.published}
          onPublish={actions.publish}
          busy={actions.busy}
        />
      );
    case "publishPage":
      return <PublishedCard url={(out as Extract<ToolOutputs["publishPage"], { ok: true }>).url} />;
    case "showPlan":
      return <PlanCard plan={out as Extract<ToolOutputs["showPlan"], { ok: true }>} onUpgrade={() => {
            const plan = out as Extract<ToolOutputs["showPlan"], { ok: true }>;
            actions.upgrade(plan.offer, { domain: plan.domain, slug: plan.slug, liveUrl: plan.liveUrl });
          }} />;
    default:
      return null;
  }
}
