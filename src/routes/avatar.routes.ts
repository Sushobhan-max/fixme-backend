import express from "express";
import { uploadAvatar } from "../middlewares/avatarUpload.middleware.js";
import { updateAvatar } from "../controllers/profile.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();
router.post("/", protect, uploadAvatar, updateAvatar);
export default router;