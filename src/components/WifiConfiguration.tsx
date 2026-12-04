import { useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { BluetoothPeripheral } from "../services/bluetooth/deviceConnection";
import {
  BluetoothPairingRequiredError,
  openWifiProvisioning,
  type ProvisioningStatus,
  type WifiInfo,
} from "../services/bluetooth/wifiProvisioning";

type WifiConfigurationProps = {
  device: BluetoothPeripheral;
  onBack: () => void;
  onContinue: () => void;
};

function getReason(reason: ProvisioningStatus["reason"]): string {
  switch (reason) {
    case "wrong_password": return "La contraseña no es correcta.";
    case "ssid_not_found": return "No se encontró esa red Wi-Fi.";
    case "timeout": return "El dispositivo no pudo conectarse dentro del tiempo permitido.";
    case "locked": return "El modo de configuración está bloqueado.";
    case "unknown": return "El dispositivo no pudo conectarse por un error desconocido.";
    default: return "No se pudo conectar a la red.";
  }
}

function getWifiError(error: unknown): string {
  return error instanceof Error ? error.message : `Error de configuración Wi-Fi: ${String(error)}`;
}

export function WifiConfiguration({ device, onBack, onContinue }: WifiConfigurationProps) {
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState<WifiInfo | null>(null);
  const [status, setStatus] = useState<ProvisioningStatus | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [forgetMessage, setForgetMessage] = useState("");
  const [discoveryAttempt, setDiscoveryAttempt] = useState(0);
  const [pairingRequired, setPairingRequired] = useState(false);
  const sessionRef = useRef<Awaited<ReturnType<typeof openWifiProvisioning>> | null>(null);
  const statusRef = useRef<ProvisioningStatus | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    let opened: Awaited<ReturnType<typeof openWifiProvisioning>> | null = null;
    setError("");
    setInfo(null);
    setStatus(null);
    setRemainingSeconds(0);
    const handleStatus = (next: ProvisioningStatus) => {
      statusRef.current = next;
      if (active) setStatus(next);
      if (active && (next.state === "FAILED" || next.state === "SAVED")) {
        setBusy(false);
        if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      }
    };
    const handleError = (nextError: Error) => {
      if (active) {
        setError(getWifiError(nextError));
        setPairingRequired(nextError instanceof BluetoothPairingRequiredError);
      }
    };

    void (async () => {
      try {
        opened = await openWifiProvisioning(device, handleStatus, handleError);
        if (!active) {
          await opened.close();
          return;
        }
        sessionRef.current = opened;
        const [initialInfo, initialStatus] = await Promise.all([
          opened.readInfo(),
          opened.readStatus(),
        ]);
        if (!active) return;
        setInfo(initialInfo);
        setRemainingSeconds(initialInfo.config_remaining_s);
        handleStatus(initialStatus);
        setError("");
      } catch (loadError) {
        if (active) {
          setError(getWifiError(loadError));
          setPairingRequired(loadError instanceof BluetoothPairingRequiredError);
        }
      }
    })();

    return () => {
      active = false;
      sessionRef.current = null;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      if (opened) void opened.close();
    };
  }, [device, discoveryAttempt]);

  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remainingSeconds > 0]);

  useEffect(() => {
    if (status?.state !== "SAVED" || !sessionRef.current) return;
    void sessionRef.current.readInfo().then(setInfo).catch((readError: unknown) => {
      setError(getWifiError(readError));
    });
  }, [status]);

  const locked = info?.config_mode === false || (status?.state === "IDLE" && status.reason === "locked");
  const ready = info !== null && status !== null;
  const canContinue = status?.state === "SAVED" || info?.wifi_connected === true;

  function retryDiscovery() {
    setPairingRequired(false);
    setDiscoveryAttempt((attempt) => attempt + 1);
  }

  async function openBluetoothSettings() {
    if (!isTauri() || !navigator.platform.toLowerCase().includes("win")) {
      setError("Abre los ajustes Bluetooth del sistema, empareja «ESP32 Airlytics» y vuelve aquí para reintentar.");
      return;
    }
    try {
      await openUrl("ms-settings:bluetooth");
    } catch (settingsError) {
      setError(`No se pudieron abrir los ajustes Bluetooth: ${getWifiError(settingsError)}`);
    }
  }

  async function submitCredentials() {
    const session = sessionRef.current;
    if (!session || !ready || locked) return;
    const ssidBytes = new TextEncoder().encode(ssid);
    const passwordBytes = new TextEncoder().encode(password);
    if (ssidBytes.length < 1 || ssidBytes.length > 32) {
      setError("El nombre de red debe tener entre 1 y 32 bytes en UTF-8.");
      return;
    }
    if (passwordBytes.length > 63) {
      setError("La contraseña no puede superar 63 bytes en UTF-8.");
      return;
    }

    setBusy(true);
    setError("");
    setForgetMessage("");
    try {
      await session.writeSsid(ssid);
      if (password.length > 0) await session.writePassword(password);
      await session.writeCommand("CONNECT");
      if (statusRef.current?.state !== "FAILED" && statusRef.current?.state !== "SAVED") {
        const connecting: ProvisioningStatus = { state: "CONNECTING", reason: null };
        statusRef.current = connecting;
        setStatus(connecting);
      }
      timeoutRef.current = window.setTimeout(() => {
        void (async () => {
          try {
            if (statusRef.current?.state !== "FAILED" && statusRef.current?.state !== "SAVED") {
              await session.writeCommand("CANCEL");
              const timedOut: ProvisioningStatus = { state: "FAILED", reason: "timeout" };
              statusRef.current = timedOut;
              setStatus(timedOut);
              setBusy(false);
            }
          } catch (cancelError) {
            const timedOut: ProvisioningStatus = { state: "FAILED", reason: "timeout" };
            statusRef.current = timedOut;
            setStatus(timedOut);
            setBusy(false);
            setError(`Se agotó el tiempo y no se pudo cancelar: ${getWifiError(cancelError)}`);
          }
        })();
      }, 40_000);
    } catch (writeError) {
      setBusy(false);
      setError(getWifiError(writeError));
      setPairingRequired(writeError instanceof BluetoothPairingRequiredError);
    }
  }

  async function forgetNetwork() {
    const session = sessionRef.current;
    if (!session) return;
    if (locked) {
      setForgetMessage("Para olvidar la red, mantén pulsado BOOT 3 s hasta que el LED azul parpadee rápido.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await session.writeCommand("FORGET");
      setForgetMessage("Se solicitó olvidar la red guardada.");
      setInfo(await session.readInfo());
    } catch (forgetError) {
      setError(getWifiError(forgetError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Configuración Wi-Fi">
      {error && <p className="pairing-error" role="alert">{error}</p>}
      {!ready && !error && <p className="pairing-status" role="status">Leyendo estado Wi-Fi del dispositivo…</p>}
      <button className="secondary-button wifi-back-button" onClick={onBack} type="button">Volver</button>
      {pairingRequired && (
        <div className="wifi-instructions" role="group" aria-label="Emparejamiento Bluetooth requerido">
          <strong>Empareja el ESP32 en Bluetooth</strong>
          <p>El sistema no tiene un vínculo cifrado con el dispositivo. Empareja «ESP32 Airlytics» (Just Works; acepta la confirmación si aparece) y luego vuelve a comprobarlo.</p>
          <div className="wifi-pairing-actions">
            <button className="secondary-button" onClick={() => void openBluetoothSettings()} type="button">
              Abrir ajustes Bluetooth
            </button>
            <button className="primary-button" onClick={retryDiscovery} type="button">
              Ya está emparejado — reintentar
            </button>
          </div>
        </div>
      )}
      {error && !ready && !pairingRequired && (
        <div className="wifi-instructions" role="group" aria-label="Reintentar detección Wi-Fi">
          <strong>Vuelve a activar el modo de configuración</strong>
          <p>Mantén pulsado BOOT durante 3 s hasta que el LED azul parpadee rápido. Suelta el botón y vuelve a comprobar el dispositivo.</p>
          <button className="primary-button" onClick={retryDiscovery} type="button">
            Ya pulsé BOOT 3 s — reintentar
          </button>
        </div>
      )}
      {locked && (
        <div className="wifi-instructions" role="group" aria-label="Activar modo de configuración">
          <strong>Activa el modo de configuración</strong>
          <p>Mantén pulsado BOOT 3 s hasta que el LED azul parpadee rápido. No se enviará ninguna escritura mientras el modo esté bloqueado.</p>
          <button className="primary-button" onClick={retryDiscovery} type="button">
            Ya pulsé BOOT 3 s — volver a comprobar
          </button>
        </div>
      )}
      {info && (
        <p className="pairing-status" aria-live="polite">
          {remainingSeconds > 0
            ? `Modo de configuración disponible durante ${remainingSeconds} s`
            : info.config_mode ? "Modo de configuración activo" : "Modo de configuración inactivo"}
        </p>
      )}
      {info && (info.wifi_connected || status?.state === "SAVED") && (
        <div className="wifi-result" aria-live="polite">
          <strong>{info.ssid || "Wi-Fi conectado"}</strong>
          <span>IP: {info.ip || "No disponible"}</span>
          <span>RSSI: {info.rssi === null ? "No disponible" : `${info.rssi} dBm`}</span>
        </div>
      )}
      {ready && !locked && status?.state !== "SAVED" && (
        <>
          <label className="field-label">
            Nombre de red Wi-Fi
            <input
              autoComplete="off"
              maxLength={32}
              onChange={(event) => setSsid(event.target.value)}
              placeholder="SSID"
              value={ssid}
            />
          </label>
          <label className="field-label">
            Contraseña (déjala vacía para una red abierta)
            <input
              autoComplete="new-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Contraseña de la red"
              type="password"
              value={password}
            />
          </label>
          {status?.state === "FAILED" && (
            <p className="pairing-error" role="status">
              {getReason(status.reason)} La red anterior fue restaurada; puedes volver a enviar las credenciales.
            </p>
          )}
          {status?.state === "CONNECTING" && (
            <p className="pairing-status" role="status">Probando la conexión Wi-Fi (hasta 40 segundos)…</p>
          )}
          <button
            className="primary-button"
            disabled={busy || !ssid || !ready || locked}
            onClick={() => void submitCredentials()}
            type="button"
          >
            {busy ? "Enviando credenciales…" : status?.state === "FAILED" ? "Reintentar conexión" : "Conectar a Wi-Fi"}
          </button>
        </>
      )}
      {status?.state === "SAVED" && <p className="pairing-status" role="status">Red guardada correctamente.</p>}
      {status?.state === "SAVED" && (
        <button className="discover-all-button" disabled={busy} onClick={() => void forgetNetwork()} type="button">
          Olvidar red
        </button>
      )}
      {forgetMessage && <p className="pairing-status" role="status">{forgetMessage}</p>}
      {canContinue && (
        <div className="button-row">
          <button className="primary-button" onClick={onContinue} type="button">
            Continuar <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </section>
  );
}
