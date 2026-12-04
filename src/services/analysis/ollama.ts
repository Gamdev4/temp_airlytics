export type OllamaMessage = {
  role: "user" | "assistant";
  content: string;
};

type OllamaModelResponse = {
  models?: { name?: unknown }[];
};

type OllamaChatResponse = {
  message?: { content?: unknown };
  error?: unknown;
};

function getApiUrl(baseUrl: string, path: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Introduce una dirección válida para Ollama.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("La dirección de Ollama debe usar HTTP o HTTPS.");
  }
  return `${url.href.replace(/\/+$/, "")}${path}`;
}

async function getErrorMessage(response: Response): Promise<string> {
  const body = await response.text();
  if (body) {
    try {
      const parsed: unknown = JSON.parse(body);
      if (typeof parsed === "object" && parsed !== null && "error" in parsed) {
        const error = parsed.error;
        if (typeof error === "string") return error;
      }
    } catch {
      return body;
    }
    return body;
  }
  return `${response.status} ${response.statusText}`;
}

function connectionError(error: unknown): Error {
  if (error instanceof TypeError) {
    return new Error(
      "No se pudo conectar con Ollama. Confirma que esté ejecutándose y que permita conexiones desde Airlytics.",
    );
  }
  return error instanceof Error ? error : new Error(String(error));
}

export async function getOllamaModels(baseUrl: string): Promise<string[]> {
  try {
    const response = await fetch(getApiUrl(baseUrl, "/api/tags"));
    if (!response.ok) {
      throw new Error(`Ollama respondió con un error: ${await getErrorMessage(response)}`);
    }
    const data: OllamaModelResponse = await response.json();
    return (data.models ?? [])
      .map((model) => model.name)
      .filter((name): name is string => typeof name === "string");
  } catch (error) {
    throw connectionError(error);
  }
}

export async function askOllama(
  baseUrl: string,
  model: string,
  systemPrompt: string,
  messages: OllamaMessage[],
): Promise<string> {
  try {
    const response = await fetch(getApiUrl(baseUrl, "/api/chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
      }),
    });
    if (!response.ok) {
      throw new Error(`Ollama respondió con un error: ${await getErrorMessage(response)}`);
    }
    const data: OllamaChatResponse = await response.json();
    if (typeof data.message?.content !== "string") {
      throw new Error(
        typeof data.error === "string" ? data.error : "Ollama devolvió una respuesta vacía o inválida.",
      );
    }
    return data.message.content;
  } catch (error) {
    throw connectionError(error);
  }
}
