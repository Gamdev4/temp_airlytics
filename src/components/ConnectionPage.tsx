import { useState } from "react";
import {
  disconnectAirlyticsDevice,
  type BluetoothPeripheral,
} from "../services/bluetooth/deviceConnection";
import { DevicePairing } from "./DevicePairing";

export function ConnectionPage({
  device,
  onConnected,
  onDisconnected,
  onGoToLive,
}: {
  device: BluetoothPeripheral | null;
  onConnected: (device: BluetoothPeripheral) => void;
  onDisconnected: () => void;
  onGoToLive: () => void;
}) {
  const [disconnectError, setDisconnectError] = useState("");

  async function disconnect() {
    if (!device) return;
    try {
      await disconnectAirlyticsDevice(device);
      setDisconnectError("");
      onDisconnected();
    } catch (error) {
      setDisconnectError(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section className="mx-auto mt-8 w-full max-w-[760px] pb-8" aria-labelledby="connect-heading">
      <div className="mb-7">
        <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">AIRLYTICS / BLUETOOTH LE</p>
        <h1 id="connect-heading" className="text-3xl font-semibold tracking-[-1.3px]">Conectar dispositivo</h1>
        <p className="mt-2 text-sm leading-6 text-[#9aa79e]">
          Vincula tu ESP32 para leer las características y mediciones directamente por BLE.
        </p>
      </div>
      {device ? (
        <article className="rounded-2xl border border-white/10 bg-[#111d17] p-5 sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#899a8f]">Dispositivo vinculado</p>
          <p className="mt-2 text-lg font-semibold">{device.name || "Dispositivo BLE"}</p>
          <p className="mt-1 break-all font-mono text-xs text-[#899a8f]">{device.id}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button className="primary-button" onClick={onGoToLive} type="button">Ver análisis en tiempo real</button>
            <button className="secondary-button" onClick={() => void disconnect()} type="button">Desconectar</button>
          </div>
          {disconnectError && <p className="pairing-error mt-3" role="alert">{disconnectError}</p>}
        </article>
      ) : (
        <DevicePairing onConnected={onConnected} />
      )}
    </section>
  );
}
