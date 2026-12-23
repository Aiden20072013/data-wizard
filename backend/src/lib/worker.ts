import { Worker } from "bullmq";
import { transport } from "./mail.js";
import { env } from "./env.js";

const verificationEmailWorker = new Worker<VerificationEmailJob>(
    "verificationEmail",
    async (job) => {
        await transport.sendMail({
            to: job.data.email,
            from: env.MAIL_FROM,
            subject: "Email verification",
            text: `Use this code to verify your email\n\n${job.data.code}`
        })
    },
    {
        connection: {
            host: "redis",
            port: 6379
        },
        concurrency: 5
    }
)

const passwordResetEmailWorker = new Worker<PasswordResetEmailJob>(
    "resetPasswordEmail",
    async (job) => {
        await transport.sendMail({
            to: job.data.email,
            from: env.MAIL_FROM,
            subject: "Reset your password",
            text: `Visit this link to reset your password\n\n${job.data.link}\n\nThis link expires in 30 minutes`
        })
    },
    {
        connection: {
            host: "redis",
            port: 6379
        },
        concurrency: 5
    }
)