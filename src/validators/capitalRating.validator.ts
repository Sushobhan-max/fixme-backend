import { z } from "zod";

const capitals = [
    "Emotional",
    "Social",
    "Skill",
    "Savings",
    "Intellectual",
    "Physical",
] as const;

const ratingSchema = z.object({
    capital: z.enum(capitals),
    score: z.number().int().min(1).max(10)
})

export const saveCapitalRatingSchema = z.object({
    ratings: z
        .array(ratingSchema)
        .min(1)
        .refine((ratingEntries) => {
            const capitalNames = ratingEntries.map(
                (ratingEntry) => ratingEntry.capital
            );
            const uniqueCapitalNames = new Set(capitalNames);

            return uniqueCapitalNames.size === ratingEntries.length;
        }, "A capital can only be rated once per request")
});