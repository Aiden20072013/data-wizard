import { Conflict, Unauthorized } from "../lib/errors.js";
import bcrypt from "bcrypt";
import * as authRepository from "../repositories/auth.repository.js";
import jwt from "jsonwebtoken";
import { env } from "../lib/env.js";
import crypto from "crypto";
import { passwordResetEmailQueue, verificationEmailQueue } from "../lib/queue.js";

export async function register(email: string, password: string) {
    const duplicate = await authRepository.findByEmail(email);

    if (duplicate) {
        throw new Conflict("Email is already in use");
    }

    const code = crypto.randomInt(1_000_000).toString().padStart(6, "0");
    const challengeId = crypto.randomUUID();
    const codeHash = crypto.createHmac("sha256", env.CODE_SECRET).update(`${challengeId}:${code}`).digest();

    const passwordHash = await bcrypt.hash(password, 12);

    await authRepository.addRegisterChallenge(email, passwordHash, challengeId, codeHash);

    await verificationEmailQueue.add("verifyEmail", {
        email,
        challengeId,
        code
    })

    return { challengeId };
}

export async function verifyRegisterCode(challengeId: string, code: string) {
    const challenge = await authRepository.getRegisterChallenge(challengeId);

    if (!challenge) throw new Unauthorized("Invalid or expired code");

    const { email, passwordHash, codeHash } = challenge;

    const submittedCodeHash = crypto.createHmac("sha256", env.CODE_SECRET).update(`${challengeId}:${code}`).digest();

    if (!crypto.timingSafeEqual(submittedCodeHash, codeHash)) {
        throw new Unauthorized("Invalid code");
    }

    await authRepository.removeRegisterChallenge(challengeId);

    let user;

    try {
        user = await authRepository.createUser(email, passwordHash);
    } catch (err) {
        if (err instanceof Error && "code" in err && "constraint" in err) {
            if (err.code === "23505" && err.constraint === "users_email_key") {
                throw new Conflict("Email already in use");
            }
        }

        throw err;
    }

    const accessToken = jwt.sign(
        {
            sub: user.id,
            role: user.role
        },
        env.JWT_SECRET,
        {
            expiresIn: env.JWT_ACCESS_EXPIRES_IN
        }
    )

    const refreshToken = crypto.randomBytes(40).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRES_IN_DAYS);

    const tokenResult = await authRepository.addRefreshToken(user.id, tokenHash, expiresAt);

    if (!tokenResult) throw new Error("Error adding refresh token to the database");

    return {
        accessToken,
        refreshToken
    }
}

export async function login(email: string, password: string) {
    const user = await authRepository.findByEmail(email);

    if (!user) throw new Unauthorized("Invalid credentials");

    if (!await bcrypt.compare(password, user.password_hash)) {
        throw new Unauthorized("Invalid credentials");
    }

    const accessToken = jwt.sign(
        {
            sub: user.id,
            role: user.role
        },
        env.JWT_SECRET,
        {
            expiresIn: env.JWT_ACCESS_EXPIRES_IN
        }
    )

    const refreshToken = crypto.randomBytes(40).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRES_IN_DAYS);

    const tokenResult = await authRepository.addRefreshToken(user.id, tokenHash, expiresAt);

    if (!tokenResult) throw new Error("Error adding refresh token to the database");

    return {
        accessToken,
        refreshToken
    }
}

export async function refresh(refreshToken: string) {
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest();

    const existingToken = await authRepository.getRefreshToken(tokenHash);

    if (!existingToken) throw new Unauthorized("Invalid or expired refresh token");

    if (existingToken.revokedAt !== null) {
        await authRepository.revokeRefreshTokens(existingToken.userId);

        throw new Unauthorized("Refresh token reuse detected");
    }

    const user = await authRepository.findByUserId(existingToken.userId);

    if (!user) {
        throw new Unauthorized("Invalid or expired refresh token");
    }

    const newRefreshToken = crypto.randomBytes(40).toString("hex");
    const newTokenHash = crypto.createHash("sha256").update(newRefreshToken).digest();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.JWT_REFRESH_EXPIRES_IN_DAYS);

    await authRepository.rotateRefreshToken(existingToken.id, newTokenHash, expiresAt);

    const accessToken = jwt.sign(
        {
            sub: user.id,
            role: user.role
        },
        env.JWT_SECRET,
        {
            expiresIn: env.JWT_ACCESS_EXPIRES_IN
        }
    )

    return { accessToken, newRefreshToken };
}

export async function logout(refreshToken: string) {
    const tokenHash = crypto.createHash("sha256").update(refreshToken).digest();

    await authRepository.revokeRefreshTokenByHash(tokenHash);
}

export async function forgotPassword(email: string) {
    const user = await authRepository.findByEmail(email);

    if (user) {
        const token = crypto.randomBytes(32).toString("base64url");
        const tokenHash = crypto.createHash("sha256").update(token).digest();

        await authRepository.addPasswordResetToken(user.id, tokenHash);

        const link = `${env.APP_URL}/reset-password#token=${token}`;

        await passwordResetEmailQueue.add("resetPassword", {
            email,
            link
        })
    }
}

export async function resetPassword(password: string, token: string) {
    const tokenHash = crypto.createHash("sha256").update(token).digest();

    const passwordHash = await bcrypt.hash(password, 12);

    await authRepository.updateUserPassword(tokenHash, passwordHash);
}