import http from "http";
import https from "https";
import { Request, Response } from "express";
import { ClientRequest, IncomingMessage } from "http";
import { env } from "../config/env";

type RelayClient = {
  id: string;
  ip: string;
  edgeCode: string | null;
  userAgent: string;
  connectedAt: Date;
  res: Response;
  bytesSent: number;
};

type OriginRelayChannel = {
  channelId: string;
  sourceUrl: string;
  createdAt: Date;
  lastClientAt?: Date;
  lastIdleAt?: Date;
  lastChunkAt?: Date;
  lastReconnectAt?: Date;
  lastError?: string;
  lastStatusCode?: number;

  clients: Map<string, RelayClient>;

  upstreamReq?: ClientRequest;
  upstreamRes?: IncomingMessage;
  reconnectTimer?: NodeJS.Timeout;
  idleCloseTimer?: NodeJS.Timeout;

  started: boolean;
  connecting: boolean;
  sourceConnected: boolean;
  stopped: boolean;

  sourceConnections: number;
  reconnects: number;
  chunksFromSource: number;
  bytesFromSource: number;
  bytesToClients: number;
};

export type OriginRelayChannelStats = {
  channelId: string;
  sourceUrl: string;
  createdAt: string;
  uptimeSeconds: number;
  lastClientAt?: string;
  lastIdleAt?: string;
  idleSeconds: number;
  idleCloseEnabled: boolean;
  idleCloseMs: number;
  lastChunkAt?: string;
  lastReconnectAt?: string;
  lastError?: string;
  lastStatusCode?: number;

  clientCount: number;
  edgeClientCount: number;
  directClientCount: number;

  clients: Array<{
    id: string;
    ip: string;
    edgeCode: string | null;
    userAgent: string;
    connectedAt: string;
    secondsConnected: number;
    bytesSent: number;
  }>;

  started: boolean;
  connecting: boolean;
  sourceConnected: boolean;
  sourceConnections: number;
  reconnects: number;
  chunksFromSource: number;
  bytesFromSource: number;
  bytesToClients: number;
};

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function buildSourceUrl(channelId: string): string {
  const base = normalizeBaseUrl(env.SOURCE_BASE_URL);
  const profile = encodeURIComponent(env.SOURCE_PROFILE);

  return `${base}/stream/channelid/${channelId}?profile=${profile}`;
}

function nowIso(date?: Date): string | undefined {
  return date ? date.toISOString() : undefined;
}

function secondsSince(date: Date): number {
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
}

function normalizeIp(ip: string): string {
  if (ip.startsWith("::ffff:")) {
    return ip.replace("::ffff:", "");
  }

  return ip;
}

function getClientIp(req: Request): string {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return normalizeIp(forwardedFor.split(",")[0].trim());
  }

  return normalizeIp(req.socket.remoteAddress || "unknown");
}

function getUserAgent(req: Request): string {
  const userAgent = req.headers["user-agent"];

  if (typeof userAgent === "string" && userAgent.trim()) {
    return userAgent;
  }

  return "-";
}

function getEdgeCodeByIp(ip: string): string | null {
  const normalized = normalizeIp(ip);
  const found = env.KNOWN_EDGES.find((edge) => edge.ip === normalized);

  return found?.code || null;
}

function createClientId(channelId: string): string {
  return `${channelId}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

class OriginRelayManager {
  private channels = new Map<string, OriginRelayChannel>();

  attachClient(channelId: string, req: Request, res: Response) {
    const channel = this.getOrCreateChannel(channelId);

    this.clearIdleCloseTimer(channel);
    this.ensureStarted(channel);

    const ip = getClientIp(req);
    const edgeCode = getEdgeCodeByIp(ip);

    const clientId = createClientId(channelId);

    const client: RelayClient = {
      id: clientId,
      ip,
      edgeCode,
      userAgent: getUserAgent(req),
      connectedAt: new Date(),
      res,
      bytesSent: 0,
    };

    channel.clients.set(clientId, client);
    channel.lastClientAt = new Date();
    channel.lastIdleAt = undefined;

    res.statusCode = 200;
    res.setHeader("Content-Type", "video/mp2t");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("X-Origin-Node", env.NODE_CODE);
    res.setHeader("X-Origin-Relay", "active");
    res.setHeader("X-Origin-Channel", channelId);
    res.setHeader("X-Source-Url", channel.sourceUrl);

    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }

    const removeClient = () => {
      this.removeClient(channel, clientId);
    };

    req.on("close", removeClient);
    req.on("aborted", removeClient);
    res.on("close", removeClient);
    res.on("finish", removeClient);

    return;
  }

  getStats(): {
    generatedAt: string;
    totalChannels: number;
    activeChannels: number;
    totalActiveClients: number;
    totalEdgeClients: number;
    totalDirectClients: number;
    activeSourceConnections: number;
    totalSourceConnections: number;
    totalReconnects: number;
    totalBytesFromSource: number;
    totalBytesToClients: number;
    idleCloseEnabled: boolean;
    idleCloseMs: number;
    channels: OriginRelayChannelStats[];
  } {
    const channels = Array.from(this.channels.values()).map((channel) => {
      const clients = Array.from(channel.clients.values()).map((client) => ({
        id: client.id,
        ip: client.ip,
        edgeCode: client.edgeCode,
        userAgent: client.userAgent,
        connectedAt: client.connectedAt.toISOString(),
        secondsConnected: secondsSince(client.connectedAt),
        bytesSent: client.bytesSent,
      }));

      const edgeClientCount = clients.filter((client) => client.edgeCode).length;
      const directClientCount = clients.length - edgeClientCount;

      const stats: OriginRelayChannelStats = {
        channelId: channel.channelId,
        sourceUrl: channel.sourceUrl,
        createdAt: channel.createdAt.toISOString(),
        uptimeSeconds: secondsSince(channel.createdAt),
        lastClientAt: nowIso(channel.lastClientAt),
        lastIdleAt: nowIso(channel.lastIdleAt),
        idleSeconds: channel.lastIdleAt ? secondsSince(channel.lastIdleAt) : 0,
        idleCloseEnabled: env.RELAY_IDLE_CLOSE_MS > 0,
        idleCloseMs: env.RELAY_IDLE_CLOSE_MS,
        lastChunkAt: nowIso(channel.lastChunkAt),
        lastReconnectAt: nowIso(channel.lastReconnectAt),
        lastError: channel.lastError,
        lastStatusCode: channel.lastStatusCode,

        clientCount: channel.clients.size,
        edgeClientCount,
        directClientCount,
        clients,

        started: channel.started,
        connecting: channel.connecting,
        sourceConnected: channel.sourceConnected,
        sourceConnections: channel.sourceConnections,
        reconnects: channel.reconnects,
        chunksFromSource: channel.chunksFromSource,
        bytesFromSource: channel.bytesFromSource,
        bytesToClients: channel.bytesToClients,
      };

      return stats;
    });

    return {
      generatedAt: new Date().toISOString(),
      totalChannels: channels.length,
      activeChannels: channels.filter((channel) => channel.started).length,
      totalActiveClients: channels.reduce((sum, channel) => sum + channel.clientCount, 0),
      totalEdgeClients: channels.reduce((sum, channel) => sum + channel.edgeClientCount, 0),
      totalDirectClients: channels.reduce((sum, channel) => sum + channel.directClientCount, 0),
      activeSourceConnections: channels.filter((channel) => channel.sourceConnected).length,
      totalSourceConnections: channels.reduce((sum, channel) => sum + channel.sourceConnections, 0),
      totalReconnects: channels.reduce((sum, channel) => sum + channel.reconnects, 0),
      totalBytesFromSource: channels.reduce((sum, channel) => sum + channel.bytesFromSource, 0),
      totalBytesToClients: channels.reduce((sum, channel) => sum + channel.bytesToClients, 0),
      idleCloseEnabled: env.RELAY_IDLE_CLOSE_MS > 0,
      idleCloseMs: env.RELAY_IDLE_CLOSE_MS,
      channels: channels.sort((a, b) => b.clientCount - a.clientCount || a.channelId.localeCompare(b.channelId)),
    };
  }

  private getOrCreateChannel(channelId: string): OriginRelayChannel {
    const existing = this.channels.get(channelId);

    if (existing) {
      return existing;
    }

    const channel: OriginRelayChannel = {
      channelId,
      sourceUrl: buildSourceUrl(channelId),
      createdAt: new Date(),
      clients: new Map(),

      started: false,
      connecting: false,
      sourceConnected: false,
      stopped: false,

      sourceConnections: 0,
      reconnects: 0,
      chunksFromSource: 0,
      bytesFromSource: 0,
      bytesToClients: 0,
    };

    this.channels.set(channelId, channel);

    return channel;
  }

  private ensureStarted(channel: OriginRelayChannel) {
    if (channel.started || channel.connecting) {
      return;
    }

    channel.started = true;
    channel.stopped = false;

    this.connectToSource(channel);
  }

  private connectToSource(channel: OriginRelayChannel) {
    if (channel.stopped || channel.connecting || channel.sourceConnected) {
      return;
    }

    channel.connecting = true;
    channel.lastError = undefined;
    channel.lastReconnectAt = new Date();

    const sourceUrl = new URL(channel.sourceUrl);
    const client = sourceUrl.protocol === "https:" ? https : http;

    const request = client.request(
      sourceUrl,
      {
        method: "GET",
        headers: {
          Accept: "*/*",
          "User-Agent": `${env.NODE_CODE}/relay`,
          Connection: "keep-alive",
        },
      },
      (sourceResponse) => {
        channel.upstreamRes = sourceResponse;
        channel.connecting = false;
        channel.lastStatusCode = sourceResponse.statusCode;
        channel.sourceConnections += 1;

        if (!sourceResponse.statusCode || sourceResponse.statusCode >= 400) {
          channel.sourceConnected = false;
          channel.lastError = `Fuente respondió HTTP ${sourceResponse.statusCode || "desconocido"}`;

          sourceResponse.resume();

          this.endClientsWithError(channel, channel.lastError);
          this.clearUpstream(channel);

          channel.started = false;
          return;
        }

        channel.sourceConnected = true;

        sourceResponse.on("data", (chunk: Buffer) => {
          channel.lastChunkAt = new Date();
          channel.chunksFromSource += 1;
          channel.bytesFromSource += chunk.length;

          for (const clientStream of channel.clients.values()) {
            if (clientStream.res.destroyed || clientStream.res.writableEnded) {
              this.removeClient(channel, clientStream.id);
              continue;
            }

            try {
              clientStream.res.write(chunk);
              clientStream.bytesSent += chunk.length;
              channel.bytesToClients += chunk.length;
            } catch {
              this.removeClient(channel, clientStream.id);
            }
          }

          /**
           * Si no hay clientes/edges:
           * - RELAY_IDLE_CLOSE_MS=0 mantiene el canal caliente siempre.
           * - RELAY_IDLE_CLOSE_MS>0 lo cierra después del tiempo configurado.
           */
          if (channel.clients.size === 0) {
            this.scheduleIdleClose(channel);
          }
        });

        sourceResponse.on("end", () => {
          if (channel.stopped) return;

          channel.lastError = "La fuente cerró el stream";
          this.clearUpstream(channel);
          this.scheduleReconnect(channel);
        });

        sourceResponse.on("close", () => {
          if (!channel.stopped) {
            channel.lastError = "Conexión a fuente cerrada";
            this.clearUpstream(channel);
            this.scheduleReconnect(channel);
          }
        });

        sourceResponse.on("error", (error) => {
          if (channel.stopped) return;

          channel.lastError = error.message;
          this.clearUpstream(channel);
          this.scheduleReconnect(channel);
        });
      }
    );

    channel.upstreamReq = request;

    request.on("error", (error) => {
      if (channel.stopped) return;

      channel.lastError = error.message;
      this.clearUpstream(channel);
      this.scheduleReconnect(channel);
    });

    request.setTimeout(15000, () => {
      channel.lastError = "Timeout conectando a la fuente";
      request.destroy(new Error(channel.lastError));
    });

    request.end();
  }

  private removeClient(channel: OriginRelayChannel, clientId: string) {
    if (!channel.clients.has(clientId)) {
      return;
    }

    channel.clients.delete(clientId);

    if (channel.clients.size === 0) {
      this.scheduleIdleClose(channel);
    }
  }

  private scheduleIdleClose(channel: OriginRelayChannel) {
    if (channel.stopped) {
      return;
    }

    if (channel.clients.size > 0) {
      this.clearIdleCloseTimer(channel);
      return;
    }

    if (env.RELAY_IDLE_CLOSE_MS <= 0) {
      channel.lastIdleAt = channel.lastIdleAt || new Date();
      return;
    }

    if (channel.idleCloseTimer) {
      return;
    }

    channel.lastIdleAt = new Date();

    channel.idleCloseTimer = setTimeout(() => {
      channel.idleCloseTimer = undefined;

      const currentChannel = this.channels.get(channel.channelId);

      if (!currentChannel) {
        return;
      }

      if (currentChannel.clients.size > 0) {
        currentChannel.lastIdleAt = undefined;
        return;
      }

      this.stopChannel(currentChannel, `Canal cerrado por inactividad (${env.RELAY_IDLE_CLOSE_MS} ms sin clientes)`);
    }, env.RELAY_IDLE_CLOSE_MS);
  }

  private clearIdleCloseTimer(channel: OriginRelayChannel) {
    if (channel.idleCloseTimer) {
      clearTimeout(channel.idleCloseTimer);
      channel.idleCloseTimer = undefined;
    }

    channel.lastIdleAt = undefined;
  }

  private clearReconnectTimer(channel: OriginRelayChannel) {
    if (channel.reconnectTimer) {
      clearTimeout(channel.reconnectTimer);
      channel.reconnectTimer = undefined;
    }
  }

  private stopChannel(channel: OriginRelayChannel, message: string) {
    channel.stopped = true;
    channel.started = false;
    channel.connecting = false;
    channel.sourceConnected = false;
    channel.lastError = message;

    this.clearIdleCloseTimer(channel);
    this.clearReconnectTimer(channel);
    this.clearUpstream(channel);

    for (const client of channel.clients.values()) {
      try {
        if (!client.res.destroyed && !client.res.writableEnded) {
          client.res.end();
        }
      } catch {
        // ignoramos errores al cerrar clientes
      }
    }

    channel.clients.clear();
    this.channels.delete(channel.channelId);
  }

  private clearUpstream(channel: OriginRelayChannel) {
    channel.connecting = false;
    channel.sourceConnected = false;

    if (channel.upstreamReq) {
      channel.upstreamReq.removeAllListeners();
      channel.upstreamReq.destroy();
      channel.upstreamReq = undefined;
    }

    if (channel.upstreamRes) {
      channel.upstreamRes.removeAllListeners();
      channel.upstreamRes.destroy();
      channel.upstreamRes = undefined;
    }
  }

  private scheduleReconnect(channel: OriginRelayChannel) {
    if (channel.stopped) {
      return;
    }

    if (channel.reconnectTimer) {
      return;
    }

    channel.reconnects += 1;

    channel.reconnectTimer = setTimeout(() => {
      channel.reconnectTimer = undefined;

      if (channel.stopped) {
        return;
      }

      this.connectToSource(channel);
    }, env.RELAY_RECONNECT_MS);
  }

  private endClientsWithError(channel: OriginRelayChannel, message: string) {
    for (const client of channel.clients.values()) {
      try {
        if (!client.res.destroyed && !client.res.writableEnded) {
          client.res.end();
        }
      } catch {
        // ignoramos errores al cerrar clientes
      }
    }

    channel.clients.clear();
    channel.lastError = message;
    this.scheduleIdleClose(channel);
  }
}

export const originRelayManager = new OriginRelayManager();

export function getOriginRelayStats() {
  return originRelayManager.getStats();
}