import { Pool, type PoolClient } from "pg";
import { env } from "./env.js";

export const pool = new Pool({
    host: 'postgres',
    port: 5432,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME
})

export async function withUserContext<T> (
    userId: string,
    role: string,
    fn: (client: PoolClient) => Promise<T>
): Promise<T> {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");
        await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
        await client.query("SELECT set_config('app.current_user_role', $1, true)", [role]);
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
    } catch (err) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
}
