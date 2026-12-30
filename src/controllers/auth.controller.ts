import { Response, Request } from "express";
import { User } from "../models/user.model.js";
import { Otp } from "../models/otp.model.js";
import generateOtp from "../utils/generateOtp.js";
import { sendOtpEmail } from "../utils/sendEmail.js";
import jwt, { SignOptions } from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from 'crypto';
import { Reset } from "../models/passwordResetToken.model.js";
import { RefreshSession } from "../models/refreshSession.model.js";


export const signUp = async (req: Request, res: Response) => {
    try {
        const { firstName, lastName, email, password } = req.body;
        const userExists = await User.findOne({ email });

        if (userExists && userExists.isVerified) {
            return res.status(400).json({ message: "User already exists" });
        }
        if (userExists && !userExists.isVerified) {
            const hashedPassword = await bcrypt.hash(password, 12);
            await User.updateOne({ email }, { firstName, lastName, password: hashedPassword })
            await Otp.deleteMany({ email, purpose: "signup" });
            const otp = generateOtp();
            await Otp.create({ email, otp, purpose: "signup" });
            await sendOtpEmail(email, otp);
            return res.status(200).json({ message: "OTP resent successfully" });
        }

        await User.create({ firstName, lastName, email, password });
        const otp = generateOtp();
        await Otp.create({ email, otp, purpose: "signup" });
        await sendOtpEmail(email, otp);
        res.status(201).json({ message: "User created successfully" });

    } catch (error: unknown) {
        console.error("Signup failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const verifySignUp = async (req: Request, res: Response) => {
    try {
        const { email, otp } = req.body;

        const isOtpInDB = await Otp.findOneAndDelete(
            { email, otp, purpose: "signup", createdAt: { $gt: new Date(Date.now() - 5 * 60 * 1000) } });
        if (!isOtpInDB) {
            return res.status(400).json({ message: "OTP not valid" })
        }

        await User.updateOne({ email }, { isVerified: true });
        res.status(200).json({ message: "Email verified successfully" });
    } catch (error: unknown) {
        console.error("Signup verification failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const resendOtp = async (req: Request, res: Response) => {
    try {
        const { email, purpose } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: "User not found" });
        }
        if (purpose === "signup" && user.isVerified) {
            return res.status(400).json({ message: "User already verified" });
        }

        await Otp.deleteMany({ email, purpose });
        const otp = generateOtp();
        await Otp.create({ email, otp, purpose });
        await sendOtpEmail(email, otp);

        res.status(200).json({ message: "OTP resent successfully" });

    } catch (error: unknown) {
        console.error("OTP resend failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;
        const isUserExists = await User.findOne({ email });

        if (!isUserExists) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        if (!isUserExists.isVerified) {
            return res.status(403).json({ message: 'User not verified yet, Please signup and verify.' });
        }
        if (!isUserExists.password) {
            return res.status(401).json({ message: "Invalid credentials" });
        }
        const isPasswordCorrect = await bcrypt.compare(password, isUserExists.password);
        if (!isPasswordCorrect) {
            return res.status(401).json({ message: "Invalid credentials" });
        };
        const accessToken = jwt.sign(
            { userId: isUserExists._id },
            process.env.JWT_ACCESS_SECRET!,
            { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"] }
        );
        const refreshToken = jwt.sign(
            { userId: isUserExists._id },
            process.env.JWT_REFRESH_SECRET!,
            { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"] }
        );

        const refreshTokenHash = crypto.createHash("sha256").update(refreshToken).digest("hex");
        await RefreshSession.create({ userId: isUserExists._id, refreshTokenHash, expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) })

        res.cookie('refreshTokenRes', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 30 * 24 * 60 * 60 * 1000,
        });
        res.status(200).json({
            accessToken,
            user: {
                id: isUserExists._id,
                firstName: isUserExists.firstName,
                lastName: isUserExists.lastName,
                email: isUserExists.email,
                avatarUrl: isUserExists.avatarUrl ?? null,
                username: isUserExists.username,
                dateOfBirth: isUserExists.dateOfBirth,
                timezone: isUserExists.timezone,
                hasCompletedOnboarding: isUserExists.hasCompletedOnboarding,
                weeklyReminderEnabled: isUserExists.weeklyReminderEnabled,
            },
        });
    } catch (error: unknown) {
        console.error("Login failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const refreshTokenFunc = async (req: Request, res: Response) => {
    const token = req.cookies.refreshTokenRes;
    if (!token) {
        return res.status(401).json({ message: 'Unauthorized' })
    }
    try {
        const refreshTokenVerify = jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as { userId: string };

        const refreshTokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const activeSession = await RefreshSession.findOne({
            userId: refreshTokenVerify.userId,
            refreshTokenHash,
            expiresAt: { $gt: new Date() },
            revokedAt: null
        });
        if (!activeSession) return res.status(401).json({ message: 'Unauthorized' });

        const userExists = await User.findOne({ _id: refreshTokenVerify.userId });
        if (!userExists) {
            return res.status(401).json({ message: "User not exists" });
        }

        const newRefreshToken = jwt.sign(
            { userId: userExists._id },
            process.env.JWT_REFRESH_SECRET!,
            { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"] }
        );

        const newHash = crypto.createHash("sha256").update(newRefreshToken).digest("hex");

        const updatedSession = await RefreshSession.findOneAndUpdate(
            {
                _id: activeSession._id,
                refreshTokenHash,
                revokedAt: null,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    refreshTokenHash: newHash,
                    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                },
            },
            { returnDocument: "after" }
        );

        if (!updatedSession) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        res.cookie("refreshTokenRes", newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 30 * 24 * 60 * 60 * 1000,
        });

        const accessToken = jwt.sign(
            { userId: refreshTokenVerify.userId },
            process.env.JWT_ACCESS_SECRET!,
            { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"] }
        );
        res.status(200).json({
            accessToken, user: {
                id: userExists._id,
                firstName: userExists.firstName,
                lastName: userExists.lastName,
                email: userExists.email,
                avatarUrl: userExists.avatarUrl ?? null,
                username: userExists.username,
                dateOfBirth: userExists.dateOfBirth,
                timezone: userExists.timezone,
                hasCompletedOnboarding: userExists.hasCompletedOnboarding,
                weeklyReminderEnabled: userExists.weeklyReminderEnabled,
            },
        });

    } catch {
        res.status(401).json({ message: 'refresh token is not valid' })
    }
};

export const logout = async (req: Request, res: Response) => {
    const token = req.cookies.refreshTokenRes;

    if (token) {
        const refreshTokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        await RefreshSession.findOneAndUpdate({ refreshTokenHash, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }

    res.clearCookie('refreshTokenRes', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
    });
    res.status(200).json({ message: 'Logged out successfully' });
};

export const forgotPassword = async (req: Request, res: Response) => {
    try {

        const { email } = req.body;
        const isEmailExists = await User.findOne({ email });
        if (!isEmailExists) {
            return res.status(200).json({ message: "If this email is registered, a reset code has been sent." });
        }
        if (isEmailExists && !isEmailExists.isVerified) {
            return res.status(200).json({ message: "If this email is registered, a reset code has been sent." });
        }

        await Otp.deleteMany({ email, purpose: 'reset-password' });
        const otp = generateOtp();
        await Otp.create({ email, otp, purpose: 'reset-password' });
        await sendOtpEmail(email, otp);
        res.status(200).json({ message: "If this email is registered, a reset code has been sent." });

    } catch (error: unknown) {
        console.error("Password reset request failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const verifyPassword = async (req: Request, res: Response) => {
    try {

        const { email, otp } = req.body;
        const isOtpInDB = await Otp.findOneAndDelete({ email, otp, purpose: "reset-password", createdAt: { $gt: new Date(Date.now() - 5 * 60 * 1000) } });
        if (!isOtpInDB) {
            return res.status(400).json({ message: "OTP not found or expired" })
        }
        await Reset.deleteMany({ email, isUsed: false, });
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
        await Reset.create({ email, resetTokenHash: tokenHash });
        res.status(200).json({ message: "OTP verified successfully", rawToken });

    } catch (error: unknown) {
        console.error("Password reset OTP verification failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const resetPassword = async (req: Request, res: Response) => {
    try {

        const { email, newPassword, resetToken } = req.body;
        const isEmailExists = await User.findOne({ email });

        if (!isEmailExists) {
            return res.status(404).json({ message: "User not found" });
        }

        const newTokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
        const newHash = await bcrypt.hash(newPassword, 12);

        const isTokenExists = await Reset.findOneAndUpdate(
            {
                email,
                resetTokenHash: newTokenHash,
                isUsed: false,
                createdAt: { $gt: new Date(Date.now() - 10 * 60 * 1000) },
            },
            { $set: { isUsed: true } }
        );

        if (!isTokenExists) {
            return res.status(400).json({ message: "Invalid reset token" });
        }


        await User.updateOne({ email }, { password: newHash });
        await RefreshSession.updateMany(
            { userId: isEmailExists._id, revokedAt: null },
            { $set: { revokedAt: new Date() } }
        );
        res.status(200).json({ message: "password reset successfully" });

    } catch (error: unknown) {
        console.error("Password reset failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
};

export const updateUser = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        };

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: req.body }, { returnDocument: "after", runValidators: true });
        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json({
            message: "User updated successfully", user: {
                id: updatedUser._id,
                firstName: updatedUser.firstName,
                lastName: updatedUser.lastName,
                email: updatedUser.email,
                avatarUrl: updatedUser.avatarUrl ?? null,
                username: updatedUser.username,
                dateOfBirth: updatedUser.dateOfBirth,
                timezone: updatedUser.timezone,
                hasCompletedOnboarding: updatedUser.hasCompletedOnboarding,
                weeklyReminderEnabled: updatedUser.weeklyReminderEnabled,
            },
        });
    } catch (error: unknown) {
        console.error("User update failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }
}

export const updateOnboardingProfile = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        };
        const { username, dateOfBirth, timezone } = req.body;

        if (username !== undefined) {
            const usernameExists = await User.findOne({
                username,
                _id: { $ne: userId },
            });
            if (usernameExists) {
                return res.status(409).json({ message: "Username is already taken" });
            }
        }

        const fieldsToUpdate: {
            username?: string,
            dateOfBirth?: Date,
            timezone?: string
        } = {};

        if (username !== undefined) fieldsToUpdate.username = username;
        if (dateOfBirth !== undefined) fieldsToUpdate.dateOfBirth = dateOfBirth;
        if (timezone !== undefined) fieldsToUpdate.timezone = timezone;
        if (Object.keys(fieldsToUpdate).length === 0) {
            return res.status(400).json({ message: "Send at least one profile field" });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: fieldsToUpdate },
            { returnDocument: "after", runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }


        return res.status(200).json({
            message: "Onboarding profile saved",
            user: {
                id: updatedUser._id,
                firstName: updatedUser.firstName,
                lastName: updatedUser.lastName,
                email: updatedUser.email,
                avatarUrl: updatedUser.avatarUrl ?? null,
                username: updatedUser.username,
                dateOfBirth: updatedUser.dateOfBirth,
                timezone: updatedUser.timezone,
                hasCompletedOnboarding: updatedUser.hasCompletedOnboarding,
                weeklyReminderEnabled: updatedUser.weeklyReminderEnabled,
            },
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000
        ) {
            return res.status(409).json({ message: "Username is already taken" });
        }
        console.error("Saving onboarding profile failed:", error);
        return res.status(500).json({ message: "Could not save onboarding profile" });
    };
}



/*
SECURITY CODE NOTES — token/hash অংশ মনে রাখার জন্য

1) Login-এর token
   - Access token অল্প সময়ের জন্য। Frontend protected API-তে এটা Bearer token হিসেবে পাঠায়।
   - Refresh token দীর্ঘসময় login ধরে রাখে; raw token শুধু HttpOnly cookie-তে থাকে।

2) Refresh token-এর hash
   - SHA-256 দিয়ে raw refresh token-এর hash বানিয়ে DB-তে রাখি; raw token DB-তে রাখি না।
   - Refresh request-এ cookie-র token আবার hash করে DB hash-এর সঙ্গে মেলাই।
   - এতে DB leak হলে hash দেখে attacker raw refresh token বের করতে পারে না।

3) Refresh token যাচাই ও rotation
   - JWT verify signature এবং expiry check করে; session query userId, hash, expiry, revokedAt-ও check করে।
   - সফল refresh-এ নতুন refresh token হয় এবং DB-তে পুরোনো hash নতুন hash দিয়ে replace হয়।
   - তাই পুরোনো token আর মেলে না। Atomic update একই পুরোনো token দিয়ে একসঙ্গে আসা request-এর মধ্যে একটিকে সফল হতে দেয়।

4) Logout
   - Cookie-র refresh token hash করে তার session-এ revokedAt বসাই এবং cookie clear করি।
   - Revoked refresh token দিয়ে আর নতুন access token পাওয়া যায় না।

5) Password reset token
   - OTP ঠিক হলে randomBytes দিয়ে unpredictable reset token বানাই। Raw token frontend-কে দিই, DB-তে শুধু SHA-256 hash রাখি।
   - Reset request-এ পাঠানো raw token hash করে email, stored hash, expiry ও isUsed মিলাই।
   - findOneAndUpdate একই operation-এ isUsed true করে, তাই token দ্বিতীয়বার ব্যবহার করা যায় না।

6) Password hash
   - Password কম entropy-র secret, তাই bcrypt দিয়ে slow hash করি। SHA-256 দ্রুত হওয়ায় password hash করার জন্য সেটা ব্যবহার করি না।

7) Password reset-এর পর session
   - সব active refresh session revoke করি, যাতে পুরোনো refresh token দিয়ে নতুন access token না আসে।
   - আগে issue করা access token stateless; সেগুলো expiry না হওয়া পর্যন্ত চলতে পারে।
*/





