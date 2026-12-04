import {
  AIRLYTICS_BLE_SERVICE_UUID,
  type BluetoothPeripheral,
} from "./deviceConnection";

const characteristics = [
  { uuid: "7b2e0002-6d3a-4f8c-9a21-4d8f2b6c1000", shortUuid: "7b2e0002" },
  { uuid: "7b2e0005-6d3a-4f8c-9a21-4d8f2b6c1000", shortUuid: "7b2e0005" },
  { uuid: "7b2e0006-6d3a-4f8c-9a21-4d8f2b6c1000", shortUuid: "7b2e0006" },
  { uuid: "7b2e0003-6d3a-4f8c-9a21-4d8f2b6c1000", shortUuid: "7b2e0003" },
  { uuid: "7b2e0004-6d3a-4f8c-9a21-4d8f2b6c1000", shortUuid: "7b2e0004" },
] as const;

export type LiveReading = {
  uuid: string;
  content: string | null;
  error: string | null;
};

type GattCharacteristic = {
  readValue: () => Promise<DataView>;
};

type GattService = {
  getCharacteristic: (uuid: string) => Promise<GattCharacteristic>;
};

type GattServer = {
  getPrimaryService: (uuid: string) => Promise<GattService>;
};

function isGattServer(value: unknown): value is GattServer {
  return (
    value !== null &&
    typeof value === "object" &&
    "getPrimaryService" in value &&
    typeof value.getPrimaryService === "function"
  );
}

function decodeContent(bytes: Uint8Array): string {
  const text = new TextDecoder().decode(bytes).replace(/\0+$/, "").trim();
  if (!text) return "(sin contenido)";
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export async function openAirlyticsLiveReadings(device: BluetoothPeripheral): Promise<{
  read: () => Promise<LiveReading[]>;
}> {
  if (device.backend === "android-native") {
    const ble = await import("@mnlphlp/plugin-blec");
    const connection = ble.connection(device.id);
    return {
      async read() {
        const readings: LiveReading[] = [];
        for (const { uuid, shortUuid } of characteristics) {
          try {
            const value = await connection.read(uuid, AIRLYTICS_BLE_SERVICE_UUID);
            readings.push({
              uuid: shortUuid,
              content: decodeContent(new Uint8Array(value)),
              error: null,
            });
          } catch (error) {
            readings.push({
              uuid: shortUuid,
              content: null,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
        return readings;
      },
    };
  }

  if (!device?.gatt) {
    throw new Error("No hay un dispositivo Airlytics conectado. Ve a Conectar y vincula el ESP32.");
  }
  const gatt = device.gatt;

  return {
    async read() {
      const server = await gatt.connect();
      if (!isGattServer(server)) {
        throw new Error("La conexión BLE no devolvió un servidor GATT válido.");
      }
      const service = await server.getPrimaryService(AIRLYTICS_BLE_SERVICE_UUID);
      const readings: LiveReading[] = [];
      for (const { uuid, shortUuid } of characteristics) {
        try {
          const characteristic = await service.getCharacteristic(uuid);
          const value = await characteristic.readValue();
          readings.push({
            uuid: shortUuid,
            content: decodeContent(
              new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
            ),
            error: null,
          });
        } catch (error) {
          readings.push({
            uuid: shortUuid,
            content: null,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return readings;
    },
  };
}
