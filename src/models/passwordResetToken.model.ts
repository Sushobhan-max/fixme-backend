import mongoose from 'mongoose';
const { Schema } = mongoose;

const resetSchema = new Schema({
    email: { type: String, required: true },
    resetTokenHash: { type: String, required: true },
    isUsed: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, expires: 600 },
});

export const Reset = mongoose.model('Reset', resetSchema, 'resets');