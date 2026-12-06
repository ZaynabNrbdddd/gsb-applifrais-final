const mongoose = require("mongoose");
const { calculerTotaux } = require("../services/calculs");

const ligneForfaitSchema = new mongoose.Schema(
  {
    codeType: { type: String, enum: ["KM", "EF", "NUI", "REP"], required: true },
    quantite: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const ligneHorsForfaitSchema = new mongoose.Schema({
  date: { type: Date, required: true },
  libelle: { type: String, required: true, maxlength: 100 },
  montant: { type: Number, required: true, min: 0 },
  justificatif: { type: String }, // clé du reçu dans le stockage S3
  etat: { type: String, enum: ["EA", "VA", "RE"], default: "EA" }, // en attente, validée, refusée
  motifRefus: { type: String, maxlength: 200 }, // obligatoire quand le comptable refuse
  reporteeDepuis: { type: String, match: /^\d{4}-\d{2}$/ }, // mois d'origine si la dépense a été reportée
});

const evenementSchema = new mongoose.Schema(
  {
    etat: { type: String, enum: ["CR", "CL", "VA", "MP", "RB"], required: true },
    par: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur" },
    date: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ficheSchema = new mongoose.Schema(
  {
    visiteur: { type: mongoose.Schema.Types.ObjectId, ref: "Visiteur", required: true },
    mois: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    etat: { type: String, enum: ["CR", "CL", "VA", "MP", "RB"], default: "CR" },
    lignesForfait: [ligneForfaitSchema],
    lignesHorsForfait: [ligneHorsForfaitSchema],
    historiqueEtats: [evenementSchema],
    // recalculés à chaque enregistrement : permettent de trier et d'agréger côté base
    totaux: {
      forfait: { type: Number, default: 0 },
      horsForfait: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
      parType: {
        KM: { type: Number, default: 0 },
        EF: { type: Number, default: 0 },
        NUI: { type: Number, default: 0 },
        REP: { type: Number, default: 0 },
      },
    },
    montantValide: { type: Number, default: 0 }, // figé par le comptable à la validation
    schemaVersion: { type: Number, default: 1 },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

ficheSchema.index({ visiteur: 1, mois: 1 }, { unique: true });
ficheSchema.index({ etat: 1, mois: -1 });

// avant chaque enregistrement (save, create, insertMany) : on recalcule les totaux
ficheSchema.pre("validate", function () {
  this.totaux = calculerTotaux(this);
});

ficheSchema.virtual("total").get(function () {
  return calculerTotaux(this).total;
});

module.exports = mongoose.model("Fiche", ficheSchema);