import express from "express"
import { protect } from "../middlewares/auth.middleware.js";
import { getAllCapitals, saveWeeklyCapitalRating } from "../controllers/capitalRating.controller.js";
import { validate } from "../middlewares/validate.js";
import { saveCapitalRatingSchema } from "../validators/capitalRating.validator.js";
const router = express.Router();

router.patch("/save", protect, validate(saveCapitalRatingSchema), saveWeeklyCapitalRating);
router.get("/", protect, getAllCapitals);
export default router;