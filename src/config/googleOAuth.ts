import { OAuth2Client } from "google-auth-library";

if(!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET || !process.env.GOOGLE_CALLBACK_URL){
    throw new Error("Missing Google OAuth environment variables");
}
export const googleOAuthClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID, //tells google which app trying to sign in
    process.env.GOOGLE_CLIENT_SECRET, //introduces backend as an app to google
    process.env.GOOGLE_CALLBACK_URL //after signin google redirect the user to this
)