import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import healthRoute from "./routes/health.route";
import streamRoute from "./routes/stream.route";
import proxyRoute from "./routes/proxy.route";
import { env } from "./config/env";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.use(healthRoute);
app.use(streamRoute);
app.use(proxyRoute);

app.get("/", (_req, res) => {
  return res.status(200).json({
    ok: true,
    message: "origin-core-iptv-v2 app online",
    nodeName: env.NODE_NAME,
    nodeCode: env.NODE_CODE,
    timestamp: new Date().toISOString(),
  });
});

app.listen(env.APP_PORT, () => {
  console.log(`[origin-core-iptv-v2] app escuchando en puerto ${env.APP_PORT}`);
});