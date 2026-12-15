const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

app.use(express.json());

const PORT = 3000;

const USERS_FILE = path.join(__dirname, "users.csv");
const NOTES_FILE = path.join(__dirname, "notes.csv");

const USER_COLUMNS = ["id", "name", "email"];
const NOTE_COLUMNS = ["id", "userId", "title", "content"];

// ---------- CSV helpers ----------

// Wrap a value in quotes if it contains a comma, quote, or newline.
// Quotes inside the value are doubled: He said "hi" -> "He said ""hi"""
function escapeCsv(value) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Parse CSV text into an array of rows (arrays of strings).
// Handles quoted fields, escaped quotes, and newlines inside quotes.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  // last field/row if file doesn't end with a newline
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// ---------- File storage ----------

// Read a CSV file into an array of objects.
// Everything in CSV is text, so numeric columns must be converted back by hand.
function readTable(file, columns, numericColumns) {
  if (!fs.existsSync(file)) {
    return [];
  }
  const rows = parseCsv(fs.readFileSync(file, "utf8"));
  rows.shift(); // remove header row

  return rows
    .filter(r => r.length >= columns.length)
    .map(r => {
      const obj = {};
      columns.forEach((col, i) => {
        obj[col] = numericColumns.includes(col) ? Number(r[i]) : r[i];
      });
      return obj;
    });
}

function writeTable(file, columns, items) {
  const lines = [columns.join(",")];
  for (const item of items) {
    lines.push(columns.map(col => escapeCsv(item[col])).join(","));
  }
  fs.writeFileSync(file, lines.join("\n") + "\n", "utf8");
}

const readUsers = () => readTable(USERS_FILE, USER_COLUMNS, ["id"]);
const writeUsers = users => writeTable(USERS_FILE, USER_COLUMNS, users);
const readNotes = () => readTable(NOTES_FILE, NOTE_COLUMNS, ["id", "userId"]);
const writeNotes = notes => writeTable(NOTES_FILE, NOTE_COLUMNS, notes);

// Create the files with starter data if they don't exist yet
if (!fs.existsSync(USERS_FILE)) {
  writeUsers([{ id: 1, name: "Ari", email: "ari@example.com" }]);
}
if (!fs.existsSync(NOTES_FILE)) {
  writeNotes([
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
  ]);
}

// ---------- Users ----------

app.get("/users", (req, res) => {
  res.json(readUsers());
});

app.get("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = readUsers().find(user => user.id === id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(user);
});

// All notes belonging to one user
app.get("/users/:id/notes", (req, res) => {
  const id = Number(req.params.id);
  const user = readUsers().find(user => user.id === id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(readNotes().filter(note => note.userId === id));
});

app.post("/users", (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ message: "name and email are required" });
  }

  const users = readUsers();

  // The file can't enforce uniqueness, so our code has to.
  // (Two simultaneous requests could still both pass this check.)
  if (users.some(user => user.email === email)) {
    return res.status(409).json({ message: "Email already in use" });
  }

  const newUser = { id: Date.now(), name, email };
  users.push(newUser);
  writeUsers(users);
  res.status(201).json(newUser);
});

app.patch("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const users = readUsers();
  const user = users.find(user => user.id === id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  if (req.body.email !== undefined) {
    const taken = users.some(
      other => other.id !== id && other.email === req.body.email
    );
    if (taken) {
      return res.status(409).json({ message: "Email already in use" });
    }
    user.email = req.body.email;
  }
  if (req.body.name !== undefined) {
    user.name = req.body.name;
  }

  writeUsers(users);
  res.json(user);
});

app.delete("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  const users = readUsers();
  const index = users.findIndex(user => user.id === id);
  if (index === -1) {
    return res.status(404).json({ message: "User not found" });
  }

  // Nothing in the file links users to notes, so we must clean up by hand.
  // This is two separate file writes: if the server crashes between them,
  // we end up with notes pointing at a user that no longer exists.
  users.splice(index, 1);
  writeUsers(users);

  const remainingNotes = readNotes().filter(note => note.userId !== id);
  writeNotes(remainingNotes);

  res.json({ message: "User and their notes deleted successfully" });
});

// ---------- Notes ----------

// GET all notes (optionally filter: /notes?userId=1)
app.get("/notes", (req, res) => {
  let notes = readNotes();
  if (req.query.userId !== undefined) {
    const userId = Number(req.query.userId);
    notes = notes.filter(note => note.userId === userId);
  }
  res.json(notes);
});

app.get("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const note = readNotes().find(note => note.id === id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
});

app.post("/notes", (req, res) => {
  const userId = Number(req.body.userId);

  // "Foreign key" check done by hand: the CSV will happily store any number.
  if (!readUsers().some(user => user.id === userId)) {
    return res.status(400).json({ message: "userId does not match any user" });
  }

  const notes = readNotes();
  const newNote = {
    id: Date.now(),
    userId,
    title: req.body.title,
    content: req.body.content
  };
  notes.push(newNote);
  writeNotes(notes);
  res.status(201).json(newNote);
});

app.patch("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const notes = readNotes();
  const note = notes.find(note => note.id === id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }

  if (req.body.userId !== undefined) {
    const userId = Number(req.body.userId);
    if (!readUsers().some(user => user.id === userId)) {
      return res.status(400).json({ message: "userId does not match any user" });
    }
    note.userId = userId;
  }
  if (req.body.title !== undefined) {
    note.title = req.body.title;
  }
  if (req.body.content !== undefined) {
    note.content = req.body.content;
  }

  writeNotes(notes);
  res.json(note);
});

app.delete("/notes/:id", (req, res) => {
  const id = Number(req.params.id);
  const notes = readNotes();
  const index = notes.findIndex(note => note.id === id);
  if (index === -1) {
    return res.status(404).json({ message: "Note not found" });
  }
  notes.splice(index, 1);
  writeNotes(notes);
  res.json({ message: "Note deleted successfully" });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
