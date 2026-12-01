import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { JsonTrackingRepository } from "./repository/JsonTrackingRepository.js";
import { apiRouter } from "./routes/api.js";
import { docsRouter } from "./routes/docs.js";
import { SimulatorService } from "./services/SimulatorService.js";
import { TrackingService } from "./services/TrackingService.js";

const DATA_DIR = process.env.DATA_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data");
const PORT = Number(process.env.PORT ?? 3001);

// Ponto único de troca de persistência: JsonTrackingRepository -> MongoTrackingRepository.
const repo = new JsonTrackingRepository(DATA_DIR);
const tracking = new TrackingService(repo);
const simulador = new SimulatorService(tracking, repo);

const app = express();
app.use(cors());
app.use(express.json());
app.use("/docs", docsRouter());
app.use("/api", apiRouter(repo, tracking, simulador));

app.listen(PORT, () =>
  console.log(
    `API em http://localhost:${PORT}  ·  Docs em http://localhost:${PORT}/docs  (dados: ${DATA_DIR})`,
  ),
);
