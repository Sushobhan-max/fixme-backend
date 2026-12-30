import mongoose from "mongoose";
import { Schema } from "mongoose";

const capitalRatingSchema = new Schema({
    uId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    weekStart: { type: Date, required: true },
    ratings: [{
        capital: {
            type: String, required: true, enum: ["Emotional", "Social", "Skill", "Savings", "Intellectual", "Physical",],
        },
        score: {
            type: Number, required: true, min: 1, max: 10, validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number"
            }
        }
    }],
    createdAt: { type: Date, default: Date.now },
    ratingAttempts: { type: Number, default: 1, min: 1, max: 3 }
});
capitalRatingSchema.index({ uId: 1, weekStart: 1 }, { unique: true });

export const CapitalRating = mongoose.model('CapitalRating', capitalRatingSchema, 'capitalRatings');