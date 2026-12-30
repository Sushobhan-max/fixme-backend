import { z } from "zod"

const moods = ["sad", "neutral", "normally happy", "fire", "exciting"]
export const createJournalsSchema = z.object({
    content: z.string().trim().min(3, "content must be atleast 3 characters"),
    mood: z.enum(moods)
})