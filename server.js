require("dotenv").config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in the environment");
}

const express = require("express");
const path = require("path");
const requestLogger = require("./middleware/requestLogger");
const requireAuth = require("./middleware/requireAuth");
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Mount each resource's routes behind its authentication requirements.
const noteRoutes = require("./routes/noteRoutes");
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");

app.use("/notes", requestLogger);
app.use("/notes", requireAuth, noteRoutes);
app.use("/users", userRoutes);
app.use("/auth", authRoutes);

const PORT = 3000;

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
