import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const STATIC_ROOT_FILES = new Set([
  "/styles.css",
  "/app.js",
  "/data.js",
]);

app.use("/public", express.static(path.join(__dirname, "public")));
app.use(express.static(path.join(__dirname, "public")));

app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get(["/studio", "/studio.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "studio.html"));
});

app.get(Array.from(STATIC_ROOT_FILES), (req, res) => {
  res.sendFile(path.join(__dirname, req.path.slice(1)));
});

app.use((_req, res) => {
  res.status(404).sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Static archive server listening on http://${HOST}:${PORT}`);
});
