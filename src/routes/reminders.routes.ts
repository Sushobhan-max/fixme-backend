import express from "express";
import { updateWeeklyReminder } from "../controllers/reminder.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.js";
import { weeklyReminderSchema } from "../validators/auth.validator.js";

const router = express.Router();

router.patch("/weekly", protect, validate(weeklyReminderSchema), updateWeeklyReminder);

export default router;