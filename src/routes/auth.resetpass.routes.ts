import express from "express";
import { resetPassword } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { resetPasswordSchema } from "../validators/auth.validator.js";
import { resetPassLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/", resetPassLimiter, validate(resetPasswordSchema), resetPassword);
export default router;