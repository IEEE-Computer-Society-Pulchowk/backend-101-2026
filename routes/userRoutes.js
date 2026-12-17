const express = require("express");
const userController = require("../controllers/userController");
const requireAuth = require("../middleware/requireAuth");

const router = express.Router();

// User routes keep URL mapping separate from request handling.
router.get("/", userController.getAllUsers);
router.get("/:id/notes", requireAuth, userController.getUserNotes);
router.get("/:id", userController.getUserById);
router.post("/", userController.createUser);
router.patch("/:id", userController.updateUser);
router.delete("/:id", userController.deleteUser);

module.exports = router;
