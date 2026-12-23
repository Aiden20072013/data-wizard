import cors from "cors";

const corsOptions = {
    origin: ["https://localhost"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: [],
    maxAge: 86400
}

export const corsMiddleware = cors(corsOptions);