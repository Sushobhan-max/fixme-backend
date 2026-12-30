import express from "express"
import { createTask, updateTask, getAllTasks, deleteTask, deleteAllTasks, createTaskBulk } from "../controllers/tasks.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { createTasksBulkSchema, createTaskSchema, updateTaskSchema } from "../validators/task.validator.js";
import { validate } from "../middlewares/validate.js";

const router = express.Router();
router.post("/", protect, validate(createTaskSchema), createTask);
router.post("/bulk", protect, validate(createTasksBulkSchema), createTaskBulk);
router.patch("/:taskId", protect, validate(updateTaskSchema), updateTask);
router.get("/", protect, getAllTasks);
router.delete("/:taskId", protect, deleteTask);
router.delete("/", protect, deleteAllTasks);
export default router;