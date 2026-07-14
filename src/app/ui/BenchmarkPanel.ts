export interface BenchmarkData {
  backend: string;
  modelVariant: string;
  fps: number;
  avgInferenceMs: number;
  targetFrameMs: number;
  heapMb?: number;
  fpsHistory: number[];
  latencyHistory: number[];
}

const MAX_HISTORY = 90;

export class BenchmarkPanel {
  readonly el: HTMLElement;

  private readonly benchmarkMeta: HTMLParagraphElement;
  private readonly fpsValueEl: HTMLElement;
  private readonly inferenceAvgEl: HTMLElement;
  private readonly frameBudgetEl: HTMLElement;
  private readonly heapValueEl: HTMLElement;
  private readonly fpsChart: HTMLCanvasElement;
  private readonly latencyChart: HTMLCanvasElement;

  constructor() {
    this.el = document.createElement("section");
    this.el.className = "benchmark-panel";
    this.el.id = "benchmark-panel";

    const title = document.createElement("h2");
    title.className = "benchmark-title";
    title.textContent = "Performance";
    this.el.appendChild(title);

    this.benchmarkMeta = document.createElement("p");
    this.benchmarkMeta.className = "benchmark-meta";
    this.benchmarkMeta.textContent = "Backend: auto | Model: —";
    this.el.appendChild(this.benchmarkMeta);

    const metricsGrid = document.createElement("div");
    metricsGrid.className = "benchmark-metrics";
    this.el.appendChild(metricsGrid);

    this.fpsValueEl = this.addMetricCard(metricsGrid, "FPS", "0.0");
    this.inferenceAvgEl = this.addMetricCard(metricsGrid, "Inference Avg", "0.0 ms");
    this.frameBudgetEl = this.addMetricCard(metricsGrid, "Frame Budget", "50.0 ms");
    this.heapValueEl = this.addMetricCard(metricsGrid, "Heap", "n/a");

    this.fpsChart = this.addChart("fps-chart");
    this.latencyChart = this.addChart("latency-chart");
  }

  private addMetricCard(parent: HTMLElement, label: string, initValue: string): HTMLElement {
    const card = document.createElement("div");
    card.className = "metric-card";

    const labelEl = document.createElement("span");
    labelEl.className = "metric-label";
    labelEl.textContent = label;

    const valueEl = document.createElement("strong");
    valueEl.className = "metric-value";
    valueEl.textContent = initValue;

    card.appendChild(labelEl);
    card.appendChild(valueEl);
    parent.appendChild(card);
    return valueEl;
  }

  private addChart(id: string): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.className = "benchmark-chart";
    canvas.id = id;
    canvas.width = 320;
    canvas.height = 90;
    this.el.appendChild(canvas);
    return canvas;
  }

  update(data: BenchmarkData): void {
    this.fpsValueEl.textContent = data.fps.toFixed(1);
    this.inferenceAvgEl.textContent = `${data.avgInferenceMs.toFixed(1)} ms`;
    this.frameBudgetEl.textContent = `${data.targetFrameMs.toFixed(1)} ms`;
    this.benchmarkMeta.textContent = `Backend: ${data.backend} | Model: ${data.modelVariant}`;

    if (data.heapMb !== undefined) {
      this.heapValueEl.textContent = `${data.heapMb.toFixed(1)} MB`;
    }

    this.drawSeries(this.fpsChart, data.fpsHistory, "#0f9d58", 80);
    this.drawSeries(
      this.latencyChart,
      data.latencyHistory,
      "#db4d1b",
      Math.max(80, data.targetFrameMs * 2),
      { data: data.latencyHistory.map(() => data.targetFrameMs), color: "#1f2b3a" }
    );
  }

  private drawSeries(
    canvas: HTMLCanvasElement,
    primary: number[],
    color: string,
    maxValue: number,
    secondary?: { data: number[]; color: string }
  ): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = canvas;
    const padX = 8;
    const padY = 8;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.fillRect(0, 0, width, height);

    const drawLine = (series: number[], lineColor: string): void => {
      if (series.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      for (let i = 0; i < series.length; i++) {
        const x = padX + (i / (MAX_HISTORY - 1)) * (width - padX * 2);
        const y = height - padY - (Math.min(series[i], maxValue) / maxValue) * (height - padY * 2);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawLine(primary, color);
    if (secondary) drawLine(secondary.data, secondary.color);
  }
}
