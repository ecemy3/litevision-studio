import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  NotFoundException,
  RGBLuminanceSource,
} from "@zxing/library";
import type { Detection, InferenceResult } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class BarcodeScannerModule implements VisionModule {
  private readonly backend: "auto" | "webgpu" | "wasm";
  private readonly modelVariant: string;
  private readonly reader: MultiFormatReader;

  constructor(
    _modelPaths: string[],
    _width: number,
    _height: number,
    _wasmPath = "/wasm/",
    backend: "auto" | "webgpu" | "wasm" = "auto",
    modelVariant = "barcode-zxing-v1"
  ) {
    this.backend = backend;
    this.modelVariant = modelVariant;
    this.reader = new MultiFormatReader();
  }

  async load(): Promise<void> {
    // Prime reader with explicit hints to avoid decode path issues when no defaults are present.
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.QR_CODE,
      BarcodeFormat.AZTEC,
      BarcodeFormat.CODABAR,
      BarcodeFormat.CODE_39,
      BarcodeFormat.CODE_93,
      BarcodeFormat.CODE_128,
      BarcodeFormat.DATA_MATRIX,
      BarcodeFormat.EAN_8,
      BarcodeFormat.EAN_13,
      BarcodeFormat.ITF,
      BarcodeFormat.MAXICODE,
      BarcodeFormat.PDF_417,
      BarcodeFormat.RSS_14,
      BarcodeFormat.RSS_EXPANDED,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.UPC_EAN_EXTENSION,
    ]);
    this.reader.setHints(hints);
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    const start = performance.now();

    const source = new RGBLuminanceSource(input.imageData.data, input.width, input.height);
    const bitmap = new BinaryBitmap(new HybridBinarizer(source));

    const detections: Detection[] = [];
    let decodedText = "n/a";
    let format = "n/a";

    try {
      const result = this.reader.decode(bitmap);
      decodedText = result.getText();
      format = result.getBarcodeFormat().toString();

      const points = result.getResultPoints() ?? [];
      const xs = points.map((p) => p.getX());
      const ys = points.map((p) => p.getY());

      const x1 = xs.length > 0 ? Math.max(0, Math.min(...xs)) : 0;
      const y1 = ys.length > 0 ? Math.max(0, Math.min(...ys)) : 0;
      const x2 = xs.length > 0 ? Math.min(input.width, Math.max(...xs)) : input.width;
      const y2 = ys.length > 0 ? Math.min(input.height, Math.max(...ys)) : input.height;

      detections.push({
        classId: 0,
        label: format.toLowerCase(),
        confidence: 1,
        x1,
        y1,
        x2,
        y2,
      });
    } catch (error) {
      if (!(error instanceof NotFoundException)) {
        throw error;
      }
    }

    return {
      detections,
      inferenceMs: performance.now() - start,
      outputShape: [detections.length],
      outputPreview: [detections.length],
      backend: this.backend,
      modelVariant: this.modelVariant,
      lines: [
        "Barcode Scanner",
        `Detected: ${detections.length}`,
        `Format: ${format}`,
        `Value: ${decodedText}`,
      ],
    };
  }

  dispose(): void {
    this.reader.reset();
  }
}
