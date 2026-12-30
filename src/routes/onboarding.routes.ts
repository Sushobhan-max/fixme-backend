import express from "express";
import { updateOnboardingProfile } from "../controllers/auth.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { onboardingProfileSchema } from "../validators/auth.validator.js";
import { validate } from "../middlewares/validate.js";

const router = express.Router();
router.patch("/user-profile", protect, validate(onboardingProfileSchema), updateOnboardingProfile);
export default router;