import type { Request, Response } from "express";
import type { PoolClient } from "pg";
import z from "zod";
import { withUserContext } from "../lib/db.js";
import { InvalidRequest, Unauthorized } from "../lib/errors.js";
import * as datasets from "../repositories/dataset.repository.js";
import { datasetName, datasetRowBody, manualDatasetBody, maxRows, readCsv } from "../services/dataset.service.js";
import { askGemini, datasetChatBody } from "../services/gemini.service.js";

function withDatasetUser<T>(req: Request, fn: (client: PoolClient, userId: string) => Promise<T>) {
    if (!req.user) throw new Unauthorized();
    const { id, role } = req.user;
    return withUserContext(id, role, client => fn(client, id));
}

const datasetId = z.uuid();
const rowId = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(2147483647));

export async function list(req: Request, res: Response) {
    return res.json(await withDatasetUser(req, datasets.listDatasets));
}

export async function create(req: Request, res: Response) {
    const { name, columns } = manualDatasetBody.parse(req.body);
    const dataset = await withDatasetUser(req, (client, userId) => datasets.createDataset(client, userId, name, columns, []));
    return res.status(201).json(dataset);
}

export async function upload(req: Request, res: Response) {
    const files = Object.values(req.files ?? {}).flat();
    const file = req.files?.file;
    if (files.length !== 1 || !file || Array.isArray(file)) throw new InvalidRequest("Upload one CSV using the file field");

    const { name, columns, rows } = readCsv(req.body?.name, file.name, file.data);
    const dataset = await withDatasetUser(req, (client, userId) => datasets.createDataset(client, userId, name, columns, rows));
    return res.status(201).json(dataset);
}

export async function get(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    return res.json(await withDatasetUser(req, (client, userId) => datasets.getDataset(client, userId, id)));
}

export async function chat(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    const { question, history } = datasetChatBody.parse(req.body);
    const dataset = await withDatasetUser(req, (client, userId) => datasets.getDataset(client, userId, id));
    const answer = await askGemini(dataset, question, history);
    return res.json({ answer });
}

export async function rename(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    const { name } = z.object({ name: datasetName }).parse(req.body);
    await withDatasetUser(req, (client, userId) => datasets.renameDataset(client, userId, id, name));
    return res.sendStatus(204);
}

export async function remove(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    await withDatasetUser(req, (client, userId) => datasets.deleteDataset(client, userId, id));
    return res.sendStatus(204);
}

export async function addRow(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    const { cells } = datasetRowBody.parse(req.body);
    const row = await withDatasetUser(req, (client, userId) => datasets.addRow(client, userId, id, cells, maxRows));
    return res.status(201).json(row);
}

export async function updateRow(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    const row = rowId.parse(req.params.rowId);
    const { cells } = datasetRowBody.parse(req.body);
    return res.json(await withDatasetUser(req, (client, userId) => datasets.updateRow(client, userId, id, row, cells)));
}

export async function removeRow(req: Request, res: Response) {
    const id = datasetId.parse(req.params.id);
    const row = rowId.parse(req.params.rowId);
    await withDatasetUser(req, (client, userId) => datasets.deleteRow(client, userId, id, row));
    return res.sendStatus(204);
}
