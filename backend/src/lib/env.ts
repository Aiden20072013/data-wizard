import "dotenv/config";
import { z } from "zod";

const schema = z.object({
    NODE_ENV: z.enum(["development", "production", "testing"]).default("development"),
    PORT: z.coerce.number().default(3000),
    APP_URL: z.string(),
    DB_USERNAME: z.string(),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string(),
    JWT_SECRET: z.string().min(32),
    JWT_ACCESS_EXPIRES_IN: z.enum(["1m", "15m", "1h", "1d"]).default("15m"),
    JWT_REFRESH_EXPIRES_IN_DAYS: z.coerce.number().default(30),
    CODE_SECRET: z.string(),
    SMTP_HOST: z.string(),
    SMTP_PORT: z.coerce.number(),
    SMTP_USERNAME: z.string(),
    SMTP_PASSWORD: z.string(),
    MAIL_FROM: z.string().toLowerCase().pipe(z.email()),
    GEMINI_API_KEY: z.string().trim().optional()
})

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    console.error(z.flattenError(parsed.error));
    process.exit(1);
}

export const env = parsed.data;
