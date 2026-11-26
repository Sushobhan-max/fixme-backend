import type { Request, Response } from "express";
import crypto from "node:crypto";
import { googleOAuthClient } from "../config/googleOAuth.js";
import { User } from "../models/user.model.js";
import jwt, { type SignOptions } from "jsonwebtoken";
import { RefreshSession } from "../models/refreshSession.model.js";

// Fixed destination for failures; never redirect to a user-supplied URL.
const googleFailureUrl = () => `${process.env.FRONTEND_URL}/login?oauth=google-failed`;

export const startGoogleAuth = (req: Request, res: Response) => {
    if (!process.env.FRONTEND_URL) {
        return res.status(500).json({ message: "Frontend URL is not configured" });
    }
    const state = crypto.randomBytes(32).toString("hex");

    res.cookie("google_oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 5 * 60 * 1000,
    });

    const googleUrl = googleOAuthClient.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        state,
    });

    return res.redirect(googleUrl);
};

const getVerifiedGoogleUser = async (code: string) => {
    const { tokens } = await googleOAuthClient.getToken(code);

    if (!tokens.id_token) {
        throw new Error("Google did not return an ID token");
    }

    const ticket = await googleOAuthClient.verifyIdToken({
        idToken: tokens.id_token,
        audience: process.env.GOOGLE_CLIENT_ID,
    });

    const googleUser = ticket.getPayload();

    if (!googleUser?.sub || !googleUser.email || !googleUser.email_verified) {
        throw new Error("Google account could not be verified");
    }

    return googleUser;
};

export const handleGoogleCallback = async (req: Request, res: Response) => {
    const { code, state } = req.query;
    const savedState = req.cookies?.google_oauth_state;

    res.clearCookie("google_oauth_state", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
    });

    if (
        typeof code !== "string" ||
        typeof state !== "string" ||
        !savedState ||
        state !== savedState
    ) {
        return res.redirect(googleFailureUrl());
    }

    try {
        const googleUser = await getVerifiedGoogleUser(code);

        let existingUser = await User.findOne({ googleId: googleUser.sub });

        if (!existingUser) {
            const emailUser = await User.findOne({ email: googleUser.email });

            if (emailUser) {
                return res.redirect(googleFailureUrl());
            }
        }
        if (!existingUser) {
            const firstName = googleUser.given_name?.trim();
            const lastName = googleUser.family_name?.trim();

            if (!firstName || !lastName) {
                return res.redirect(googleFailureUrl());
            }
            existingUser = await User.create({
                firstName,
                lastName,
                email: googleUser.email,
                googleId: googleUser.sub,
                isVerified: true,
            });
        }

        const refreshToken = jwt.sign(
            { userId: existingUser._id },
            process.env.JWT_REFRESH_SECRET!,
            {
                expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
            }
        );
        await RefreshSession.create({
            userId: existingUser._id,
            refreshTokenHash: crypto.createHash("sha256").update(refreshToken).digest("hex"),
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        })
        res.cookie("refreshTokenRes", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 30 * 24 * 60 * 60 * 1000,
        });

        return res.redirect(`${process.env.FRONTEND_URL}/dashboard`);

    } catch (error) {
        console.error("Google sign-in error:", error);
        return res.redirect(googleFailureUrl());
    }
};
