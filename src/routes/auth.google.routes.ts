import express from "express";
import { startGoogleAuth, handleGoogleCallback } from "../controllers/googleAuth.controller.js";

const router = express.Router();
router.get("/", startGoogleAuth);
router.get("/callback", handleGoogleCallback);
export default router;