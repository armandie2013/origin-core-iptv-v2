import { spawn } from "child_process";
import { env } from "../config/env";
import { cleanChannelHlsDir, getChannelPlaylistPath } from "./hls-path.service";
import { logger } from "../lib/logger";

export function startFfmpegHls(channelId: string, sourceUrl: string) {
  const hlsDir = cleanChannelHlsDir(channelId);
  const playlistPath = getChannelPlaylistPath(channelId);

  const segmentPattern = `${hlsDir.replace(/\\/g, "/")}/segment_%05d.ts`;

  const args = [
    "-hide_banner",
    "-nostdin",
    "-loglevel",
    "info",

    "-fflags",
    "+genpts+discardcorrupt",
    "-avoid_negative_ts",
    "make_zero",

    "-reconnect",
    "1",
    "-reconnect_at_eof",
    "1",
    "-reconnect_streamed",
    "1",
    "-reconnect_delay_max",
    "2",

    "-i",
    sourceUrl,

    "-map",
    "0:v:0",
    "-map",
    "0:a:0?",
    "-sn",
    "-dn",

    // bajar muchísimo la carga
    "-vf",
    "scale=-2:480,fps=25",

    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-tune",
    "zerolatency",
    "-pix_fmt",
    "yuv420p",
    "-profile:v",
    "baseline",
    "-level",
    "3.1",
    "-b:v",
    "1200k",
    "-maxrate",
    "1200k",
    "-bufsize",
    "2400k",
    "-g",
    "100",
    "-keyint_min",
    "100",
    "-sc_threshold",
    "0",

    "-c:a",
    "aac",
    "-ar",
    "44100",
    "-ac",
    "2",
    "-b:a",
    "96k",

    "-f",
    "hls",
    "-hls_time",
    "4",
    "-hls_list_size",
    "10",
    "-hls_delete_threshold",
    "3",
    "-hls_flags",
    "append_list+omit_endlist+independent_segments+temp_file",
    "-hls_segment_filename",
    segmentPattern,

    playlistPath.replace(/\\/g, "/"),
  ];

  logger.info("Iniciando FFmpeg", {
    channelId,
    sourceUrl,
    playlistPath,
    ffmpegPath: env.FFMPEG_PATH,
  });

  const child = spawn(env.FFMPEG_PATH, args, {
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.stdout.on("data", (data) => {
    const text = data.toString().trim();
    if (text) {
      logger.info(`FFmpeg stdout ${channelId}`, text);
    }
  });

  child.stderr.on("data", (data) => {
    const text = data.toString().trim();
    if (text) {
      logger.info(`FFmpeg stderr ${channelId}`, text);
    }
  });

  child.on("error", (error) => {
    logger.error("Error al iniciar FFmpeg", { channelId, error });
  });

  child.on("exit", (code, signal) => {
    logger.warn("FFmpeg finalizado", {
      channelId,
      code,
      signal,
    });
  });

  return child;
}