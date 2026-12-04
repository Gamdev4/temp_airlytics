import type { BluetoothPeripheral } from "./deviceConnection";

const WIFI_SERVICE_UUID = "7b2e1000-6d3a-4f8c-9a21-4d8f2b6c1000";
const SSID_UUID = "7b2e1001-6d3a-4f8c-9a21-4d8f2b6c1000";
const PASSWORD_UUID = "7b2e1002-6d3a-4f8c-9a21-4d8f2b6c1000";
const COMMAND_UUID = "7b2e1003-6d3a-4f8c-9a21-4d8f2b6c1000";
const STATUS_UUID = "7b2e1004-6d3a-4f8c-9a21-4d8f2b6c1000";
const INFO_UUID = "7b2e1005-6d3a-4f8c-9a21-4d8f2b6c1000";
const GATT_READ_TIMEOUT_MS = 10_000;

export type ProvisioningState =
  | "IDLE"
  | "RECEIVING"
  | "CONNECTING"
  | "CONNECTED"
  | "FAILED"
  | "SAVED";

export type ProvisioningReason =
  | "wrong_password"
  | "ssid_not_found"
  | "timeout"
  | "unknown"
  | "locked"
  | null;

export type ProvisioningStatus = {
  state: ProvisioningState;
  reason: ProvisioningReason;
};

export type WifiInfo = {
  state: string;
  ssid: string | null;
  ip: string | null;
  rssi: number | null;
  wifi_connected: boolean;
  config_mode: boolean;
  config_remaining_s: number;
};

type GattCharacteristic = EventTarget & {
  value?: DataView | null;
  readValue: () => Promise<DataView>;
  writeValueWithResponse: (value: ArrayBuffer) => Promise<void>;
  startNotifications: () => Promise<GattCharacteristic>;
  stopNotifications: () => Promise<GattCharacteristic>;
};

type GattServer = {
  getPrimaryService: (uuid: string) => Promise<{
    getCharacteristic: (uuid: string) => Promise<GattCharacteristic>;
  }>;
};

type WifiDevice = BluetoothPeripheral & {
  gatt?: { connect: () => Promise<unknown> } | null;
};

export class BluetoothPairingRequiredError extends Error {
  constructor() {
    super(
      "El sistema indica que el ESP32 no está emparejado. Empareja «ESP32 Airlytics» desde Bluetooth y vuelve a intentarlo.",
    );
    this.name = "BluetoothPairingRequiredError";
  }
}

function isPairingRequired(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    (error instanceof DOMException &&
      ["NotAllowedError", "SecurityError", "NotAuthorizedError"].includes(error.name)) ||
    /not paired|not bonded|authenticat|encrypt|insufficient (authentication|encryption)|pairing|pair\b|security level|not authorized|not permitted/i.test(message)
  );
}

async function withGattTimeout<T>(operation: Promise<T>, description: string): Promise<T> {
  let timeoutId = 0;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(
          () => reject(new Error(`Tiempo agotado al ${description} (10 s).`)),
          GATT_READ_TIMEOUT_MS,
        );
      }),
    ]);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Tiempo agotado")) throw error;
    if (isPairingRequired(error)) throw new BluetoothPairingRequiredError();
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`No se pudo ${description}: ${reason}`);
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function decodeJson(value: DataView): unknown {
  const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function parseStatus(value: DataView): ProvisioningStatus {
  const parsed = decodeJson(value);
  const states: ProvisioningState[] = ["IDLE", "RECEIVING", "CONNECTING", "CONNECTED", "FAILED", "SAVED"];
  const reasons: Exclude<ProvisioningReason, null>[] = [
    "wrong_password",
    "ssid_not_found",
    "timeout",
    "unknown",
    "locked",
  ];
  if (
    !isRecord(parsed) ||
    typeof parsed.state !== "string" ||
    !states.includes(parsed.state as ProvisioningState) ||
    !(parsed.reason === null || (typeof parsed.reason === "string" && reasons.includes(parsed.reason as Exclude<ProvisioningReason, null>)))
  ) {
    throw new Error("El dispositivo devolvió un estado de configuración Wi-Fi no válido.");
  }
  return { state: parsed.state as ProvisioningState, reason: parsed.reason as ProvisioningReason };
}

function parseWifiInfo(value: DataView): WifiInfo {
  const parsed = decodeJson(value);
  if (
    !isRecord(parsed) ||
    typeof parsed.state !== "string" ||
    !(parsed.ssid === null || typeof parsed.ssid === "string") ||
    !(parsed.ip === null || typeof parsed.ip === "string") ||
    !(parsed.rssi === null || typeof parsed.rssi === "number") ||
    typeof parsed.wifi_connected !== "boolean" ||
    typeof parsed.config_mode !== "boolean" ||
    typeof parsed.config_remaining_s !== "number" ||
    !Number.isFinite(parsed.config_remaining_s) ||
    parsed.config_remaining_s < 0
  ) {
    throw new Error("El dispositivo devolvió información Wi-Fi no válida.");
  }
  return parsed as WifiInfo;
}

function isAuthenticationError(error: unknown): boolean {
  return isPairingRequired(error);
}

function describeWriteError(error: unknown): Error {
  if (isAuthenticationError(error)) {
    return new BluetoothPairingRequiredError();
  }
  if (error instanceof Error) return error;
  return new Error(`Falló la escritura Bluetooth: ${String(error)}`);
}

async function writeWithRetries(
  characteristic: GattCharacteristic,
  value: Uint8Array,
  retry: boolean,
  retryAuthentication = true,
): Promise<void> {
  const payload = new ArrayBuffer(value.byteLength);
  new Uint8Array(payload).set(value);
  let retries = 0;
  while (true) {
    try {
      await characteristic.writeValueWithResponse(payload);
      return;
    } catch (error) {
      if (isAuthenticationError(error)) {
        if (!retryAuthentication) throw describeWriteError(error);
        try {
          await characteristic.writeValueWithResponse(payload);
          return;
        } catch (retryError) {
          throw describeWriteError(retryError);
        }
      }
      if (!retry || retries >= 2) throw describeWriteError(error);
      retries += 1;
      await new Promise((resolve) => window.setTimeout(resolve, 180 * retries));
    }
  }
}

export async function openWifiProvisioning(
  device: BluetoothPeripheral,
  onStatus: (status: ProvisioningStatus) => void,
  onError: (error: Error) => void,
): Promise<{
  readInfo: () => Promise<WifiInfo>;
  readStatus: () => Promise<ProvisioningStatus>;
  writeSsid: (ssid: string) => Promise<void>;
  writePassword: (password: string) => Promise<void>;
  writeCommand: (command: "CONNECT" | "CANCEL" | "FORGET") => Promise<void>;
  close: () => Promise<void>;
}> {
  const gattDevice = device as WifiDevice;
  if (!gattDevice.gatt) throw new Error("No hay una conexión Bluetooth activa.");

  const server = await withGattTimeout(gattDevice.gatt.connect(), "conectar al servidor GATT");
  if (
    !server ||
    typeof server !== "object" ||
    !("getPrimaryService" in server) ||
    typeof server.getPrimaryService !== "function"
  ) {
    throw new Error("La conexión BLE no devolvió un servidor GATT válido.");
  }
  const service = await withGattTimeout(
    (server as GattServer).getPrimaryService(WIFI_SERVICE_UUID),
    `encontrar el servicio Wi-Fi ${WIFI_SERVICE_UUID}`,
  );
  const ssid = await withGattTimeout(service.getCharacteristic(SSID_UUID), "buscar la característica SSID");
  const password = await withGattTimeout(service.getCharacteristic(PASSWORD_UUID), "buscar la característica de contraseña");
  const command = await withGattTimeout(service.getCharacteristic(COMMAND_UUID), "buscar la característica Command");
  const status = await withGattTimeout(service.getCharacteristic(STATUS_UUID), "buscar la característica Status");
  const info = await withGattTimeout(service.getCharacteristic(INFO_UUID), "buscar la característica Wi-Fi Info");

  const onNotification = () => {
    if (!status.value) return;
    try {
      onStatus(parseStatus(status.value));
    } catch (error) {
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  };
  status.addEventListener("characteristicvaluechanged", onNotification);
  await withGattTimeout(status.startNotifications(), "activar las notificaciones de estado");

  const encode = (value: string) => new TextEncoder().encode(value);
  return {
    async readInfo() {
      return parseWifiInfo(await withGattTimeout(info.readValue(), "leer Wi-Fi Info"));
    },
    async readStatus() {
      return parseStatus(await withGattTimeout(status.readValue(), "leer Provisioning Status"));
    },
    writeSsid(value) {
      return writeWithRetries(ssid, encode(value), true);
    },
    writePassword(value) {
      return writeWithRetries(password, encode(value), true);
    },
    writeCommand(value) {
      // Commands are never retried: CONNECT must not be sent twice.
      return writeWithRetries(command, encode(value), false, false);
    },
    async close() {
      status.removeEventListener("characteristicvaluechanged", onNotification);
      await status.stopNotifications();
    },
  };
}
