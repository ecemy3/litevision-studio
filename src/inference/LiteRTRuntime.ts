import type { Runtime } from "./Runtime";
import { CompiledModel, Tensor, loadAndCompile, loadLiteRt } from "@litertjs/core";
import { ModelLoader } from "./ModelLoader";

export class LiteRTRuntime implements Runtime {
  private readonly modelLoader = new ModelLoader();
  private static loadPromise: Promise<void> | null = null;
  private model: CompiledModel | null = null;
  private readonly wasmPath: string;
  private modelPath: string | null = null;
  private outputShape: number[] | null = null;
  private inputShape: number[] | null = null;
  private accelerator: "auto" | "webgpu" | "wasm" = "auto";

  constructor(wasmPath = "/wasm/") {
    this.wasmPath = wasmPath;
  }

  setModelPath(path: string): void {
    this.modelPath = path;
  }

  setAccelerator(accelerator: "auto" | "webgpu" | "wasm"): void {
    this.accelerator = accelerator;
  }

  async loadModel(path?: string): Promise<void> {
    if (path) {
      this.modelPath = path;
    }

    if (!this.modelPath) {
      throw new Error("Model path is not set. Call setModelPath(path) first.");
    }

    await this.ensureLiteRtLoaded();

    const modelBuffer = await this.modelLoader.load(this.modelPath);

    if (this.model) {
      this.model.delete();
      this.model = null;
    }

    this.model = await loadAndCompile(new Uint8Array(modelBuffer), {
      accelerator:
        this.accelerator === "auto"
          ? ["webgpu", "wasm"]
          : this.accelerator,
    });

    console.log("✅ Model loaded successfully");

    const inputs = this.model.getInputDetails();
    for (const input of inputs) {
      console.log(
        `[LiteRT] Input Tensor: ${input.name} | Shape: ${Array.from(input.shape).join(" x ")} | Type: ${input.dtype}`
      );
    }
    this.inputShape = inputs[0] ? Array.from(inputs[0].shape) : null;

    const outputs = this.model.getOutputDetails();
    this.outputShape = outputs[0] ? Array.from(outputs[0].shape) : null;

    if (this.outputShape) {
      console.log(`[LiteRT] Output Tensor Shape: ${this.outputShape.join(" x ")}`);
    }
  }

  private async ensureLiteRtLoaded(): Promise<void> {
    if (!LiteRTRuntime.loadPromise) {
      LiteRTRuntime.loadPromise = loadLiteRt(this.wasmPath)
        .then(() => undefined)
        .catch((error) => {
          LiteRTRuntime.loadPromise = null;
          throw error;
        });
    }

    await LiteRTRuntime.loadPromise;
  }

  async run(input: Float32Array): Promise<Float32Array> {
    if (!this.model) {
      throw new Error("Model is not loaded. Call loadModel(path) first.");
    }

    const inputDetails = this.model.getInputDetails();
    if (inputDetails.length !== 1) {
      throw new Error(
        `Expected exactly 1 input tensor, got ${inputDetails.length}.`
      );
    }

    const shape = Array.from(inputDetails[0].shape);
    const expectedSize = shape.reduce((total, value) => total * value, 1);

    if (input.length !== expectedSize) {
      throw new Error(
        `Input size mismatch. Expected ${expectedSize}, got ${input.length}.`
      );
    }

    const inputTensor = new Tensor(input, shape);
    let outputs: Tensor[] = [];

    try {
      const result = await this.model.run(inputTensor);

      if (!Array.isArray(result)) {
        throw new Error("Expected positional output tensors from LiteRT model.");
      }

      outputs = result;

      if (outputs.length === 0) {
        throw new Error("Model returned no output tensors.");
      }

      const outputData = await outputs[0].data();

      if (!(outputData instanceof Float32Array)) {
        throw new Error(
          `Expected Float32Array output, got ${outputData.constructor.name}.`
        );
      }

      return outputData;
    } finally {
      inputTensor.delete();
      for (const outputTensor of outputs) {
        outputTensor.delete();
      }
    }
  }

  getOutputShape(): number[] | null {
    return this.outputShape;
  }

  getInputShape(): number[] | null {
    return this.inputShape;
  }

  dispose(): void {
    if (this.model) {
      this.model.delete();
      this.model = null;
    }
  }
}
