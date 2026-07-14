import type { Detection } from "../types/Detection";

export class DetectionRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly palette = [
    "#00d084",
    "#ff6f3c",
    "#2d9cdb",
    "#f2c94c",
    "#eb5757",
    "#9b51e0",
    "#27ae60",
    "#56ccf2",
  ];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = this.canvas.getContext("2d");
    if (!context) {
      throw new Error("2D context could not be created for detection renderer.");
    }
    this.ctx = context;
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private colorForLabel(label: string): string {
    let hash = 0;
    for (let i = 0; i < label.length; i += 1) {
      hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
    }
    return this.palette[hash % this.palette.length];
  }

  drawDetections(detections: Detection[]): void {
    this.clear();

    this.ctx.lineWidth = 2.4;
    this.ctx.font = "600 14px 'Space Grotesk', sans-serif";
    this.ctx.textBaseline = "top";

    for (const detection of detections) {
      const width = detection.x2 - detection.x1;
      const height = detection.y2 - detection.y1;
      const confidenceText = `${(detection.confidence * 100).toFixed(1)}%`;
      const label = `${detection.label} ${confidenceText}`;
      const color = this.colorForLabel(detection.label || "detected");

      this.ctx.strokeStyle = color;
      this.ctx.fillStyle = `${color}22`;
      this.ctx.fillRect(detection.x1, detection.y1, width, height);
      this.ctx.strokeRect(detection.x1, detection.y1, width, height);

      const textMetrics = this.ctx.measureText(label);
      const labelWidth = textMetrics.width + 10;
      const labelHeight = 22;

      this.ctx.fillStyle = color;
      this.ctx.fillRect(detection.x1, Math.max(0, detection.y1 - labelHeight), labelWidth, labelHeight);

      this.ctx.fillStyle = "#0e1712";
      this.ctx.fillText(label, detection.x1 + 5, Math.max(2, detection.y1 - labelHeight + 4));
    }
  }
}
