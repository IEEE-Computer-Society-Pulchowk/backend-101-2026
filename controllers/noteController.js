const noteModel = require("../models/noteModel");
const userModel = require("../models/userModel");

// A controller handles validation and HTTP responses.
// Models perform the actual database operations.
function getAllNotes(req, res) {
  const userId =
    req.query.userId !== undefined ? Number(req.query.userId) : undefined;
  res.json(noteModel.findAll(userId));
}

function getNoteById(req, res) {
  const id = Number(req.params.id);
  const note = noteModel.findById(id);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }
  res.json(note);
}

function createNote(req, res) {
  const userId = Number(req.body.userId);
  const { title, content } = req.body;

  if (!userModel.exists(userId)) {
    return res.status(400).json({ message: "userId does not match any user" });
  }

  const result = noteModel.create(userId, title, content);
  res.status(201).json({
    id: result.lastInsertRowid,
    userId,
    title: title === undefined ? null : title,
    content: content === undefined ? null : content,
  });
}

function updateNote(req, res) {
  const id = Number(req.params.id);
  let userId;

  if (req.body.userId !== undefined) {
    userId = Number(req.body.userId);
    if (!userModel.exists(userId)) {
      return res.status(400).json({ message: "userId does not match any user" });
    }
  }

  const result = noteModel.update(id, userId, req.body.title, req.body.content);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Note not found" });
  }

  res.json(noteModel.findById(id));
}

function deleteNote(req, res) {
  const id = Number(req.params.id);
  const result = noteModel.delete(id);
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
