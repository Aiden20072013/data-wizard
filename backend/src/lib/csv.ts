import { InvalidRequest } from "./errors.js";

export function parseCsv(data: Buffer, maxRows: number, maxColumns: number) {
    let text: string;
    try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    } catch {
        throw new InvalidRequest("Save the CSV as UTF-8 and try again");
    }

    const rows: string[][] = [];
    let row: string[] = [];
    let index = 0;
    while (index < text.length) {
        let value: string;
        if (text[index] === '"') {
            index++;
            const parts: string[] = [];
            while (true) {
                const quote = text.indexOf('"', index);
                if (quote === -1) throw new InvalidRequest(`Unclosed quote in CSV row ${rows.length + 1}`);
                parts.push(text.slice(index, quote));
                index = quote + 1;
                if (text[index] !== '"') break;
                parts.push('"');
                index++;
            }
            value = parts.join("");
        } else {
            const start = index;
            while (index < text.length && !/[",\r\n]/.test(text[index]!)) index++;
            value = text.slice(start, index);
        }

        row.push(value);
        const separator = text[index++];
        if (separator === ",") {
            if (row.length >= maxColumns) throw new InvalidRequest(`CSV files support up to ${maxColumns} columns`);
            if (index < text.length) continue;
            row.push("");
        } else if (separator === "\r") {
            if (text[index] === "\n") index++;
        } else if (separator !== "\n" && separator !== undefined) {
            throw new InvalidRequest(`Invalid quote in CSV row ${rows.length + 1}`);
        }

        rows.push(row);
        if (rows.length > maxRows + 1) throw new InvalidRequest(`CSV files support up to ${maxRows} data rows`);
        row = [];
    }

    return rows;
}
