export interface Runtime {
  setModelPath(path: string): void;
  setAccelerator(accelerator: "auto" | "webgpu" | "wasm"): void;
  loadModel(path?: string): Promise<void>;
  run(input: Float32Array): Promise<Float32Array>;
  getOutputShape(): number[] | null;
  dispose(): void;
}
