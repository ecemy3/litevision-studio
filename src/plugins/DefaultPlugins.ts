import { ObjectDetectionModule } from "../modules/object/ObjectDetectionModule";
import { HandDetectionModule } from "../modules/hand/HandDetectionModule";
import { FaceDetectionModule } from "../modules/face/FaceDetectionModule";
import { FaceMeshModule } from "../modules/mesh/FaceMeshModule";
import { PoseDetectionModule } from "../modules/pose/PoseDetectionModule";
import { BarcodeScannerModule } from "../modules/barcode/BarcodeScannerModule";
import { OcrModule } from "../modules/ocr/OcrModule";
import { ImageClassificationModule } from "../modules/classify/ImageClassificationModule";
import {
  resolveClassNames,
  resolveModelPaths,
  resolveModelSpec,
  resolveModelVariant,
} from "../models/ModelCatalog";
import type { PluginConfig, PluginContext, VisionPlugin } from "./VisionPlugin";

export function createDefaultPlugins(context: PluginContext): VisionPlugin[] {
  const objectPlugin: VisionPlugin = {
    id: "object",
    label: "📦 Object Detection",
    createModule(config?: PluginConfig) {
      const variant = resolveModelVariant("object", config?.modelVariant);
      const backend = config?.backend ?? "auto";
      const spec = resolveModelSpec("object", variant);
      return new ObjectDetectionModule(
        resolveModelPaths("object", variant)[0],
        context.width,
        context.height,
        "/wasm/",
        backend,
        spec.variant
      );
    },
  };

  return [
    objectPlugin,
    {
      id: "hand",
      label: "🖐️ Hand Detection",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("hand", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("hand", variant);
        return new HandDetectionModule(
          resolveModelPaths("hand", variant),
          context.width,
          context.height,
          "/wasm/",
          backend,
          `hand-${spec.variant}`
        );
      },
    },
    {
      id: "face",
      label: "😊 Face Detection",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("face", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("face", variant);
        return new FaceDetectionModule(
          resolveModelPaths("face", variant),
          context.width,
          context.height,
          "/wasm/",
          backend,
          `face-${spec.variant}`
        );
      },
    },
    {
      id: "mesh",
      label: "😃 Face Mesh",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("mesh", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("mesh", variant);
        return new FaceMeshModule(
          resolveModelPaths("mesh", variant),
          context.width,
          context.height,
          "/wasm/",
          backend,
          `face-mesh-${spec.variant}`
        );
      },
    },
    {
      id: "pose",
      label: "🦴 Pose Detection",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("pose", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("pose", variant);
        return new PoseDetectionModule(
          resolveModelPaths("pose", variant),
          context.width,
          context.height,
          "/wasm/",
          backend,
          `pose-${spec.variant}`
        );
      },
    },
    {
      id: "ocr",
      label: "📄 OCR",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("ocr", config?.modelVariant);
        return new OcrModule(variant);
      },
    },
    {
      id: "barcode",
      label: "📷 Barcode Scanner",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("barcode", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("barcode", variant);
        return new BarcodeScannerModule(
          resolveModelPaths("barcode", variant),
          context.width,
          context.height,
          "/wasm/",
          backend,
          `barcode-${spec.variant}`
        );
      },
    },
    {
      id: "classify",
      label: "🎨 Image Classification",
      createModule(config?: PluginConfig) {
        const variant = resolveModelVariant("classify", config?.modelVariant);
        const backend = config?.backend ?? "auto";
        const spec = resolveModelSpec("classify", variant);
        return new ImageClassificationModule(
          resolveModelPaths("classify", variant),
          "/wasm/",
          backend,
          `classify-${spec.variant}`,
          resolveClassNames("classify", variant)
        );
      },
    },
  ];
}
