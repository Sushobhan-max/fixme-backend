import { TZDate } from "@date-fns/tz";
import { startOfWeek } from "date-fns";
import { CapitalRating } from "../models/capitalRating.model.js";
import { User } from "../models/user.model.js";
import { sendWeeklyReminderEmail } from "./sendWeeklyReminderEmail.js";

const CHECK_INTERVAL_MS = 60_000;
const WEEK_START_GRACE_PERIOD_MS = 6 * 60_000;
let isChecking = false;

const checkWeeklyReminders = async () => {
    if (isChecking) return;
    isChecking = true;

    try {
        const now = new Date();
        const users = await User.find({ weeklyReminderEnabled: true }).select("_id email timezone");

        for (const user of users) {
            try {
                const timezone = user.timezone || "Asia/Kolkata";
                const weekStart = new Date(
                    startOfWeek(TZDate.tz(timezone), { weekStartsOn: 0 }).getTime()
                );
                const elapsed = now.getTime() - weekStart.getTime();
                if (elapsed < 0 || elapsed > WEEK_START_GRACE_PERIOD_MS) continue;
                const rating = await CapitalRating.exists({
                    uId: user._id,
                    weekStart,
                });
                if (rating) continue;
                // Claim this user/week before sending to prevent duplicate emails.
                const claim = await User.findOneAndUpdate(
                    {
                        _id: user._id,
                        weeklyReminderEnabled: true,
                        weeklyReminderLastSentFor: { $ne: weekStart },
                    },
                    { $set: { weeklyReminderLastSentFor: weekStart } },
                    { returnDocument: "after" }
                ).select("_id");

                if (!claim) continue;

                try {
                    // Check again in case the user rated after the first check.
                    const ratingAfterClaim = await CapitalRating.exists({
                        uId: user._id,
                        weekStart,
                    });

                    if (ratingAfterClaim) {
                        await User.updateOne(
                            { _id: user._id, weeklyReminderLastSentFor: weekStart },
                            { $unset: { weeklyReminderLastSentFor: "" } }
                        );
                        continue;
                    }

                    await sendWeeklyReminderEmail(user.email);
                } catch (error: unknown) {
                    await User.updateOne(
                        { _id: user._id, weeklyReminderLastSentFor: weekStart },
                        { $unset: { weeklyReminderLastSentFor: "" } }
                    );
                    throw error;
                }
            } catch (error: unknown) {
                console.error(`Weekly reminder failed for user ${user._id}:`, error);
            }
        }
    } finally {
        isChecking = false;
    }
};

export const startWeeklyReminderScheduler = () => {
    const runCheck = () => {
        void checkWeeklyReminders().catch((error: unknown) => {
            console.error("Weekly reminder scheduler check failed:", error);
        });
    };

    runCheck();
    setInterval(runCheck, CHECK_INTERVAL_MS);
};
