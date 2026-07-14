export class ModelLoader {
  async load(path: string): Promise<ArrayBuffer> {
    const response = await fetch(path);

    if (!response.ok) {
      throw new Error(
        `Model request failed: ${response.status} ${response.statusText}`
      );
    }

    return response.arrayBuffer();
  }
}
