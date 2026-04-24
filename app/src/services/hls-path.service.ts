import fs from "fs";
import path from "path";
import { env } from "../config/env";

export function getChannelHlsDir(channelId: string) {
  return path.join(env.HLS_ROOT, channelId);
}

export function getChannelPlaylistPath(channelId: string) {
  return path.join(getChannelHlsDir(channelId), "index.m3u8");
}

export function ensureChannelHlsDir(channelId: string) {
  const dir = getChannelHlsDir(channelId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function cleanChannelHlsDir(channelId: string) {
  const dir = getChannelHlsDir(channelId);

  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  fs.mkdirSync(dir, { recursive: true });
  return dir;
}