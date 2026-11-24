/**
 * fal adapter. With a product photo we use an image-edit model (keeps the real product, renders headline text);
 * without one we fall back to text-to-image. Returned URLs are temporary — callers copy them to Storage.
 */
import { ProviderError, withTimeout, type ImageProvider } from "./types";

export type FalLike = {
  subscribe(endpoint: string, options: { input: Record<string, unknown> }): Promise<{ data: { images?: Array<{ url: string }> } }>;
};

export const DEFAULT_FAL_MODELS = { editModel: "fal-ai/nano-banana-2/edit", textModel: "fal-ai/nano-banana-2" };
const TIMEOUT_MS = 90_000;

export function createFalImages(client: FalLike, models = DEFAULT_FAL_MODELS): ImageProvider {
  return {
    async generate({ prompt, referenceImageUrl, aspectRatio }) {
      const endpoint = referenceImageUrl ? models.editModel : models.textModel;
      const input: Record<string, unknown> = { prompt, aspect_ratio: aspectRatio, num_images: 1, output_format: "png" };
      if (referenceImageUrl) input.image_urls = [referenceImageUrl];

      let result;
      try {
        result = await withTimeout(client.subscribe(endpoint, { input }), TIMEOUT_MS, "image generation");
      } catch (err) {
        if (err instanceof ProviderError) throw err;
        throw new ProviderError("upstream", err instanceof Error ? err.message : String(err));
      }
      const url = result.data.images?.[0]?.url;
      if (!url) throw new ProviderError("upstream", "image model returned no image");
      return { url };
    },
  };
}
