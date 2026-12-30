import { Request, Response } from "express";
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { Tasks } from "../models/tasks.model.js";
import { Journals } from "../models/journal.model.js";
import { CapitalRating } from "../models/capitalRating.model.js";
import { Otp } from "../models/otp.model.js";
import { Reset } from "../models/passwordResetToken.model.js";
import { RefreshSession } from "../models/refreshSession.model.js";
import cloudinary from "../config/cloudinary.js";

const getAvatarPublicId = (avatarUrl: string | null | undefined) => {
    if (!avatarUrl) return null;

    const url = new URL(avatarUrl);
    if (url.hostname !== "res.cloudinary.com") return null;

    const pathParts = url.pathname.split("/").filter(Boolean);
    const uploadIndex = pathParts.indexOf("upload");

    if (uploadIndex === -1) {
        throw new Error("Could not identify the Cloudinary avatar");
    }

    const assetParts = pathParts.slice(uploadIndex + 1);
    if (assetParts[0]?.match(/^v\d+$/)) assetParts.shift();

    const fileName = assetParts.pop();
    if (!fileName) {
        throw new Error("Could not identify the Cloudinary avatar");
    }

    const publicId = [...assetParts, fileName.replace(/\.[^.]+$/, "")].join("/");
    if (!publicId.startsWith("fixme/avatars/")) {
        throw new Error("Avatar is outside the expected Cloudinary folder");
    }

    return publicId;
};

export const deleteAccount = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const user = await User.findById(userId).select("email avatarUrl");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const avatarPublicId = getAvatarPublicId(user.avatarUrl);
        if (avatarPublicId) {
            const result = await cloudinary.uploader.destroy(avatarPublicId);
            if (result.result !== "ok" && result.result !== "not found") {
                throw new Error("Cloudinary avatar deletion failed");
            }
        }

        await mongoose.connection.transaction(async (session) => {
            await Tasks.deleteMany({ uID: userId }, { session });
            await Journals.deleteMany({ uID: userId }, { session });
            await CapitalRating.deleteMany({ uId: userId }, { session });
            await Otp.deleteMany({ email: user.email }, { session });
            await Reset.deleteMany({ email: user.email }, { session });
            await RefreshSession.deleteMany({ userId }, { session });

            const deletion = await User.deleteOne({ _id: userId }, { session });
            if (deletion.deletedCount !== 1) {
                throw new Error("User deletion failed");
            }
        });

        res.clearCookie("refreshTokenRes", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
        });

        return res.status(200).json({
            message: "Account and associated data deleted",
        });
    } catch (error: unknown) {
        console.error("Account deletion failed:", error);
        return res.status(500).json({ message: "Could not delete account" });
    }
};