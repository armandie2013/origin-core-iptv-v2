import dotenv from "dotenv";

dotenv.config();

function parseKnownEdges(value: string | undefined) {
  if (!value) return [];

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [ip, code] = item.split(":").map((part) => part.trim());

      return {
        ip,
        code: code || ip,
      };
    })
    .filter((item) => item.ip);
}

export const env = {
  APP_PORT: Number(process.env.APP_PORT || 4010),

  NODE_NAME: process.env.NODE_NAME || "Origin Central V2",
  NODE_CODE: process.env.NODE_CODE || "ORIGIN-CENTRAL-V2",

  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL || "http://localhost:4001",

  /**
   * Fuente real.
   * Para Tvheadend / equipo satelital:
   * http://172.16.0.11:9981/stream/channelid/:channelId?profile=pass
   */
  SOURCE_BASE_URL: process.env.SOURCE_BASE_URL || "http://172.16.0.11:9981",
  SOURCE_PROFILE: process.env.SOURCE_PROFILE || "pass",

  /**
   * Logs del Nginx Origin para el panel.
   */
  ORIGIN_ACCESS_LOG:
    process.env.ORIGIN_ACCESS_LOG || "/var/log/nginx/origin_access.log",

  ORIGIN_LOG_MAX_BYTES: Number(process.env.ORIGIN_LOG_MAX_BYTES || 2_000_000),

  /**
   * Relay interno:
   * - El Origin abre una sola conexión a la fuente por canal.
   * - Edges/clientes se cuelgan de ese flujo local.
   * - RELAY_IDLE_CLOSE_MS controla cuándo cerrar canales sin clientes.
   *
   * RELAY_IDLE_CLOSE_MS=0
   *   No cierra nunca canales sin clientes.
   *
   * RELAY_IDLE_CLOSE_MS=10800000
   *   Cierra canales sin clientes después de 3 horas.
   */
  RELAY_RECONNECT_MS: Number(process.env.RELAY_RECONNECT_MS || 3000),
  RELAY_IDLE_CLOSE_MS: Number(process.env.RELAY_IDLE_CLOSE_MS || 0),

  /**
   * Para identificar Edges conocidos en el panel.
   * Ejemplo:
   * KNOWN_EDGES=10.254.1.15:EDGE-ANCASTI-01,10.254.1.20:EDGE-CAPITAL-01
   */
  KNOWN_EDGES: parseKnownEdges(process.env.KNOWN_EDGES),

  HLS_ROOT: process.env.HLS_ROOT || "",
  FFMPEG_PATH: process.env.FFMPEG_PATH || "ffmpeg",
};