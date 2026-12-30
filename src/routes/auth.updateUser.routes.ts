import express from "express";
import { updateUser } from "../controllers/auth.controller.js";
import { updateUserSchema } from "../validators/auth.validator.js";
import { validate } from "../middlewares/validate.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.patch("/", protect, validate(updateUserSchema), updateUser);
export default router;