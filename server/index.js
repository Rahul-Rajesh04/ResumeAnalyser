// server/index.js
require("dotenv").config({ path: __dirname + '/.env' });

const express = require("express");
const cors = require("cors");
const pino = require("pino");
const { analyze } = require("./routes/analyze");
const { generateRoadmap } = require("./routes/roadmap");
const { chat } = require("./routes/chat");
const { generateResume } = require("./routes/resume");
const { getQuestion, evaluateAnswer, getSummary } = require("./routes/interview");

const log = pino({ level: process.env.LOG_LEVEL || "info" });
const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/health", (req, res) => res.json({ ok: true }));
app.post("/api/analyze", analyze);
app.post("/api/generate-roadmap", generateRoadmap);
app.post("/api/chat", chat);
app.post("/api/generate-resume", generateResume);
app.post("/api/interview/question", getQuestion);
app.post("/api/interview/evaluate", evaluateAnswer);
app.post("/api/interview/summary", getSummary);

const port = Number(process.env.PORT || 3001);
app.listen(port, () => log.info({ port }, "API listening"));
