const jwt = require("jsonwebtoken");

// Reject requests unless their bearer token identifies a valid user.
function requireAuth(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required" });
  }

  let payload;
  try {
    const token = authorization.slice("Bearer ".length);
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ message: "Invalid token" });
  }

  req.userId = userId;
  next();
}

module.exports = requireAuth;