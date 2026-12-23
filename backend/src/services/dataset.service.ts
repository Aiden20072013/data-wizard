import z from "zod";
import { parseCsv } from "../lib/csv.js";
import { InvalidRequest } from "../lib/errors.js";

export const maxUploadBytes = 2 * 1024 * 1024;
export const maxRows = 5000;
const maxColumns = 50;

const textValue = z.string().refine(value => !value.includes("\0") && value.isWellFormed(), "Invalid character in dataset");
export const datasetName = z.string().trim().min(1).max(120).pipe(textValue);
const columnsSchema = z.array(z.string().trim().min(1).max(120).pipe(textValue)).min(1).max(maxColumns)
    .refine(columns => new Set(columns.map(column => column.toLowerCase())).size === columns.length, "Column names must be unique");
const cellsSchema = z.array(textValue).max(maxColumns)
    .refine(cells => cells.reduce((size, cell) => size + cell.length, 0) <= 8000, "A row can contain up to 8,000 characters");

export const manualDatasetBody = z.object({ name: datasetName, columns: columnsSchema });
export const datasetRowBody = z.object({ cells: cellsSchema });

export function readCsv(name: unknown, filename: string, data: Buffer) {
    if (!/\.csv$/i.test(filename)) throw new InvalidRequest("Choose a .csv file");

    const [header, ...rows] = parseCsv(data, maxRows, maxColumns);
    if (!header) throw new InvalidRequest("The CSV is empty");

    const columns = columnsSchema.safeParse(header);
    if (!columns.success) throw new InvalidRequest("Use unique, non-empty column names of up to 120 characters in the first row");

    rows.forEach((cells, index) => {
        if (cells.length !== columns.data.length) {
            throw new InvalidRequest(`CSV row ${index + 2} must have ${columns.data.length} cells`);
        }
        if (!cellsSchema.safeParse(cells).success) {
            throw new InvalidRequest(`CSV row ${index + 2} contains an invalid character or exceeds 8,000 characters`);
        }
    });

    const fallbackName = filename.slice(0, -4).trim().slice(0, 120).toWellFormed() || "Untitled dataset";
    return { name: datasetName.parse(name || fallbackName), columns: columns.data, rows };
}
