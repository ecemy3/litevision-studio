

export interface ControlsBarOptions {
  backends: { value: string; label: string }[];
  onBackendChange: (backend: string) => void;
  onModelVariantChange: (variant: string) => void;
  onDetectOnce: () => void;
  onToggleLive: () => void;
  onUploadImage: () => void;
  onUploadVideo: () => void;
  onUseCamera: () => void;
  onBenchmarkPage: () => void;
}

export class ControlsBar {
  readonly el: HTMLDivElement;
  readonly backendSelect: HTMLSelectElement;
  readonly modelVariantSelect: HTMLSelectElement;
  readonly detectOnceButton: HTMLButtonElement;
  readonly liveButton: HTMLButtonElement;
  private readonly uploadImageButton: HTMLButtonElement;
  private readonly uploadVideoButton: HTMLButtonElement;

  readonly imageInput: HTMLInputElement;
  readonly videoInput: HTMLInputElement;

  constructor(opts: ControlsBarOptions) {
    this.el = document.createElement("div");
    this.el.className = "controls-row";

    // Backend selector
    this.backendSelect = document.createElement("select");
    this.backendSelect.className = "tool-select";
    this.backendSelect.id = "backend-select";
    this.backendSelect.setAttribute("aria-label", "Backend selection");
    for (const { value, label } of opts.backends) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = label;
      this.backendSelect.appendChild(opt);
    }
    this.backendSelect.addEventListener("change", () =>
      opts.onBackendChange(this.backendSelect.value)
    );
    this.el.appendChild(this.backendSelect);

    // Model variant selector
    this.modelVariantSelect = document.createElement("select");
    this.modelVariantSelect.className = "tool-select";
    this.modelVariantSelect.id = "model-variant-select";
    this.modelVariantSelect.setAttribute("aria-label", "Model variant selection");
    this.modelVariantSelect.addEventListener("change", () =>
      opts.onModelVariantChange(this.modelVariantSelect.value)
    );
    this.el.appendChild(this.modelVariantSelect);

    // Detect Once
    this.detectOnceButton = this.makeButton("📸 Detect Once", "detect-once-btn", opts.onDetectOnce);
    this.el.appendChild(this.detectOnceButton);

    // Live toggle
    this.liveButton = this.makeButton("▶ Start Live", "live-toggle-btn", opts.onToggleLive);
    this.el.appendChild(this.liveButton);

    // Upload image
    this.uploadImageButton = this.makeButton("🖼️ Upload Image", "upload-image-btn", opts.onUploadImage);
    this.el.appendChild(this.uploadImageButton);

    // Upload video
    this.uploadVideoButton = this.makeButton("🎥 Upload Video", "upload-video-btn", opts.onUploadVideo);
    this.el.appendChild(this.uploadVideoButton);

    // Use camera
    const cameraBtn = this.makeButton("📷 Use Camera", "use-camera-btn", opts.onUseCamera);
    this.el.appendChild(cameraBtn);

    // Benchmark page
    const benchmarkBtn = this.makeButton("📈 Benchmark Page", "benchmark-page-btn", opts.onBenchmarkPage);
    this.el.appendChild(benchmarkBtn);

    // Hidden file inputs (appended outside controls-row, into parent)
    this.imageInput = document.createElement("input");
    this.imageInput.type = "file";
    this.imageInput.accept = "image/*";
    this.imageInput.className = "source-input";
    this.imageInput.id = "image-file-input";

    this.videoInput = document.createElement("input");
    this.videoInput.type = "file";
    this.videoInput.accept = "video/*";
    this.videoInput.className = "source-input";
    this.videoInput.id = "video-file-input";
  }

  private makeButton(text: string, id: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement("button");
    btn.className = "capture-button";
    btn.id = id;
    btn.textContent = text;
    btn.addEventListener("click", onClick);
    return btn;
  }

  setLiveRunning(running: boolean): void {
    this.liveButton.textContent = running ? "⏸ Stop Live" : "▶ Start Live";
  }

  setDetectEnabled(enabled: boolean): void {
    this.detectOnceButton.disabled = !enabled;
  }

  setLiveEnabled(enabled: boolean, disabledTitle?: string): void {
    this.liveButton.disabled = !enabled;
    this.liveButton.title = disabledTitle ?? "";
  }

  populateVariants(options: { value: string; label: string }[], selected: string): void {
    this.modelVariantSelect.innerHTML = "";
    for (const { value, label } of options) {
      const el = document.createElement("option");
      el.value = value;
      el.textContent = `Model: ${label}`;
      this.modelVariantSelect.appendChild(el);
    }
    this.modelVariantSelect.value = selected;
  }

  triggerImageUpload(): void {
    this.imageInput.value = "";
    this.imageInput.click();
  }

  triggerVideoUpload(): void {
    this.videoInput.value = "";
    this.videoInput.click();
  }
}
