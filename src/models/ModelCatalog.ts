import type { PluginId } from "../plugins/VisionPlugin";

export interface ModelPackageSpec {
  pluginId: PluginId;
  variant: string;
  label: string;
  primaryPath: string;
  fallbackPaths: string[];
  inputSize: { width: number; height: number };
  task: "detection" | "classification" | "ocr";
  runtime: "litert" | "mediapipe" | "tesseract" | "zxing";
  classNames?: readonly string[];
}

export interface ModelOption {
  value: string;
  label: string;
  runtime: ModelPackageSpec["runtime"];
  task: ModelPackageSpec["task"];
}

const BASE_FALLBACK = "/models/yolo11n.tflite";

const MODEL_SPECS: Record<string, ModelPackageSpec> = {
  "object:yolo11n": {
    pluginId: "object",
    variant: "yolo11n",
    label: "YOLO11n (Fast)",
    primaryPath: "/models/yolo11n.tflite",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "litert",
  },
  "object:yolo11s": {
    pluginId: "object",
    variant: "yolo11s",
    label: "YOLO11s (Accurate)",
    primaryPath: "/models/yolo11s.tflite",
    fallbackPaths: [BASE_FALLBACK],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "litert",
  },
  "hand:v1": {
    pluginId: "hand",
    variant: "v1",
    label: "Hand Landmarker v1",
    primaryPath: "/models/hand_landmarker.task",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "mediapipe",
    classNames: ["hand"],
  },
  "face:v1": {
    pluginId: "face",
    variant: "v1",
    label: "Face Detector v1",
    primaryPath: "/models/blaze_face_short_range.tflite",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "mediapipe",
    classNames: ["face"],
  },
  "mesh:v1": {
    pluginId: "mesh",
    variant: "v1",
    label: "Face Landmarker v1",
    primaryPath: "/models/face_landmarker.task",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "mediapipe",
    classNames: ["face-mesh"],
  },
  "pose:v1": {
    pluginId: "pose",
    variant: "v1",
    label: "Pose Landmarker v1",
    primaryPath: "/models/pose_landmarker.task",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "mediapipe",
    classNames: ["person-pose"],
  },
  "barcode:v1": {
    pluginId: "barcode",
    variant: "v1",
    label: "ZXing Hybrid Reader",
    primaryPath: "zxing://builtin",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "detection",
    runtime: "zxing",
    classNames: ["barcode", "qr"],
  },
  "classify:v1": {
    pluginId: "classify",
    variant: "v1",
    label: "Image Classifier v1",
    primaryPath: "/models/classify.tflite",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "classification",
    runtime: "mediapipe",
    // classNames intentionally omitted: MediaPipe ImageClassifier reads labels from the model file
  },
  "ocr:eng": {
    pluginId: "ocr",
    variant: "eng",
    label: "Tesseract English",
    primaryPath: "tesseract://eng",
    fallbackPaths: [],
    inputSize: { width: 640, height: 640 },
    task: "ocr",
    runtime: "tesseract",
  },
  "ocr:tur+eng": {
    pluginId: "ocr",
    variant: "tur+eng",
    label: "Tesseract Turkish + English",
    primaryPath: "tesseract://tur+eng",
    fallbackPaths: ["tesseract://eng"],
    inputSize: { width: 640, height: 640 },
    task: "ocr",
    runtime: "tesseract",
  },
};

const DEFAULT_VARIANT: Record<PluginId, string> = {
  object: "yolo11n",
  hand: "v1",
  face: "v1",
  mesh: "v1",
  pose: "v1",
  ocr: "eng",
  barcode: "v1",
  classify: "v1",
};

function key(pluginId: PluginId, variant: string): string {
  return `${pluginId}:${variant}`;
}

export function resolveModelSpec(pluginId: PluginId, requestedVariant?: string): ModelPackageSpec {
  const variant = requestedVariant ?? DEFAULT_VARIANT[pluginId];
  const exact = MODEL_SPECS[key(pluginId, variant)];

  if (exact) {
    return exact;
  }

  const fallbackVariant = DEFAULT_VARIANT[pluginId];
  const fallback = MODEL_SPECS[key(pluginId, fallbackVariant)];

  if (!fallback) {
    throw new Error(`No model spec registered for plugin ${pluginId}.`);
  }

  return fallback;
}

export function resolveModelPaths(pluginId: PluginId, requestedVariant?: string): string[] {
  const spec = resolveModelSpec(pluginId, requestedVariant);
  return [spec.primaryPath, ...spec.fallbackPaths];
}

export function resolveModelVariant(pluginId: PluginId, requestedVariant?: string): string {
  return resolveModelSpec(pluginId, requestedVariant).variant;
}

export function resolveClassNames(pluginId: PluginId, requestedVariant?: string): readonly string[] | undefined {
  return resolveModelSpec(pluginId, requestedVariant).classNames;
}

export function listPrimaryModelFiles(): string[] {
  const dedup = new Set<string>();

  for (const spec of Object.values(MODEL_SPECS)) {
    if (!spec.primaryPath.startsWith("/models/")) {
      continue;
    }
    dedup.add(spec.primaryPath);
  }

  return Array.from(dedup.values()).sort();
}

export function listModelOptions(pluginId: PluginId): ModelOption[] {
  return Object.values(MODEL_SPECS)
    .filter((spec) => spec.pluginId === pluginId)
    .map((spec) => ({
      value: spec.variant,
      label: spec.label,
      runtime: spec.runtime,
      task: spec.task,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}
