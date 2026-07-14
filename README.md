# LiteVision Studio

LiteVision Studio is a browser-based computer-vision playground built with TypeScript, Vite, LiteRT.js, WebGPU, and MediaPipe. Run detection from a webcam, uploaded image, or uploaded video without a server-side inference service.

## Features

- Real-time webcam inference with automatic WebGPU/Wasm backend selection
- Object, hand, face, face-mesh, pose, barcode, OCR, and image-classification modules
- Image and video upload workflows alongside the live camera source
- Detection overlays, confidence labels, FPS, inference latency, and output-shape metrics
- A dedicated benchmark page for comparing inference performance

## Requirements

- Node.js 20 or newer
- A modern browser. WebGPU is used when available; the application falls back to Wasm when it is not.
- Camera permission to use the live-camera workflow

## Getting started

```bash
npm install
npm run dev
```

Open the local address printed by Vite. Use the controls to select a vision module and model, choose a backend, then start the camera or upload media.

Create a production build with:

```bash
npm run build
```

The benchmark interface is available at `/benchmark.html` while the development server is running.

## Models and runtime assets

Browser-ready models live in [`public/models`](public/models), and LiteRT Wasm runtime files live in [`public/wasm`](public/wasm). The model folder includes the package contract and these shipped assets:

- `yolo11n.tflite` for object detection
- `hand_landmarker.task`, `blaze_face_short_range.tflite`, `face_landmarker.task`, and `pose_landmarker.task`
- `classify.tflite`

Barcode detection uses ZXing and OCR uses Tesseract.js, so neither requires another local `.tflite` file. See [`public/models/README.md`](public/models/README.md) for the model-file contract.

## Demo

A demo video will be added here. The application supports webcam, image, and video sources today; add a hosted video URL or repository asset below when the recording is ready.

<!-- Demo video placeholder: replace this comment with an embedded or linked hosted video. -->

## Architecture

```text
Media source → FrameGrabber → ImagePreprocessor → ModelManager → Runtime
           → PostProcessor → DetectionRenderer → UI metrics
```

The source is organized by responsibility under `src/app`, `src/inference`, `src/models`, `src/modules`, `src/preprocessing`, `src/postprocessing`, and `src/rendering`.
