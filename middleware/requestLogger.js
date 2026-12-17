const fs = require("node:fs");
const path = require("node:path");

const logFile = path.join(__dirname, "..", "requests.log");

function requestLogger(req, res, next) {
  const entry = `${new Date().toISOString()} ${req.method} ${req.path}\n`;

  fs.appendFile(logFile, entry, (err) => {
    if (err) {
      return next(err);
    }
    next();
  });
}

module.exports = requestLogger;