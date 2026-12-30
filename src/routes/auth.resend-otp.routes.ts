import express from "express";
import { resendOtp } from "../controllers/auth.controller.js";
import { resendOtpSchema } from "../validators/auth.validator.js";
import { validate } from "../middlewares/validate.js";
import { verifyOtpLimit } from "../middlewares/rateLimiter.js";

const router = express.Router();
router.post("/", verifyOtpLimit, validate(resendOtpSchema), resendOtp);

export default router;