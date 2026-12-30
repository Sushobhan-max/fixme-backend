import express from "express";
import { createJournals, deleteJournal, getAllJournals, updateJournal } from "../controllers/journals.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.js";
import { createJournalsSchema } from "../validators/journals.validator.js";

const router = express.Router();
router.post("/", protect, validate(createJournalsSchema), createJournals);
router.get("/", protect, getAllJournals);
router.patch("/:journalId", protect, validate(createJournalsSchema), updateJournal);
router.delete("/:journalId", protect, deleteJournal);
export default router;