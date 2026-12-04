import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AirQualityRecord } from "../services/analysis/parseAirQualityCsv";
import { askOllama, getOllamaModels, type OllamaMessage } from "../services/analysis/ollama";

type Measurement = "pm1" | "pm25" | "pm10" | "temperature" | "humidity";

const measurements: { key: Measurement; label: string; unit: string }[] = [
  { key: "pm1", label: "PM1.0", unit: "µg/m³" },
  { key: "pm25", label: "PM2.5", unit: "µg/m³" },
  { key: "pm10", label: "PM10", unit: "µg/m³" },
  { key: "temperature", label: "Temperatura", unit: "°C" },
  { key: "humidity", label: "Humedad", unit: "%" },
];

function buildDatasetContext(records: AirQualityRecord[]): string {
  const statistics = Object.fromEntries(
    measurements.map(({ key, unit }) => {
      const values = records
        .map((record) => record[key])
        .filter((value): value is number => value !== null);
      return [
        key,
        values.length
          ? {
              unit,
              samples: values.length,
              mean: values.reduce((sum, value) => sum + value, 0) / values.length,
              min: values.reduce((minimum, value) => Math.min(minimum, value), Infinity),
              max: values.reduce((maximum, value) => Math.max(maximum, value), -Infinity),
            }
          : null,
      ];
    }),
  );
  const sampleCount = Math.min(records.length, 20);
  const samples = Array.from({ length: sampleCount }, (_, index) => {
    const record = records[
      sampleCount === 1 ? 0 : Math.round((index * (records.length - 1)) / (sampleCount - 1))
    ];
    return {
      time: record.timeLabel,
      pm1: record.pm1,
      pm25: record.pm25,
      pm10: record.pm10,
      temperature: record.temperature,
      humidity: record.humidity,
    };
  });

  return JSON.stringify({
    recordCount: records.length,
    period: records.length ? `${records[0].timeLabel} — ${records[records.length - 1].timeLabel}` : null,
    statistics,
    samples,
  });
}

function formatChatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function LocalAnalysisChat({ records }: { records: AirQualityRecord[] }) {
  const [baseUrl, setBaseUrl] = useState("http://localhost:11434");
  const [model, setModel] = useState("llama3.2");
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [connectionStatus, setConnectionStatus] = useState("Comprueba que Ollama esté activo.");
  const [messages, setMessages] = useState<OllamaMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const conversationRef = useRef<HTMLDivElement>(null);

  async function refreshModels() {
    setLoadingModels(true);
    setConnectionStatus("Conectando con Ollama…");
    setError("");
    try {
      const models = await getOllamaModels(baseUrl);
      setAvailableModels(models);
      setConnectionStatus(
        models.length
          ? `${models.length} ${models.length === 1 ? "modelo disponible" : "modelos disponibles"}`
          : "Conectado, pero no hay modelos instalados.",
      );
    } catch (refreshError) {
      setAvailableModels([]);
      setConnectionStatus("No se pudo conectar.");
      setError(formatChatError(refreshError));
    } finally {
      setLoadingModels(false);
    }
  }

  useEffect(() => {
    void refreshModels();
  }, []);

  useEffect(() => {
    conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    setMessages([]);
    setError("");
  }, [records]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || sending) return;
    if (records.length === 0) {
      setError("Carga primero un CSV para poder analizar sus mediciones.");
      return;
    }
    if (!model.trim()) {
      setError("Indica el nombre de un modelo de Ollama.");
      return;
    }

    const priorMessages = messages;
    const conversation = [...priorMessages, { role: "user" as const, content: question }];
    setMessages(conversation);
    setDraft("");
    setSending(true);
    setError("");
    try {
      const answer = await askOllama(
        baseUrl,
        model.trim(),
        `Eres un asistente de análisis de calidad del aire. Responde en español, de forma clara y prudente. Analiza únicamente los datos proporcionados; no inventes mediciones ni afirmes diagnósticos médicos. Aclara cuando una conclusión no pueda obtenerse de los datos. El resumen de mediciones está en JSON:\n${buildDatasetContext(records)}`,
        conversation,
      );
      setMessages([...conversation, { role: "assistant", content: answer }]);
    } catch (chatError) {
      setMessages(priorMessages);
      setDraft(question);
      setError(formatChatError(chatError));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#111d17]" aria-labelledby="ai-analysis-heading">
      <div className="border-b border-white/10 px-4 py-5 sm:px-6">
        <p className="mb-2 text-[10px] font-bold tracking-[1.8px] text-[#91a599]">ASISTENTE LOCAL</p>
        <h2 id="ai-analysis-heading" className="text-xl font-semibold tracking-tight">Analiza tus datos con IA</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#9aa79e]">
          Pregunta sobre tendencias, promedios o cambios en las mediciones. La consulta usa Ollama y un resumen de este CSV.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,0.65fr)_auto] sm:items-end">
          <label className="grid gap-1.5 text-xs text-[#9aa79e]">
            Servidor Ollama
            <input
              className="min-h-10 rounded-lg border border-white/10 bg-[#0b1410] px-3 text-sm text-[#eff2eb] outline-none focus:border-[#f6b58c]/70"
              onChange={(event) => setBaseUrl(event.target.value)}
              spellCheck={false}
              type="url"
              value={baseUrl}
            />
          </label>
          <label className="grid gap-1.5 text-xs text-[#9aa79e]">
            Modelo
            <input
              className="min-h-10 rounded-lg border border-white/10 bg-[#0b1410] px-3 text-sm text-[#eff2eb] outline-none focus:border-[#f6b58c]/70"
              list="ollama-model-list"
              onChange={(event) => setModel(event.target.value)}
              placeholder="p. ej. llama3.2"
              value={model}
            />
            <datalist id="ollama-model-list">
              {availableModels.map((availableModel) => <option key={availableModel} value={availableModel} />)}
            </datalist>
          </label>
          <button
            className="secondary-button min-h-10"
            disabled={loadingModels}
            onClick={() => void refreshModels()}
            type="button"
          >
            {loadingModels ? "Conectando…" : "Comprobar"}
          </button>
        </div>
        <p className="mt-2 text-xs text-[#87978d]" role="status">{connectionStatus}</p>
      </div>

      <div
        ref={conversationRef}
        aria-live="polite"
        className="flex max-h-[360px] min-h-52 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-6"
        role="log"
        aria-label="Conversación de análisis"
      >
        {messages.length === 0 && (
          <div className="m-auto max-w-md text-center">
            <p className="text-sm font-medium text-[#dce4dc]">
              {records.length ? "¿Qué te gustaría entender de esta sesión?" : "Carga un CSV para iniciar el análisis."}
            </p>
            <p className="mt-2 text-xs leading-5 text-[#87978d]">
              {records.length
                ? "Por ejemplo: «¿Cómo varió el PM2.5?» o «Resume las condiciones ambientales»."
                : "Después podrás conversar con un modelo local sobre sus mediciones."}
            </p>
          </div>
        )}
        {messages.map((message, index) => (
          <article
            className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
              message.role === "user"
                ? "self-end rounded-br-sm bg-[#274d3a] text-[#eff5ed]"
                : "self-start rounded-bl-sm border border-white/10 bg-[#0b1410] text-[#dce4dc]"
            }`}
            key={`${index}-${message.role}`}
          >
            {message.content}
          </article>
        ))}
        {sending && (
          <p className="self-start rounded-2xl border border-white/10 bg-[#0b1410] px-4 py-3 text-sm text-[#9aa79e]">
            El modelo está preparando una respuesta…
          </p>
        )}
      </div>

      <form className="border-t border-white/10 px-4 py-4 sm:px-6" onSubmit={(event) => void handleSubmit(event)}>
        {error && <p className="mb-3 text-sm text-[#ffab9d]" role="alert">{error}</p>}
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="analysis-chat-input">Escribe una pregunta sobre el CSV</label>
          <textarea
            className="min-h-12 flex-1 resize-y rounded-xl border border-white/10 bg-[#0b1410] px-3 py-3 text-sm text-[#eff2eb] outline-none placeholder:text-[#718078] focus:border-[#f6b58c]/70 disabled:opacity-60"
            disabled={sending || records.length === 0}
            id="analysis-chat-input"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={records.length ? "Escribe tu pregunta… (Enter para enviar)" : "Carga un CSV para habilitar el chat"}
            rows={2}
            value={draft}
          />
          <button className="primary-button min-h-12" disabled={sending || !draft.trim() || records.length === 0} type="submit">
            {sending ? "Analizando…" : "Enviar"}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-5 text-[#718078]">
          Se envían a la dirección configurada estadísticas y hasta 20 muestras, no el archivo CSV original. No incluyas información personal en tus preguntas.
        </p>
      </form>
    </section>
  );
}
