import { useRef, useState, type ChangeEvent } from "react";
import {
  parseAirQualityCsv,
  type AirQualityRecord,
} from "../services/analysis/parseAirQualityCsv";
import { LocalAnalysisChat } from "./LocalAnalysisChat";

type MeasurementKey = "pm1" | "pm25" | "pm10" | "temperature" | "humidity";
type Axis = "left" | "right";

type ChartSeries = {
  key: MeasurementKey;
  label: string;
  color: string;
  axis?: Axis;
};

const particulateSeries: ChartSeries[] = [
  { key: "pm1", label: "PM1.0", color: "#f6b58c" },
  { key: "pm25", label: "PM2.5", color: "#78d6a0" },
  { key: "pm10", label: "PM10", color: "#79bce8" },
];

const environmentSeries: ChartSeries[] = [
  { key: "temperature", label: "Temperatura", color: "#f6b58c" },
  { key: "humidity", label: "Humedad", color: "#79bce8", axis: "right" },
];

function formatNumber(value: number | null, digits = 1): string {
  return value === null
    ? "—"
    : new Intl.NumberFormat("es-MX", { maximumFractionDigits: digits }).format(value);
}

function getLatest(
  records: AirQualityRecord[],
  selector: (record: AirQualityRecord) => number | null,
): number | null {
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const value = selector(records[index]);
    if (value !== null) return value;
  }
  return null;
}

function getMean(records: AirQualityRecord[], selector: (record: AirQualityRecord) => number | null): number | null {
  const values = records.map(selector).filter((value): value is number => value !== null);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function getRange(records: AirQualityRecord[], selector: (record: AirQualityRecord) => number | null) {
  const values = records.map(selector).filter((value): value is number => value !== null);
  if (!values.length) return null;
  return { min: Math.min(...values), max: Math.max(...values), mean: values.reduce((sum, value) => sum + value, 0) / values.length };
}

function formatLocation(latitude: number | null, longitude: number | null): string {
  if (latitude === null || longitude === null) return "Sin datos GPS";
  return `${formatNumber(latitude, 6)}, ${formatNumber(longitude, 6)}`;
}

function formatTimeRange(records: AirQualityRecord[]): string {
  if (!records.length) return "—";
  const first = records[0];
  const last = records[records.length - 1];
  if (first.utcTimestamp !== null && last.utcTimestamp !== null) {
    const formatUtc = (timestamp: number) => new Intl.DateTimeFormat("es-MX", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "UTC",
      hourCycle: "h23",
    }).format(timestamp);
    return `${formatUtc(first.utcTimestamp)} — ${formatUtc(last.utcTimestamp)} UTC`;
  }
  return `${first.timeLabel} — ${last.timeLabel}`;
}

function safeFileName(value: string): string {
  return value
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "analisis";
}

function downloadBlob(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

type TimeSeriesChartProps = {
  title: string;
  description: string;
  unit: string;
  rightUnit?: string;
  rows: AirQualityRecord[];
  series: ChartSeries[];
  fileBaseName: string;
};

function TimeSeriesChart({
  title,
  description,
  unit,
  rightUnit,
  rows,
  series,
  fileBaseName,
}: TimeSeriesChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [downloadError, setDownloadError] = useState("");
  const width = 920;
  const height = 340;
  const margin = { top: 20, right: rightUnit ? 70 : 24, bottom: 52, left: 72 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const activeAxes: Axis[] = rightUnit ? ["left", "right"] : ["left"];
  const domains = new Map<Axis, { min: number; max: number }>();

  for (const axis of activeAxes) {
    const values = rows.flatMap((row) =>
      series
        .filter((item) => (item.axis ?? "left") === axis)
        .map((item) => row[item.key])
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

  const sampleStride = Math.max(1, Math.ceil(rows.length / 1200));
  const chartRows = rows
    .map((record, index) => ({ record, index }))
    .filter(({ index }) => index % sampleStride === 0 || index === rows.length - 1);
  const x = (index: number) => margin.left + (rows.length <= 1 ? 0 : (index / (rows.length - 1)) * plotWidth);
  const y = (value: number, axis: Axis) => {
    const domain = domains.get(axis) ?? { min: 0, max: 1 };
    return margin.top + ((domain.max - value) / (domain.max - domain.min)) * plotHeight;
  };
  const hasValues = series.some((item) => rows.some((record) => record[item.key] !== null));

  async function saveChart(format: "svg" | "png") {
    const svg = svgRef.current;
    if (!svg) return;
    setDownloadError("");
    try {
      const serialized = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
      if (format === "svg") {
        downloadBlob(svgBlob, `${fileBaseName}_${safeFileName(title)}.svg`);
        return;
      }

      const imageUrl = URL.createObjectURL(svgBlob);
      try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("No se pudo preparar la gráfica para descargar."));
          image.src = imageUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = width * 2;
        canvas.height = height * 2;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("El navegador no permite exportar la gráfica como PNG.");
        context.scale(2, 2);
        context.drawImage(image, 0, 0, width, height);
        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error("No se pudo crear el archivo PNG."));
          }, "image/png");
        });
        downloadBlob(pngBlob, `${fileBaseName}_${safeFileName(title)}.png`);
      } finally {
        URL.revokeObjectURL(imageUrl);
      }
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-[#111d17] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-xs text-[#95a49a]">{description}</p>
        </div>
        <div className="flex gap-2">
          <button className="secondary-button" onClick={() => void saveChart("svg")} type="button">SVG</button>
          <button className="secondary-button" onClick={() => void saveChart("png")} type="button">PNG</button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl bg-[#0b1410]">
        <svg
          ref={svgRef}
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
          {series.map((item) => {
            const axis = item.axis ?? "left";
            const points = chartRows.flatMap(({ record, index }) => {
              const value = record[item.key];
              return value === null ? [] : [`${x(index)},${y(value, axis)}`];
            });
            return points.length > 0 ? (
              <polyline
                key={item.key}
                fill="none"
                points={points.join(" ")}
                stroke={item.color}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />
            ) : null;
          })}
          {[0, Math.floor((rows.length - 1) / 2), rows.length - 1].map((index, labelIndex) => (
            <text
              key={`${index}-${labelIndex}`}
              x={x(index)}
              y={height - 20}
              fill="#91a096"
              fontSize="11"
              textAnchor={labelIndex === 0 ? "start" : labelIndex === 2 ? "end" : "middle"}
            >
              {rows[index]?.timeLabel ?? ""}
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
              El archivo no contiene estas mediciones.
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
      {downloadError && <p className="form-error mt-3" role="alert">{downloadError}</p>}
    </article>
  );
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
      <p className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#899a8f]">{label}</p>
      <p className="mt-2 break-words text-base font-semibold text-[#eff2eb]">{value}</p>
      {detail && <p className="mt-1 text-xs text-[#8fa096]">{detail}</p>}
    </article>
  );
}

export function AnalysisPage() {
  const [records, setRecords] = useState<AirQualityRecord[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError("");
    setRecords(null);
    setFileName(file.name);
    try {
      const parsed = parseAirQualityCsv(await file.text());
      setRecords(parsed);
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : String(parseError));
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  const latest = records ? [...records].reverse().find((record) =>
    record.latitude !== null ||
    record.altitude !== null ||
    record.temperature !== null ||
    record.humidity !== null,
  ) : undefined;
  const sessionId = records?.find((record) => record.session)?.session ?? "—";
  const validParticulateSamples = records?.filter((record) =>
    record.pm1 !== null || record.pm25 !== null || record.pm10 !== null,
  ).length ?? 0;
  const timeRange = records ? formatTimeRange(records) : "";
  const baseFileName = safeFileName(fileName);

  return (
    <section className="mx-auto mt-8 w-full max-w-[1120px] pb-8" aria-labelledby="analysis-heading">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">AIRLYTICS / DATOS LOCALES</p>
          <h1 id="analysis-heading" className="text-3xl font-semibold tracking-[-1.3px]">Análisis ambiental</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#9aa79e]">
            Carga un CSV del dispositivo para comparar partículas, clima y ubicación. El archivo se procesa localmente.
          </p>
        </div>
        <label className="primary-button cursor-pointer">
          {loading ? "Leyendo CSV…" : records ? "Cambiar CSV" : "Subir CSV"}
          <input
            accept=".csv,text/csv"
            className="sr-only"
            disabled={loading}
            onChange={(event) => void handleFileChange(event)}
            type="file"
          />
        </label>
      </div>

      {error && <p className="mb-5 rounded-xl border border-[#ff9a89]/25 bg-[#ff9a89]/[0.07] p-4 text-sm text-[#ffab9d]" role="alert">{error}</p>}
      {!records && !error && (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.025] px-5 py-12 text-center">
          <p className="text-2xl" aria-hidden="true">⌁</p>
          <h2 className="mt-3 text-base font-semibold">Carga un archivo CSV</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#91a096]">
            Se aceptan columnas de fecha, PM1.0, PM2.5, PM10, temperatura, humedad, latitud, longitud y altitud.
          </p>
          <p className="mt-3 text-xs text-[#718078]">No se sube el archivo a ningún servidor.</p>
        </div>
      )}

      {records && latest && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3">
            <p className="min-w-0 truncate text-sm font-medium">{fileName}</p>
            <p className="text-xs text-[#91a096]">{records.length} registros · {validParticulateSamples} con PM · Sesión {sessionId}</p>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-[#dce4dc]">Resumen de la sesión</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryCard label="Periodo UTC" value={timeRange} detail={`${records.length} muestras válidas`} />
              <SummaryCard
                label="Ubicación GPS"
                value={formatLocation(getLatest(records, (record) => record.latitude), getLatest(records, (record) => record.longitude))}
                detail={`HDOP ${formatNumber(getLatest(records, (record) => record.hdop), 2)} · ${formatNumber(getLatest(records, (record) => record.satellites), 0)} satélites`}
              />
              <SummaryCard label="Altitud" value={`${formatNumber(getLatest(records, (record) => record.altitude), 1)} m`} detail="Último dato GPS disponible" />
              <SummaryCard label="Temperatura media" value={`${formatNumber(getMean(records, (record) => record.temperature))} °C`} detail={`Última: ${formatNumber(getLatest(records, (record) => record.temperature))} °C`} />
              <SummaryCard label="Humedad media" value={`${formatNumber(getMean(records, (record) => record.humidity))} %`} detail={`Última: ${formatNumber(getLatest(records, (record) => record.humidity))} %`} />
              <SummaryCard label="Presión" value={`${formatNumber(getLatest(records, (record) => record.pressure), 1)} hPa`} detail={`Edad GPS: ${formatNumber(getLatest(records, (record) => record.gpsAge), 0)} ms`} />
            </div>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-[#dce4dc]">Resumen de partículas (µg/m³)</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {particulateSeries.map((series) => {
                const range = getRange(records, (record) => record[series.key]);
                return (
                  <SummaryCard
                    key={series.key}
                    label={series.label}
                    value={range ? `${formatNumber(range.mean)} promedio` : "Sin datos"}
                    detail={range ? `Mín. ${formatNumber(range.min)} · Máx. ${formatNumber(range.max)}` : undefined}
                  />
                );
              })}
            </div>
          </div>

          <TimeSeriesChart
            description="Comparación de las concentraciones registradas durante la sesión."
            fileBaseName={baseFileName}
            rows={records}
            series={particulateSeries}
            title="Material particulado a través del tiempo"
            unit="µg/m³"
          />
          <TimeSeriesChart
            description="Temperatura en el eje izquierdo y humedad en el eje derecho."
            fileBaseName={baseFileName}
            rightUnit="%"
            rows={records}
            series={environmentSeries}
            title="Temperatura y humedad"
            unit="°C"
          />

          <details className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
            <summary className="cursor-pointer text-sm font-semibold">Más datos del dispositivo</summary>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard label="Longitud" value={`${formatNumber(getLatest(records, (record) => record.longitude), 6)}°`} />
              <SummaryCard label="Edad PMS" value={`${formatNumber(getLatest(records, (record) => record.pmsAge), 0)} ms`} />
              <SummaryCard label="Máscara de error" value={formatNumber(getLatest(records, (record) => record.errorMask), 0)} />
              <SummaryCard label="Firmware" value={latest.firmware ?? "—"} />
            </div>
          </details>
        </div>
      )}
      {records && (
        <div className="mt-6">
          <LocalAnalysisChat records={records} />
        </div>
      )}
    </section>
  );
}
