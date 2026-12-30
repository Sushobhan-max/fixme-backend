import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
const { Schema } = mongoose;

const userSchema = new Schema({
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    googleId: { type: String, unique: true, sparse: true },
    githubId: { type: String, unique: true, sparse: true },
    isVerified: { type: Boolean, default: false },
    hasCompletedOnboarding: { type: Boolean, default: false },
    password: { type: String },
    avatarUrl: { type: String, default: null },
    username: {
        type: String,
        trim: true,
        lowercase: true,
        unique: true,
        sparse: true,
        minlength: 3,
        maxlength: 30,
        match: /^[a-z0-9_]+$/
    },
    dateOfBirth: { type: Date },
    timezone: { type: String, trim: true, default: "Asia/Kolkata" },
    weeklyReminderEnabled: { type: Boolean, default: false },
    weeklyReminderLastSentFor: { type: Date, default: null }
});
userSchema.pre('save', async function () {
    if (!this.isModified('password') || !this.password) return;
    this.password = await bcrypt.hash(this.password, 12);
});

export const User = mongoose.model('User', userSchema, 'users');