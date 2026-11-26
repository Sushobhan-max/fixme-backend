import express from "express";
import { verifyPassword } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { verifyPasswordSchema } from "../validators/auth.validator.js";
import { verifyPassLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/", verifyPassLimiter, validate(verifyPasswordSchema), verifyPassword);
export default router;