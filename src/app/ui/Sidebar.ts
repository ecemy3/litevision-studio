import type { PluginId, VisionPlugin } from "../../plugins/VisionPlugin";

export interface SidebarOptions {
  onPluginSelect: (id: PluginId) => void;
}

export class Sidebar {
  readonly el: HTMLElement;
  private readonly pluginButtons = new Map<PluginId, HTMLButtonElement>();

  constructor(plugins: VisionPlugin[], opts: SidebarOptions) {
    this.el = document.createElement("aside");
    this.el.className = "models-sidebar";

    const title = document.createElement("h2");
    title.className = "sidebar-title";
    title.textContent = "AI Modules";
    this.el.appendChild(title);

    const hint = document.createElement("p");
    hint.className = "sidebar-hint";
    hint.textContent = "Pick a module and switch its model variant from the center panel.";
    this.el.appendChild(hint);

    for (const plugin of plugins) {
      const btn = document.createElement("button");
      btn.className = "model-item";
      btn.dataset.model = plugin.id;
      btn.textContent = plugin.label;
      btn.addEventListener("click", () => opts.onPluginSelect(plugin.id));
      this.pluginButtons.set(plugin.id, btn);
      this.el.appendChild(btn);
    }
  }

  setActive(id: PluginId): void {
    for (const [btnId, btn] of this.pluginButtons) {
      btn.classList.toggle("is-active", btnId === id);
    }
  }
}
