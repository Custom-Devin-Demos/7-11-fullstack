import express from "express";
import {
  getAlertConfig,
  listAlerts,
} from "../../controllers/alertController.js";
import verifyJWT from "../../controllers/middleware/verifyJWT.js";

const router = express.Router();

router.get("/", verifyJWT, listAlerts);
router.get("/config", verifyJWT, getAlertConfig);

export default router;
