import { Request, Response } from "express";
import { env } from "../config/env";

export function healthController(_req: Request, res: Response) {
  return res.status(200).json({
    ok: true,
    service: "origin-core-iptv-v2",
    nodeName: env.NODE_NAME,
    nodeCode: env.NODE_CODE,
    status: "online",
    publicBaseUrl: env.PUBLIC_BASE_URL,
    sourceBaseUrl: env.SOURCE_BASE_URL,
    sourceProfile: env.SOURCE_PROFILE,
    panelUrl: `${env.PUBLIC_BASE_URL}/panel`,
    timestamp: new Date().toISOString(),
  });
}