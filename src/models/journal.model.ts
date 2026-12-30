import mongoose from 'mongoose';
const { Schema } = mongoose;

const journalSchema = new Schema({
    uID: { type: Schema.Types.ObjectId, ref: "User", required: true },
    journalDate: { type: String, required: true },
    content: { type: String, required: true },
    mood: { type: String, enum: ["sad", "neutral", "normally happy", "fire", "exciting"], required: true },
    createdAt: { type: Date, default: Date.now, required: true }
});

export const Journals = mongoose.model("Journals", journalSchema, "journals");