const noteModels = require("../models/noteModels");

// List notes belonging to the authenticated user.
function getAllNotes(req, res) {
  res.json(noteModels.findAll(req.userId));
}

// Look up a note without exposing notes owned by other users.
function getNoteById(req, res) {
  const note = noteModels.findById(Number(req.params.id), req.userId);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
}

// Create the note under the authenticated user's ID.
function createNote(req, res) {
  const userId = req.userId;
  const title = req.body.title;
  const content = req.body.content;

  const result = noteModels.create(userId, title, content);

  res.status(201).json({
    id: result.lastInsertRowid,
    userId: userId,
    title: title,
    content: content,
  });
}

// Update only a note owned by the authenticated user.
function updateNote(req, res) {
  const id = Number(req.params.id);
  const result = noteModels.update(
    id,
    req.userId,
    req.body.title,
    req.body.content
  );
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(noteModels.findById(id, req.userId));
}

// Delete only a note owned by the authenticated user.
function deleteNote(req, res) {
  const result = noteModels.delete(Number(req.params.id), req.userId);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json({ message: "Note deleted successfully" });
}

module.exports = {
  getAllNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
};