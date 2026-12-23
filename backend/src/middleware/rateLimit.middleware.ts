import type { NextFunction, Request, Response } from "express";
import { redis } from "../lib/redis.js";
import { TooManyRequests, Unauthorized } from "../lib/errors.js";

export function ipRateLimiter({ limit, window }: { limit: number, window: number } = { limit: 10, window: 60 }) {
    return async (req: Request, res: Response, next: NextFunction) => {
        const ip = req.ip || "127.0.0.1";
        const key = `rl:ip:${ip}`;

        const result = await redis
            .multi()
            .incr(key)
            .expire(key, window, "NX")
            .exec();

        const count = result[0];

        if (typeof count !== "number") {
            throw new Error(`Unexpected INCR reply: ${count}`);
        }

        if (count > limit) {
            const ttl = await redis.ttl(key);
            res.set("Retry-After", String(Math.max(1, ttl)));
            throw new TooManyRequests("Rate limit exceeded");
        }

        next();
    }
}

export function userIdRateLimiter({ limit, window }: { limit: number, window: number } = { limit: 10, window: 60 }) {
    return async (req: Request, res: Response, next: NextFunction) => {
        if (!req.user) throw new Unauthorized();

        const userId = req.user.id;

        const key = `rl:uid:${userId}`;

        const result = await redis
            .multi()
            .incr(key)
            .expire(key, window, "NX")
            .exec();

        const count = result[0];

        if (typeof count !== "number") {
            throw new Error(`Unexpected INCR reply: ${count}`);
        }

        if (count > limit) {
            const ttl = await redis.ttl(key);
            res.set("Retry-After", String(Math.max(1, ttl)));
            throw new TooManyRequests("Rate limit exceeded");
        }

        next();
    }
}