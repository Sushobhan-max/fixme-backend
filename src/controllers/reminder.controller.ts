import { Request, Response } from "express";
import { User } from "../models/user.model.js";

export const updateWeeklyReminder = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;

        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const { enabled } = req.body;

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: { weeklyReminderEnabled: enabled } },
            { new: true, runValidators: true }
        ).select("weeklyReminderEnabled");

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.status(200).json({
            message: "Weekly reminder preference updated",
            weeklyReminderEnabled: updatedUser.weeklyReminderEnabled,
        });
    } catch (error: unknown) {
        console.error("Error updating weekly reminder:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};