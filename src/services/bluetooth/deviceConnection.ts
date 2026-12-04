export const AIRLYTICS_BLE_SERVICE_UUID = "7b2e0001-6d3a-4f8c-9a21-4d8f2b6c1000";
const WIFI_PROVISIONING_SERVICE_UUID = "7b2e1000-6d3a-4f8c-9a21-4d8f2b6c1000";

type BluetoothRequestOptions = {
  filters?: Array<{ services: string[] }>;
  acceptAllDevices?: boolean;
  optionalServices?: string[];
};

type BluetoothGatt = {
  connect: () => Promise<unknown>;
};

export type BluetoothPeripheral = {
  id: string;
  name?: string | null;
  gatt?: BluetoothGatt | null;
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
          optionalServices: [AIRLYTICS_BLE_SERVICE_UUID, WIFI_PROVISIONING_SERVICE_UUID],
        }
      : {
          filters: [{ services: [AIRLYTICS_BLE_SERVICE_UUID] }],
          optionalServices: [WIFI_PROVISIONING_SERVICE_UUID],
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
