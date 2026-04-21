import { Request, Response } from "express";

export function healthController(_req: Request, res: Response) {
  return res.status(200).json({
    ok: true,
    service: "origin-core-iptv-v2",
    nodeName: process.env.NODE_NAME || "Origin V2",
    nodeCode: process.env.NODE_CODE || "ORIGIN-V2",
    status: "online",
    timestamp: new Date().toISOString(),
  });
}