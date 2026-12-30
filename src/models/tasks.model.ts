import mongoose from "mongoose";
import { Schema } from "mongoose";

const tasksSchema = () => new Schema({
    uID: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    done: { type: Boolean, default: false },
    capital: { type: String, required: true, enum: ["Emotional", "Physical", "Social", "Skill", "Intellectual", "Savings"] },
    estimatedDurationMinutes: {
        type: Number,
        min: 1,
        validate: {
            validator: (value: number | null) =>
                value === null || Number.isInteger(value),
            message: "Duration must be a whole number",
        },
    },
    createdAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
})

export const Tasks = mongoose.model('Tasks', tasksSchema(), 'tasks');
