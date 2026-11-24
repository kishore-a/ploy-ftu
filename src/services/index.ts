import "server-only";
import { fal } from "@fal-ai/client";
import Firecrawl from "@mendable/firecrawl-js";
import Exa from "exa-js";
import { getSupabase } from "@/db/supabase/client";
import { getEnv } from "@/lib/env";
import { createExaCompetitors, type ExaLike } from "./exa";
import { createFalImages, DEFAULT_FAL_MODELS, type FalLike } from "./fal";
import { createFirecrawlResearch, type FirecrawlLike } from "./firecrawl";
import { createMockServices } from "./mock";
import { serviceModes } from "./modes";
import { createSupabaseStorage } from "./storage";
import type { Services } from "./types";

let services: Services | null = null;

/** Each vendor is real when its key exists, otherwise a deterministic mock (see modes.ts). */
export function getServices(): Services {
  if (services) return services;
  const env = getEnv();
  const mode = serviceModes({
    firecrawlKey: env.firecrawlKey,
    exaKey: env.exaKey,
    falKey: env.falKey,
    hasSupabase: Boolean(env.supabase),
    forceMocks: env.forceMocks,
  });
  const mock = createMockServices();
  if (mode.images === "real") fal.config({ credentials: env.falKey });

  services = {
    research: mode.research === "real" ? createFirecrawlResearch(new Firecrawl({ apiKey: env.firecrawlKey }) as unknown as FirecrawlLike) : mock.research,
    competitor: mode.competitor === "real" ? createExaCompetitors(new Exa(env.exaKey) as unknown as ExaLike) : mock.competitor,
    images:
      mode.images === "real"
        ? createFalImages(fal as unknown as FalLike, {
            editModel: process.env.FAL_EDIT_MODEL || DEFAULT_FAL_MODELS.editModel,
            textModel: process.env.FAL_T2I_MODEL || DEFAULT_FAL_MODELS.textModel,
          })
        : mock.images,
    storage: mode.storage === "real" && env.supabase ? createSupabaseStorage(getSupabase(env.supabase.url, env.supabase.secretKey)) : mock.storage,
  };
  console.info("[services]", mode);
  return services;
}

export type { Services } from "./types";
export { ProviderError } from "./types";
