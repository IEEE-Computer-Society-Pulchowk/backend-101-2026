// Run with: npm run demo  (or: node demo.js)
// A 10-minute interactive SQL refresher for Day 3 using Node's built-in node:sqlite.
// Creates a fresh test.db every time so the demo is repeatable.

const fs = require("fs");
const path = require("path");
const sqlite = require("node:sqlite");
const readline = require("node:readline/promises");

const DB_FILE = path.join(__dirname, "test.db");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function section(title) {
  console.log("\n" + "=".repeat(64));
  console.log(title);
  console.log("=".repeat(64));
}

function showSql(sql) {
  console.log("\nSQL:");
  console.log(
    sql
      .trim()
      .split("\n")
      .map(line => "  " + line)
      .join("\n")
  );
}

async function pause(message = "Press Enter to go to the next section...") {
  await rl.question("\n" + message);
}

const MIGRATIONS = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE
   );
   CREATE TABLE notes (
     id INTEGER PRIMARY KEY,
     userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     title TEXT NOT NULL,
     content TEXT
   );
   INSERT INTO users (name, email) VALUES ('Ari', 'ari@example.com');
   INSERT INTO notes (userId, title, content) VALUES
     (1, 'Learn Node.js', 'Understand the basics of Node.js'),
     (1, 'Learn Express', 'Build APIs using Express');`,
];

function runMigrations(db) {
  const version = db.prepare("PRAGMA user_version").get().user_version;
  console.log("Current user_version:", version);

  if (version >= MIGRATIONS.length) {
    console.log("No pending migrations — skipping.");
    return;
  }

  for (let i = version; i < MIGRATIONS.length; i++) {
    console.log(`Running migration ${i + 1}...`);
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[i]);
      db.exec("PRAGMA user_version = " + (i + 1));
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  console.log(
    "Migrations complete. user_version is now:",
    db.prepare("PRAGMA user_version").get().user_version
  );
}

async function main() {
  // Start from a clean database every run.
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(DB_FILE + suffix)) {
      fs.rmSync(DB_FILE + suffix);
    }
  }

  const db = new sqlite.DatabaseSync(DB_FILE);

  // SQLite needs foreign keys enabled on every connection if we want cascade deletes.
  db.exec("PRAGMA foreign_keys = ON");

  // ---------- 1. Database creation ----------

  section("1. Create/open a database file");

  console.log("Database file:", DB_FILE);
  showSql("PRAGMA user_version;");
  console.log("Starting schema version:", db.prepare("PRAGMA user_version").get());

  await pause();

  // ---------- 2. What happens if we never run migrations? ----------

  section("2. What happens if we skip migrations?");

  showSql("SELECT * FROM users;");
  try {
    const users = db.prepare("SELECT * FROM users").all();
    console.log("Users:", users);
  } catch (err) {
    console.log("ERROR:", err.message);
    console.log("The file exists, but the tables do not. Migrations create the schema.");
  }

  await pause();

  // ---------- 3. Migrations ----------

  section("3. Run migrations the normal way (with PRAGMA user_version)");

  showSql(MIGRATIONS[0]);
  console.log("\nRunning the migration runner:");
  runMigrations(db);

  await pause();

  section("4. Start again: the migration runner skips completed migrations");

  showSql("PRAGMA user_version;");
  runMigrations(db);

  await pause();

  section("5. Why not just run CREATE TABLE again manually?");

  showSql(MIGRATIONS[0]);
  try {
    db.exec(MIGRATIONS[0]);
  } catch (err) {
    console.log("ERROR:", err.message);
    console.log("Without a version marker, we cannot tell what already ran.");
  }

  await pause();

  // ---------- 6. Basic operations ----------

  section("6. SELECT: read rows");

  showSql("SELECT * FROM users;");
  console.log("All users:", db.prepare("SELECT * FROM users").all());

  showSql("SELECT * FROM users WHERE id = ?;");
  console.log("Params: [1]");
  console.log("User with id = 1:", db.prepare("SELECT * FROM users WHERE id = ?").get(1));

  showSql("SELECT * FROM notes WHERE userId = ?;");
  console.log("Params: [1]");
  console.log(
    "Notes for user 1:",
    db.prepare("SELECT * FROM notes WHERE userId = ?").all(1)
  );

  await pause();

  section("7. INSERT: create rows (with ? placeholders)");

  showSql("INSERT INTO users (name, email) VALUES (?, ?);");
  console.log("Params: ['Ben', 'ben@example.com']");
  const insertUser = db.prepare("INSERT INTO users (name, email) VALUES (?, ?)");
  const userResult = insertUser.run("Ben", "ben@example.com");
  console.log("Insert user result:", userResult);

  const benId = Number(userResult.lastInsertRowid);

  console.log("\nTrying the same email again (UNIQUE constraint):");
  showSql("INSERT INTO users (name, email) VALUES (?, ?);");
  console.log("Params: ['Fake Ben', 'ben@example.com']");
  try {
    insertUser.run("Fake Ben", "ben@example.com");
  } catch (err) {
    console.log("Duplicate email rejected:", err.message);
  }

  showSql("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?);");
  console.log("Params: [" + benId + ", 'Learn SQL', 'SELECT, INSERT, UPDATE, DELETE']");
  console.log("Params: [" + benId + ", 'Learn SQLite', 'Tables, rows, constraints']");
  const insertNote = db.prepare(
    "INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)"
  );
  insertNote.run(benId, "Learn SQL", "SELECT, INSERT, UPDATE, DELETE");
  insertNote.run(benId, "Learn SQLite", "Tables, rows, constraints");

  showSql("SELECT * FROM notes WHERE userId = ?;");
  console.log("Params: [" + benId + "]");
  console.log(
    "Ben's notes:",
    db.prepare("SELECT * FROM notes WHERE userId = ?").all(benId)
  );

  await pause();

  section("8. UPDATE: change existing rows");

  showSql("UPDATE users SET name = ? WHERE id = ?;");
  console.log("Params: ['Benjamin', " + benId + "]");
  const updateResult = db
    .prepare("UPDATE users SET name = ? WHERE id = ?")
    .run("Benjamin", benId);
  console.log("Update result:", updateResult);

  showSql("SELECT * FROM users WHERE id = ?;");
  console.log("Params: [" + benId + "]");
  console.log(
    "Updated user:",
    db.prepare("SELECT * FROM users WHERE id = ?").get(benId)
  );

  await pause();

  section("9. DELETE + ON DELETE CASCADE");

  showSql("DELETE FROM notes WHERE title = ?;");
  console.log("Params: ['Learn SQLite']");
  const deleteNoteResult = db
    .prepare("DELETE FROM notes WHERE title = ?")
    .run("Learn SQLite");
  console.log("Deleted notes:", deleteNoteResult.changes);

  showSql("SELECT * FROM notes WHERE userId = ?;");
  console.log("Params: [" + benId + "]");
  console.log(
    "Ben's notes after deleting one:",
    db.prepare("SELECT * FROM notes WHERE userId = ?").all(benId)
  );

  showSql("DELETE FROM users WHERE id = ?;");
  console.log("Params: [" + benId + "]");
  const deleteUserResult = db
    .prepare("DELETE FROM users WHERE id = ?")
    .run(benId);
  console.log("Deleted users:", deleteUserResult.changes);

  showSql("SELECT * FROM notes WHERE userId = ?;");
  console.log("Params: [" + benId + "]");
  console.log(
    "Ben's notes after deleting the user (cascade):",
    db.prepare("SELECT * FROM notes WHERE userId = ?").all(benId)
  );

  console.log("\nDemo complete. Inspect test.db with SQLite Viewer in VS Code.");
  db.close();
}

main()
  .catch(err => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
