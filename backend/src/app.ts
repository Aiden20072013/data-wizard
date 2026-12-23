import express, { type Request, type Response } from "express";
import { errorHandler } from "./middleware/error.middleware.js";
import { authRouter } from "./routers/auth.router.js";
import { authenticate, authorize } from "./middleware/auth.middleware.js";
import { adminRouter } from "./routers/admin.router.js";
import { datasetRouter } from "./routers/dataset.router.js";
import { ipRateLimiter, userIdRateLimiter } from "./middleware/rateLimit.middleware.js";
import { corsMiddleware } from "./lib/cors.js";
import cookieParser from "cookie-parser";

export const app = express();

app.set("trust proxy", 1);

app.use(corsMiddleware);
app.use(express.json());
app.use(cookieParser());

app.use("/auth", ipRateLimiter(), authRouter);

app.use("/admin", authenticate, authorize("admin"), userIdRateLimiter(), adminRouter);
app.use("/datasets", authenticate, datasetRouter);

app.get("/health", (req: Request, res: Response) => {
    return res.json({ status: "good" });
})

app.use(errorHandler);
