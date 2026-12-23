import z from "zod";

export const registerBody = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z.string().min(8).max(64)
})

export const loginBody = z.object({
    email: registerBody.shape.email,
    password: z.string().min(8).max(1024)
})

export const verifyRegisterCodeBody = z.object({
    challengeId: z.uuid(),
    code: z.string().regex(/^\d{6}$/)
})

export const refreshCookies = z.object({
    refreshToken: z.string()
})

export const logoutCookies = z.object({
    refreshToken: z.string()
})

export const forgotPasswordBody = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email())
})

export const resetPasswordBody = z.object({
    password: z.string().min(8).max(64),
    token: z.string().min(32)
})