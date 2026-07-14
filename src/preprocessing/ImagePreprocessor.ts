/**
 * ImagePreprocessor — RGBA Uint8 ImageData → normalized Float32 tensor.
 *
 * TFLite models typically expect NHWC  [1, H, W, 3]  (layout = "hwc").
 * Some exports (e.g. YOLO11 from Ultralytics) may use NCHW [1, 3, H, W].
 * Pass the input tensor shape from the model to auto-detect the correct layout.
 */
export class ImagePreprocessor {
  private hwcBuffer: Float32Array;
  private readonly width: number;
  private readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.hwcBuffer = new Float32Array(width * height * 3);
  }

  /**
   * Preprocess image into a Float32 tensor.
   * @param image  Source RGBA ImageData (must be width×height)
   * @param inputShape  Full shape from model.getInputDetails() e.g. [1,640,640,3]
   *                    If omitted, defaults to NHWC.
   */
  preprocess(image: ImageData, inputShape?: number[]): Float32Array {
    const src = image.data;
    const W = this.width;
    const H = this.height;
    const n = W * H;

    // Fill HWC buffer (always needed)
    for (let i = 0, d = 0; i < src.length; i += 4) {
      this.hwcBuffer[d++] = src[i]     / 255; // R
      this.hwcBuffer[d++] = src[i + 1] / 255; // G
      this.hwcBuffer[d++] = src[i + 2] / 255; // B
    }

    // Detect layout from shape.
    // NHWC → shape[3] === 3  (e.g. [1, 640, 640, 3])
    // NCHW → shape[1] === 3  (e.g. [1, 3, 640, 640])
    const isNchw = inputShape
      ? inputShape.length === 4 && inputShape[1] === 3 && inputShape[3] !== 3
      : false;

    if (!isNchw) {
      return this.hwcBuffer; // NHWC – already done
    }

    // Convert HWC → CHW
    const chw = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      chw[i]         = this.hwcBuffer[i * 3];     // R plane
      chw[n + i]     = this.hwcBuffer[i * 3 + 1]; // G plane
      chw[n * 2 + i] = this.hwcBuffer[i * 3 + 2]; // B plane
    }
    return chw;
  }
}
