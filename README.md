# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## BLE Wi-Fi provisioning

The Wi-Fi provisioning step uses Web Bluetooth GATT and write-with-response for the SSID, password, and commands. An encrypted SSID/password write may trigger the operating system's Bluetooth pairing prompt; the app retries that write once. If GATT reports that the device is not paired, the app offers Windows Bluetooth settings and a manual discovery retry. Web Bluetooth does not expose a cross-platform API to start pairing explicitly, so a native pairing bridge remains a TODO on each desktop platform:

- Windows: add and validate a Windows BLE pairing flow, then retry after pairing completes.
- macOS: add and validate a CoreBluetooth pairing flow, then retry after pairing completes.
- Linux: add and validate a BlueZ pairing flow, then retry after pairing completes.

If the operating system does not show a pairing prompt, pair the ESP32 in its Bluetooth settings and retry in the app.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
