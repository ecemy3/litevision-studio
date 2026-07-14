import { FaceLandmarker, type FaceLandmarkerResult } from "@mediapipe/tasks-vision";
import { getVisionTaskResolver } from "../../inference/MediaPipeVision";
import type { Detection, InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class FaceMeshModule implements VisionModule {
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  private readonly modelPaths: string[];
  private activeModelPath: string | null = null;
  private faceLandmarker: FaceLandmarker | null = null;

  constructor(
    modelPaths: string[],
    _width: number,
    _height: number,
    _wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "mesh-model"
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
        this.faceLandmarker?.close();
        this.faceLandmarker = await FaceLandmarker.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: path },
          runningMode: "IMAGE",
          numFaces: 3,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: false,
        });
        this.activeModelPath = path;
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${path}: ${message}`);
      }
    }

    throw new Error(`Face mesh model could not be loaded. ${errors.join(" | ")}`);
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    if (!this.faceLandmarker) {
      throw new Error("Face mesh model is not loaded.");
    }

    const start = performance.now();
    const bitmap = await createImageBitmap(input.imageData);

    let result: FaceLandmarkerResult;
    try {
      result = this.faceLandmarker.detect(bitmap);
    } finally {
      bitmap.close();
    }

    const detections: Detection[] = (result.faceLandmarks ?? []).map((landmarks, index) => {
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

      return {
        classId: index,
        label: "face-mesh",
        confidence: 0.9,
        x1: minX * input.width,
        y1: minY * input.height,
        x2: maxX * input.width,
        y2: maxY * input.height,
      };
    });

    return {
      detections,
      inferenceMs: performance.now() - start,
      outputShape: [detections.length, 468, 3],
      outputPreview: [detections.length],
      backend: this.backend,
      modelVariant: this.modelVariant,
      lines: [
        "Face Mesh",
        `Faces: ${detections.length}`,
        `Model: ${this.activeModelPath ?? "n/a"}`,
      ],
    };
  }

  dispose(): void {
    this.faceLandmarker?.close();
    this.faceLandmarker = null;
  }
}
