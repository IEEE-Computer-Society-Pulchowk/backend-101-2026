const noteModels = require("../models/noteModels");

function getAllNotes(req, res) {
  const userId =
    req.query.userId !== undefined ? Number(req.query.userId) : undefined;
  const notes = noteModels.findAll(userId);

  res.json(notes);
}

function createNote(req, res) {
  const userId = Number(req.body.userId);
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

module.exports = {
  getAllNotes,
  createNote,
};