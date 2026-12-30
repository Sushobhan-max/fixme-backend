import { Response, Request } from "express";
import { Tasks } from "../models/tasks.model.js";
import { User } from "../models/user.model.js";
import mongoose from "mongoose";

export const createTask = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" })
        }
        const { title, capital, estimatedDurationMinutes } = req.body;
        const createdTask = await Tasks.create({ uID: userId, title, capital, estimatedDurationMinutes });
        res.status(201).json({
            message: "Task created successfully!", createdTask
        })
    } catch (error: unknown) {
        console.error("Task creation failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const createTaskBulk = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" })
        }
        const { tasks } = req.body;
        const createdTasks = await Tasks.insertMany(
            tasks.map((task: { title: string, capital: string }) => ({
                uID: userId,
                title: task.title,
                capital: task.capital,
                done: false,
            })))
        const updatedUser = await User.findByIdAndUpdate(userId,
            { $set: { hasCompletedOnboarding: true } },
            { returnDocument: "after" }).select("hasCompletedOnboarding")
        res.status(201).json({
            message: "BulkTask created successfully!", createdTasks, hasCompletedOnboarding: updatedUser?.hasCompletedOnboarding
        })
    } catch (error: unknown) {
        console.error("Task creation failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const updateTask = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" })
        }
        const { taskId } = req.params;
        if (!mongoose.isObjectIdOrHexString(taskId)) {
            return res.status(400).json({ message: "Invalid task id" });
        }
        const { done, title, capital, estimatedDurationMinutes } = req.body;

        const existingTask = await Tasks.findOne({
            _id: taskId, uID: userId
        }).select("done");
        if (!existingTask) {
            return res.status(404).json({ message: "Task not found" });
        }

        const updatedFields: {
            done?: boolean;
            title?: string;
            capital?: string;
            estimatedDurationMinutes?: number | null | undefined;
            completedAt?: Date | null;
        } = {};

        if (done !== undefined) {
            updatedFields.done = done;
            if (done !== existingTask.done) {
                updatedFields.completedAt = done ? new Date() : null
            }
        };
        if (title !== undefined) updatedFields.title = title;
        if (capital !== undefined) updatedFields.capital = capital;
        if (estimatedDurationMinutes !== undefined) updatedFields.estimatedDurationMinutes = estimatedDurationMinutes;

        const updateTask = await Tasks.findOneAndUpdate(
            { _id: taskId, uID: userId },
            { $set: updatedFields },
            { returnDocument: "after", runValidators: true }
        )
        if (!updateTask) {
            return res.status(404).json({ message: "Task not found" });
        }
        res.status(200).json({
            message: "Task updated successfully!", updateTask
        })
    } catch (error: unknown) {
        console.error("update Task failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const getAllTasks = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const tasks = await Tasks.find({ uID: userId }).sort({ createdAt: - 1 }).select("_id title done capital estimatedDurationMinutes createdAt completedAt");
        return res.status(200).json({ tasks });

    } catch (error: unknown) {
        console.error("Get task failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const deleteTask = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { taskId } = req.params;
        if (!mongoose.isObjectIdOrHexString(taskId)) {
            return res.status(400).json({ message: "Invalid task id" });
        }
        const deletedTask = await Tasks.findOneAndDelete({ _id: taskId, uID: userId });
        if (!deletedTask) {
            return res.status(404).json({ message: "Task not found" });
        }
        return res.status(200).json({
            message: "Task deleted successfully!", deletedTask
        })
    } catch (error: unknown) {
        console.error("Delete task failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const deleteAllTasks = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const result = await Tasks.deleteMany({ uID: userId });

        return res.status(200).json({
            message: "All tasks deleted successfully",
            deletedCount: result.deletedCount,
        });
    } catch (error: unknown) {
        console.error("Delete all tasks failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};