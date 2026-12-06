const router = require("express").Router();
const ctrl = require("../controllers/comptable.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");

router.use(requireAuth, requireRole("comptable")); // tout l'espace est réservé au comptable

router.get("/fiches", ctrl.lister);
router.get("/fiches/export.csv", ctrl.exporterCsv);
router.put("/fiches/:id/lignes/:ligneId", ctrl.deciderLigne);
router.put("/fiches/:id/mettre-en-paiement", ctrl.mettreEnPaiement);
router.put("/fiches/:id/rembourser", ctrl.rembourser);
router.post("/cloture-campagne", ctrl.cloturerCampagne);

module.exports = router;
