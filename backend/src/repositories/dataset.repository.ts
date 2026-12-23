import type { PoolClient } from "pg";
import { InvalidRequest, NotFound } from "../lib/errors.js";

export async function listDatasets(client: PoolClient, userId: string) {
    const { rows } = await client.query(`
        SELECT d.id, d.name, d.columns, d.created_at AS "createdAt", count(r.id)::int AS "rowCount"
        FROM datasets d LEFT JOIN dataset_rows r ON r.dataset_id = d.id
        WHERE d.user_id = $1 GROUP BY d.id ORDER BY d.created_at DESC, d.id
    `, [userId]);
    return rows;
}

export async function createDataset(client: PoolClient, userId: string, name: string, columns: string[], data: string[][]) {
    const { rows: [dataset] } = await client.query(`
        INSERT INTO datasets (user_id, name, columns) VALUES ($1, $2, $3)
        RETURNING id, name, columns, created_at AS "createdAt"
    `, [userId, name, columns]);

    if (data.length) {
        await client.query(`
            INSERT INTO dataset_rows (dataset_id, cells)
            SELECT $1, value FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY ORDER BY ordinality
        `, [dataset.id, JSON.stringify(data)]);
    }
    return { ...dataset, rowCount: data.length };
}

export async function getDataset(client: PoolClient, userId: string, id: string) {
    const { rows: [dataset] } = await client.query(`
        SELECT id, name, columns, created_at AS "createdAt" FROM datasets WHERE id = $1 AND user_id = $2
    `, [id, userId]);
    if (!dataset) throw new NotFound("Dataset not found");

    const { rows } = await client.query("SELECT id, cells FROM dataset_rows WHERE dataset_id = $1 ORDER BY id", [id]);
    return { ...dataset, rowCount: rows.length, rows };
}

export async function renameDataset(client: PoolClient, userId: string, id: string, name: string) {
    const result = await client.query("UPDATE datasets SET name = $3 WHERE id = $1 AND user_id = $2", [id, userId, name]);
    if (!result.rowCount) throw new NotFound("Dataset not found");
}

export async function deleteDataset(client: PoolClient, userId: string, id: string) {
    const result = await client.query("DELETE FROM datasets WHERE id = $1 AND user_id = $2", [id, userId]);
    if (!result.rowCount) throw new NotFound("Dataset not found");
}

export async function addRow(client: PoolClient, userId: string, id: string, cells: string[], limit: number) {
    const { rows: [dataset] } = await client.query("SELECT columns FROM datasets WHERE id = $1 AND user_id = $2 FOR UPDATE", [id, userId]);
    if (!dataset) throw new NotFound("Dataset not found");
    if (cells.length !== dataset.columns.length) throw new InvalidRequest(`Each row must have ${dataset.columns.length} cells`);

    const { rows: [result] } = await client.query('SELECT count(*)::int AS count FROM dataset_rows WHERE dataset_id = $1', [id]);
    if (result.count >= limit) throw new InvalidRequest(`Datasets support up to ${limit} rows`);

    const { rows: [row] } = await client.query("INSERT INTO dataset_rows (dataset_id, cells) VALUES ($1, $2::jsonb) RETURNING id, cells", [id, JSON.stringify(cells)]);
    return row;
}

export async function updateRow(client: PoolClient, userId: string, id: string, rowId: number, cells: string[]) {
    const { rows: [dataset] } = await client.query("SELECT columns FROM datasets WHERE id = $1 AND user_id = $2", [id, userId]);
    if (!dataset) throw new NotFound("Dataset not found");
    if (cells.length !== dataset.columns.length) throw new InvalidRequest(`Each row must have ${dataset.columns.length} cells`);

    const { rows: [row] } = await client.query(`
        UPDATE dataset_rows SET cells = $3::jsonb WHERE dataset_id = $1 AND id = $2 RETURNING id, cells
    `, [id, rowId, JSON.stringify(cells)]);
    if (!row) throw new NotFound("Row not found");
    return row;
}

export async function deleteRow(client: PoolClient, userId: string, id: string, rowId: number) {
    const result = await client.query(`
        DELETE FROM dataset_rows r USING datasets d
        WHERE r.dataset_id = d.id AND d.id = $1 AND d.user_id = $2 AND r.id = $3
    `, [id, userId, rowId]);
    if (!result.rowCount) throw new NotFound("Row not found");
}
