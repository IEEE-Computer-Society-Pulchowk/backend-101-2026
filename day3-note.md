# Day 3 — From In-Memory Data to SQLite

**Backend 101 · 2026 · IEEE Computer Society Pulchowk Student Branch Chapter**

**Presenter:** Aakrisht Sharma Paudel  
4th Year Computer Engineering, IOE Pulchowk Campus  
Webmaster, IEEE CS Pulchowk STB Chapter (2026)

---

## 1. Session flow (what we are doing today)

Today the API stays the same. Only **how we store data** changes.

### Self-study branches (not covered extensively in the workshop)

These two branches are provided for **optional self-study only**. We will not go through them in detail during the workshop — explore them later on your own:

- **`day3/csv`** — storing data in CSV files. Notice how much manual work it needs: custom `parseCsv` / `escapeCsv`, quotes/commas/newlines, converting text back to numbers, manual uniqueness and foreign-key checks, and multiple file writes.
- **`day3/json`** — saving the data objects in a JSON file and loading them back into memory when the server starts. This is separate from the in-memory version (`main`); compare it with both and see what is still manual (uniqueness, relations, cascading deletes, writes).

### What we build in the workshop

**Live build: `main` → `day3/simple-db`** — start from the in-memory Express server and slowly replace the arrays with SQLite step by step.

```bash
git fetch --all
git checkout main              # starting point for the live build

# Optional self-study later:
# git checkout day3/csv
# git checkout day3/json
```

> Stop the running server with `Ctrl + C` before switching branches so port `3000` is free.

---

## 2. What changed since Day 2

Day 2 only had **notes** and no users at all. `main` adds a second resource, **users**, and links notes to users.

### New routes added after Day 2

These are all **new paths** that did not exist in Day 2:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/users` | List all users |
| `GET` | `/users/:id` | Get one user (`404` if missing) |
| `GET` | `/users/:id/notes` | Get all notes belonging to one user |
| `POST` | `/users` | Create a user (`400` missing fields, `409` duplicate email) |
| `PATCH` | `/users/:id` | Partially update a user's `name` / `email` |
| `DELETE` | `/users/:id` | Delete a user and all of their notes |

Existing Day 2 note routes were also updated:

| Method | Path | What changed |
| --- | --- | --- |
| `GET` | `/notes` | Now supports optional `?userId=<id>` filtering |
| `POST` | `/notes` | Requires `userId`; rejects with `400` if the user does not exist |
| `PATCH` | `/notes/:id` | Can now change `userId`; validates that the new user exists |
| `GET` / `DELETE` | `/notes/:id` | Unchanged paths; note objects now include `userId` |

### Example data representation (JSON)

```json
{
  "users": [
    {
      "id": 1,
      "name": "Ari",
      "email": "ari@example.com"
    }
  ],
  "notes": [
    {
      "id": 1,
      "userId": 1,
      "title": "Learn Node.js",
      "content": "Understand the basics of Node.js"
    },
    {
      "id": 2,
      "userId": 1,
      "title": "Learn Express",
      "content": "Build APIs using Express"
    }
  ]
}
```

**Request body rules on `main`:**

- `POST /users` requires non-empty `name` and `email`; `email` must be unique.
- `PATCH /users/:id` accepts `name` and/or `email`; email uniqueness is checked against other users.
- `POST /notes` requires an existing `userId`; `title` and `content` are stored from the body.
- `PATCH /notes/:id` accepts any combination of `userId`, `title`, and `content`.
- Records created on `main` get `id: Date.now()`; after the SQLite migration they get small integer ids from `INTEGER PRIMARY KEY`.

The routes and JSON responses stay the same for the rest of Day 3. We are only changing the storage layer.

---

## 3. Prepare the project

```bash
git checkout main
npm install
node --version
npm start
```

### Install these 2 VS Code extensions

Please install both extensions before we start:

1. **Markdown All in One** — `yzhang.markdown-all-in-one`
   - Helps you read and preview this `day3-note.md` guide.
2. **SQLite Viewer** — `qwtel.sqlite-viewer`
   - Lets you open and inspect `app.db` inside VS Code.

You can install them from the VS Code Extensions panel by searching the extension IDs, or run:

```bash
code --install-extension yzhang.markdown-all-in-one
code --install-extension qwtel.sqlite-viewer
```

SQLite comes built into modern Node.js through `node:sqlite`. You need **Node.js 22.5 or newer** (Node 24+ is recommended; on some versions you may see an `ExperimentalWarning` — that is fine). No extra database package is needed.

---

## 4. Step-by-step migration: `main` → `day3/simple-db`

Open `server.js` and follow along. Run the server after each few steps to check that nothing broke.

### Step 1 — Add SQLite imports and remove the arrays

**Before (`main`):**

```js
const express = require("express");

const app = express();

app.use(express.json());

const PORT = 3000;

let users = [
  { id: 1, name: "Ari", email: "ari@example.com" }
];

let notes = [
  {
    id: 1,
    userId: 1,
    title: "Learn Node.js",
    content: "Understand the basics of Node.js"
  },
  {
    id: 2,
    userId: 1,
    title: "Learn Express",
    content: "Build APIs using Express"
  }
];
```

**After:**

```js
const express = require("express");
const path = require("path");
const sqlite = require("node:sqlite");

const app = express();

app.use(express.json());

const PORT = 3000;
```

**Why:**

- `path` lets us build a reliable path to the database file.
- `node:sqlite` is Node's built-in SQLite module.
- `express` and `express.json()` stay the same — the JSON body middleware keeps parsing request bodies into `req.body`.
- We delete both arrays. SQLite will hold the data instead.

---

### Step 2 — Open the database and turn on foreign keys

Add this right after `PORT`:

```js
const db = new sqlite.DatabaseSync(path.join(__dirname, "app.db"));

// SQLite ignores foreign keys unless you turn them on (for every connection).
db.exec("PRAGMA foreign_keys = ON");
```

**Why:**

- `new sqlite.DatabaseSync(...)` opens `app.db` if it exists, or creates it if it does not.
- All queries are **synchronous** (`prepare`, `run`, `get`, `all`), which is easy to follow for a small server.
- `PRAGMA foreign_keys = ON` is **required per connection**. Without it, SQLite will not enforce `REFERENCES` and will not cascade deletes.

Also add `app.db` to `.gitignore` — the database is local runtime data and should not be committed.

```gitignore
app.db
```

---

### Step 3 — Create the schema with a migration

Still near the top of the file, add the schema and migration runner:

```js
// Each entry runs once, in order. Only add to the end, never edit an old one.
// SQLite remembers how many have run in PRAGMA user_version.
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
  // Later migration example:
  // "ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;",
];

const version = db.prepare("PRAGMA user_version").get().user_version;
for (let i = version; i < MIGRATIONS.length; i++) {
  db.exec("BEGIN");
  db.exec(MIGRATIONS[i]);
  db.exec("PRAGMA user_version = " + (i + 1));
  db.exec("COMMIT");
}
```

**What each part means:**

| Schema piece | What it replaces in `main` |
| --- | --- |
| `id INTEGER PRIMARY KEY` | `id: Date.now()` — SQLite generates the id automatically |
| `name TEXT NOT NULL` | The `if (!name || !email)` validation in JS |
| `email TEXT NOT NULL UNIQUE` | The manual `users.some(user => user.email === email)` check |
| `userId INTEGER NOT NULL REFERENCES users(id)` | The manual `users.some(user => user.id === userId)` check for notes |
| `ON DELETE CASCADE` | The manual `notes = notes.filter(note => note.userId !== id)` on user delete |
| Seed `INSERT` statements | The hard-coded `users` and `notes` arrays |

**Why migrations?**

- The first time the server starts, `PRAGMA user_version` is `0`, so migration `0` runs and the version becomes `1`.
- On the next restart, the version is already `1`, so the schema is not recreated and seed data is not inserted twice.
- The transaction (`BEGIN` … `COMMIT`) makes sure a failed migration is rolled back.
- **Never edit an already-run migration.** To change the schema later, append a new string to `MIGRATIONS` (see Section 6).

---

### Step 4 — Add small helpers

Add these helper functions before the routes:

```js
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

function userExists(id) {
  const user = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  return user !== undefined;
}
```

**Why:**

- `orNull` handles missing fields in `PATCH` bodies. `node:sqlite` does not accept `undefined` as a bound value.
- `isDuplicate` turns SQLite's UNIQUE constraint error into our familiar `409 Email already in use` response.
- `userExists` replaces every `users.some(...)` check.

> `?` is a placeholder. We pass values separately to `.run()`, `.get()`, and `.all()`, which protects us from SQL injection. Never build SQL by concatenating user input.

---

### Step 5 — Read users: `GET /users` and `GET /users/:id`

**Replace:**

```js
app.get("/users", (_, res) => {
  res.json(users);
});

app.get("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = users.find(user => user.id === id);
  if (!user) {
    return res.status(404).json({
      message: "User not found"
    });
  }
  res.json(user);
});
```

**With:**

```js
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
```

**Why:**

- `.all()` returns an array of all matching rows.
- `.get()` returns one row, or `undefined` if nothing matched. Our existing `if (!user)` 404 check still works.
- `req.params.id` is a string, so we keep `Number(...)`.

---

### Step 6 — Notes for one user: `GET /users/:id/notes`

**Replace:**

```js
app.get("/users/:id/notes", (req, res) => {
  const id = Number(req.params.id);
  const user = users.find(user => user.id === id);
  if (!user) {
    return res.status(404).json({
      message: "User not found"
    });
  }
  res.json(notes.filter(note => note.userId === id));
});
```

**With:**

```js
app.get("/users/:id/notes", (req, res) => {
  const id = Number(req.params.id);
  if (!userExists(id)) {
    return res.status(404).json({ message: "User not found" });
  }
  const notes = db.prepare("SELECT * FROM notes WHERE userId = ?").all(id);
  res.json(notes);
});
```

**Why:** We still return `404` when the user does not exist, then filter notes using a SQL `WHERE` clause instead of `Array.filter`.

---

### Step 7 — Create a user: `POST /users`

**Replace:**

```js
app.post("/users", (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({
      message: "name and email are required"
    });
  }

  // Email should be unique, so our code has to check it
  if (users.some(user => user.email === email)) {
    return res.status(409).json({
      message: "Email already in use"
    });
  }

  const newUser = {
    id: Date.now(),
    name,
    email
  };
  users.push(newUser);
  res.status(201).json(newUser);
});
```

**With:**

```js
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
```

**Why:**

- We still validate missing fields ourselves (`400`).
- We **delete the manual duplicate-email check**. The `UNIQUE` constraint in the table is the real guard — even two simultaneous requests cannot both insert the same email.
- `.run()` returns `{ changes, lastInsertRowid }`; `lastInsertRowid` is the id SQLite generated.
- Unknown errors are re-thrown instead of being silently swallowed.

---

### Step 8 — Update a user: `PATCH /users/:id`

**Replace:**

```js
app.patch("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = users.find(user => user.id === id);
  if (!user) {
    return res.status(404).json({
      message: "User not found"
    });
  }

  if (req.body.email !== undefined) {
    const taken = users.some(
      other => other.id !== id && other.email === req.body.email
    );
    if (taken) {
      return res.status(409).json({
        message: "Email already in use"
      });
    }
    user.email = req.body.email;
  }
  if (req.body.name !== undefined) {
    user.name = req.body.name;
  }

  res.json(user);
});
```

**With:**

```js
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
```

**Why:**

- `orNull(req.body.name)` gives `null` when the field was not sent.
- `COALESCE(?, name)` keeps the old value when the new value is `null`, giving us partial updates in one query.
- `result.changes === 0` means no row had that id → `404`.
- The `UNIQUE` constraint again replaces the manual duplicate-email check, returning `409`.
- Finally we read the updated row and send it back, just like before.

---

### Step 9 — Delete a user and their notes: `DELETE /users/:id`

**Replace:**

```js
app.delete("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = users.findIndex(user => user.id === id);
  if (index === -1) {
    return res.status(404).json({
      message: "User not found"
    });
  }

  users.splice(index, 1);

  // Nothing links notes to users automatically, so we remove them ourselves
  notes = notes.filter(note => note.userId !== id);

  res.json({
    message: "User and their notes deleted successfully"
  });
});
```

**With:**

```js
// ON DELETE CASCADE (see the migration) deletes the user's notes too.
app.delete("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json({ message: "User and their notes deleted successfully" });
});
```

**Why:** One `DELETE` statement is enough. Because `notes.userId` has `REFERENCES users(id) ON DELETE CASCADE` and we enabled `PRAGMA foreign_keys = ON`, SQLite deletes the user's notes automatically. This also fixes the CSV problem where two separate file writes could leave orphaned notes if the server crashed in between.

---

### Step 10 — Notes CRUD

#### `GET /notes` (with optional `?userId=`)

**Replace:**

```js
app.get("/notes", (req, res) => {
  if (req.query.userId !== undefined) {
    const userId = Number(req.query.userId);
    return res.json(notes.filter(note => note.userId === userId));
  }
  res.json(notes);
});
```

**With:**

```js
app.get("/notes", (req, res) => {
  if (req.query.userId !== undefined) {
    const userId = Number(req.query.userId);
    const notes = db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId);
    return res.json(notes);
  }
  const allNotes = db.prepare("SELECT * FROM notes").all();
  res.json(allNotes);
});
```

#### `GET /notes/:id`

**Replace:**

```js
app.get("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = notes.find(note => note.id === id);
  if (!note) {
    return res.status(404).json({
      message: "Note not found"
    });
  }
  res.json(note);
});
```

**With:**

```js
app.get("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
});
```

#### `POST /notes`

**Replace:**

```js
app.post("/notes", (req, res) => {
  const userId = Number(req.body.userId);

  // The note must belong to a user that exists
  if (!users.some(user => user.id === userId)) {
    return res.status(400).json({
      message: "userId does not match any user"
    });
  }

  const newNote = {
    id: Date.now(),
    userId,
    title: req.body.title,
    content: req.body.content
  };
  notes.push(newNote);
  res.status(201).json(newNote);
});
```

**With:**

```js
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
```

**Why:** We still return `400` when `userId` does not match a user. The insert uses placeholders and returns the newly created row with its generated id.

#### `PATCH /notes/:id`

**Replace:**

```js
app.patch("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = notes.find(note => note.id === id);
  if (!note) {
    return res.status(404).json({
      message: "Note not found"
    });
  }

  if (req.body.userId !== undefined) {
    const userId = Number(req.body.userId);
    if (!users.some(user => user.id === userId)) {
      return res.status(400).json({
        message: "userId does not match any user"
      });
    }
    note.userId = userId;
  }
  if (req.body.title !== undefined) {
    note.title = req.body.title;
  }
  if (req.body.content !== undefined) {
    note.content = req.body.content;
  }

  res.json(note);
});
```

**With:**

```js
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
```

**Why:**

- If `userId` was sent, we validate it before updating; if not, we pass `null` so `COALESCE` keeps the current `userId`.
- One `UPDATE` handles every partial combination of `userId`, `title`, and `content`.
- No matching row → `changes === 0` → `404`.

#### `DELETE /notes/:id`

**Replace:**

```js
app.delete("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = notes.findIndex(note => note.id === id);

  if (index === -1) {
    return res.status(404).json({
      message: "Note not found"
    });
  }
  notes.splice(index, 1);
  res.json({
    message: "Note deleted successfully"
  });
});
```

**With:**

```js
app.delete("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare("DELETE FROM notes WHERE id = ?").run(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json({ message: "Note deleted successfully" });
});
```

Also update the final `app.listen` log to match the branch (optional):

```js
app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
```

---

## 5. Run and verify

```bash
npm start
```

The first start creates `app.db` and runs the initial migration. Test with the commands in `commands.posix.md` (or the Windows equivalent):

```bash
# Seed users
curl -i "http://localhost:3000/users"

# Notes for Ari
curl -i "http://localhost:3000/users/1/notes"

# Duplicate email -> 409 from the UNIQUE constraint
curl -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" \
  -d "{\"name\":\"Ari Clone\",\"email\":\"ari@example.com\"}"

# Create a user -> note the small integer id
curl -i -X POST "http://localhost:3000/users" -H "Content-Type: application/json" \
  -d "{\"name\":\"Ben\",\"email\":\"ben@example.com\"}"

# Note for a missing user -> 400
curl -i -X POST "http://localhost:3000/notes" -H "Content-Type: application/json" \
  -d "{\"userId\":999,\"title\":\"Orphan\",\"content\":\"No user\"}"

# Delete a user -> their notes disappear automatically (cascade)
curl -i -X DELETE "http://localhost:3000/users/<USER_ID>"
curl -i "http://localhost:3000/notes"
```

### Checklist

- [ ] `GET /users` returns Ari from the seed migration.
- [ ] Creating a duplicate email returns `409`.
- [ ] Creating a note with a non-existent `userId` returns `400`.
- [ ] Missing user / note returns `404`.
- [ ] Deleting a user also removes their notes.
- [ ] Restarting the server keeps newly created users and notes (this is the big difference from `main`).
- [ ] `PRAGMA user_version` is `1` for a fresh database.

To reset the demo database, stop the server and delete `app.db` (and `app.db-*` files if any). It will be recreated on the next start.

---

## 6. Bonus: changing the schema later with a migration

Suppose we want to add a `pinned` column to notes. **Do not edit the first migration** — databases that already ran it would never see the change. Append a new migration instead:

```js
const MIGRATIONS = [
  `-- first migration stays exactly the same --`,
  `ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;`,
];
```

On the next start:

- an existing database has `user_version = 1`, so only the new second migration runs and the version becomes `2`
- existing notes get `pinned = 0` because of the default
- a fresh database runs both migrations in order

This is how real projects evolve a database without losing data.

---

## 7. Quick comparison

| Concern | In-memory (`main`) | JSON file (`day3/json`, self-study) | CSV (`day3/csv`, self-study) | SQLite (`day3/simple-db`) |
| --- | --- | --- | --- | --- |
| Persistence across restarts | No | Yes — objects saved to a JSON file and loaded on server start | Yes | Yes |
| Parsing / escaping | None | `JSON.parse` / `JSON.stringify` | Custom CSV parser and writer | Handled by SQLite |
| Unique email | Manual `users.some(...)` | Manual check + race condition | Manual check + race condition | `UNIQUE` constraint |
| User → notes relation | Manual checks | Manual checks | Manual checks | `FOREIGN KEY` |
| Delete user's notes | Manual filter | Manual update + rewrite JSON file | Second file write, not atomic | `ON DELETE CASCADE` |
| IDs | `Date.now()` | `Date.now()` | `Date.now()` | `INTEGER PRIMARY KEY` via `lastInsertRowid` |
| Schema changes | Edit JS objects | Edit object shape and JSON data | Edit helpers/columns by hand | Versioned migrations |
| Setup | None | `fs` | `fs` | `node:sqlite` (built in, Node 22.5+) |

---

## 8. Common pitfalls to mention

- **`node:sqlite` not found:** Node is too old. Upgrade to Node 22.5+ (24+ recommended).
- **`req.body` is `undefined`:** forgot `app.use(express.json())`.
- **Cascade delete does nothing:** forgot `PRAGMA foreign_keys = ON`, or forgot `ON DELETE CASCADE` in the schema.
- **`undefined` binding error:** forgot `orNull(...)` on optional body fields.
- **Old schema still showing up:** `app.db` already exists with the old migration state. Delete `app.db` to restart from scratch (or write a new migration).
- **Two servers on port 3000:** stop the previous process / previous branch server with `Ctrl + C`.
- **IDs in responses are now small integers** instead of `Date.now()` timestamps. Routes are otherwise unchanged.

---

## 9. Presenter notes (pacing for ~60–90 minutes)

| Time | Segment |
| --- | --- |
| 0–5 min | Intro + goal: same API, better storage; why arrays are not enough |
| 5–10 min | Briefly mention `day3/csv` and `day3/json` as self-study branches (do not go deep) |
| 10–20 min | Start from `main`: Steps 1–4 (connection, foreign keys, migration, helpers) |
| 20–45 min | Steps 5–9 (Users CRUD) — run curl after each route |
| 45–65 min | Step 10–11 (Notes CRUD + verification checklist) |
| 65–80 min | Show `day3/simple-db`, explain migrations bonus, recap comparison table |

### Branch checkout demo

```bash
# 1. Live coding from main
git checkout main
# ...follow Sections 3–5 in your own branch or directly in the working tree...

# 2. Compare with the finished branch
git checkout day3/simple-db

# Optional self-study after the workshop (not covered extensively):
# git checkout day3/csv
# git checkout day3/json
```

### Final talking points

- The HTTP API did not change. Storage is an implementation detail behind the routes.
- SQLite moves uniqueness, relations, and cascades into the database, where they are enforced consistently.
- Migrations let us change the schema safely without losing existing data.
- CSV is a file format, not a database; JSON is convenient but still manual and non-relational.
