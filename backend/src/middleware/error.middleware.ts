import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/errors.js";
import z from "zod";

export function errorHandler(err: Error, _req: Request, res: Response, next: NextFunction) {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof AppError && err.isOperational) {
        return res.status(err.statusCode).json({ error: err.message });
    }

    if (err instanceof z.ZodError) {
        return res.status(422).json({ error: err.message });
    }

    if ("type" in err && err.type === "entity.parse.failed") {
        return res.status(400).json({ error: err.message });
    }

    if ("type" in err && err.type === "entity.too.large") {
        return res.status(413).json({ error: "Request is too large" });
    }

    console.error(err);

    const message = err instanceof Error ? err.message : "Internal server error";

    return res.status(500).json({ error: message });
}
