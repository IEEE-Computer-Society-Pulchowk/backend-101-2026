const path = require("path");
const sqlite = require("node:sqlite");

const db = new sqlite.DatabaseSync(path.join(__dirname, "app.db"));

db.exec("PRAGMA foreign_keys = ON");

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
    // Store password hashes without changing the original schema migration.
    `ALTER TABLE users ADD COLUMN passwordHash TEXT;`,
];

const version = db.prepare("PRAGMA user_version").get().user_version;

for (let i = version; i < MIGRATIONS.length; i++) {
  db.exec("BEGIN");
  db.exec(MIGRATIONS[i]);
  db.exec("PRAGMA user_version = " + (i + 1));
  db.exec("COMMIT");
}


module.exports = db;


