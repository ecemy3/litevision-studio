export class WebcamManager {
  private video: HTMLVideoElement;
  private stream: MediaStream | null = null;

  constructor(video: HTMLVideoElement) {
    this.video = video;
  }

  async initialize(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: "user",
      },
      audio: false,
    });

    this.video.srcObject = this.stream;

    this.video.autoplay = true;
    this.video.playsInline = true;
    this.video.muted = true;

    await this.video.play();
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
  }

  getVideoElement(): HTMLVideoElement {
    return this.video;
  }
}