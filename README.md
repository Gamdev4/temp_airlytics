# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## BLE live readings

The app connects to the Airlytics BLE service `7b2e0001-6d3a-4f8c-9a21-4d8f2b6c1000` and reads characteristics `7b2e0002` through `7b2e0006` every two seconds. Values are displayed locally in the real-time analysis section; no network or account setup is required.

The Android app uses native BLE access and requests Bluetooth permissions when scanning. Browser and desktop builds keep using the existing Web Bluetooth connection flow.

## Local AI analysis

The Analysis page can send questions about a loaded CSV to a local Ollama server. Start Ollama, install a model (for example, `ollama pull qwen2.5:0.5b-instruct`), then use the server URL and model name shown in the AI panel. The default server URL is `http://localhost:11434`.

Airlytics sends summary statistics and up to 20 sampled measurements to the configured Ollama server; it does not send the original CSV. If Ollama rejects the app's cross-origin request, allow the app origin in `OLLAMA_ORIGINS` and restart Ollama (Vite: `http://localhost:1420`; desktop on Windows: `http://tauri.localhost`; desktop on macOS/Linux: `tauri://localhost`). Avoid using a wildcard origin.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
