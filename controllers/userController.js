const userModel = require("../models/userModel");

// A controller handles the HTTP request and response.
// It calls the model to read or change data, then sends JSON back.
function isDuplicate(err) {
  return err.message.includes("UNIQUE");
}

function getAllUsers(req, res) {
  res.json(userModel.findAll());
}

function getUserById(req, res) {
  const id = Number(req.params.id);
  const user = userModel.findById(id);
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(user);
}

function getUserNotes(req, res) {
  const id = Number(req.params.id);
  if (!userModel.exists(id)) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(userModel.findNotesByUserId(id));
}

function createUser(req, res) {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ message: "name and email are required" });
  }

  try {
    const result = userModel.create(name, email);
    res.status(201).json({ id: result.lastInsertRowid, name, email });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }
}

function updateUser(req, res) {
  const id = Number(req.params.id);

  try {
    const result = userModel.update(id, req.body.name, req.body.email);
    if (result.changes === 0) {
      return res.status(404).json({ message: "User not found" });
    }
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }

  res.json(userModel.findById(id));
}

function deleteUser(req, res) {
  const id = Number(req.params.id);
  const result = userModel.delete(id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json({ message: "User and their notes deleted successfully" });
}

module.exports = {
  getAllUsers,
  getUserById,
  getUserNotes,
  createUser,
  updateUser,
  deleteUser,
};
