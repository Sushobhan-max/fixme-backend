import { Request, Response } from "express";
import { CapitalRating } from "../models/capitalRating.model.js"
import { User } from "../models/user.model.js";
import { TZDate } from "@date-fns/tz";
import { startOfWeek, subWeeks } from "date-fns";

export const saveWeeklyCapitalRating = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" })
        }
        const user = await User.findById(userId).select("timezone");
        const timezone = user?.timezone || "Asia/Kolkata";
        const weekStart = new Date(
            startOfWeek(TZDate.tz(timezone), { weekStartsOn: 0 }).getTime()
        );
        const { ratings } = req.body;
        const weeklyRating = await CapitalRating.findOne({ uId: userId, weekStart });

        if (!weeklyRating) {
            const newWeeklyRating = await CapitalRating.create({
                uId: userId,
                weekStart,
                ratings,
            });
            return res.status(201).json({
                message: "Weekly capital ratings saved",
                weeklyRating: newWeeklyRating
            });

        };

        if (weeklyRating.ratingAttempts >= 3) {
            return res.status(409).json({ message: "You have used both re-rates for this week" })
        }

        for (const newRating of ratings) {
            const savedRating = weeklyRating.ratings.find((item) => item.capital === newRating.capital);
            if (savedRating) {
                savedRating.score = newRating.score;
            } else {
                weeklyRating.ratings.push(newRating);
            }
        };
        weeklyRating.ratingAttempts += 1;
        await weeklyRating.save();
        return res.status(200).json({
            message: "Weekly capital ratings updated",
            weeklyRating
        });

    } catch (error: unknown) {
        console.error("Saving capital ratings failed:", error);
        return res.status(500).json({ message: "Could not save capital ratings" });
    }
}

export const getAllCapitals = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" })
        }
        const user = await User.findById(userId).select("timezone")
        const timezone = user?.timezone || "Asia/Kolkata";

        const weekStart = new Date(
            startOfWeek(TZDate.tz(timezone), { weekStartsOn: 0 }).getTime()
        );

        const previousWeekStart = new Date(
            startOfWeek(subWeeks(TZDate.tz(timezone), 1), {
                weekStartsOn: 0,
            }).getTime()
        );
        const [weeklyRating, previousWeekRating] = await Promise.all([
            CapitalRating.findOne({ uId: userId, weekStart }),
            CapitalRating.findOne({ uId: userId, weekStart: previousWeekStart }),
        ]);
        return res.status(200).json({ weeklyRating, previousWeekRating });
    } catch (error: unknown) {
        console.error("get capital ratings failed:", error);
        return res.status(500).json({ message: "Could not get capital ratings" });
    }
}   