import { Request, Response } from "express";
import { startFfmpegHls } from "../services/ffmpeg.service";
import {
  getActiveStream,
  listActiveStreams,
  removeActiveStream,
  setActiveStream,
  updateActiveStreamStatus,
} from "../services/stream-registry.service";

function getParamAsString(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0]?.trim() || "";
  }

  return typeof value === "string" ? value.trim() : "";
}

export function listStreamsController(_req: Request, res: Response) {
  return res.status(200).json({
    ok: true,
    items: listActiveStreams(),
  });
}

export function startStreamController(req: Request, res: Response) {
  try {
    const body = (req.body ?? {}) as {
      channelId?: string;
      sourceUrl?: string;
    };

    const channelId =
      typeof body.channelId === "string" ? body.channelId.trim() : "";
    const sourceUrl =
      typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";

    if (!channelId || !sourceUrl) {
      return res.status(400).json({
        ok: false,
        message: "channelId y sourceUrl son obligatorios",
      });
    }

    const existing = getActiveStream(channelId);

    if (existing) {
      return res.status(200).json({
        ok: true,
        channelId,
        sourceUrl,
        message: "El canal ya estaba iniciado",
      });
    }

    const process = startFfmpegHls(channelId, sourceUrl);

    setActiveStream({
      channelId,
      sourceUrl,
      startedAt: Date.now(),
      status: "starting",
      process,
    });

    process.on("spawn", () => {
      updateActiveStreamStatus(channelId, "running");
    });

    process.on("exit", () => {
      updateActiveStreamStatus(channelId, "stopped");
      removeActiveStream(channelId);
    });

    process.on("error", () => {
      updateActiveStreamStatus(channelId, "error");
    });

    return res.status(200).json({
      ok: true,
      channelId,
      sourceUrl,
      streamUrl: `http://10.254.1.11:4001/hls/${channelId}/index.m3u8`,
      message: "Canal iniciado correctamente",
    });
  } catch (error) {
    console.error("[ERROR] Error iniciando stream", error);

    return res.status(500).json({
      ok: false,
      message: "Error iniciando stream",
    });
  }
}

export function stopStreamController(req: Request, res: Response) {
  try {
    const channelId = getParamAsString(req.params.channelId);

    if (!channelId) {
      return res.status(400).json({
        ok: false,
        message: "channelId es obligatorio",
      });
    }

    const existing = getActiveStream(channelId);

    if (!existing) {
      return res.status(404).json({
        ok: false,
        message: "Canal no encontrado en ejecución",
      });
    }

    existing.process.kill("SIGTERM");
    updateActiveStreamStatus(channelId, "stopped");
    removeActiveStream(channelId);

    return res.status(200).json({
      ok: true,
      channelId,
      message: "Canal detenido correctamente",
    });
  } catch (error) {
    console.error("[ERROR] Error deteniendo stream", error);

    return res.status(500).json({
      ok: false,
      message: "Error deteniendo stream",
    });
  }
}