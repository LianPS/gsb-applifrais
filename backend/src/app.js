const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/ip", (req, res) => res.json({ ip: req.ip, xff: req.headers["x-forwarded-for"] })); // TEMPORAIRE
app.use("/api/v1", require("./routes"));
app.use(require("./middlewares/errorHandler"));

module.exports = app;