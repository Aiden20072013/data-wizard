import type { NextFunction, Request, Response } from "express";
import { Forbidden, Unauthorized } from "../lib/errors.js";
import jwt from "jsonwebtoken";
import { env } from "../lib/env.js";

export async function authenticate(req: Request, res: Response, next: NextFunction) {
    const [type, token] = req.headers.authorization?.split(" ") ?? [null, null];

    if (!token || type !== "Bearer") {
        throw new Unauthorized("Missing or invalid access token");
    }

    let payload;

    try {
        payload = jwt.verify(token, env.JWT_SECRET) as { sub: string, role: "user" | "admin" };
    } catch (err) {
        throw new Unauthorized("Missing or invalid access token");
    }

    req.user = { id: payload.sub, role: payload.role };

    next();
}

export function authorize(...allowedRoles: string[]) {
    return async (req: Request, res: Response, next: NextFunction) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            throw new Forbidden();
        }

        next();
    }
}