import { Queue } from "bullmq";

export const verificationEmailQueue = new Queue<VerificationEmailJob>("verificationEmail", {
    connection: {
        host: "redis",
        port: 6379
    }
})

export const passwordResetEmailQueue = new Queue<PasswordResetEmailJob>("resetPasswordEmail", {
    connection: {
        host: "redis",
        port: 6379
    }
})