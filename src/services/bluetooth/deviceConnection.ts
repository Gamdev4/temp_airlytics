import { isTauri } from "@tauri-apps/api/core";

export const AIRLYTICS_BLE_SERVICE_UUID = "7b2e0001-6d3a-4f8c-9a21-4d8f2b6c1000";
const ANDROID_BLE_SCAN_TIMEOUT_MS = 10000;

type BluetoothRequestOptions = {
  filters?: Array<{ services: string[] }>;
  acceptAllDevices?: boolean;
  optionalServices?: string[];
};

type BluetoothGatt = {
  connect: () => Promise<unknown>;
  disconnect?: () => void;
};

export type BluetoothPeripheral = {
  id: string;
  name?: string | null;
  gatt?: BluetoothGatt | null;
  backend?: "android-native";
};

type BluetoothApi = {
  requestDevice: (options: BluetoothRequestOptions) => Promise<BluetoothPeripheral>;
};

export class BluetoothDeviceConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BluetoothDeviceConnectionError";
  }
}

export function usesAndroidNativeBluetooth(): boolean {
  return isTauri() && /Android/i.test(navigator.userAgent);
}

export async function scanAirlyticsDevices(
  showAllDevices = false,
): Promise<BluetoothPeripheral[]> {
  const ble = await import("@mnlphlp/plugin-blec");
  if (!(await ble.checkPermissions(true))) {
    throw new BluetoothDeviceConnectionError(
      "Se necesitan permisos de Bluetooth para buscar dispositivos. Revisa los permisos de Airlytics.",
    );
  }

  if ((await ble.getAdapterState()) === "Off") {
    await ble.enableBluetooth();
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if ((await ble.getAdapterState()) !== "Off") break;
      await new Promise((resolve) => window.setTimeout(resolve, 300));
    }
    if ((await ble.getAdapterState()) === "Off") {
      throw new BluetoothDeviceConnectionError(
        "Bluetooth está apagado. Actívalo e intenta buscar de nuevo.",
      );
    }
  }

  const discovered = new Map<string, { id: string; name: string | null; services: string[] }>();
  try {
    await ble.startScan((devices) => {
      for (const device of devices) {
        const existing = discovered.get(device.address);
        discovered.set(device.address, {
          id: device.address,
          name: device.name || existing?.name || null,
          services: [...new Set([...(existing?.services ?? []), ...device.services])],
        });
      }
    }, ANDROID_BLE_SCAN_TIMEOUT_MS);
  } catch (error) {
    throw describeBluetoothError(error, "No se pudo buscar dispositivos Bluetooth.");
  }

  return [...discovered.values()]
    .filter(
      (device) =>
        showAllDevices ||
        device.services.some(
          (service) => service.toLowerCase() === AIRLYTICS_BLE_SERVICE_UUID,
        ),
    )
    .map(({ id, name }) => ({ id, name, backend: "android-native" }));
}

export async function connectScannedAndroidDevice(
  device: BluetoothPeripheral,
): Promise<BluetoothPeripheral> {
  if (device.backend !== "android-native") {
    throw new BluetoothDeviceConnectionError("El dispositivo no pertenece a la búsqueda de Android.");
  }

  try {
    const ble = await import("@mnlphlp/plugin-blec");
    await ble.connect(device.id, null);
    return device;
  } catch (error) {
    throw describeBluetoothError(error, "No se pudo conectar con el dispositivo.");
  }
}

export async function disconnectAirlyticsDevice(
  device: BluetoothPeripheral,
): Promise<void> {
  if (device.backend === "android-native") {
    const ble = await import("@mnlphlp/plugin-blec");
    await ble.disconnect(device.id);
    return;
  }

  device.gatt?.disconnect?.();
}

function getBluetoothApi(): BluetoothApi {
  if (!window.isSecureContext) {
    throw new BluetoothDeviceConnectionError(
      "Bluetooth requiere un contexto seguro (HTTPS o la app de escritorio).",
    );
  }

  const bluetooth = (navigator as Navigator & { bluetooth?: BluetoothApi }).bluetooth;
  if (!bluetooth) {
    throw new BluetoothDeviceConnectionError(
      "Este entorno no ofrece Bluetooth. Abre Airlytics en un navegador compatible o en la app de escritorio.",
    );
  }

  return bluetooth;
}

function describeBluetoothError(error: unknown, fallback: string): BluetoothDeviceConnectionError {
  if (error instanceof DOMException && error.name === "NotFoundError") {
    return new BluetoothDeviceConnectionError(
      "No se encontró o seleccionó ningún dispositivo. Puedes volver a buscar o mostrar más opciones.",
    );
  }

  if (error instanceof DOMException && error.name === "SecurityError") {
    return new BluetoothDeviceConnectionError(
      "El navegador bloqueó el acceso a Bluetooth. Revisa los permisos del sitio y vuelve a intentarlo.",
    );
  }

  if (error instanceof Error) {
    return new BluetoothDeviceConnectionError(`${fallback} ${error.message}`);
  }

  return new BluetoothDeviceConnectionError(`${fallback} ${String(error)}`);
}

export async function connectAirlyticsDevice(showAllDevices = false): Promise<BluetoothPeripheral> {
  const bluetooth = getBluetoothApi();
  let device: BluetoothPeripheral;

  try {
    const options: BluetoothRequestOptions = showAllDevices
      ? {
          acceptAllDevices: true,
          optionalServices: [AIRLYTICS_BLE_SERVICE_UUID],
        }
      : {
          filters: [{ services: [AIRLYTICS_BLE_SERVICE_UUID] }],
          optionalServices: [AIRLYTICS_BLE_SERVICE_UUID],
        };
    device = await bluetooth.requestDevice(options);
  } catch (error) {
    throw describeBluetoothError(error, "No se pudo abrir el selector Bluetooth.");
  }

  if (!device.gatt) {
    throw new BluetoothDeviceConnectionError(
      "El dispositivo seleccionado no permite una conexión Bluetooth LE.",
    );
  }

  try {
    await device.gatt.connect();
  } catch (error) {
    throw describeBluetoothError(error, "No se pudo conectar con el dispositivo.");
  }

  return device;
}
