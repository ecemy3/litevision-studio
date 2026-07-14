import "./style.css";
import { App } from "./app/App";

const video = document.createElement("video");
video.className = "camera-feed";
document.body.appendChild(video);

new App(video).start();