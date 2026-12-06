const router = require("express").Router();
const stats = require("../controllers/stats.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");

router.get("/par-type", requireAuth, requireRole("comptable"), stats.parType);
router.get("/visiteur", requireAuth, requireRole("visiteur"), stats.visiteur);
router.get("/comptable", requireAuth, requireRole("comptable"), stats.comptable);

module.exports = router;
