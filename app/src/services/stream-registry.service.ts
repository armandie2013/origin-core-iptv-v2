import { ChildProcess } from "child_process";

export type ActiveStreamStatus = "starting" | "running" | "stopped" | "error";

export type ActiveStream = {
  channelId: string;
  sourceUrl: string;
  startedAt: number;
  status: ActiveStreamStatus;
  process: ChildProcess;
};

const activeStreams = new Map<string, ActiveStream>();

export function setActiveStream(stream: ActiveStream) {
  activeStreams.set(stream.channelId, stream);
  return stream;
}

export function getActiveStream(channelId: string) {
  return activeStreams.get(channelId) || null;
}

export function removeActiveStream(channelId: string) {
  activeStreams.delete(channelId);
}

export function updateActiveStreamStatus(
  channelId: string,
  status: ActiveStreamStatus
) {
  const existing = activeStreams.get(channelId);

  if (!existing) return null;

  const updated: ActiveStream = {
    ...existing,
    status,
  };

  activeStreams.set(channelId, updated);
  return updated;
}

export function listActiveStreams() {
  return Array.from(activeStreams.values()).map((item) => ({
    channelId: item.channelId,
    sourceUrl: item.sourceUrl,
    startedAt: new Date(item.startedAt).toISOString(),
    status: item.status,
    pid: item.process.pid ?? null,
  }));
}