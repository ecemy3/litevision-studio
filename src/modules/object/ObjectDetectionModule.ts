import { LiteRTRuntime } from "../../inference/LiteRTRuntime";
import { YoloPostProcessor } from "../../postprocessing/YoloPostProcessor";
import type { InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";
import { ImagePreprocessor } from "../../preprocessing/ImagePreprocessor";

export class ObjectDetectionModule implements VisionModule {
  private readonly runtime: LiteRTRuntime;
  private readonly postProcessor: YoloPostProcessor;
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  // Module owns its own preprocessor so it can pass the correct input shape
  private readonly preprocessor: ImagePreprocessor;

  constructor(
    modelPath: string,
    width: number,
    height: number,
    wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "yolo11n"
  ) {
    this.runtime = new LiteRTRuntime(wasmPath);
    this.runtime.setModelPath(modelPath);
    this.runtime.setAccelerator(backend);
    this.postProcessor = new YoloPostProcessor(width, height);
    this.preprocessor = new ImagePreprocessor(width, height);
    this.backend = backend;
    this.modelVariant = modelVariant;
  }

  async load(): Promise<void> {
    await this.runtime.loadModel();
    const shape = this.runtime.getInputShape();
    console.log(`[ObjectDetection] Input shape: ${shape?.join(" x ") ?? "unknown"}`);

    // NCHW vs NHWC detection
    if (shape && shape.length === 4) {
      const isNchw = shape[1] === 3 && shape[3] !== 3;
      console.log(`[ObjectDetection] Layout: ${isNchw ? "NCHW" : "NHWC"}`);
    }
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    const start = performance.now();

    // Preprocess with correct layout for this model
    const inputShape = this.runtime.getInputShape() ?? undefined;
    const tensor = this.preprocessor.preprocess(input.imageData, inputShape);

    const output = await this.runtime.run(tensor);
    const inferenceMs = performance.now() - start;

    const outputShape = this.runtime.getOutputShape();
    if (!outputShape) {
      throw new Error("Output shape is unavailable. Model may not be loaded.");
    }

    const detections = this.postProcessor.process(output, outputShape);

    return {
      detections,
      inferenceMs,
      outputShape,
      outputPreview: Array.from(output.slice(0, 12)),
      backend: this.backend,
      modelVariant: this.modelVariant,
    };
  }

  dispose(): void {
    this.runtime.dispose();
  }
}
