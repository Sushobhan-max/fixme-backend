import express from "express";
import { signUp } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js"
import { signupSchema } from "../validators/auth.validator.js";
import { signupLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();

router.post("/", signupLimiter, validate(signupSchema), signUp);
export default router;