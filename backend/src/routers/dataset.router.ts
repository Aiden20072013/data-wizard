import express from "express";
import fileUpload from "express-fileupload";
import * as datasets from "../controllers/dataset.controller.js";
import { maxUploadBytes } from "../services/dataset.service.js";

export const datasetRouter = express.Router();

datasetRouter.get("/", datasets.list);
datasetRouter.post("/", datasets.create);
datasetRouter.post("/upload", fileUpload({
    limits: { fileSize: maxUploadBytes + 1, files: 2, fields: 2 },
    abortOnLimit: true,
    responseOnLimit: "CSV files can be up to 2 MB",
}), datasets.upload);
datasetRouter.get("/:id", datasets.get);
datasetRouter.post("/:id/chat", datasets.chat);
datasetRouter.put("/:id", datasets.rename);
datasetRouter.delete("/:id", datasets.remove);
datasetRouter.post("/:id/rows", datasets.addRow);
datasetRouter.put("/:id/rows/:rowId", datasets.updateRow);
datasetRouter.delete("/:id/rows/:rowId", datasets.removeRow);
