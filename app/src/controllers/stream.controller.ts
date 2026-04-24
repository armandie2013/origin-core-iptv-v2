import fs from "fs";
import { Request, Response } from "express";
import { logger } from "../lib/logger";
import { startFfmpegHls } from "../services/ffmpeg.service";
import { getChannelPlaylistPath } from "../services/hls-path.service";
import {
  getActiveStream,
  listActiveStreams,
  removeActiveStream,
  setActiveStream,
  updateActiveStreamStatus,
} from "../services/stream-registry.service";
import { env } from "../config/env";

async function waitForPlaylistReady(
  playlistPath: string,
  timeoutMs = 15000,
  intervalMs = 500
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (fs.existsSync(playlistPath)) {
      const content = fs.readFileSync(playlistPath, "utf8");

      if (content.includes("#EXTM3U")) {
        return true;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return false;
}

export async function startStreamController(req: Request, res: Response) {
  try {
    const body = (req.body ?? {}) as {
      channelId?: string;
      sourceUrl?: string;
    };

    const channelId = typeof body.channelId === "string" ? body.channelId.trim() : "";
    const sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";

    if (!channelId || !sourceUrl) {
      return res.status(400).json({
        ok: false,
        message: "channelId y sourceUrl son obligatorios",
        receivedBody: req.body ?? null,
      });
    }

    const existing = getActiveStream(channelId);

    if (existing) {
      return res.status(200).json({
        ok: true,
        message: "El canal ya estaba iniciado",
        channelId,
        pid: existing.process.pid,
        status: existing.status,
      });
    }

    const process = startFfmpegHls(channelId, sourceUrl);

    setActiveStream({
      channelId,
      sourceUrl,
      process,
      startedAt: Date.now(),
      status: "starting",
    });

    process.on("exit", () => {
      updateActiveStreamStatus(channelId, "stopped");
      removeActiveStream(channelId);
    });

    const playlistPath = getChannelPlaylistPath(channelId);
    const ready = await waitForPlaylistReady(playlistPath, 15000, 500);

    if (!ready) {
      updateActiveStreamStatus(channelId, "error");

      return res.status(504).json({
        ok: false,
        message: "FFmpeg no generó el playlist a tiempo",
        channelId,
      });
    }

    updateActiveStreamStatus(channelId, "running");

    return res.status(200).json({
      ok: true,
      channelId,
      sourceUrl,
      streamUrl: `${env.PUBLIC_BASE_URL}/hls/${channelId}/index.m3u8`,
      message: "Canal iniciado correctamente",
    });
  } catch (error) {
    logger.error("Error iniciando stream", error);

    return res.status(500).json({
      ok: false,
      message: "Error interno iniciando stream",
    });
  }
}

export function stopStreamController(req: Request, res: Response) {
  try {
    const { channelId } = req.params;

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
        message: "Canal no encontrado en streams activos",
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
    logger.error("Error deteniendo stream", error);

    return res.status(500).json({
      ok: false,
      message: "Error interno deteniendo stream",
    });
  }
}

export function listStreamsController(_req: Request, res: Response) {
  return res.status(200).json({
    ok: true,
    items: listActiveStreams(),
  });
}