const router = require("express").Router();
const ctrl = require("../controllers/fiches.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");
const multer = require("multer");
const ocr = require("../controllers/ocr.controller");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(requireAuth); // tout exige un compte

router.get("/", ctrl.lister);
router.post("/", requireRole("visiteur"), ctrl.creer);
// les chemins fixes passent AVANT "/:id", sinon "courante" serait pris pour un id
router.get("/referentiel", ctrl.referentiel);
router.get("/courante", requireRole("visiteur"), ctrl.courante);
router.get("/historique", requireRole("visiteur"), ctrl.historique);
router.get("/export.csv", requireRole("visiteur"), ctrl.exporterCsv);
router.get("/:id", ctrl.lire);
router.post("/:id/lignes", requireRole("visiteur"), ctrl.ajouterLigne);
router.delete("/:id/lignes/:ligneId", requireRole("visiteur"), ctrl.supprimerLigne);
router.put("/:id/forfait", requireRole("visiteur"), ctrl.saisirForfait);
router.put("/:id/cloturer",requireRole("visiteur"), ctrl.cloturer);
router.put("/:id/valider", requireRole("comptable"), ctrl.valider);
router.post("/:id/analyse", requireRole("visiteur"), upload.single("photo"), ocr.analyser);
router.get("/:id/justificatif", ocr.justificatif);

module.exports = router;