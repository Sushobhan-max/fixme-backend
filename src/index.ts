import 'dotenv/config';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { connectDB } from './config/db.js'
import authSignupRoutes from './routes/auth.signup.routes.js';
import otpVerificationRoutes from './routes/auth.otp-signup.routes.js';
import resendOtpRoutes from './routes/auth.resend-otp.routes.js';
import authLoginRoutes from './routes/auth.login.routes.js'
import authTokenRoutes from './routes/auth.tokens.routes.js'
import authLogoutRoutes from './routes/auth.logout.routes.js'
import authForgotPass from './routes/auth.forgotpass.routes.js'
import authVerifyPass from './routes/auth.verifypass.routes.js'
import authResetPass from './routes/auth.resetpass.routes.js'
import googleOAuth from './routes/auth.google.routes.js'
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import githubOAuth from "./routes/auth.github.routes.js";
import userUpdate from "./routes/auth.updateUser.routes.js";
import avatarRoutes from "./routes/avatar.routes.js";
import createTaskRoutes from "./routes/tasks.routes.js";
import capitalRoutes from "./routes/capital.routes.js";
import onBoarding from "./routes/onboarding.routes.js";
import journalsRoutes from "./routes/journals.routes.js";
import resetUserProgressRoutes from "./routes/resetuser.routes.js"
import multer from "multer";
import remindersRoutes from "./routes/reminders.routes.js";
import deleteAccountRoutes from './routes/account.routes.js';
import { startWeeklyReminderScheduler } from "./utils/weeklyReminderScheduler.js";

const app: Express = express();
const port = process.env.PORT || 3000;
app.use(helmet());

app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:3001"],
    credentials: true,
}))
app.use(express.json());
app.use(cookieParser());
await connectDB();
startWeeklyReminderScheduler();

app.use('/api/v1/auth/signup', authSignupRoutes);
app.use('/api/v1/auth/signup/verify-otp', otpVerificationRoutes);
app.use('/api/v1/auth/resend-otp', resendOtpRoutes);
app.use('/api/v1/auth/login', authLoginRoutes);
app.use('/api/v1/auth/authToken', authTokenRoutes);
app.use('/api/v1/auth/logout', authLogoutRoutes);
app.use('/api/v1/auth/forgot-password', authForgotPass);
app.use('/api/v1/auth/verify-password', authVerifyPass);
app.use('/api/v1/auth/reset-password', authResetPass);
app.use('/api/v1/auth/google', googleOAuth);
app.use("/api/v1/auth/github", githubOAuth);
app.use("/api/v1/auth/update-user", userUpdate);
app.use("/api/v1/avatars", avatarRoutes);
app.use("/api/v1/tasks", createTaskRoutes);
app.use("/api/v1/capitals", capitalRoutes);
app.use("/api/v1/onboarding", onBoarding);
app.use("/api/v1/journals", journalsRoutes);
app.use("/api/v1/reset-progress", resetUserProgressRoutes);
app.use("/api/v1/reminders", remindersRoutes);
app.use("/api/v1/delete-account", deleteAccountRoutes);
app.get('/health', (req, res) => res.send('ok'));

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
        const tooLarge = err.code === "LIMIT_FILE_SIZE";

        return res.status(tooLarge ? 413 : 400).json({
            message: tooLarge
                ? "Avatar image must be 10 MB or smaller"
                : "Invalid avatar upload",
        });
    }

    return res.status(500).json({ message: "Internal server error" });
});
app.get('/', (req: Request, res: Response) => {
    res.send('Hello World!');
});
app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});

