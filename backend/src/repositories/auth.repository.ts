import type { PoolClient } from "pg";
import { pool } from "../lib/db.js";
import { Unauthorized } from "../lib/errors.js";

// User

export async function findByEmail(email: string) {
    const { rows } = await pool.query(`
        SELECT * FROM users WHERE email = $1
    `, [email]);

    return rows[0];
}

export async function findByUserId(userId: string) {
    const { rows } = await pool.query(`
        SELECT id, role FROM users WHERE id = $1
    `, [userId])

    return rows[0];
}

export async function createUser(email: string, passwordHash: string) {
    const { rows } = await pool.query(`
        INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, role
    `, [email, passwordHash])

    return rows[0];
}

export async function updateUserPassword(tokenHash: Buffer, passwordHash: string) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const tokenResult = await client.query(`
            DELETE FROM password_reset_tokens
            WHERE token_hash = $1 AND expires_at > now()  
            RETURNING user_id AS "userId"
        `, [tokenHash])

        if (tokenResult.rowCount === 0) {
            throw new Unauthorized("Invalid or expired password reset token");
        }

        const userId = tokenResult.rows[0].userId;

        await client.query(`
            DELETE FROM password_reset_tokens WHERE user_id = $1
        `, [userId]);

        await client.query(`
            UPDATE users SET password_hash = $1 WHERE id = $2
        `, [passwordHash, userId]);

        await client.query(`
            UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL
        `, [userId])
        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
}


// Register challenge

export async function addRegisterChallenge(email: string, passwordHash: string, challengeId: string, codeHash: Buffer) {
    await pool.query(`
        WITH cleared AS (
            DELETE FROM register_challenges WHERE email = $1
        )
        INSERT INTO register_challenges (id, email, password_hash, code_hash, expires_at) VALUES ($2, $1, $3, $4, now() + interval '10 minutes')
    `, [email, challengeId, passwordHash, codeHash])
}

export async function getRegisterChallenge(challengeId: string) {
    const { rows } = await pool.query(`
        UPDATE register_challenges
        SET attempts = attempts + 1
        WHERE id = $1 AND attempts < 5 AND expires_at > now()
        RETURNING email, password_hash AS "passwordHash", code_hash AS "codeHash"
    `, [challengeId])

    return rows[0];
}

export async function removeRegisterChallenge(challengeId: string) {
    await pool.query(`
       DELETE FROM register_challenges WHERE id = $1 
    `, [challengeId]);
}


// Refresh token

export async function getRefreshToken(tokenHash: Buffer) {
    const { rows } = await pool.query(`
        SELECT id, user_id AS "userId", revoked_at AS "revokedAt"
        FROM refresh_tokens WHERE token_hash = $1 AND expires_at > now()
    `, [tokenHash])

    return rows[0];
}

export async function addRefreshToken(userId: string, tokenHash: Buffer, expiresAt: Date, db: PoolClient | typeof pool = pool) {
    const { rows } = await db.query(`
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3) RETURNING id
    `, [userId, tokenHash, expiresAt]);

    return rows[0];
}

export async function revokeRefreshTokens(userId: string) {
    await pool.query(`
        UPDATE refresh_tokens SET revoked_at = NOW()
        WHERE user_id = $1 AND revoked_at IS NULL
    `, [userId])
}

export async function rotateRefreshToken(id: string, newTokenHash: Buffer, expiresAt: Date) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        const { rows } = await client.query(`
            SELECT user_id FROM refresh_tokens
            WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()
            FOR UPDATE
        `, [id]);
        const token = rows[0];
        if (!token) throw new Unauthorized("Invalid or expired refresh token");

        const replacement = await addRefreshToken(token.user_id, newTokenHash, expiresAt, client);
        if (!replacement) throw new Error("Error adding the new refresh token");
        await client.query(`
            UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by_id = $2 WHERE id = $1
        `, [id, replacement.id]);
        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
}

export async function revokeRefreshTokenByHash(tokenHash: Buffer) {
    await pool.query(`
        UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1
    `, [tokenHash]);
}


// Password reset token

export async function addPasswordResetToken(userId: string, tokenHash: Buffer) {
    await pool.query(`
        WITH cleared AS (
            DELETE FROM password_reset_tokens WHERE user_id = $1
        )
        INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '30 minutes')
    `, [userId, tokenHash])
}