const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const ctrl = require("../controllers/auth.controller");
const { requireAuth } = require("../middlewares/auth");

// anti force brute : 5 ÉCHECS de connexion maximum par quart d'heure (les réussites ne comptent pas)
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  message: { error: "Trop de tentatives de connexion. Réessayez dans 15 minutes." },
});

router.post("/login", limiteLogin, ctrl.login); // public, mais ralenti
router.get("/me", requireAuth, ctrl.moi); // besoin d'un jeton valide

module.exports = router;