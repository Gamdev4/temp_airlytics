import { useState } from "react";
import {
  BluetoothDeviceConnectionError,
  connectAirlyticsDevice,
  type BluetoothPeripheral,
} from "../services/bluetooth/deviceConnection";

type DevicePairingProps = {
  onConnected: (device: BluetoothPeripheral) => void;
};

type PairingState =
  | { status: "idle" }
  | { status: "connecting"; showAllDevices: boolean }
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
  const isConnecting = pairing.status === "connecting";

  async function connect(showAllDevices: boolean) {
    setPairing({ status: "connecting", showAllDevices });
    try {
      const device = await connectAirlyticsDevice(showAllDevices);
      onConnected(device);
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
          {pairing.status === "connecting" && !pairing.showAllDevices
            ? "Buscando Airlytics…"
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
        {pairing.status === "connecting" && pairing.showAllDevices && (
          <p className="pairing-status" role="status">Abriendo el selector de dispositivos…</p>
        )}
        {pairing.status === "error" && (
          <p className="pairing-error" role="alert">{pairing.message}</p>
        )}
      </article>
    </div>
  );
}
