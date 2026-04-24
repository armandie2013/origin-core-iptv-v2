import { ChildProcessWithoutNullStreams } from "child_process";

export type ActiveStream = {
  channelId: string;
  sourceUrl: string;
  process: ChildProcessWithoutNullStreams;
  startedAt: number;
  status: "starting" | "running" | "stopped" | "error";
};

const activeStreams = new Map<string, ActiveStream>();

export function getActiveStream(channelId: string) {
  return activeStreams.get(channelId) || null;
}

export function setActiveStream(stream: ActiveStream) {
  activeStreams.set(stream.channelId, stream);
  return stream;
}

export function removeActiveStream(channelId: string) {
  activeStreams.delete(channelId);
}

export function updateActiveStreamStatus(
  channelId: string,
  status: ActiveStream["status"]
) {
  const current = activeStreams.get(channelId);
  if (!current) return null;

  current.status = status;
  activeStreams.set(channelId, current);
  return current;
}

export function listActiveStreams() {
  return Array.from(activeStreams.values()).map((stream) => ({
    channelId: stream.channelId,
    sourceUrl: stream.sourceUrl,
    startedAt: new Date(stream.startedAt).toISOString(),
    status: stream.status,
    pid: stream.process.pid,
  }));
}