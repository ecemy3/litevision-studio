import { HandLandmarker, type HandLandmarkerResult } from "@mediapipe/tasks-vision";
import { getVisionTaskResolver } from "../../inference/MediaPipeVision";
import type { Detection, InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class HandDetectionModule implements VisionModule {
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  private readonly modelPaths: string[];
  private activeModelPath: string | null = null;
  private handLandmarker: HandLandmarker | null = null;

  constructor(
    modelPaths: string[],
    _width: number,
    _height: number,
    _wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "hand-model"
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
        this.handLandmarker?.close();
        this.handLandmarker = await HandLandmarker.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: path },
          runningMode: "IMAGE",
          numHands: 2,
        });
        this.activeModelPath = path;
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${path}: ${message}`);
      }
    }

    throw new Error(`Hand model could not be loaded. ${errors.join(" | ")}`);
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    if (!this.handLandmarker) {
      throw new Error("Hand model is not loaded.");
    }

    const start = performance.now();
    const bitmap = await createImageBitmap(input.imageData);

    let result: HandLandmarkerResult;
    try {
      result = this.handLandmarker.detect(bitmap);
    } finally {
      bitmap.close();
    }

    const detections: Detection[] = (result.landmarks ?? []).map((landmarks, index) => {
      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;

      for (const point of landmarks) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }

      const handedness = result.handednesses?.[index]?.[0];
      const label = handedness?.categoryName
        ? `${handedness.categoryName.toLowerCase()} hand`
        : "hand";

      const padX = (maxX - minX) * 0.16;
      const padY = (maxY - minY) * 0.2;
      const x1 = Math.max(0, minX - padX) * input.width;
      const y1 = Math.max(0, minY - padY) * input.height;
      const x2 = Math.min(1, maxX + padX) * input.width;
      const y2 = Math.min(1, maxY + padY) * input.height;

      return {
        classId: index,
        label,
        confidence: handedness?.score ?? 0.8,
        x1,
        y1,
        x2,
        y2,
      };
    });

    const inferenceMs = performance.now() - start;

    return {
      detections,
      inferenceMs,
      outputShape: [detections.length, 21, 3],
      outputPreview: [detections.length],
      backend: this.backend,
      modelVariant: this.modelVariant,
      lines: [
        "Hand Detection",
        `Hands: ${detections.length}`,
        `Model: ${this.activeModelPath ?? "n/a"}`,
      ],
    };
  }

  dispose(): void {
    this.handLandmarker?.close();
    this.handLandmarker = null;
  }
}
