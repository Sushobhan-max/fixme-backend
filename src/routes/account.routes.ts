import express from "express";
import { deleteAccount } from "../controllers/account.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = express.Router();

router.delete("/", protect, deleteAccount);
export default router;