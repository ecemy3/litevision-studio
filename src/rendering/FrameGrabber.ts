export class FrameGrabber {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(width: number, height: number) {}

  capture(video: HTMLVideoElement): ImageData {
    throw new Error("Not implemented yet");
  }
}