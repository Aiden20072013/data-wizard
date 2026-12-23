interface VerificationEmailJob {
    email: string,
    challengeId: string,
    code: string
}

interface PasswordResetEmailJob {
    email: string,
    link: string
}