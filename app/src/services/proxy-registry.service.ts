type ProxyChannel = {
  channelId: string;
  sourceUrl: string;
  startedAt: number;
  mode: "proxy";
};

const proxyChannels = new Map<string, ProxyChannel>();

export function setProxyChannel(channelId: string, sourceUrl: string) {
  const item: ProxyChannel = {
    channelId,
    sourceUrl,
    startedAt: Date.now(),
    mode: "proxy",
  };

  proxyChannels.set(channelId, item);
  return item;
}

export function getProxyChannel(channelId: string) {
  return proxyChannels.get(channelId) || null;
}

export function removeProxyChannel(channelId: string) {
  proxyChannels.delete(channelId);
}

export function listProxyChannels() {
  return Array.from(proxyChannels.values()).map((item) => ({
    ...item,
    startedAt: new Date(item.startedAt).toISOString(),
  }));
}