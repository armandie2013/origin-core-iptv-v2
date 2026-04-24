import { Request, Response } from "express";
import { env } from "../config/env";
import {
  getProxyChannel,
  listProxyChannels,
  removeProxyChannel,
  setProxyChannel,
} from "../services/proxy-registry.service";

function getParamAsString(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0]?.trim() || "";
  }

  return typeof value === "string" ? value.trim() : "";
}

export function listProxyChannelsController(_req: Request, res: Response) {
  return res.status(200).json({
    ok: true,
    items: listProxyChannels(),
  });
}

export function startProxyChannelController(req: Request, res: Response) {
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

  const item = setProxyChannel(channelId, sourceUrl);

  return res.status(200).json({
    ok: true,
    channelId: item.channelId,
    sourceUrl: item.sourceUrl,
    mode: item.mode,
    streamUrl: `${env.PUBLIC_BASE_URL}/proxy/${item.channelId}/index.m3u8`,
    message: "Canal proxy registrado correctamente",
  });
}

export function stopProxyChannelController(req: Request, res: Response) {
  const channelId = getParamAsString(req.params.channelId);

  if (!channelId) {
    return res.status(400).json({
      ok: false,
      message: "channelId es obligatorio",
    });
  }

  const existing = getProxyChannel(channelId);

  if (!existing) {
    return res.status(404).json({
      ok: false,
      message: "Canal proxy no encontrado",
    });
  }

  removeProxyChannel(channelId);

  return res.status(200).json({
    ok: true,
    channelId,
    message: "Canal proxy eliminado correctamente",
  });
}