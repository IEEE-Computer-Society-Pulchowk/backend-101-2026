const express = require("express");

// Routes only decide where a request goes.
// The controller contains the response and validation logic.
const userController = require("../controllers/userController");

const router = express.Router();

// GET /users
router.get("/", userController.getAllUsers);
// POST /users
router.post("/", userController.createUser);
// GET /users/:id
router.get("/:id", userController.getUserById);
// PATCH /users/:id
router.patch("/:id", userController.updateUser);
// DELETE /users/:id
router.delete("/:id", userController.deleteUser);
// GET /users/:id/notes
router.get("/:id/notes", userController.getUserNotes);

module.exports = router;
