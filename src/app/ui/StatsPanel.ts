export class StatsPanel {
  readonly el: HTMLPreElement;

  constructor() {
    this.el = document.createElement("pre");
    this.el.className = "results-panel";
    this.el.id = "stats-panel";
    this.el.textContent = "Detected Objects\n──────────────\nLoading...";
  }

  setStatus(text: string): void {
    this.el.textContent = text;
  }

  updateDetections(payload: {
    detections: string[];
    inferenceMs: number;
    outputShape: number[];
    backend: string;
    model: string;
    fps: number;
    avgInferenceMs: number;
    outputPreview: number[];
  }): void {
    this.el.textContent = [
      "Detected Objects",
      "──────────────",
      ...(payload.detections.length > 0 ? payload.detections : ["No detection"]),
      "",
      "Performance",
      "──────────────",
      `FPS: ${payload.fps.toFixed(1)}`,
      `Inference: ${payload.inferenceMs.toFixed(1)} ms`,
      `Inference Avg: ${payload.avgInferenceMs.toFixed(1)} ms`,
      `Backend: ${payload.backend}`,
      `Model: ${payload.model}`,
      `Output Shape: ${payload.outputShape.join(" x ")}`,
      `Output Preview: [${payload.outputPreview
        .slice(0, 6)
        .map((v) => v.toFixed(3))
        .join(", ")}, ...]`,
    ].join("\n");
  }
}
