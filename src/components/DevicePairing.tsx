import { useState } from "react";
import {
  BluetoothDeviceConnectionError,
  connectScannedAndroidDevice,
  connectAirlyticsDevice,
  scanAirlyticsDevices,
  usesAndroidNativeBluetooth,
  type BluetoothPeripheral,
} from "../services/bluetooth/deviceConnection";

type DevicePairingProps = {
  onConnected: (device: BluetoothPeripheral) => void;
};

type PairingState =
  | { status: "idle" }
  | { status: "connecting"; showAllDevices: boolean }
  | { status: "scanning"; showAllDevices: boolean }
  | { status: "devices"; devices: BluetoothPeripheral[] }
  | { status: "error"; message: string };

function getErrorMessage(error: unknown): string {
  if (error instanceof BluetoothDeviceConnectionError) {
    return error.message;
  }
  if (error instanceof Error) {
    return `No se pudo vincular el dispositivo: ${error.message}`;
  }
  return `No se pudo vincular el dispositivo: ${String(error)}`;
}

export function DevicePairing({ onConnected }: DevicePairingProps) {
  const [pairing, setPairing] = useState<PairingState>({ status: "idle" });
  const isConnecting = pairing.status === "connecting" || pairing.status === "scanning";

  async function connect(showAllDevices: boolean) {
    if (usesAndroidNativeBluetooth()) {
      setPairing({ status: "scanning", showAllDevices });
      try {
        const devices = await scanAirlyticsDevices(showAllDevices);
        if (devices.length === 0) {
          setPairing({
            status: "error",
            message: showAllDevices
              ? "No se encontraron dispositivos Bluetooth cercanos. Acércalo e intenta de nuevo."
              : "No se encontró Airlytics. Confirma que el ESP32 esté anunciando su servicio Bluetooth.",
          });
          return;
        }
        setPairing({ status: "devices", devices });
      } catch (error) {
        setPairing({ status: "error", message: getErrorMessage(error) });
      }
      return;
    }

    setPairing({ status: "connecting", showAllDevices });
    try {
      const device = await connectAirlyticsDevice(showAllDevices);
      onConnected(device);
    } catch (error) {
      setPairing({ status: "error", message: getErrorMessage(error) });
    }
  }

  async function connectScannedDevice(device: BluetoothPeripheral) {
    setPairing({ status: "connecting", showAllDevices: false });
    try {
      onConnected(await connectScannedAndroidDevice(device));
    } catch (error) {
      setPairing({ status: "error", message: getErrorMessage(error) });
    }
  }

  return (
    <div className="device-discovery">
      <div className="radar" aria-hidden="true">
        <span /><span /><span /><i />
      </div>
      <article className="device-card">
        <div className="device-card-top">
          <span className="device-icon" aria-hidden="true">⌁</span>
          <div>
            <strong>Vincula tu dispositivo</strong>
            <p>Acércalo y mantén pulsado BOOT 3 segundos</p>
          </div>
        </div>
        <button
          className="primary-button"
          disabled={isConnecting}
          onClick={() => connect(false)}
          type="button"
        >
          {pairing.status === "scanning" && !pairing.showAllDevices
            ? "Buscando Airlytics…"
            : pairing.status === "connecting" && !pairing.showAllDevices
              ? usesAndroidNativeBluetooth()
                ? "Conectando…"
                : "Buscando Airlytics…"
              : "Buscar dispositivos Airlytics"}
        </button>
        <button
          className="discover-all-button"
          disabled={isConnecting}
          onClick={() => connect(true)}
          type="button"
        >
          Mostrar todos los dispositivos
        </button>
        {pairing.status === "scanning" && (
          <p className="pairing-status" role="status">
            {pairing.showAllDevices
              ? "Buscando dispositivos Bluetooth cercanos…"
              : "Buscando Airlytics…"}
          </p>
        )}
        {pairing.status === "connecting" && pairing.showAllDevices && (
          <p className="pairing-status" role="status">
            {usesAndroidNativeBluetooth()
              ? "Conectando con el dispositivo…"
              : "Abriendo el selector de dispositivos…"}
          </p>
        )}
        {pairing.status === "devices" && (
          <div className="mt-4 grid gap-2" aria-label="Dispositivos encontrados">
            <p className="pairing-status" role="status">Selecciona un dispositivo para conectar:</p>
            {pairing.devices.map((device) => (
              <button
                className="discover-all-button"
                key={device.id}
                onClick={() => void connectScannedDevice(device)}
                type="button"
              >
                {device.name || "Dispositivo BLE"}
                <span className="mt-1 block break-all text-xs opacity-70">{device.id}</span>
              </button>
            ))}
          </div>
        )}
        {pairing.status === "error" && (
          <p className="pairing-error" role="alert">{pairing.message}</p>
        )}
      </article>
    </div>
  );
}
