import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { env } from "./config/env";
import healthRoute from "./routes/health.route";
import streamRoute from "./routes/stream.route";
import proxyRoute from "./routes/proxy.route";
import panelRoute from "./routes/panel.route";
import relayRoute from "./routes/relay.route";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use(healthRoute);
app.use(streamRoute);
app.use(proxyRoute);
app.use(panelRoute);
app.use(relayRoute);

app.get("/", (_req, res) => {
  return res.status(200).json({
    ok: true,
    service: "origin-core-iptv-v2",
    message: "origin-core-iptv-v2 app online",
    nodeName: env.NODE_NAME,
    nodeCode: env.NODE_CODE,
    publicBaseUrl: env.PUBLIC_BASE_URL,
    sourceBaseUrl: env.SOURCE_BASE_URL,
    sourceProfile: env.SOURCE_PROFILE,
    panelUrl: `${env.PUBLIC_BASE_URL}/panel`,
    relayMode: "one-source-connection-per-active-channel",
    timestamp: new Date().toISOString(),
  });
});

app.listen(env.APP_PORT, () => {
  console.log(`[origin-core-iptv-v2] app escuchando en puerto ${env.APP_PORT}`);
  console.log(`[origin-core-iptv-v2] nodo: ${env.NODE_NAME} (${env.NODE_CODE})`);
  console.log(`[origin-core-iptv-v2] publicBaseUrl: ${env.PUBLIC_BASE_URL}`);
  console.log(`[origin-core-iptv-v2] sourceBaseUrl: ${env.SOURCE_BASE_URL}`);
  console.log(`[origin-core-iptv-v2] sourceProfile: ${env.SOURCE_PROFILE}`);
  console.log(`[origin-core-iptv-v2] originAccessLog: ${env.ORIGIN_ACCESS_LOG}`);
  console.log(`[origin-core-iptv-v2] relayReconnectMs: ${env.RELAY_RECONNECT_MS}`);
});