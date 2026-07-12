import "./style.css";
import { WebcamManager } from "./camera/WebcamManager";
const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("App element not found");
}

const video = document.createElement("video");

video.style.width = "640px";
video.style.borderRadius = "12px";

app.appendChild(video);

const webcam = new WebcamManager(video);

webcam.initialize();