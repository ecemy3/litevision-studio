import { FilesetResolver } from "@mediapipe/tasks-vision";

type VisionResolver = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

let resolverPromise: Promise<VisionResolver> | null = null;

export async function getVisionTaskResolver(): Promise<VisionResolver> {
  if (!resolverPromise) {
    resolverPromise = FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm"
    ).catch((error) => {
      resolverPromise = null;
      throw error;
    });
  }

  return resolverPromise;
}
