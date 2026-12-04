import { useEffect, useState } from "react";
import type { BluetoothPeripheral } from "../services/bluetooth/deviceConnection";
import {
  openAirlyticsLiveReadings,
  type LiveReading,
} from "../services/bluetooth/liveReadings";

const READ_INTERVAL_MS = 2000;
const MAX_SAMPLES = 180;

const contents: Record<string, string> = {
  "7b2e0002": "pm1, pm25, pm10, pms_age_ms, n03…n100, seq, t_ms",
  "7b2e0005": "temp_amb_c, pres_hpa, hum_amb_pct, temp_dht_c, hum_dht_pct",
  "7b2e0006": "lat, lon, alt_m, hdop, sats, gps_age_ms",
  "7b2e0003": "sd_ready, gps_ok, ambient_ok, pms_ok, dht_ok, err_mask",
  "7b2e0004": "nombre, firmware (solo lectura)",
};

type LiveSample = {
  timestamp: number;
  pm1: number | null;
  pm25: number | null;
  pm10: number | null;
  ambientTemperature: number | null;
  dhtTemperature: number | null;
  ambientHumidity: number | null;
  dhtHumidity: number | null;
  parseErrors: string[];
};

type LiveMeasurement = Exclude<keyof LiveSample, "timestamp" | "parseErrors">;
type ChartAxis = "left" | "right";
type MeasurementExtrema = { min: number | null; max: number | null };
type LiveExtrema = Record<LiveMeasurement, MeasurementExtrema>;

type LiveChartSeries = {
  key: LiveMeasurement;
  label: string;
  color: string;
  axis?: ChartAxis;
};

const particulateSeries: LiveChartSeries[] = [
  { key: "pm1", label: "PM1.0", color: "#f6b58c" },
  { key: "pm25", label: "PM2.5", color: "#78d6a0" },
  { key: "pm10", label: "PM10", color: "#79bce8" },
];

const environmentSeries: LiveChartSeries[] = [
  { key: "ambientTemperature", label: "Temperatura ambiental", color: "#f6b58c" },
  { key: "dhtTemperature", label: "Temperatura DHT", color: "#e88c6a" },
  { key: "ambientHumidity", label: "Humedad ambiental", color: "#79bce8", axis: "right" },
  { key: "dhtHumidity", label: "Humedad DHT", color: "#8f9cf5", axis: "right" },
];

const measurementCards: { key: LiveMeasurement; label: string; unit: string }[] = [
  { key: "pm1", label: "PM1.0", unit: "µg/m³" },
  { key: "pm25", label: "PM2.5", unit: "µg/m³" },
  { key: "pm10", label: "PM10", unit: "µg/m³" },
  { key: "ambientTemperature", label: "Temperatura ambiental", unit: "°C" },
  { key: "dhtTemperature", label: "Temperatura DHT", unit: "°C" },
  { key: "ambientHumidity", label: "Humedad ambiental", unit: "%" },
  { key: "dhtHumidity", label: "Humedad DHT", unit: "%" },
];

function createEmptyExtrema(): LiveExtrema {
  return {
    pm1: { min: null, max: null },
    pm25: { min: null, max: null },
    pm10: { min: null, max: null },
    ambientTemperature: { min: null, max: null },
    dhtTemperature: { min: null, max: null },
    ambientHumidity: { min: null, max: null },
    dhtHumidity: { min: null, max: null },
  };
}

function updateExtrema(current: LiveExtrema, sample: LiveSample): LiveExtrema {
  const next = { ...current };
  for (const { key } of measurementCards) {
    const value = sample[key];
    if (value === null) continue;
    const previous = current[key];
    next[key] = {
      min: previous.min === null ? value : Math.min(previous.min, value),
      max: previous.max === null ? value : Math.max(previous.max, value),
    };
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readObject(readings: LiveReading[], uuid: string): {
  value: Record<string, unknown> | null;
  error: string | null;
} {
  const reading = readings.find((item) => item.uuid === uuid);
  if (!reading || reading.error || !reading.content) return { value: null, error: null };
  try {
    const parsed: unknown = JSON.parse(reading.content);
    if (!isRecord(parsed)) {
      return { value: null, error: `La lectura ${uuid} no contiene un objeto JSON.` };
    }
    return { value: parsed, error: null };
  } catch {
    return { value: null, error: `No se pudo interpretar la lectura ${uuid} como JSON.` };
  }
}

function getNumber(record: Record<string, unknown> | null, key: string): number | null {
  const value = record?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function createLiveSample(readings: LiveReading[], timestamp: number): LiveSample {
  const particulate = readObject(readings, "7b2e0002");
  const environment = readObject(readings, "7b2e0005");
  return {
    timestamp,
    pm1: getNumber(particulate.value, "pm1"),
    pm25: getNumber(particulate.value, "pm25"),
    pm10: getNumber(particulate.value, "pm10"),
    ambientTemperature: getNumber(environment.value, "temp_amb_c"),
    dhtTemperature: getNumber(environment.value, "temp_dht_c"),
    ambientHumidity: getNumber(environment.value, "hum_amb_pct"),
    dhtHumidity: getNumber(environment.value, "hum_dht_pct"),
    parseErrors: [particulate.error, environment.error].filter((error): error is string => error !== null),
  };
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 }).format(value);
}

function formatMeasurement(value: number | null, unit: string): string {
  return value === null ? "—" : `${formatNumber(value)} ${unit}`;
}

function formatChartTime(timestamp: number): string {
  return new Intl.DateTimeFormat("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

function LiveTimeSeriesChart({
  title,
  description,
  unit,
  rightUnit,
  samples,
  series,
}: {
  title: string;
  description: string;
  unit: string;
  rightUnit?: string;
  samples: LiveSample[];
  series: LiveChartSeries[];
}) {
  const width = 920;
  const height = 340;
  const margin = { top: 20, right: rightUnit ? 70 : 24, bottom: 52, left: 72 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const activeAxes: ChartAxis[] = rightUnit ? ["left", "right"] : ["left"];
  const domains = new Map<ChartAxis, { min: number; max: number }>();

  for (const axis of activeAxes) {
    const values = samples.flatMap((sample) =>
      series
        .filter((item) => (item.axis ?? "left") === axis)
        .map((item) => sample[item.key])
        .filter((value): value is number => value !== null),
    );
    if (values.length) {
      const minimum = Math.min(...values);
      const maximum = Math.max(...values);
      const padding = maximum === minimum ? Math.max(Math.abs(maximum) * 0.1, 1) : (maximum - minimum) * 0.1;
      domains.set(axis, {
        min: minimum >= 0 && !rightUnit ? 0 : minimum - padding,
        max: maximum + padding,
      });
    } else {
      domains.set(axis, { min: 0, max: 1 });
    }
  }

  const x = (index: number) =>
    margin.left + (samples.length <= 1 ? 0 : (index / (samples.length - 1)) * plotWidth);
  const y = (value: number, axis: ChartAxis) => {
    const domain = domains.get(axis) ?? { min: 0, max: 1 };
    return margin.top + ((domain.max - value) / (domain.max - domain.min)) * plotHeight;
  };
  const hasValues = series.some((item) => samples.some((sample) => sample[item.key] !== null));
  const timeLabelIndexes = [...new Set([0, Math.floor((samples.length - 1) / 2), samples.length - 1])];

  function getSegments(item: LiveChartSeries): string[] {
    const segments: string[] = [];
    let points: string[] = [];
    samples.forEach((sample, index) => {
      const value = sample[item.key];
      if (value === null) {
        if (points.length) segments.push(points.join(" "));
        points = [];
      } else {
        points.push(`${x(index)},${y(value, item.axis ?? "left")}`);
      }
    });
    if (points.length) segments.push(points.join(" "));
    return segments;
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-[#111d17] p-4 sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-xs text-[#95a49a]">{description}</p>
      </div>
      <div className="overflow-x-auto rounded-xl bg-[#0b1410]">
        <svg
          aria-label={title}
          className="block h-auto min-w-[640px] w-full"
          role="img"
          viewBox={`0 0 ${width} ${height}`}
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width={width} height={height} fill="#0b1410" />
          {Array.from({ length: 5 }, (_, tick) => {
            const ratio = tick / 4;
            const lineY = margin.top + ratio * plotHeight;
            const leftDomain = domains.get("left") ?? { min: 0, max: 1 };
            const leftValue = leftDomain.max - ratio * (leftDomain.max - leftDomain.min);
            const rightDomain = domains.get("right") ?? { min: 0, max: 1 };
            const rightValue = rightDomain.max - ratio * (rightDomain.max - rightDomain.min);
            return (
              <g key={tick}>
                <line x1={margin.left} x2={width - margin.right} y1={lineY} y2={lineY} stroke="#ffffff" strokeOpacity="0.1" />
                <text x={margin.left - 10} y={lineY + 4} fill="#91a096" fontSize="11" textAnchor="end">
                  {formatNumber(leftValue)}
                </text>
                {rightUnit && (
                  <text x={width - margin.right + 10} y={lineY + 4} fill="#91a096" fontSize="11">
                    {formatNumber(rightValue)}
                  </text>
                )}
              </g>
            );
          })}
          {series.flatMap((item) =>
            getSegments(item).map((points, index) => (
              <polyline
                key={`${item.key}-${index}`}
                fill="none"
                points={points}
                stroke={item.color}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />
            )),
          )}
          {timeLabelIndexes.map((index, labelIndex) => (
            <text
              key={`${index}-${labelIndex}`}
              x={x(index)}
              y={height - 20}
              fill="#91a096"
              fontSize="11"
              textAnchor={labelIndex === 0 ? "start" : labelIndex === timeLabelIndexes.length - 1 ? "end" : "middle"}
            >
              {samples[index] ? formatChartTime(samples[index].timestamp) : ""}
            </text>
          ))}
          <text
            fill="#91a096"
            fontSize="11"
            textAnchor="middle"
            transform={`translate(18 ${margin.top + plotHeight / 2}) rotate(-90)`}
          >
            {unit}
          </text>
          {rightUnit && (
            <text
              fill="#91a096"
              fontSize="11"
              textAnchor="middle"
              transform={`translate(${width - 14} ${margin.top + plotHeight / 2}) rotate(90)`}
            >
              {rightUnit}
            </text>
          )}
          {!hasValues && (
            <text x={width / 2} y={height / 2} fill="#91a096" fontSize="14" textAnchor="middle">
              Esperando mediciones numéricas…
            </text>
          )}
        </svg>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {series.map((item) => (
          <span className="inline-flex items-center gap-2 text-xs text-[#cbd4cd]" key={item.key}>
            <i className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
    </article>
  );
}

function formatTime(timestamp: number | null): string {
  if (timestamp === null) return "Esperando lectura";
  return new Intl.DateTimeFormat("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(timestamp);
}

export function LiveAnalysisPage({
  device,
  onGoToConnect,
}: {
  device: BluetoothPeripheral | null;
  onGoToConnect: () => void;
}) {
  const [readings, setReadings] = useState<LiveReading[]>([]);
  const [samples, setSamples] = useState<LiveSample[]>([]);
  const [extrema, setExtrema] = useState<LiveExtrema>(createEmptyExtrema);
  const [lastReadAt, setLastReadAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setSamples([]);
    setExtrema(createEmptyExtrema());
    setLastReadAt(null);
  }, [device?.id]);

  useEffect(() => {
    if (!device) return;
    const connectedDevice = device;
    let active = true;
    let timeoutId = 0;

    async function startReading() {
      try {
        const session = await openAirlyticsLiveReadings(connectedDevice);
        if (!active) return;

        const poll = async () => {
          const startedAt = Date.now();
          try {
            const nextReadings = await session.read();
            if (active) {
              const timestamp = Date.now();
              const sample = createLiveSample(nextReadings, timestamp);
              setReadings(nextReadings);
              setLastReadAt(timestamp);
              setSamples((current) => [...current, sample].slice(-MAX_SAMPLES));
              setExtrema((current) => updateExtrema(current, sample));
              setError("");
            }
          } catch (readError) {
            if (active) setError(readError instanceof Error ? readError.message : String(readError));
          } finally {
            if (active) {
              timeoutId = window.setTimeout(
                () => void poll(),
                Math.max(0, READ_INTERVAL_MS - (Date.now() - startedAt)),
              );
            }
          }
        };
        await poll();
      } catch (openError) {
        if (active) setError(openError instanceof Error ? openError.message : String(openError));
      }
    }

    void startReading();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [device, retry]);

  const parseErrors = samples.length ? samples[samples.length - 1].parseErrors : [];
  const latestSample = samples.length ? samples[samples.length - 1] : null;

  return (
    <section className="mx-auto mt-8 w-full max-w-[1120px] pb-8" aria-labelledby="live-analysis-heading">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">AIRLYTICS / BLUETOOTH LE</p>
          <h1 id="live-analysis-heading" className="text-3xl font-semibold tracking-[-1.3px]">
            Análisis en tiempo real
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#9aa79e]">
            Lectura automática de las características BLE cada 2 segundos.
          </p>
        </div>
        {device && (
          <p className="rounded-full border border-[#39b982]/25 bg-[#39b982]/[0.08] px-3 py-2 text-xs text-[#a6dfbf]">
            {device.name || "Dispositivo BLE conectado"}
          </p>
        )}
      </div>

      {!device ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.025] px-5 py-12 text-center">
          <h2 className="text-base font-semibold">Conecta tu dispositivo para ver las lecturas</h2>
          <p className="mt-2 text-sm text-[#91a096]">Las mediciones se leen directamente por Bluetooth LE.</p>
          <button className="primary-button mt-5" onClick={onGoToConnect} type="button">Ir a Conectar</button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#91a096]" role="status">
              Última lectura: {formatTime(lastReadAt)} · Gráficas de los últimos 6 minutos
            </p>
            <button className="secondary-button" onClick={() => setRetry((value) => value + 1)} type="button">
              Reintentar lectura
            </button>
          </div>
          {error && (
            <p className="mb-4 rounded-xl border border-[#ff9a89]/25 bg-[#ff9a89]/[0.07] p-4 text-sm text-[#ffab9d]" role="alert">
              {error}
            </p>
          )}
          {parseErrors.map((parseError) => (
            <p className="mb-3 text-xs text-[#ffab9d]" key={parseError} role="status">{parseError}</p>
          ))}
          <section className="mb-6" aria-labelledby="live-summary-heading">
            <div className="mb-3">
              <h2 id="live-summary-heading" className="text-sm font-semibold text-[#dce4dc]">
                Lectura actual y extremos
              </h2>
              <p className="mt-1 text-xs text-[#899a8f]">Mínimos y máximos desde que inició esta lectura.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {measurementCards.map(({ key, label, unit }) => (
                <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4" key={key}>
                  <p className="text-[10px] font-bold uppercase tracking-[1.1px] text-[#899a8f]">{label}</p>
                  <p className="mt-2 text-base font-semibold text-[#eff2eb]">
                    {formatMeasurement(latestSample?.[key] ?? null, unit)}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <p className="text-[#8fa096]">
                      Mín. <span className="text-[#cbd4cd]">{formatMeasurement(extrema[key].min, unit)}</span>
                    </p>
                    <p className="text-[#8fa096]">
                      Máx. <span className="text-[#cbd4cd]">{formatMeasurement(extrema[key].max, unit)}</span>
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <div className="mb-6 grid gap-5">
            <LiveTimeSeriesChart
              description="Concentraciones de partículas recibidas por BLE."
              samples={samples}
              series={particulateSeries}
              title="Material particulado"
              unit="µg/m³"
            />
            <LiveTimeSeriesChart
              description="Temperatura en el eje izquierdo y humedad en el derecho."
              rightUnit="%"
              samples={samples}
              series={environmentSeries}
              title="Temperatura y humedad"
              unit="°C"
            />
          </div>
          <details className="rounded-2xl border border-white/10 bg-[#111d17] p-4 sm:p-5">
            <summary className="cursor-pointer text-sm font-semibold">Mostrar datos crudos (UUID y contenido)</summary>
            <div className="mt-4 overflow-hidden rounded-xl border border-white/10">
              <div className="grid grid-cols-[minmax(105px,0.3fr)_minmax(0,1fr)] border-b border-white/10 bg-white/[0.035] px-4 py-3 text-[10px] font-bold uppercase tracking-[1.2px] text-[#899a8f] sm:px-6">
                <span>UUID</span>
                <span>Contenido</span>
              </div>
              {Object.entries(contents).map(([uuid, description]) => {
                const reading = readings.find((item) => item.uuid === uuid);
                return (
                  <article
                    className="grid grid-cols-[minmax(105px,0.3fr)_minmax(0,1fr)] gap-3 border-b border-white/[0.07] px-4 py-4 last:border-b-0 sm:gap-5 sm:px-6"
                    key={uuid}
                  >
                    <code className="pt-0.5 text-xs font-semibold text-[#a6dfbf]">{uuid}</code>
                    <div className="min-w-0">
                      <p className="mb-2 text-[11px] leading-5 text-[#899a8f]">{description}</p>
                      {reading?.error ? (
                        <p className="text-xs text-[#ffab9d]" role="status">{reading.error}</p>
                      ) : (
                        <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-[#0b1410] p-3 font-mono text-xs leading-5 text-[#dce4dc]">
                          {reading?.content ?? "Esperando primera lectura…"}
                        </pre>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
