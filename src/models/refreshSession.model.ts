import mongoose from "mongoose";
const { Schema } = mongoose;

const refreshSessionSchema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, },
    refreshTokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
});

refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession = mongoose.model(
    "RefreshSession",
    refreshSessionSchema,
    "refreshSessions"
);