import express from "express";
import { forgotPassword } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { forgotPasswordSchema } from "../validators/auth.validator.js";
import { forgotPassLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/", forgotPassLimiter, validate(forgotPasswordSchema), forgotPassword);
export default router;