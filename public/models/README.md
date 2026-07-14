# Model Package Standard

Place model files in this folder using the exact names below.

## Required files

- yolo11n.tflite
- yolo11s.tflite (optional, object variant)
- hand_landmarker.task
- blaze_face_short_range.tflite
- face_landmarker.task
- pose_landmarker.task
- classify.tflite

## Runtime behavior

- Object detection can fall back from yolo11s to yolo11n.
- Hand/face/mesh/pose/classify require their own model files above.
- Barcode scanner uses ZXing decode and does not require a .tflite file.
- OCR does not use local .tflite here; it uses tesseract.js model assets.

## Input convention

- Input size: 640x640
- Input format: normalized RGB float32
- Frame pipeline: webcam/upload -> preprocessing -> model -> postprocessing
