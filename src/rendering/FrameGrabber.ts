export class FrameGrabber {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(width: number, height: number) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;

    const context = this.canvas.getContext("2d");

    if (!context) {
      throw new Error("2D context could not be created.");
    }

    this.ctx = context;
  }

  capture(source: CanvasImageSource): ImageData {
    this.ctx.drawImage(
      source,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );

    return this.ctx.getImageData(
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }
}