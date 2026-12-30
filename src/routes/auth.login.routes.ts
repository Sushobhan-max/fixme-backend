import express from "express";
import { login } from "../controllers/auth.controller.js";
import { logInLimiter } from "../middlewares/rateLimiter.js";
import { loginSchema } from "../validators/auth.validator.js";
import { validate } from "../middlewares/validate.js";

const router = express.Router();
router.post("/", logInLimiter, validate(loginSchema), login);
export default router;