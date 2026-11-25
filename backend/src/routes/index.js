const router = require("express").Router();

router.use("/auth", require("./auth.routes"));
router.use("/fiches", require("./fiches.routes"));

module.exports = router;