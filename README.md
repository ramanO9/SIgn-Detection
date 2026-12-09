# SignAI – Real-Time Sign Language Recognition

SignAI is a hand sign recognition and translation system designed to recognize hand gestures using computer vision and machine learning.

## Features

- Real-time hand detection using MediaPipe.
- Hand landmark extraction.
- ONNX-based sign recognition.
- Gesture classification.
- Sign-to-text translation.
- Interactive user interface.

## Tech Stack

- Python
- OpenCV
- MediaPipe
- ONNX Runtime
- Streamlit

## Project Structure

```text
signai/
├── models/
├── frontend/
├── backend/
├── hand_landmarker.task
├── sign_model.onnx
├── class_indices.json
├── requirements.txt
└── README.md
```

## Installation

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```bash
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```