import type { VisionModule } from "../modules/VisionModule";

export type PluginId =
  | "object"
  | "hand"
  | "face"
  | "mesh"
  | "pose"
  | "ocr"
  | "barcode"
  | "classify";

export interface PluginContext {
  width: number;
  height: number;
}

export interface PluginConfig {
  backend?: "auto" | "webgpu" | "wasm";
  modelVariant?: string;
}

export interface VisionPlugin {
  id: PluginId;
  label: string;
  createModule(config?: PluginConfig): VisionModule;
}
