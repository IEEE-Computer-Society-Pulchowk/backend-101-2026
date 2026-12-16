const express = require("express");
const requestLogger = require("./middleware/requestLogger");
// Authentication helpers for password hashing and protected routes.
const requireAuth = require("./middleware/requireAuth");
const bcrypt = require("bcryptjs");
const db = require("./models/database");
const jwt = require("jsonwebtoken");
const app = express();

app.use(express.json());

// Import the noteRoutes module and use it for routes starting with /notes
const noteRoutes = require("./routes/noteRoutes");

app.use("/notes", requestLogger);
// Require a valid bearer token before routing note requests.
app.use("/notes", requireAuth, noteRoutes);

// Load and validate the secret used to sign JWTs.
require("dotenv").config();
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in the environment");
}


const PORT = 3000;



function orNull(value) {
  if (value === undefined) {
    return null;
  }
  return value;
}

function isDuplicate(err) {
  return err.message.includes("UNIQUE");
}

function userExists(id) {
  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  return user !== undefined;
}

app.get("/users", (req, res) => {
  const users = db.prepare("SELECT * FROM users").all();
  res.json(users);
});

app.get("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(user);
});

app.get("/users/:id/notes", (req, res) => {
  const id = Number(req.params.id);
  if (!userExists(id)) {
    return res.status(404).json({ message: "User not found" });
  }
  const notes = db.prepare("SELECT * FROM notes WHERE userId = ?").all(id);
  res.json(notes);
});

app.post("/users", async (req, res) => {
  const name = req.body.name;
  const email = req.body.email;
  const password = req.body.password;
  // Persist only a one-way hash of the submitted password.
  const passwordHash = await bcrypt.hash(password, 12);

  if (!name || !email) {
    return res.status(400).json({ message: "name and email are required" });
  }

  try {
    const result = db
      .prepare("INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)")
      .run(name, email, passwordHash);
    res.status(201).json({ id: result.lastInsertRowid, name: name, email: email });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }
});

app.patch("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const name = orNull(req.body.name);
  const email = orNull(req.body.email);

  try {
    const result = db
      .prepare("UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email) WHERE id = ?")
      .run(name, email, id);
    if (result.changes === 0) {
      return res.status(404).json({ message: "User not found" });
    }
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  res.json(user);
});

app.delete("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json({ message: "User and their notes deleted successfully" });
});


// Verify credentials and issue a short-lived access token.
app.post("/auth/login", async (req, res) => {
  const email = req.body.email;
  const password = req.body.password;

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  const token = jwt.sign(
    { sub: String(user.id) },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
);

res.json({ token });

});

app.get("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
});


app.patch("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const title = orNull(req.body.title);
  const content = orNull(req.body.content);

  let userId = null;
  if (req.body.userId !== undefined) {
    userId = Number(req.body.userId);
    if (!userExists(userId)) {
      return res.status(400).json({ message: "userId does not match any user" });
    }
  }

  const result = db
    .prepare("UPDATE notes SET userId = COALESCE(?, userId), title = COALESCE(?, title), content = COALESCE(?, content) WHERE id = ?")
    .run(userId, title, content, id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }

  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  res.json(note);
});

app.delete("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM notes WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json({ message: "Note deleted successfully" });
});

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
