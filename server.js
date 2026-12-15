const express = require("express");

const app = express();

// Middleware to parse JSON request bodies
// Without this middleware, req.body will be undefined for POST and PATCH requests
// Use Contetnt-Type: application/json in the request header when sending JSON data
app.use(express.json());

// Keeping port number in a variable makes it easier to change later if needed
const PORT = 3000;

// In-memory storage for notes ( Will be lost when the server restarts )
// Basic array of note objects with id, title, and content properties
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

// GET all notes
// This route responds with a JSON array of all notes stored in the in-memory array
// The response will have a status code of 200 (OK) by default
// The route can be tested using a tool like Postman or curl by sending a GET request to http://localhost:3000/notes
app.get("/notes", (req, res) => {
    // Respond with the entire notes array in JSON format
    // Uses res.json() to automatically set the Content-Type header to application/json
    // This is important for clients to correctly interpret the response as JSON data
    // This uses the express.json() middleware to parse the request body as JSON, allowing us to easily access the data sent in POST and PATCH requests
    res.json(notes);
});

// GET one note
// This route responds with a JSON object of a single note based on the provided id parameter in the URL
// If the note is not found, it responds with a 404 status code and an error message
// The route can be tested using a tool like Postman or curl by sending a GET request to http://localhost:3000/notes/:id (replace :id with the actual note id)
// For example, to get the note with id 1, send a GET request to http://localhost:3000/notes/1
app.get("/notes/:id", (req, res) => {
    // Convert the id parameter from string to number for comparison
    const id = Number(req.params.id);
    // Find the note with the matching id in the notes array
    // Triple equals (===) is used for strict comparison to avoid type coercion issues
    // If double equals (==) was used, it could lead to unexpected behavior if the types are different (e.g., string vs number)
    const note = notes.find(note => note.id === id);
    // If the note is not found, respond with a 404 status code and an error message
    if (!note) {
        // Return early to avoid sending multiple responses
        // 404 status code indicates that the requested resource was not found on the server
        return res.status(404).json({
            message: "Note not found"
        });
    }
    // If the note is found, respond with the note object in JSON format
    res.json(note);
});


// POST a new note (Create a new note)
// This route allows clients to create a new note by sending a POST request with a JSON body containing the title and content of the note
// The server generates a unique id for the new note using Date.now() and adds it to the in-memory notes array
// The response includes the newly created note object with a 201 status code indicating successful creation
// The route can be tested using a tool like Postman or curl by sending a POST request to http://localhost:3000/notes with a JSON body like:
// {
//    "title": "New Note",
//    "content": "This is the content of the new note."
//  }
// The server will respond with the newly created note object, including its unique id.
app.post("/notes", (req, res) => {
    // Create a new note object with a unique id, title, and content from the request body
    // Date.now() is used to generate a unique id based on the current timestamp
    // This is not ideal for production use, as it may lead to collisions if multiple notes are created at the same millisecond, but it is sufficient for this simple example
    //
    // Another prroblem with this is improper validation of the request body. In a production application, you would want to validate that the title and content are provided and meet certain criteria (e.g., length, format) before creating the note.
    const newNote = {
        id: Date.now(),
        title: req.body.title,
        content: req.body.content
    };
    // Add the new note to the in-memory notes array
    // ( Will be lost when the server restarts )
    notes.push(newNote);
    // Respond with the newly created note object and a 201 status code indicating successful creation
    // The response will include the id, title, and content of the new note, allowing clients to reference it in future requests (e.g., GET, PATCH, DELETE)
    res.status(201).json(newNote);
});


// PATCH a note (Update an existing note)
// This route allows clients to update an existing note by sending a PATCH request with a JSON body containing the fields to be updated (title and/or content)
// The server finds the note by its id and updates the specified fields, responding with the updated note object
// If the note is not found, it responds with a 404 status code and an error message
// The route can be tested using a tool like Postman or curl by sending a PATCH request to http://localhost:3000/notes/:id (replace :id with the actual note id) with a JSON body like with the post above
app.patch("/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    const note = notes.find(note => note.id === id);
    if (!note) {
        return res.status(404).json({
            message: "Note not found"
        });
    }
    // Update the note's title and/or content if they are provided in the request body
    // This allows for partial updates, where clients can choose to update only the title, only the content, or both
    if (req.body.title !== undefined) {
        note.title = req.body.title;
    }
    // Similarly, check if the content field is provided in the request body before updating it
    if (req.body.content !== undefined) {
        note.content = req.body.content;
    }
    // Respond with the updated note object in JSON format
    res.json(note);
});


// DELETE a note
// This route allows clients to delete an existing note by sending a DELETE request with the note's id in the URL
// The server finds the note by its id and removes it from the in-memory notes array, responding with a success message
// If the note is not found, it responds with a 404 status code and an error message
// The route can be tested using a tool like Postman or curl by sending a DELETE request to http://localhost:3000/notes/:id (replace :id with the actual note id)
// For example, to delete the note with id 1, send a DELETE request to http://localhost:3000/notes/1
app.delete("/notes/:id", (req, res) => {
    const id = Number(req.params.id);
    // Find the index of the note with the matching id in the notes array
    // We are using Index instead of find because we need to remove the note from the array, and splice requires the index of the element to be removed
    // If we used find, we would have to find the note object first and then find its index separately, which would be less efficient
    // findIndex returns -1 if the note is not found, which we can use to determine if the note exists before attempting to delete it
    const index = notes.findIndex(note => note.id === id);

    if (index === -1) {
        return res.status(404).json({
            message: "Note not found"
        });
    }
    // Remove the note from the notes array using splice, which modifies the array in place
    // splice takes two arguments: the starting index and the number of elements to remove (in this case, 1)
    // This effectively deletes the note from the in-memory storage, and it will no longer be accessible in future GET requests
    // Note that this deletion is permanent for the current server session, but since we are using in-memory storage, all notes will be lost when the server restarts
    // In a production application, you would typically use a database to persist notes across server restarts and provide more robust data management capabilities
    notes.splice(index, 1);
    // Finally, respond with a success message indicating that the note was deleted successfully
    // The status code defaults to 200 (OK) for successful responses, and the message provides feedback to the client that the deletion was successful
    // 204 (No Content) could also be used here, but we are returning a JSON message for clarity
    res.json({
        message: "Note deleted successfully"
    });
});


app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

