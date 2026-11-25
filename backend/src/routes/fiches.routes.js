const router = require("express").Router();
const ctrl = require("../controllers/fiches.controller");
const { requireAuth, requireRole } = require("../middlewares/auth");
const multer = require("multer");
const ocr = require("../controllers/ocr.controller");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(requireAuth); // tout exige un compte

router.get("/", ctrl.lister);
router.post("/", requireRole("visiteur"), ctrl.creer);
router.get("/:id", ctrl.lire);
router.post("/:id/lignes", requireRole("visiteur"), ctrl.ajouterLigne);
router.put("/:id/forfait", requireRole("visiteur"), ctrl.saisirForfait);
router.put("/:id/cloturer",requireRole("visiteur"), ctrl.cloturer);
router.put("/:id/valider", requireRole("comptable"), ctrl.valider);
router.post("/:id/analyse", requireRole("visiteur"), upload.single("photo"), ocr.analyser);
router.get("/:id/justificatif", ocr.justificatif);

module.exports = router;