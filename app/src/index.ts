import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import healthRoute from "./routes/health.route";

dotenv.config();

const app = express();
const PORT = Number(process.env.APP_PORT || 4010);

app.use(cors());
app.use(express.json());

app.use(healthRoute);

app.get("/", (_req, res) => {
  return res.status(200).json({
    ok: true,
    message: "origin-core-iptv-v2 app online",
    nodeName: process.env.NODE_NAME || "Origin V2",
    nodeCode: process.env.NODE_CODE || "ORIGIN-V2",
    timestamp: new Date().toISOString(),
  });
});

app.listen(PORT, () => {
  console.log(`[origin-core-iptv-v2] app escuchando en puerto ${PORT}`);
});