const express = require("express");

const router = express.Router();

const noteController = require("../controllers/noteController");

// GET /notes
router.get("/", noteController.getAllNotes);
// POST /notes
router.post("/", noteController.createNote);


module.exports = router;
