import { Router } from "express";
import {
  listStreamsController,
  startStreamController,
  stopStreamController,
} from "../controllers/stream.controller";

const router = Router();

router.get("/api/streams", listStreamsController);
router.post("/api/streams/start", startStreamController);
router.post("/api/streams/:channelId/stop", stopStreamController);

export default router;