import { Response, Request } from "express";
import { User } from "../models/user.model.js";
import cloudinary from "../config/cloudinary.js";
import { Journals } from "../models/journal.model.js";
import { Tasks } from "../models/tasks.model.js";
import { CapitalRating } from "../models/capitalRating.model.js";
import mongoose from "mongoose";

export const updateAvatar = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const file = req.file;
        if (!file) {
            return res.status(400).json({ message: "Bad Request" });
        };

        // Upload the image to Cloudinary
        const uploadToCloudinary = (buffer: Buffer): Promise<string> =>
            new Promise((resolve, reject) => {
                cloudinary.uploader
                    .upload_stream({ folder: "fixme/avatars", timeout: 240000 }, (error, result) => {
                        if (error || !result) {
                            return reject(error ?? new Error("Avatar upload failed"));
                        }
                        resolve(result.secure_url);
                    })
                    .end(buffer);
            });

        const avatarUrl = await uploadToCloudinary(file.buffer);

        const updatedUser = await User.findByIdAndUpdate(userId, { avatarUrl }, { returnDocument: "after", runValidators: true }).select("_id firstName lastName email avatarUrl username dateOfBirth timezone hasCompletedOnboarding weeklyReminderEnabled");

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found", });
        }

        return res.status(200).json({
            message: "User updated successfully", user: {
                id: updatedUser._id,
                firstName: updatedUser.firstName,
                lastName: updatedUser.lastName,
                email: updatedUser.email,
                avatarUrl: updatedUser.avatarUrl ?? null,
                username: updatedUser.username,
                dateOfBirth: updatedUser.dateOfBirth,
                timezone: updatedUser.timezone,
                hasCompletedOnboarding: updatedUser.hasCompletedOnboarding,
                weeklyReminderEnabled: updatedUser.weeklyReminderEnabled,
            },
        });

    } catch (error: unknown) {
        console.error("Error updating avatar:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const resetProgress = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const updatedUser = await mongoose.connection.transaction(async (session) => {
            await Journals.deleteMany({ uID: userId }, { session });
            await Tasks.deleteMany({ uID: userId }, { session });
            await CapitalRating.deleteMany({ uId: userId }, { session });

            return User.findByIdAndUpdate(
                userId,
                {
                    $set: {
                        hasCompletedOnboarding: false,
                        timezone: "Asia/Kolkata",
                        dateOfBirth: null,
                    },
                    $unset: { username: "" },
                },
                { new: true, returnDocument: "after", session }
            );
        });

        res.status(200).json({
            message: "Progress reset successfully!", user: {
                id: updatedUser?._id,
                firstName: updatedUser?.firstName,
                lastName: updatedUser?.lastName,
                email: updatedUser?.email,
                avatarUrl: updatedUser?.avatarUrl ?? null,
                username: updatedUser?.username ?? null,
                dateOfBirth: updatedUser?.dateOfBirth,
                timezone: updatedUser?.timezone,
                hasCompletedOnboarding: updatedUser?.hasCompletedOnboarding,
                weeklyReminderEnabled: updatedUser?.weeklyReminderEnabled,
            }
        })
    } catch (error: unknown) {
        console.error("Error resetting profile:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}