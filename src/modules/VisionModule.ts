import type { InferenceResult } from "../types/Detection";
import type { InferenceInput } from "../types/InferenceInput";

export interface VisionModule {
  load(): Promise<void>;
  infer(input: InferenceInput): Promise<InferenceResult>;
  dispose(): void;
}
