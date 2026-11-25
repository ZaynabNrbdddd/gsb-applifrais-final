const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const app = express();

app.disable("x-powered-by"); // ne pas annoncer Express
app.use(helmet()); // en-têtes de sécurité
app.use(cors({ origin: process.env.CLIENT_URL })); // seul le front a le droit
app.use(express.json()); // lire le corps JSON

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/v1", require("./routes")); // toute l'API versionnée
app.use(require("./middlewares/errorHandler")); // dernier maillon

module.exports = app;