import type { Embedder } from "./types";

export const MODEL_ID = "Xenova/all-MiniLM-L6-v2";

/**
 * Sentence embeddings with all-MiniLM-L6-v2 through Transformers.js. Runs locally: WebAssembly in the browser,
 * ONNX Runtime in Node. fp16 weights (~45 MB) give the same results as fp32 on our eval; fp32 is the fallback.
 */
export async function createEmbedder(onLoad?: (p: { file?: string; progress?: number; status: string }) => void, dtype: "fp16" | "fp32" = "fp16"): Promise<Embedder> {
  const { pipeline } = await import("@huggingface/transformers");
  let extractor: any;
  try { extractor = await pipeline("feature-extraction", MODEL_ID, { dtype, progress_callback: onLoad as any }); }
  catch (e) { if (dtype === "fp32") throw e; extractor = await pipeline("feature-extraction", MODEL_ID, { dtype: "fp32", progress_callback: onLoad as any }); }
  return {
    // Sequential batches: running the same session concurrently gives corrupted vectors.
    async embed(texts, onProgress) {
      const out: Float32Array[] = [];
      for (let i = 0; i < texts.length; i += 16) {
        const batch = texts.slice(i, i + 16);
        const t = await extractor(batch, { pooling: "mean", normalize: true });
        const dim = t.dims[1];
        for (let k = 0; k < batch.length; k++) out.push(Float32Array.from(t.data.slice(k * dim, (k + 1) * dim)));
        onProgress?.(Math.min(i + 16, texts.length), texts.length);
      }
      return out;
    },
  };
}
