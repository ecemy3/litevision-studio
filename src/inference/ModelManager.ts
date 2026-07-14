import type { InferenceResult } from "../types/Detection";
import type { InferenceInput } from "../types/InferenceInput";
import type { VisionModule } from "../modules/VisionModule";
import {
  createDefaultPlugins,
} from "../plugins/DefaultPlugins";
import type { PluginConfig, PluginId, VisionPlugin } from "../plugins/VisionPlugin";

export class ModelManager {
  private readonly plugins: Map<PluginId, VisionPlugin>;
  private activeModel: PluginId = "object";
  private activeModule: VisionModule | null = null;
  private switchChain: Promise<void> = Promise.resolve();
  private activeConfig: PluginConfig = {
    backend: "auto",
    modelVariant: "yolo11n",
  };

  constructor(width: number, height: number) {
    this.plugins = new Map(
      createDefaultPlugins({ width, height }).map((plugin) => [plugin.id, plugin])
    );
  }

  getAvailablePlugins(): VisionPlugin[] {
    return Array.from(this.plugins.values());
  }

  getActiveModel(): PluginId {
    return this.activeModel;
  }

  getActiveConfig(): PluginConfig {
    return this.activeConfig;
  }

  async load(model: PluginId, config?: PluginConfig): Promise<void> {
    await this.switchModel(model, config);
  }

  async switchModel(model: PluginId, config?: PluginConfig): Promise<void> {
    const runSwitch = async (): Promise<void> => {
      const plugin = this.plugins.get(model);
      if (!plugin) {
        throw new Error(`Plugin not found: ${model}`);
      }

      const previousModule = this.activeModule;

      this.activeModel = model;
      this.activeConfig = {
        ...this.activeConfig,
        ...config,
      };

      const nextModule = plugin.createModule(this.activeConfig);
      this.activeModule = nextModule;
      previousModule?.dispose();

      try {
        await nextModule.load();
      } catch (error) {
        if (this.activeModule === nextModule) {
          this.activeModule = null;
        }
        nextModule.dispose();
        throw error;
      }
    };

    this.switchChain = this.switchChain.then(runSwitch, runSwitch);
    return this.switchChain;
  }

  async infer(input: InferenceInput): Promise<InferenceResult> {
    if (!this.activeModule) {
      throw new Error("No active module. Call load(model) first.");
    }

    return this.activeModule.infer(input);
  }

  dispose(): void {
    this.activeModule?.dispose();
    this.activeModule = null;
  }
}
