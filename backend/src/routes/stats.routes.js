const router = require("express").Router();
const stats = require("../controllers/stats.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");

router.get("/par-type", requireAuth, requireRole("comptable"), stats.parType);

module.exports = router;
