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

export const getMe = async (req: Request, res: Response) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const isUserExists = await User.findById(userId);
        if (!isUserExists) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        res.status(200).json({
            user: {
                id: isUserExists._id,
                firstName: isUserExists.firstName,
                lastName: isUserExists.lastName,
                email: isUserExists.email,
            }
        });
    } catch (error) {
        console.error("Get current user failed:", error);
        return res.status(500).json({ message: "Something went wrong" });
    }

}









/*
AUTH FLOW

১) SIGNUP / EMAIL VERIFY
signUp
  → User document তৈরি করে। Password থাকলে user.model-এর pre-save hook
    সেটাকে bcrypt hash করে; database-এ আসল password রাখা হয় না।
  → Signup OTP তৈরি করে email-এ পাঠায়।

verifySignUp
  → Email + OTP + purpose + ৫ মিনিটের সময়সীমা মিলিয়ে OTP-টা database থেকে
    delete করে। Delete হওয়ায় একই OTP দ্বিতীয়বার ব্যবহার করা যায় না।
  → তারপর user-কে verified করে।

resendOtp
  → ওই email/purpose-এর আগের OTP মুছে নতুন OTP পাঠায়।

২) LOGIN: ACCESS TOKEN + REFRESH TOKEN
login
  → User আছে, verified, password আছে এবং password মেলে কি না check করে।
  → Access token তৈরি করে response-এ দেয়। Frontend এটা Redux-এ রাখে এবং
    protected API call করলে `Authorization: Bearer <accessToken>` header-এ
    পাঠায়। Auth middleware JWT verify করে `req.user`-এ userId রাখে।
  → Refresh token তৈরি করে `refreshTokenRes` নামের HttpOnly cookie-তে দেয়।
    Frontend JavaScript এই cookie পড়তে পারে না; browser নিজে request-এর সঙ্গে
    পাঠায়।
  → Database-এ refresh token-এর raw value নয়, SHA-256 hash রাখা হয়।

দুটো token কেন আলাদা?
  → Access token অল্প সময়ের জন্য: protected API-তে user চেনানোর কাজে লাগে।
  → Refresh token দীর্ঘ সময়ের জন্য: access token expire হলে নতুন token pair
    পাওয়ার কাজে লাগে। এটা cookie-তে থাকে, তাই frontend-এর Redux-এ রাখতে হয় না।

৩) ACCESS TOKEN EXPIRE হলে: REFRESH + ROTATION
refreshTokenFunc
  → Frontend `/auth/authToken` call করে; browser cookie থেকে refresh token
    নিজে পাঠায়।
  → Backend JWT signature/expiry verify করে, token hash করে এবং database-এ
    একই user-এর active, unexpired, non-revoked session খোঁজে।
  → সব check ঠিক হলে নতুন access token বানায়। একই সময়ে নতুন refresh token-ও
    বানায় এবং database-এ পুরোনো hash-টা নতুন hash দিয়ে replace করে।
  → নতুন refresh token একই `refreshTokenRes` cookie name-এ পাঠায়; browser
    আগের cookie value-র বদলে নতুন value রাখে। Access token + user data
    response-এ যায়; frontend Redux update করে।
  → এই rotation-এর কারণ: refresh-এর পর পুরোনো refresh token আর database-এর
    hash-এর সঙ্গে মেলে না, তাই সেটি দিয়ে আবার access token নেওয়া যায় না।
    পুরোনো hash মেলানো atomic update একই token দিয়ে একসঙ্গে আসা request-এর
    মধ্যে একটাকেই সফল হতে দেয়।

৪) LOGOUT
logout
  → Cookie-র refresh token hash করে শুধু ওই login session-টা revoked করে।
  → Cookie clear করে। Revoked session দিয়ে আর access token refresh করা যায় না।

৫) PASSWORD RESET
forgotPassword
  → Email account আছে কি না প্রকাশ না করে একই response দেয়; verified user-এর
    জন্য reset OTP পাঠায়।
verifyPassword
  → ৫ মিনিটের reset OTP একবার ব্যবহার করে মুছে দেয়। ৩২-byte random reset
    token বানায়; raw token frontend-কে দেয়, শুধু hash database-এ রাখে।
resetPassword
  → Email + token hash + unused status + ১০ মিনিটের বয়স check করে token used
    করে, password bcrypt hash করে update করে, এবং user-এর active refresh
    sessions revoke করে।
  → আগে issue করা access token stateless; সেগুলো তাদের expiry পর্যন্ত চলতে
    পারে। Refresh session revoke করলে নতুন access token আর পাওয়া যাবে না।

৬) CURRENT USER
getMe
  → Route-এর `protect` middleware আগে Bearer access token verify করে।
  → এখানে `req.user.userId` দিয়ে database থেকে বর্তমান user খুঁজে response দেয়।

Google ও GitHub callback আলাদা controller-এ আছে। ওগুলো provider identity
verify করার পর login-এর মতোই refresh session তৈরি করে; access token পরে
`/auth/authToken` call-এ পাওয়া যায়।
*/
