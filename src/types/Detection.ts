export interface Detection {
  classId: number;
  label: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface InferenceResult {
  detections: Detection[];
  inferenceMs: number;
  outputShape: number[];
  outputPreview: number[];
  backend: "auto" | "webgpu" | "wasm";
  modelVariant: string;
  lines?: string[];
}
