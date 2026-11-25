const jwt = require("jsonwebtoken");
const AppError = require("../utils/AppError");

function requireAuth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");

  if (!token) {
    return next(new AppError("Authentification requise", 401));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET); // vérifie la signature
    req.user = { id: payload.sub, role: payload.role }; // on "sait" qui appelle
    next(); // → le contrôleur
  } catch {
    next(new AppError("Jeton invalide ou expiré", 401));
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("Accès refusé", 403));
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };