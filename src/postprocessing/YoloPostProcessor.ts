import type { Detection } from "../types/Detection";

const COCO80_CLASSES = [
  "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light",
  "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow",
  "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
  "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket", "bottle",
  "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple", "sandwich", "orange",
  "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch", "potted plant", "bed",
  "dining table", "toilet", "tv", "laptop", "mouse", "remote", "keyboard", "cell phone", "microwave", "oven",
  "toaster", "sink", "refrigerator", "book", "clock", "vase", "scissors", "teddy bear", "hair drier", "toothbrush",
] as const;

export class YoloPostProcessor {
  private readonly inputWidth: number;
  private readonly inputHeight: number;
  private readonly confidenceThreshold: number;
  private readonly iouThreshold: number;
  private readonly classNames: readonly string[];

  constructor(
    inputWidth: number,
    inputHeight: number,
    confidenceThreshold = 0.25,
    iouThreshold = 0.45,
    classNames: readonly string[] = COCO80_CLASSES
  ) {
    this.inputWidth = inputWidth;
    this.inputHeight = inputHeight;
    this.confidenceThreshold = confidenceThreshold;
    this.iouThreshold = iouThreshold;
    this.classNames = classNames;
  }

  process(output: Float32Array, outputShape: number[]): Detection[] {
    if (outputShape.length !== 3) {
      throw new Error(`Unexpected YOLO output shape rank: ${outputShape.length}`);
    }

    const [batch, d1, d2] = outputShape;
    if (batch !== 1) {
      throw new Error(`Expected batch size 1, got ${batch}`);
    }

    const features = Math.min(d1, d2);
    const candidates = Math.max(d1, d2);
    const channelMajor = d1 <= d2;

    if (features < 5) {
      throw new Error(`Unexpected feature count: ${features}`);
    }

    const decoded: Detection[] = [];

    // Detect coordinate space: YOLO11 TFLite exports normalised (0-1) coords.
    // Sample the cx value of the very first anchor; if it is well below 1 the
    // model is using normalised coordinates and we must scale to pixels.
    const firstCx = output[0];
    const coordScale  = firstCx < 2.0 ? this.inputWidth  : 1.0;
    const coordScaleH = firstCx < 2.0 ? this.inputHeight : 1.0;

    // Debug: track global maximum score across all anchors
    let debugMaxScore = 0;
    let debugMaxClassId = -1;

    for (let i = 0; i < candidates; i += 1) {
      const cx = (channelMajor ? output[i] : output[i * features]) * coordScale;
      const cy = (channelMajor ? output[candidates + i] : output[i * features + 1]) * coordScaleH;
      const w  = (channelMajor ? output[candidates * 2 + i] : output[i * features + 2]) * coordScale;
      const h  = (channelMajor ? output[candidates * 3 + i] : output[i * features + 3]) * coordScaleH;

      let bestClassId = -1;
      let bestScore = 0;

      for (let classOffset = 4; classOffset < features; classOffset += 1) {
        const score = channelMajor
          ? output[candidates * classOffset + i]
          : output[i * features + classOffset];

        if (score > bestScore) {
          bestScore = score;
          bestClassId = classOffset - 4;
        }

        // Global max tracking (for diagnostics)
        if (score > debugMaxScore) {
          debugMaxScore = score;
          debugMaxClassId = classOffset - 4;
        }
      }

      if (bestScore < this.confidenceThreshold || bestClassId < 0) {
        continue;
      }

      const x1 = this.clamp(cx - w / 2, 0, this.inputWidth);
      const y1 = this.clamp(cy - h / 2, 0, this.inputHeight);
      const x2 = this.clamp(cx + w / 2, 0, this.inputWidth);
      const y2 = this.clamp(cy + h / 2, 0, this.inputHeight);

      if (x2 - x1 < 1 || y2 - y1 < 1) {
        continue; // skip degenerate boxes
      }

      decoded.push({
        classId: bestClassId,
        label: this.classNames[bestClassId] ?? `class-${bestClassId}`,
        confidence: bestScore,
        x1,
        y1,
        x2,
        y2,
      });
    }

    // Always log max score so we can diagnose threshold issues
    console.log(
      `[YOLO] maxScore=${debugMaxScore.toFixed(4)} ` +
      `class="${this.classNames[debugMaxClassId] ?? debugMaxClassId}" ` +
      `threshold=${this.confidenceThreshold} ` +
      `coordScale=${coordScale} ` +
      `detections=${decoded.length}`
    );

    return this.applyNms(decoded, this.iouThreshold);
  }

  private applyNms(detections: Detection[], iouThreshold: number): Detection[] {
    const sorted = [...detections].sort((a, b) => b.confidence - a.confidence);
    const selected: Detection[] = [];

    while (sorted.length > 0) {
      const current = sorted.shift();
      if (!current) {
        break;
      }

      selected.push(current);

      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        const candidate = sorted[i];
        if (candidate.classId !== current.classId) {
          continue;
        }

        if (this.iou(current, candidate) > iouThreshold) {
          sorted.splice(i, 1);
        }
      }
    }

    return selected;
  }

  private iou(a: Detection, b: Detection): number {
    const interX1 = Math.max(a.x1, b.x1);
    const interY1 = Math.max(a.y1, b.y1);
    const interX2 = Math.min(a.x2, b.x2);
    const interY2 = Math.min(a.y2, b.y2);

    const interW = Math.max(0, interX2 - interX1);
    const interH = Math.max(0, interY2 - interY1);
    const interArea = interW * interH;

    const areaA = Math.max(0, a.x2 - a.x1) * Math.max(0, a.y2 - a.y1);
    const areaB = Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
    const unionArea = areaA + areaB - interArea;

    if (unionArea <= 0) {
      return 0;
    }

    return interArea / unionArea;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
