import { ImageClassifier, type ImageClassifierResult } from "@mediapipe/tasks-vision";
import { getVisionTaskResolver } from "../../inference/MediaPipeVision";
import type { InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class ImageClassificationModule implements VisionModule {
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  private readonly modelPaths: string[];
  private activeModelPath: string | null = null;
  private imageClassifier: ImageClassifier | null = null;

  constructor(
    modelPaths: string[],
    _wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "classify-model",
    _classNames?: readonly string[]
  ) {
    this.backend = backend;
    this.modelVariant = modelVariant;
    this.modelPaths = modelPaths;
  }

  async load(): Promise<void> {
    const resolver = await getVisionTaskResolver();
    const errors: string[] = [];

    for (const path of this.modelPaths) {
      try {
        this.imageClassifier?.close();
        this.imageClassifier = await ImageClassifier.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: path },
          runningMode: "IMAGE",
          maxResults: 3,
        });
        this.activeModelPath = path;
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${path}: ${message}`);
      }
    }

    throw new Error(`Classification model could not be loaded. ${errors.join(" | ")}`);
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    if (!this.imageClassifier) {
      throw new Error("Classification model is not loaded.");
    }

    const start = performance.now();
    const bitmap = await createImageBitmap(input.imageData);

    let result: ImageClassifierResult;
    try {
      result = this.imageClassifier.classify(bitmap);
    } finally {
      bitmap.close();
    }

    const topCategory = result.classifications?.[0]?.categories?.[0];

    return {
      detections: [],
      inferenceMs: performance.now() - start,
      outputShape: [result.classifications?.length ?? 0],
      outputPreview: [topCategory?.score ?? 0],
      backend: this.backend,
      modelVariant: this.modelVariant,
      lines: [
        "Image Classification",
        `Class: ${topCategory?.categoryName ?? "n/a"}`,
        `Score: ${topCategory ? topCategory.score.toFixed(3) : "n/a"}`,
        `Model: ${this.activeModelPath ?? "n/a"}`,
      ],
    };
  }

  dispose(): void {
    this.imageClassifier?.close();
    this.imageClassifier = null;
  }
}
