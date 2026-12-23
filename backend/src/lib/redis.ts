import { createClient } from "redis";

export const redis = createClient({
    url: "redis://redis:6379"
})

redis.on("error", err => console.log("Redis client error", err));

await redis.connect();