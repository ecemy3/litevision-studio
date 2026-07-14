import { WebcamManager } from "../camera/WebcamManager";
import { FrameGrabber } from "../rendering/FrameGrabber";
import { ImagePreprocessor } from "../preprocessing/ImagePreprocessor";
import { ModelManager } from "../inference/ModelManager";
import { DetectionRenderer } from "../rendering/DetectionRenderer";
import { listModelOptions, resolveModelSpec } from "../models/ModelCatalog";
import type { PluginId } from "../plugins/VisionPlugin";
import { Sidebar } from "./ui/Sidebar";
import { StagePanel } from "./ui/StagePanel";
import { ControlsBar } from "./ui/ControlsBar";
import { StatsPanel } from "./ui/StatsPanel";
import { BenchmarkPanel } from "./ui/BenchmarkPanel";

type SourceKind = "camera" | "image" | "video";
type SourceElement = HTMLVideoElement | HTMLImageElement;

export class App {
    private webcam: WebcamManager;

    constructor(video: HTMLVideoElement) {
        this.webcam = new WebcamManager(video);
    }

    async start() {
        await this.webcam.initialize();

        const video = this.webcam.getVideoElement();
        const app = video.parentElement ?? document.body;
        const frameGrabber = new FrameGrabber(640, 640);
        const preprocessor = new ImagePreprocessor(640, 640);
        const manager = new ModelManager(640, 640);

        // ── Layout skeleton ──────────────────────────────────────────────────
        const workspace = document.createElement("div");
        workspace.className = "workspace";
        app.replaceChild(workspace, video);

        // Left: plugin sidebar
        const sidebar = new Sidebar(manager.getAvailablePlugins(), {
            onPluginSelect: (id) => {
                void (async () => {
                    await loadModel(id);
                    if (!modelReady || !autoTrackingModules.has(id)) return;
                    if (activeSource !== "camera") activateCameraSource(false);
                    startLive();
                })();
            },
        });
        workspace.appendChild(sidebar.el);

        // Center: stage + controls
        const stagePanel = new StagePanel(video);
        workspace.appendChild(stagePanel.el);

        const detectionRenderer = new DetectionRenderer(stagePanel.overlay);

        const controlsBar = new ControlsBar({
            backends: [
                { value: "auto", label: "Backend: Auto" },
                { value: "webgpu", label: "Backend: WebGPU" },
                { value: "wasm", label: "Backend: CPU/Wasm" },
            ],
            onBackendChange: () => void loadModel(activeModel),
            onModelVariantChange: (variant) => {
                modelSelections[activeModel] = variant;
                void loadModel(activeModel);
            },
            onDetectOnce: () => void runDetection(),
            onToggleLive: () => {
                if (running) { stopLive(); return; }
                if (activeSource === "image") {
                    stats.setStatus("Detected Objects\n──────────────\nLive mode is available for camera/video sources.");
                    return;
                }
                startLive();
            },
            onUploadImage: () => controlsBar.triggerImageUpload(),
            onUploadVideo: () => controlsBar.triggerVideoUpload(),
            onUseCamera: () => activateCameraSource(true),
            onBenchmarkPage: () => { window.location.href = "/benchmark.html"; },
        });
        stagePanel.el.appendChild(controlsBar.el);

        // Hidden file inputs live inside the center section
        stagePanel.el.appendChild(controlsBar.imageInput);
        stagePanel.el.appendChild(controlsBar.videoInput);

        // Right: stats + benchmark
        const resultsSection = document.createElement("section");
        resultsSection.className = "results-section";
        workspace.appendChild(resultsSection);

        const stats = new StatsPanel();
        resultsSection.appendChild(stats.el);

        const benchmark = new BenchmarkPanel();
        resultsSection.appendChild(benchmark.el);

        // ── State ─────────────────────────────────────────────────────────────
        const autoTrackingModules = new Set<PluginId>(["hand", "face", "mesh", "pose"]);
        const TARGET_FPS = 20;
        const TARGET_FRAME_MS = 1000 / TARGET_FPS;

        let activeModel: PluginId = "object";
        const modelSelections: Record<PluginId, string> = {
            object: "yolo11n",
            hand: "v1",
            face: "v1",
            mesh: "v1",
            pose: "v1",
            ocr: "eng",
            barcode: "v1",
            classify: "v1",
        };
        let running = false;
        let inFlight = false;
        let rafId: number | null = null;
        let activeSource: SourceKind = "camera";
        let stageSource: SourceElement = video;
        let modelReady = false;
        let uploadedVideoEl: HTMLVideoElement | null = null;
        let activeObjectUrl: string | null = null;

        let frames = 0;
        let fps = 0;
        let fpsWindowStart = performance.now();
        let avgInferenceMs = 0;
        let nextAllowedRunAt = 0;
        const fpsHistory: number[] = [];
        const latencyHistory: number[] = [];
        const MAX_HISTORY = 90;

        // ── Helpers ───────────────────────────────────────────────────────────
        const pushHistory = (history: number[], value: number): void => {
            history.push(value);
            if (history.length > MAX_HISTORY) history.shift();
        };

        const resetLoopStats = (): void => {
            frames = 0;
            fps = 0;
            fpsWindowStart = performance.now();
            nextAllowedRunAt = 0;
            avgInferenceMs = 0;
        };

        const syncActionButtons = (): void => {
            controlsBar.setDetectEnabled(modelReady && !inFlight);
            const liveUnavailable = activeSource === "image";
            controlsBar.setLiveEnabled(
                modelReady && !liveUnavailable,
                liveUnavailable ? "Live mode is available for camera/video sources." : undefined
            );
        };

        const stopLive = (): void => {
            running = false;
            controlsBar.setLiveRunning(false);
            if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
            syncActionButtons();
        };

        const startLive = (): void => {
            if (running || activeSource === "image" || !modelReady) return;
            running = true;
            controlsBar.setLiveRunning(true);
            resetLoopStats();
            syncActionButtons();
            void liveLoop();
        };

        const switchStageSource = (nextSource: SourceElement, kind: SourceKind): void => {
            if (stageSource !== nextSource && stageSource.parentElement === stagePanel.stage) {
                stagePanel.stage.removeChild(stageSource);
            }
            stageSource = nextSource;
            activeSource = kind;
            stagePanel.updateBadges({ source: kind });
            if (!stagePanel.stage.contains(nextSource)) {
                stagePanel.stage.insertBefore(nextSource, stagePanel.overlay);
            }
            const liveUnavailable = kind === "image";
            controlsBar.setLiveEnabled(
                modelReady && !liveUnavailable,
                liveUnavailable ? "Live mode is available for camera/video sources." : undefined
            );
        };

        const activateCameraSource = (withStatus = true): void => {
            if (activeObjectUrl) { URL.revokeObjectURL(activeObjectUrl); activeObjectUrl = null; }
            if (uploadedVideoEl) uploadedVideoEl.pause();
            switchStageSource(video, "camera");
            resetLoopStats();
            if (withStatus) stats.setStatus("Detected Objects\n──────────────\nSource switched to camera.");
        };

        const waitForImage = (img: HTMLImageElement): Promise<void> => {
            if (img.complete && img.naturalWidth > 0) return Promise.resolve();
            return new Promise((resolve, reject) => {
                img.onload = () => resolve();
                img.onerror = () => reject(new Error("Image could not be loaded."));
            });
        };

        const waitForVideoData = (targetVideo: HTMLVideoElement): Promise<void> => {
            if (targetVideo.readyState >= 2) return Promise.resolve();
            return new Promise((resolve, reject) => {
                const onLoaded = () => {
                    targetVideo.removeEventListener("loadeddata", onLoaded);
                    targetVideo.removeEventListener("error", onError);
                    resolve();
                };
                const onError = () => {
                    targetVideo.removeEventListener("loadeddata", onLoaded);
                    targetVideo.removeEventListener("error", onError);
                    reject(new Error("Video could not be loaded."));
                };
                targetVideo.addEventListener("loadeddata", onLoaded);
                targetVideo.addEventListener("error", onError);
            });
        };

        // ── Inference ─────────────────────────────────────────────────────────
        const runDetection = async (): Promise<void> => {
            if (inFlight || !modelReady) return;
            inFlight = true;
            syncActionButtons();

            try {
                const frame = frameGrabber.capture(stageSource);
                const tensorInput = preprocessor.preprocess(frame);
                const result = await manager.infer({ imageData: frame, tensorInput, width: 640, height: 640 });
                detectionRenderer.drawDetections(result.detections);

                // FPS
                frames += 1;
                const now = performance.now();
                const elapsed = now - fpsWindowStart;
                if (elapsed >= 1000) {
                    fps = (frames * 1000) / elapsed;
                    frames = 0;
                    fpsWindowStart = now;
                }

                // Inference EMA
                avgInferenceMs =
                    avgInferenceMs === 0
                        ? result.inferenceMs
                        : avgInferenceMs * 0.85 + result.inferenceMs * 0.15;

                // Stats panel
                const topLines = result.detections
                    .slice(0, 5)
                    .map((d) => `${d.label} (${(d.confidence * 100).toFixed(1)}%)`);
                const moduleLines = result.lines ?? [];
                stats.updateDetections({
                    detections: moduleLines.length > 0 ? moduleLines : topLines,
                    inferenceMs: result.inferenceMs,
                    outputShape: result.outputShape,
                    backend: result.backend,
                    model: result.modelVariant,
                    fps,
                    avgInferenceMs,
                    outputPreview: result.outputPreview,
                });

                // Benchmark panel
                const perf = performance as Performance & { memory?: { usedJSHeapSize: number } };
                const heapMb = perf.memory
                    ? perf.memory.usedJSHeapSize / (1024 * 1024)
                    : undefined;

                pushHistory(fpsHistory, fps);
                pushHistory(latencyHistory, result.inferenceMs);

                benchmark.update({
                    backend: result.backend,
                    modelVariant: result.modelVariant,
                    fps,
                    avgInferenceMs,
                    targetFrameMs: TARGET_FRAME_MS,
                    heapMb,
                    fpsHistory: [...fpsHistory],
                    latencyHistory: [...latencyHistory],
                });

                console.log(`Inference Time: ${result.inferenceMs.toFixed(1)} ms`);
                console.log(`Output Shape: ${result.outputShape.join(" x ")}`);
                console.log("Detections:", result.detections);
            } catch (error) {
                console.error("[LiteVision] Inference failed:", error);
            } finally {
                inFlight = false;
                syncActionButtons();
            }
        };

        const liveLoop = async (): Promise<void> => {
            if (!running) return;
            const now = performance.now();
            if (now < nextAllowedRunAt) {
                rafId = requestAnimationFrame(() => void liveLoop());
                return;
            }
            nextAllowedRunAt = now + TARGET_FRAME_MS;
            await runDetection();
            rafId = requestAnimationFrame(() => void liveLoop());
        };

        // ── Model loading ─────────────────────────────────────────────────────
        const refreshModelSelector = (pluginId: PluginId): void => {
            const options = listModelOptions(pluginId);
            const selected = modelSelections[pluginId] ?? options[0]?.value ?? "";
            controlsBar.populateVariants(
                options.map((o) => ({ value: o.value, label: o.label })),
                selected
            );
            modelSelections[pluginId] = selected;
            const spec = resolveModelSpec(pluginId, selected);
            stagePanel.updateBadges({ module: pluginId, runtime: spec.runtime });
        };

        const loadModel = async (id: PluginId): Promise<void> => {
            activeModel = id;
            refreshModelSelector(id);
            modelReady = false;
            syncActionButtons();
            stats.setStatus("Detected Objects\n──────────────\nModel loading...");

            try {
                const modelVariant = controlsBar.modelVariantSelect.value;
                modelSelections[id] = modelVariant;
                await manager.switchModel(id, {
                    backend: controlsBar.backendSelect.value as "auto" | "webgpu" | "wasm",
                    modelVariant,
                });
                sidebar.setActive(id);
                const spec = resolveModelSpec(id, modelVariant);
                stagePanel.updateBadges({ module: id, runtime: spec.runtime });
                modelReady = true;
                syncActionButtons();
                stats.setStatus("Detected Objects\n──────────────\nModel ready.");
            } catch (error) {
                const isObject = id === "object";
                const triedS = controlsBar.modelVariantSelect.value === "yolo11s";

                if (isObject && triedS) {
                    console.warn("[LiteVision] yolo11s not found, falling back to yolo11n.", error);
                    controlsBar.modelVariantSelect.value = "yolo11n";
                    modelSelections[id] = "yolo11n";
                    try {
                        await manager.switchModel(id, {
                            backend: controlsBar.backendSelect.value as "auto" | "webgpu" | "wasm",
                            modelVariant: "yolo11n",
                        });
                        sidebar.setActive(id);
                        modelReady = true;
                        syncActionButtons();
                        stats.setStatus("Detected Objects\n──────────────\nyolo11s not found, fallback to yolo11n.");
                        return;
                    } catch (fallbackError) {
                        console.error("[LiteVision] Fallback model load failed:", fallbackError);
                    }
                }

                modelReady = false;
                syncActionButtons();
                stats.setStatus("Detected Objects\n──────────────\nModel load failed.");
                console.error("[LiteVision] Model load failed:", error);
            }
        };

        // ── File upload handlers ──────────────────────────────────────────────
        controlsBar.imageInput.addEventListener("change", async () => {
            const file = controlsBar.imageInput.files?.[0];
            if (!file) return;
            try {
                if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
                const objectUrl = URL.createObjectURL(file);
                activeObjectUrl = objectUrl;

                const imageEl = document.createElement("img");
                imageEl.className = "camera-feed";
                imageEl.alt = "Uploaded frame";
                imageEl.src = objectUrl;
                await waitForImage(imageEl);

                switchStageSource(imageEl, "image");
                stopLive();
                resetLoopStats();
                stats.setStatus("Detected Objects\n──────────────\nImage loaded.");
                void runDetection();
            } catch (error) {
                console.error("[LiteVision] Image upload failed:", error);
                stats.setStatus("Detected Objects\n──────────────\nImage load failed.");
            }
        });

        controlsBar.videoInput.addEventListener("change", async () => {
            const file = controlsBar.videoInput.files?.[0];
            if (!file) return;
            try {
                if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl);
                const objectUrl = URL.createObjectURL(file);
                activeObjectUrl = objectUrl;

                const videoEl = document.createElement("video");
                videoEl.className = "camera-feed";
                videoEl.playsInline = true;
                videoEl.muted = true;
                videoEl.loop = true;
                videoEl.src = objectUrl;
                await waitForVideoData(videoEl);
                await videoEl.play();

                uploadedVideoEl = videoEl;
                switchStageSource(videoEl, "video");
                resetLoopStats();
                stats.setStatus("Detected Objects\n──────────────\nVideo loaded.");
            } catch (error) {
                console.error("[LiteVision] Video upload failed:", error);
                stats.setStatus("Detected Objects\n──────────────\nVideo load failed.");
            }
        });

        // ── Bootstrap ─────────────────────────────────────────────────────────
        syncActionButtons();
        refreshModelSelector("object");
        await loadModel("object");
    }
}