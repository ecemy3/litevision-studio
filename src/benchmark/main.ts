import "../style.css";
import { WebcamManager } from "../camera/WebcamManager";
import { FrameGrabber } from "../rendering/FrameGrabber";
import { ImagePreprocessor } from "../preprocessing/ImagePreprocessor";
import { ModelManager } from "../inference/ModelManager";
import { DetectionRenderer } from "../rendering/DetectionRenderer";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) {
  throw new Error("App root is missing.");
}

const page = document.createElement("div");
page.className = "workspace";
root.appendChild(page);

const sidebar = document.createElement("aside");
sidebar.className = "models-sidebar";
page.appendChild(sidebar);

const center = document.createElement("section");
center.className = "live-section";
page.appendChild(center);

const results = document.createElement("section");
results.className = "results-section";
page.appendChild(results);

const title = document.createElement("h1");
title.className = "workspace-title";
title.textContent = "LiteVision Benchmark";
center.appendChild(title);

const backButton = document.createElement("button");
backButton.className = "capture-button";
backButton.textContent = "← Back To Studio";
backButton.addEventListener("click", () => {
  window.location.href = "/";
});
sidebar.appendChild(backButton);

const stage = document.createElement("div");
stage.className = "stage";
center.appendChild(stage);

const video = document.createElement("video");
video.className = "camera-feed";
stage.appendChild(video);

const overlay = document.createElement("canvas");
overlay.className = "overlay-canvas";
overlay.width = 640;
overlay.height = 640;
stage.appendChild(overlay);

const controls = document.createElement("div");
controls.className = "controls-row";
center.appendChild(controls);

const backendSelect = document.createElement("select");
backendSelect.className = "tool-select";
backendSelect.innerHTML = `
  <option value="auto">Backend: Auto</option>
  <option value="webgpu">Backend: WebGPU</option>
  <option value="wasm">Backend: CPU/Wasm</option>
`;
controls.appendChild(backendSelect);

const variantSelect = document.createElement("select");
variantSelect.className = "tool-select";
variantSelect.innerHTML = `
  <option value="yolo11n">Model: YOLO11n</option>
  <option value="yolo11s">Model: YOLO11s</option>
`;
controls.appendChild(variantSelect);

const startButton = document.createElement("button");
startButton.className = "capture-button";
startButton.textContent = "▶ Start Benchmark";
controls.appendChild(startButton);

const runOneButton = document.createElement("button");
runOneButton.className = "capture-button";
runOneButton.textContent = "📸 Run One";
controls.appendChild(runOneButton);

const statusPanel = document.createElement("pre");
statusPanel.className = "results-panel";
results.appendChild(statusPanel);

const benchmarkPanel = document.createElement("section");
benchmarkPanel.className = "benchmark-panel";
results.appendChild(benchmarkPanel);

const benchmarkTitle = document.createElement("h2");
benchmarkTitle.className = "benchmark-title";
benchmarkTitle.textContent = "Benchmark Metrics";
benchmarkPanel.appendChild(benchmarkTitle);

const benchmarkMeta = document.createElement("p");
benchmarkMeta.className = "benchmark-meta";
benchmarkMeta.textContent = "Preparing model...";
benchmarkPanel.appendChild(benchmarkMeta);

const metricsGrid = document.createElement("div");
metricsGrid.className = "benchmark-metrics";
benchmarkPanel.appendChild(metricsGrid);

const createMetricCard = (label: string, value: string): HTMLElement => {
  const card = document.createElement("div");
  card.className = "metric-card";

  const labelEl = document.createElement("span");
  labelEl.className = "metric-label";
  labelEl.textContent = label;

  const valueEl = document.createElement("strong");
  valueEl.className = "metric-value";
  valueEl.textContent = value;

  card.appendChild(labelEl);
  card.appendChild(valueEl);
  metricsGrid.appendChild(card);

  return valueEl;
};

const fpsEl = createMetricCard("FPS", "0.0");
const latencyEl = createMetricCard("Inference Avg", "0.0 ms");
const p95El = createMetricCard("P95", "0.0 ms");
const frameBudgetEl = createMetricCard("Frame Budget", "50.0 ms");

const fpsChart = document.createElement("canvas");
fpsChart.className = "benchmark-chart";
fpsChart.width = 320;
fpsChart.height = 90;
benchmarkPanel.appendChild(fpsChart);

const latencyChart = document.createElement("canvas");
latencyChart.className = "benchmark-chart";
latencyChart.width = 320;
latencyChart.height = 90;
benchmarkPanel.appendChild(latencyChart);

const webcam = new WebcamManager(video);
const frameGrabber = new FrameGrabber(640, 640);
const preprocessor = new ImagePreprocessor(640, 640);
const manager = new ModelManager(640, 640);
const renderer = new DetectionRenderer(overlay);

let running = false;
let inFlight = false;
let rafId: number | null = null;
let frames = 0;
let fps = 0;
let avgInferenceMs = 0;
let fpsWindowStart = performance.now();
let nextAllowedRunAt = 0;
const fpsHistory: number[] = [];
const latencyHistory: number[] = [];
const maxHistory = 120;
const targetLiveFps = 20;
const targetFrameMs = 1000 / targetLiveFps;
frameBudgetEl.textContent = `${targetFrameMs.toFixed(1)} ms`;

const setStatus = (text: string): void => {
  statusPanel.textContent = text;
};

const pushHistory = (history: number[], value: number): void => {
  history.push(value);
  if (history.length > maxHistory) {
    history.shift();
  }
};

const drawSeries = (
  canvas: HTMLCanvasElement,
  values: number[],
  color: string,
  maxValue: number,
  secondary?: number[]
): void => {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  const pad = 8;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.fillRect(0, 0, width, height);

  const plot = (arr: number[], lineColor: string): void => {
    if (arr.length < 2) {
      return;
    }

    ctx.beginPath();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;

    for (let i = 0; i < arr.length; i += 1) {
      const x = pad + (i / (maxHistory - 1)) * (width - pad * 2);
      const y = height - pad - (Math.min(arr[i], maxValue) / maxValue) * (height - pad * 2);

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }

    ctx.stroke();
  };

  plot(values, color);
  if (secondary) {
    plot(secondary, "#1f2b3a");
  }
};

const percentile95 = (values: number[]): number => {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return sorted[index];
};

const runDetection = async (): Promise<void> => {
  if (inFlight) {
    return;
  }

  inFlight = true;

  try {
    const frame = frameGrabber.capture(video);
    const tensorInput = preprocessor.preprocess(frame);

    const result = await manager.infer({
      imageData: frame,
      tensorInput,
      width: 640,
      height: 640,
    });

    renderer.drawDetections(result.detections);

    frames += 1;
    const now = performance.now();
    const elapsed = now - fpsWindowStart;

    if (elapsed >= 1000) {
      fps = (frames * 1000) / elapsed;
      frames = 0;
      fpsWindowStart = now;
    }

    avgInferenceMs = avgInferenceMs === 0
      ? result.inferenceMs
      : avgInferenceMs * 0.9 + result.inferenceMs * 0.1;

    pushHistory(fpsHistory, fps);
    pushHistory(latencyHistory, result.inferenceMs);

    fpsEl.textContent = fps.toFixed(1);
    latencyEl.textContent = `${avgInferenceMs.toFixed(1)} ms`;
    p95El.textContent = `${percentile95(latencyHistory).toFixed(1)} ms`;

    benchmarkMeta.textContent = `Backend: ${result.backend} | Model: ${result.modelVariant}`;

    drawSeries(fpsChart, fpsHistory, "#0f9d58", 80);
    drawSeries(
      latencyChart,
      latencyHistory,
      "#db4d1b",
      Math.max(80, targetFrameMs * 2),
      latencyHistory.map(() => targetFrameMs)
    );

    const top = result.detections.slice(0, 5).map((d) => `${d.label} ${(d.confidence * 100).toFixed(1)}%`);
    setStatus(
      [
        "Benchmark Session",
        "──────────────",
        `Detections: ${result.detections.length}`,
        ...top,
        "",
        `Inference: ${result.inferenceMs.toFixed(1)} ms`,
        `Output Shape: ${result.outputShape.join(" x ")}`,
      ].join("\n")
    );
  } catch (error) {
    console.error("[Benchmark] Inference failed:", error);
    setStatus("Benchmark inference failed. Check console.");
  } finally {
    inFlight = false;
  }
};

const benchmarkLoop = async (): Promise<void> => {
  if (!running) {
    return;
  }

  const now = performance.now();
  if (now < nextAllowedRunAt) {
    rafId = requestAnimationFrame(() => {
      void benchmarkLoop();
    });
    return;
  }

  nextAllowedRunAt = now + targetFrameMs;
  await runDetection();
  rafId = requestAnimationFrame(() => {
    void benchmarkLoop();
  });
};

startButton.addEventListener("click", () => {
  running = !running;
  startButton.textContent = running ? "⏸ Stop Benchmark" : "▶ Start Benchmark";

  if (running) {
    fpsWindowStart = performance.now();
    frames = 0;
    nextAllowedRunAt = 0;
    void benchmarkLoop();
  } else if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
});

runOneButton.addEventListener("click", () => {
  void runDetection();
});

const boot = async (): Promise<void> => {
  await webcam.initialize();
  await manager.switchModel("object", {
    backend: backendSelect.value as "auto" | "webgpu" | "wasm",
    modelVariant: variantSelect.value,
  });

  setStatus("Benchmark ready. Use Run One or Start Benchmark.");
};

backendSelect.addEventListener("change", async () => {
  await manager.switchModel("object", {
    backend: backendSelect.value as "auto" | "webgpu" | "wasm",
    modelVariant: variantSelect.value,
  });
});

variantSelect.addEventListener("change", async () => {
  await manager.switchModel("object", {
    backend: backendSelect.value as "auto" | "webgpu" | "wasm",
    modelVariant: variantSelect.value,
  });
});

void boot();
