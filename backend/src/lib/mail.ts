import { createTransport } from "nodemailer";
import { env } from "./env.js";

export const transport = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT
})