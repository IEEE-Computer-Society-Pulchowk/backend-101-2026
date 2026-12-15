const express = require("express");

const app = express();

app.use(express.json());

const PORT = 3000;

let notes = [
    {
        id: 1,
        title: "Learn Node.js",
        content: "Understand the basics of Node.js"
    },
    {
        id: 2,
        title: "Learn Express",
        content: "Build APIs using Express"
    }
];

app.get("/notes", (req, res) => {
    res.json(notes);
});

// GET one note
app.get("/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    const note = notes.find(note => note.id === id);
    if (!note) {
        return res.status(404).json({
            message: "Note not found"
        });
    }
    res.json(note);
});


// POST a new note (Create a new note)
app.post("/notes", (req, res) => {
    const newNote = {
        id: Date.now(),
        title: req.body.title,
        content: req.body.content
    };
    notes.push(newNote);
    res.status(201).json(newNote);
});


// PATCH a note (Update an existing note)
app.patch("/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    const note = notes.find(note => note.id === id);
    if (!note) {
        return res.status(404).json({
            message: "Note not found"
        });
    }
    if (req.body.title !== undefined) {
        note.title = req.body.title;
    }
    if (req.body.content !== undefined) {
        note.content = req.body.content;
    }
    res.json(note);
});


// DELETE a note
app.delete("/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    const index = notes.findIndex(note => note.id === id);

    if (index === -1) {
        return res.status(404).json({
            message: "Note not found"
        });
    }
    notes.splice(index, 1);
    res.json({
        message: "Note deleted successfully"
    });
});


app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

