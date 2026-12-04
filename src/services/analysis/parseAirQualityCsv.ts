export type AirQualityRecord = {
  time: number;
  utcTimestamp: number | null;
  timeLabel: string;
  session: string | null;
  pm1: number | null;
  pm25: number | null;
  pm10: number | null;
  temperature: number | null;
  humidity: number | null;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  pressure: number | null;
  satellites: number | null;
  hdop: number | null;
  gpsAge: number | null;
  pmsAge: number | null;
  errorMask: number | null;
  firmware: string | null;
};

function detectDelimiter(headerLine: string): string {
  const counts = new Map<string, number>([[",", 0], [";", 0], ["\t", 0]]);
  let quoted = false;
  for (let index = 0; index < headerLine.length; index += 1) {
    const character = headerLine[index];
    if (character === '"' && headerLine[index + 1] === '"') {
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && counts.has(character)) {
      counts.set(character, (counts.get(character) ?? 0) + 1);
    }
  }
  return [...counts].sort((left, right) => right[1] - left[1])[0][0];
}

function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  row.push(field);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  if (quoted) throw new Error("El CSV termina dentro de un campo entre comillas.");
  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function parseNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const number = Number(value.trim().replace(",", "."));
  return Number.isFinite(number) ? number : null;
}

function parseDate(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const timestamp = Date.parse(value.trim());
  return Number.isFinite(timestamp) ? timestamp : null;
}

function displayTime(timestamp: number | null, elapsed: number | null, index: number): string {
  if (timestamp !== null) {
    return new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "UTC",
      hourCycle: "h23",
    }).format(timestamp);
  }
  if (elapsed !== null) return `${(elapsed / 1000).toFixed(0)} s`;
  return `Muestra ${index + 1}`;
}

export function parseAirQualityCsv(text: string): AirQualityRecord[] {
  const cleanText = text.replace(/^\uFEFF/, "");
  const firstLine = cleanText.split(/\r?\n/, 1)[0] ?? "";
  if (!firstLine.trim()) throw new Error("El CSV está vacío.");

  const rows = parseCsv(cleanText, detectDelimiter(firstLine));
  if (rows.length < 2) throw new Error("El CSV debe incluir encabezados y al menos una fila de datos.");

  const headers = rows[0].map(normalizeHeader);
  const headerIndexes = new Map(headers.map((header, index) => [header, index]));
  const getText = (row: string[], aliases: string[]): string | null => {
    for (const alias of aliases) {
      const column = headerIndexes.get(alias);
      const value = column === undefined ? "" : row[column]?.trim() ?? "";
      if (value !== "") return value;
    }
    return null;
  };
  const getNumber = (row: string[], aliases: string[]): number | null => {
    const value = getText(row, aliases);
    return value === null ? null : parseNumber(value);
  };

  const records = rows.slice(1).map((row, index): AirQualityRecord | null => {
    const dateTimestamp = parseDate(getText(row, ["utc", "timestamp", "datetime", "fecha", "time"]) ?? undefined);
    const elapsed = getNumber(row, ["tms", "elapsedms", "millis"]);
    const time = dateTimestamp ?? elapsed ?? index;
    const record: AirQualityRecord = {
      time,
      utcTimestamp: dateTimestamp,
      timeLabel: displayTime(dateTimestamp, elapsed, index),
      session: getText(row, ["sesion", "session", "sessionid"]),
      pm1: getNumber(row, ["pm1", "pm10micron"]),
      pm25: getNumber(row, ["pm25", "pm2_5"]),
      pm10: getNumber(row, ["pm10"]),
      temperature: getNumber(row, ["tempambc", "temperature", "temp", "tempdhtc"]),
      humidity: getNumber(row, ["humambpct", "humidity", "humedad", "humdhtpct"]),
      latitude: getNumber(row, ["lat", "latitude"]),
      longitude: getNumber(row, ["lon", "lng", "longitude"]),
      altitude: getNumber(row, ["altm", "alt", "altitude", "elevation"]),
      pressure: getNumber(row, ["pres hpa", "preshpa", "pressure", "pressurehpa"]),
      satellites: getNumber(row, ["sats", "satellites"]),
      hdop: getNumber(row, ["hdop"]),
      gpsAge: getNumber(row, ["gpsedadms"]),
      pmsAge: getNumber(row, ["pmsedadms"]),
      errorMask: getNumber(row, ["errmask", "errormask"]),
      firmware: getText(row, ["fw", "firmware"]),
    };
    const hasMeasurement = [
      record.pm1,
      record.pm25,
      record.pm10,
      record.temperature,
      record.humidity,
      record.latitude,
      record.longitude,
      record.altitude,
    ].some((value) => value !== null);
    return hasMeasurement ? record : null;
  });

  const validRecords = records.filter((record): record is AirQualityRecord => record !== null);
  if (validRecords.length === 0) {
    throw new Error("No se encontraron mediciones reconocibles. Revisa los encabezados del CSV.");
  }
  return validRecords;
}
