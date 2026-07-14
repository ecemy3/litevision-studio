import { FaceDetector, type FaceDetectorResult } from "@mediapipe/tasks-vision";
import { getVisionTaskResolver } from "../../inference/MediaPipeVision";
import type { Detection, InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class FaceDetectionModule implements VisionModule {
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  private readonly modelPaths: string[];
  private activeModelPath: string | null = null;
  private faceDetector: FaceDetector | null = null;

  constructor(
    modelPaths: string[],
    _width: number,
    _height: number,
    _wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "face-model"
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
        this.faceDetector?.close();
        this.faceDetector = await FaceDetector.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: path },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.5,
          minSuppressionThreshold: 0.3,
        });
        this.activeModelPath = path;
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${path}: ${message}`);
      }
    }

    throw new Error(`Face model could not be loaded. ${errors.join(" | ")}`);
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    if (!this.faceDetector) {
      throw new Error("Face model is not loaded.");
    }

    const start = performance.now();
    const bitmap = await createImageBitmap(input.imageData);

    let result: FaceDetectorResult;
    try {
      result = this.faceDetector.detect(bitmap);
    } finally {
      bitmap.close();
    }

    const detections: Detection[] = (result.detections ?? []).flatMap((detection, index) => {
      const box = detection.boundingBox;
      if (!box) {
        return [];
      }

      const padX = box.width * 0.08;
      const padY = box.height * 0.12;
      const x1 = Math.max(0, box.originX - padX);
      const y1 = Math.max(0, box.originY - padY);
      const x2 = Math.min(input.width, box.originX + box.width + padX);
      const y2 = Math.min(input.height, box.originY + box.height + padY);
      const score = detection.categories?.[0]?.score ?? 0.8;
      return [{
        classId: index,
        label: "face",
        confidence: score,
        x1,
        y1,
        x2,
        y2,
      }];
    });

    return {
      detections,
      inferenceMs: performance.now() - start,
      outputShape: [detections.length, 6],
      outputPreview: [detections.length],
      backend: this.backend,
      modelVariant: this.modelVariant,
      lines: [
        "Face Detection",
        `Faces: ${detections.length}`,
        `Model: ${this.activeModelPath ?? "n/a"}`,
      ],
    };
  }

  dispose(): void {
    this.faceDetector?.close();
    this.faceDetector = null;
  }
}
