import { transporter } from './sendEmail.js';

export const sendWeeklyReminderEmail = async (email: string) => {
    await transporter.sendMail({
        from: `"Fixme" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: "Sunday reminder: re-rate your life capitals",
        text: "It's Sunday. Sign in to Fixme to re-rate your life capitals for this week.",
    });
};
