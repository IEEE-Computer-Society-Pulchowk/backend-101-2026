const express = require("express");

// Routes only decide where a request goes.
// The controller contains the response and validation logic.
const noteController = require("../controllers/noteController");

const router = express.Router();

// GET /notes
router.get("/", noteController.getAllNotes);
// POST /notes
router.post("/", noteController.createNote);
// GET /notes/:id
router.get("/:id", noteController.getNoteById);
// PATCH /notes/:id
router.patch("/:id", noteController.updateNote);
// DELETE /notes/:id
router.delete("/:id", noteController.deleteNote);

module.exports = router;
