import dotenv from "dotenv";

dotenv.config();

export const env = {
  APP_PORT: Number(process.env.APP_PORT || 4010),
  NODE_NAME: process.env.NODE_NAME || "Origin V2",
  NODE_CODE: process.env.NODE_CODE || "ORIGIN-V2",
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL || "http://localhost:4001",
  HLS_ROOT: process.env.HLS_ROOT || "",
  FFMPEG_PATH: process.env.FFMPEG_PATH || "ffmpeg",
};