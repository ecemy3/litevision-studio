import type { InferenceResult } from "../../types/Detection";
import type { Detection } from "../../types/Detection";
import type { InferenceInput } from "../../types/InferenceInput";
import type { VisionModule } from "../VisionModule";

export class OcrModule implements VisionModule {
  private readonly language: string;

  constructor(language = "eng") {
    this.language = language;
  }

  async load(): Promise<void> {
    // No warmup needed.
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    const start = performance.now();
    const Tesseract = await import("tesseract.js");

    const canvas = document.createElement("canvas");
    canvas.width = input.width;
    canvas.height = input.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("OCR canvas context could not be created.");
    }

    ctx.putImageData(input.imageData, 0, 0);

    const result = await Tesseract.recognize(canvas, this.language);
    const detections: Detection[] = [];

    const plainText = (result.data.text || "").trim();
    const textLines = plainText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 3);

    return {
      detections,
      inferenceMs: performance.now() - start,
      outputShape: [textLines.length],
      outputPreview: [textLines.length],
      backend: "wasm",
      modelVariant: `tesseract-${this.language}`,
      lines: [
        "OCR",
        `Language: ${this.language}`,
        `Lines: ${textLines.length}`,
        `Text: ${plainText.length > 0 ? plainText.slice(0, 120) : "n/a"}`,
      ],
    };
  }

  dispose(): void {
    // Nothing to release.
  }
}
