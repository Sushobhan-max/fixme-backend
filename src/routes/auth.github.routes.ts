import express from "express";
import { handleGitHubCallback, startGitHubAuth } from "../controllers/githubAuth.controller.js";

const router = express.Router();

router.get("/", startGitHubAuth);
router.get("/callback", handleGitHubCallback);

export default router;