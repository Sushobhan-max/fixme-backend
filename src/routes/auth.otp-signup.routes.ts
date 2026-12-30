import express from "express";
import { verifySignUp } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { verifySignUpSchema } from "../validators/auth.validator.js";
import { verifyOtpLimit } from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/", verifyOtpLimit, validate(verifySignUpSchema), verifySignUp);

export default router;