import express from 'express'
import { protect } from '../middlewares/auth.middleware.js';
import { resetProgress } from '../controllers/profile.controller.js';
const router = express.Router();

router.delete("/", protect, resetProgress)

export default router;