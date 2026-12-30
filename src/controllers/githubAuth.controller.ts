import type { Request, Response } from "express";
import crypto from "node:crypto"; 
import jwt, { type SignOptions } from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { RefreshSession } from "../models/refreshSession.model.js";

export const startGitHubAuth = (req: Request, res: Response) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const callbackUrl = process.env.GITHUB_CALLBACK_URL;

    if (!clientId || !callbackUrl) {
        return res.status(500).json({ message: "GitHub OAuth is not configured" });
    }

    const state = crypto.randomBytes(32).toString("hex");

    res.cookie("github_oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 5 * 60 * 1000,
    });

    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUrl,
        scope: "read:user user:email",
        state,
    });

    return res.redirect(
        `https://github.com/login/oauth/authorize?${params.toString()}`
    );
};

export const getGitHubAccessToken = async (code: string) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    const clientSecret = process.env.GITHUB_CLIENT_SECRET;
    const callbackUrl = process.env.GITHUB_CALLBACK_URL;

    if (!clientId || !clientSecret || !callbackUrl) {
        throw new Error("GitHub OAuth is not configured");
    }

    const params = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl,
    });

    const response = await fetch(
        "https://github.com/login/oauth/access_token",
        {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params,
        }
    );

    const data = (await response.json()) as {
        access_token?: string;
        error?: string;
    };

    if (!response.ok || !data.access_token) {
        throw new Error(data.error ?? "GitHub token exchange failed");
    }

    return data.access_token;
};

export const getVerifiedGitHubUser = async (accessToken: string) => {
    const headers = {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
    };

    const [userResponse, emailsResponse] = await Promise.all([
        fetch("https://api.github.com/user", { headers }),
        fetch("https://api.github.com/user/emails", { headers }),
    ]);

    if (!userResponse.ok || !emailsResponse.ok) {
        throw new Error("Could not get GitHub profile");
    }

    const user = (await userResponse.json()) as {
        id?: number;
        login?: string;
        name?: string | null;
    };

    const emails = (await emailsResponse.json()) as {
        email: string;
        primary: boolean;
        verified: boolean;
    }[];

    const primaryEmail = emails.find(
        (item) => item.primary && item.verified
    );

    if (!user.id || !user.login || !primaryEmail) {
        throw new Error("GitHub profile or verified email is missing");
    }

    return {
        githubId: String(user.id),
        email: primaryEmail.email.toLowerCase(),
        login: user.login,
        name: user.name?.trim() || user.login,
    };
};

export const handleGitHubCallback = async (req: Request, res: Response) => {
    const frontendUrl = process.env.FRONTEND_URL;
    const failureUrl = `${frontendUrl}/login?oauth=github-failed`;

    const { code, state, error } = req.query;
    const savedState = req.cookies?.github_oauth_state;

    res.clearCookie("github_oauth_state", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
    });

    if (!frontendUrl) {
        return res.status(500).json({ message: "Frontend URL is not configured" });
    }

    if (
        error ||
        typeof code !== "string" ||
        typeof state !== "string" ||
        !savedState ||
        state !== savedState
    ) {
        return res.redirect(failureUrl);
    }

    try {
        const accessToken = await getGitHubAccessToken(code);
        const githubUser = await getVerifiedGitHubUser(accessToken);

        let user = await User.findOne({ githubId: githubUser.githubId });

        if (!user) {
            const emailUser = await User.findOne({ email: githubUser.email });

            if (emailUser) {
                return res.redirect(failureUrl);
            }

            const nameParts = githubUser.name.trim().split(/\s+/);
            const firstName = nameParts.shift() || githubUser.login;
            const lastName = nameParts.join(" ") || githubUser.login;

            user = await User.create({
                firstName,
                lastName,
                email: githubUser.email,
                githubId: githubUser.githubId,
                isVerified: true,
            });
        }

        const refreshToken = jwt.sign(
            { userId: user._id },
            process.env.JWT_REFRESH_SECRET!,
            {
                expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
            }
        );

        await RefreshSession.create({
            userId: user._id,
            refreshTokenHash: crypto
                .createHash("sha256")
                .update(refreshToken)
                .digest("hex"),
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        });

        res.cookie("refreshTokenRes", refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: 30 * 24 * 60 * 60 * 1000,
        });

        return res.redirect(`${frontendUrl}/dashboard`);
    } catch (error) {
        console.error("GitHub sign-in error:", error);
        return res.redirect(failureUrl);
    }
};