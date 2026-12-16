const express = require("express");
const path = require("path");
const sqlite = require("node:sqlite");

const app = express();

app.use(express.json());

const PORT = 3000;

// ---------- Database ----------
// path.join(__dirname, "app.db") is the path to the database file.
// If the file doesn't exist, SQLite will create it automatically.
const db = new sqlite.DatabaseSync(path.join(__dirname, "app.db"));

// SQLite ignores foreign keys unless you turn them on (for every connection).
db.exec("PRAGMA foreign_keys = ON");

// Each entry runs once, in order. Only add to the end, never edit an old one.
// SQLite remembers how many have run in PRAGMA user_version.
const MIGRATIONS = [
  // 0
  // The first migration creates the tables and adds some sample data.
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
  // End of first migration.
  // "ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;",
];


// Run any migrations that haven't run yet.
const version = db.prepare("PRAGMA user_version").get().user_version;

// the for loop runs each migration that hasn't been applied yet, starting from the current version up to the length of the MIGRATIONS array.
// Each migration is executed within a transaction (BEGIN ... COMMIT) to ensure that either all changes are applied or none are, maintaining database integrity.
// For example, if the current version is 0 and there are 2 migrations in the MIGRATIONS array,
// the loop will run both migrations (index 0 and index 1) and update the user_version to 2 after applying them.
for (let i = version; i < MIGRATIONS.length; i++) {
  // Start a transaction, run the migration, update the user_version, and commit the transaction.
  // if something goes wrong during the migration, the transaction will be rolled back, and the database will remain in a consistent state.
  db.exec("BEGIN");
  db.exec(MIGRATIONS[i]);
  db.exec("PRAGMA user_version = " + (i + 1));
  db.exec("COMMIT");
}

// ---------- Helpers ----------

// SQLite can't store undefined, so turn it into null.
function orNull(value) {
  if (value === undefined) {
    return null;
  }
  return value;
}

// True if the error came from breaking a UNIQUE rule (a duplicate email).
function isDuplicate(err) {
  return err.message.includes("UNIQUE");
}

// True if the user exists in the database.
function userExists(id) {
  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  return user !== undefined;
}

// ---------- Users ----------

app.get("/users", (req, res) => {
  // Get all users from the database and return them as JSON.
  // all() returns an array of all rows in the result set, or an empty array if no rows match the query.
  const users = db.prepare("SELECT * FROM users").all();
  res.json(users);
});

app.get("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  // Get a single user by ID from the database and return it as JSON.
  // get() returns first row of the result set, or undefined if no rows match the query.
  // we use this behavior to check if the user exists and return a 404 error if not.
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(user);
});

// All notes belonging to one user
// First check if the user exists, then get all notes with that userId.
// If the user doesn't exist, return a 404 error. If the user exists but has no notes, return an empty array.
// This endpoint allows clients to retrieve all notes associated with a specific user by their ID. It first verifies the existence of the user and then fetches the corresponding notes from the database.
app.get("/users/:id/notes", (req, res) => {
  const id = Number(req.params.id);
  if (!userExists(id)) {
    return res.status(404).json({ message: "User not found" });
  }
  const notes = db.prepare("SELECT * FROM notes WHERE userId = ?").all(id);
  res.json(notes);
});

// Create a new user
// First check if the name and email are provided in the request body.
// If either is missing, return a 400 error. Then attempt to insert the new user into the database.
// If the email already exists (violating the UNIQUE constraint), return a 409 error.
// Otherwise, return the newly created user's ID, name, and email with a 201 status code.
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

// Update an existing user
// This endpoint allows clients to update an existing user's name and/or email by their ID.
// It first checks if the user exists. If not, it returns a 404 error.
// Then it attempts to update the user's information in the database using COALESCE to keep existing values for fields not provided in the request body.
// If the email already exists (violating the UNIQUE constraint), it returns a 409 error.
// Finally, it retrieves and returns the updated user information as JSON.
app.patch("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const name = orNull(req.body.name);
  const email = orNull(req.body.email);

  try {
    // COALESCE(a, b) means "use a, unless it is null, then use b".
    // So a field that wasn't sent keeps its current value.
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

// ON DELETE CASCADE (see the migration) deletes the user's notes too.
// First check if the user exists. If not, return a 404 error. Then delete the user from the database.
// If the deletion is successful, return a success message. If the user does not exist, return a 404 error.
// This endpoint allows clients to delete a user by their ID.
// It ensures that if the user exists, they are removed from the database
// along with any associated notes due to the `ON DELETE CASCADE` constraint defined in the database schema.
app.delete("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json({ message: "User and their notes deleted successfully" });
});

// ---------- Notes ---------- (Similar to users, but notes have a foreign key to users.)

// GET all notes (optionally filter: /notes?userId=1)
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
