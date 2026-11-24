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
import { createSupabaseStorage } from "./storage";
import type { Services } from "./types";

let services: Services | null = null;

/** Real vendors when keys exist, otherwise deterministic mocks. */
export function getServices(): Services {
  if (services) return services;
  const env = getEnv();
  if (env.mockServices) {
    services = createMockServices();
    return services;
  }

  fal.config({ credentials: env.falKey });
  const mock = createMockServices();
  services = {
    research: createFirecrawlResearch(new Firecrawl({ apiKey: env.firecrawlKey }) as unknown as FirecrawlLike),
    competitor: createExaCompetitors(new Exa(env.exaKey) as unknown as ExaLike),
    images: createFalImages(fal as unknown as FalLike, {
      editModel: process.env.FAL_EDIT_MODEL || DEFAULT_FAL_MODELS.editModel,
      textModel: process.env.FAL_T2I_MODEL || DEFAULT_FAL_MODELS.textModel,
    }),
    storage: env.supabase ? createSupabaseStorage(getSupabase(env.supabase.url, env.supabase.secretKey)) : mock.storage,
  };
  return services;
}

export type { Services } from "./types";
export { ProviderError } from "./types";
