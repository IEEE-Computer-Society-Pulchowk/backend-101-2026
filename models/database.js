const path = require("path");
const sqlite = require("node:sqlite");

// Models share this database connection.
// The database file is app.db in the project folder.
const db = new sqlite.DatabaseSync(path.join(__dirname, "..", "app.db"));

// Enable foreign keys so deleting a user also deletes that user's notes.
db.exec("PRAGMA foreign_keys = ON");

// Migrations create or update the database tables.
// Each migration is stored as SQL and runs only once.
const MIGRATIONS = [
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

module.exports = db;
