const bcrypt = require("bcryptjs");
const userModels = require("../models/userModels");

// Keep database uniqueness errors consistent across user endpoints.
function isDuplicate(err) {
  return err.message.includes("UNIQUE");
}

// Return the public fields for all users.
function getAllUsers(req, res) {
  res.json(userModels.findAll());
}

// Return one user's public fields or a 404 response.
function getUserById(req, res) {
  const user = userModels.findById(Number(req.params.id));
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(user);
}

// List notes for a user after confirming that the user exists.
function getUserNotes(req, res) {
  const userId = Number(req.params.id);
  if (userId !== req.userId || !userModels.exists(userId)) {
    return res.status(404).json({ message: "User not found" });
  }
  res.json(userModels.findNotes(userId));
}

// Hash the password before creating a user account.
async function createUser(req, res) {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({
      message: "name, email and password are required",
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const result = userModels.create(name, email, passwordHash);
    res.status(201).json({
      id: result.lastInsertRowid,
      name,
      email,
    });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }
}

// Update user details while translating duplicate emails to a conflict.
function updateUser(req, res) {
  const id = Number(req.params.id);
  try {
    const result = userModels.update(id, req.body.name, req.body.email);
    if (result.changes === 0) {
      return res.status(404).json({ message: "User not found" });
    }
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }

  res.json(userModels.findById(id));
}

// Delete a user and rely on the database cascade for their notes.
function deleteUser(req, res) {
  const result = userModels.delete(Number(req.params.id));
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
