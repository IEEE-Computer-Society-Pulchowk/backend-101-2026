const express = require("express");
const path = require("path");
const sqlite = require("node:sqlite");

const app = express();

app.use(express.json());

const PORT = 3000;

// ---------- Database ----------
const db = new sqlite.DatabaseSync(path.join(__dirname, "app.db"));

db.exec("PRAGMA foreign_keys = ON");

const MIGRATIONS = [
  // 0
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE
   );
   CREATE TABLE notes (
     id INTEGER PRIMARY KEY,
     userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     title TEXT,
     content TEXT
   );
   INSERT INTO users (name, email) VALUES ('Ari', 'ari@example.com');
   INSERT INTO notes (userId, title, content) VALUES
     (1, 'Learn Node.js', 'Understand the basics of Node.js'),
     (1, 'Learn Express', 'Build APIs using Express');`,
];


const version = db.prepare("PRAGMA user_version").get().user_version;
for (let i = version; i < MIGRATIONS.length; i++) {
  db.exec("BEGIN");
  db.exec(MIGRATIONS[i]);
  db.exec("PRAGMA user_version = " + (i + 1));
  db.exec("COMMIT");
}

// ---------- Helpers ----------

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

// ---------- Users ----------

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

app.post("/users", (req, res) => {
  const name = req.body.name;
  const email = req.body.email;
  if (!name || !email) {
    return res.status(400).json({ message: "name and email are required" });
  }

  try {
    const result = db
      .prepare("INSERT INTO users (name, email) VALUES (?, ?)")
      .run(name, email);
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

// ---------- Notes ---------- (Similar to users, but notes have a foreign key to users.)

app.get("/notes", (req, res) => {
  if (req.query.userId !== undefined) {
    const userId = Number(req.query.userId);
    const notes = db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId);
    return res.json(notes);
  }
  const allNotes = db.prepare("SELECT * FROM notes").all();
  res.json(allNotes);
});

app.get("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
});

app.post("/notes", (req, res) => {
  const userId = Number(req.body.userId);
  const title = orNull(req.body.title);
  const content = orNull(req.body.content);

  if (!userExists(userId)) {
    return res.status(400).json({ message: "userId does not match any user" });
  }

  const result = db
    .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
    .run(userId, title, content);
  res.status(201).json({
    id: result.lastInsertRowid,
    userId: userId,
    title: title,
    content: content
  });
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
