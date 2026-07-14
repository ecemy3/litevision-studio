export interface MetaBadges {
  module: string;
  runtime: string;
  source: string;
}

export class StagePanel {
  readonly el: HTMLElement;
  readonly stage: HTMLDivElement;
  readonly overlay: HTMLCanvasElement;

  private readonly activeModelBadge: HTMLSpanElement;
  private readonly runtimeBadge: HTMLSpanElement;
  private readonly sourceBadge: HTMLSpanElement;

  constructor(video: HTMLVideoElement) {
    this.el = document.createElement("section");
    this.el.className = "live-section";

    // Title
    const title = document.createElement("h1");
    title.className = "workspace-title";
    title.textContent = "LiteVision Studio";
    this.el.appendChild(title);

    const subtitle = document.createElement("p");
    subtitle.className = "workspace-subtitle";
    subtitle.textContent = "Model-driven computer vision playground";
    this.el.appendChild(subtitle);

    // Meta badges
    const moduleMeta = document.createElement("div");
    moduleMeta.className = "module-meta";
    this.el.appendChild(moduleMeta);

    this.activeModelBadge = document.createElement("span");
    this.activeModelBadge.className = "meta-badge";
    this.activeModelBadge.textContent = "Module: object";
    moduleMeta.appendChild(this.activeModelBadge);

    this.runtimeBadge = document.createElement("span");
    this.runtimeBadge.className = "meta-badge is-runtime";
    this.runtimeBadge.textContent = "Runtime: litert";
    moduleMeta.appendChild(this.runtimeBadge);

    this.sourceBadge = document.createElement("span");
    this.sourceBadge.className = "meta-badge is-source";
    this.sourceBadge.textContent = "Source: camera";
    moduleMeta.appendChild(this.sourceBadge);

    // Stage (video + canvas overlay)
    this.stage = document.createElement("div");
    this.stage.className = "stage";
    this.stage.id = "vision-stage";
    this.el.appendChild(this.stage);

    this.stage.appendChild(video);

    this.overlay = document.createElement("canvas");
    this.overlay.className = "overlay-canvas";
    this.overlay.id = "detection-overlay";
    this.overlay.width = 640;
    this.overlay.height = 640;
    this.stage.appendChild(this.overlay);
  }

  updateBadges(badges: Partial<MetaBadges>): void {
    if (badges.module !== undefined) {
      this.activeModelBadge.textContent = `Module: ${badges.module}`;
    }
    if (badges.runtime !== undefined) {
      this.runtimeBadge.textContent = `Runtime: ${badges.runtime}`;
    }
    if (badges.source !== undefined) {
      this.sourceBadge.textContent = `Source: ${badges.source}`;
    }
  }
}
