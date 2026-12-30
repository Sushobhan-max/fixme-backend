import { z } from "zod"

const capitals = [
    "Emotional",
    "Physical",
    "Social",
    "Skill",
    "Intellectual",
    "Savings",
] as const;

export const createTaskSchema = z.object({
    title: z.string().trim().min(3, "Task must be atleast 3 characters").max(1000),
    capital: z.enum(capitals),
    estimatedDurationMinutes: z.number().int().min(1).optional(),
})
export const updateTaskSchema = z.object({
    done: z.boolean().optional(),
    title: z.string().trim().min(3, "Task must be atleast 3 characters").max(1000).optional(),
    capital: z.enum(capitals).optional(),
    estimatedDurationMinutes: z.number().int().min(1).nullable().optional(),
}).refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    {
        message: "At least one field (done, title, capital, estimatedDurationMinutes) must be provided.",
        path: ["done"],
    }
)

const taskItemSchema = z.object({
    title: z.string().trim().min(3, "Task must be atleast 3 characters").max(1000),
    capital: z.enum(capitals),
})
export const createTasksBulkSchema = z.object({
    tasks: z.array(taskItemSchema).min(1).max(18)
})