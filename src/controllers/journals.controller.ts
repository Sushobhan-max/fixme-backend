import { Response, Request } from "express";
import { Journals } from "../models/journal.model.js";
import { User } from "../models/user.model.js";
import mongoose from "mongoose";

export const createJournals = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { content, mood } = req.body;
        const user = await User.findById(userId).select("timezone");
        const timezone = user?.timezone || "Asia/Kolkata";
        const journalDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        }).format(new Date());

        const existingEntry = await Journals.findOne({ uID: userId, journalDate });
        if (existingEntry) {
            return res.status(409).json({ message: "Journal entry for today already exists" });
        }
        const journals = await Journals.create({ uID: userId, content, mood, journalDate });

        res.status(200).json({
            message: "Journal entry created successfully!",
            journals
        });
    } catch (error: unknown) {
        console.error("Error journals:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const updateJournal = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { journalId } = req.params;
        if (!mongoose.isObjectIdOrHexString(journalId)) {
            return res.status(400).json({ message: "Invalid journal id" });
        }
        const { content, mood } = req.body;
        const updatedJournal = await Journals.findOneAndUpdate(
            { _id: journalId, uID: userId },
            {
                $set: { content, mood }
            },
            { new: true, runValidators: true }
        )
        if (!updatedJournal) {
            return res.status(404).json({ message: "Journal not found" });
        }
        res.status(200).json({
            message: "Journal entry updated successfully!",
            updatedJournal
        })
    } catch (error: unknown) {
        console.error("Error journals update:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const deleteJournal = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { journalId } = req.params;
        if (!mongoose.isObjectIdOrHexString(journalId)) {
            return res.status(400).json({ message: "Invalid journal id" });
        }
        const deletedJournal = await Journals.findOneAndDelete(
            { _id: journalId, uID: userId }
        )
        if (!deletedJournal) {
            return res.status(404).json({ message: "Journal not found" });
        }
        res.status(200).json({
            message: "Journal entry deleted successfully!",
            deletedJournal
        })
    } catch (error: unknown) {
        console.error("Error deleting journal:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const getAllJournals = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findOne({ _id: userId });
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const journals = await Journals.find({ uID: userId }).sort({ createdAt: - 1 });
        return res.status(200).json({ journals });
    } catch (error: unknown) {
        console.error("Error getting all journals:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}