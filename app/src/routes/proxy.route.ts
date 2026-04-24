import { Router } from "express";
import {
  listProxyChannelsController,
  startProxyChannelController,
  stopProxyChannelController,
} from "../controllers/proxy.controller";

const router = Router();

router.get("/api/proxy-channels", listProxyChannelsController);
router.post("/api/proxy-channels/start", startProxyChannelController);
router.post("/api/proxy-channels/:channelId/stop", stopProxyChannelController);

export default router;