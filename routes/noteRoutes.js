const express = require("express");

const router = express.Router();

const noteController = require("../controllers/noteController");

// GET /notes
router.get("/", noteController.getAllNotes);
router.get("/:id", noteController.getNoteById);
// POST /notes
router.post("/", noteController.createNote);
router.patch("/:id", noteController.updateNote);
router.delete("/:id", noteController.deleteNote);

module.exports = router;
