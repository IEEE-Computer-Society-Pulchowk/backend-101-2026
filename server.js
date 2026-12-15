const express = require("express");

const app = express();

app.use(express.json());

const PORT = 3000;

let users = [
  {
    id: 1,
    name: "Ari",
    email: "ari@example.com"
  }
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

// ---------- Users ----------

// GET all users
app.get("/users", (_, res) => {
  res.json(users);
});

// GET one user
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

// GET all notes belonging to one user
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

// POST a new user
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

// PATCH a user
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

// DELETE a user (and their notes)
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

// ---------- Notes ----------

// GET all notes (optionally filter: /notes?userId=1)
app.get("/notes", (req, res) => {
  if (req.query.userId !== undefined) {
    const userId = Number(req.query.userId);
    return res.json(notes.filter(note => note.userId === userId));
  }
  res.json(notes);
});

// GET one note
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

// POST a new note (Create a new note)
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

// PATCH a note (Update an existing note)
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

// DELETE a note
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

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
