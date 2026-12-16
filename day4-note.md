# Day 4: Divide the Project into Components

## Step 1: Move the database setup into `models/database.js`

Create a new file named `models/database.js`.

Move the database-related code from `server.js` into this file:

- Import `path`
- Import `node:sqlite`
- Create the `app.db` database connection
- Enable foreign key constraints
- Store the migration SQL
- Run pending migrations

The section in `server.js` is currently marked with:

```js
// Move this database import and initialization block to models/database.js.
```

and ends with:

```js
// End section to move to models/database.js.
```

In `models/database.js`, export the database connection:

```js
module.exports = db;
```

After moving the code, import the database connection into `server.js`:

```js
const db = require("./models/database");
```

## Step 2: Create `models/noteModels.js`

Create a new file named `models/noteModels.js`.

Import the database connection at the top of the file:

```js
const db = require("./database");
```

Move all note-related SQL operations from `server.js` into functions in `noteModels.js`. Each function should contain one database operation.

Create a model object that groups the note functions:

```js
const noteModels = {
  findAll(userId) {
  },

  findById(id) {
  },

  create(userId, title, content) {
  },

  update(id, userId, title, content) {
  },

  delete(id) {
  },
};
```

Export the model at the end of the file:

```js
module.exports = noteModels;
```

### `findAll(userId)`

Move the logic for `GET /notes` here.

- If `userId` is provided, use:

  ```js
  db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId)
  ```

- Otherwise, use:

  ```js
  db.prepare("SELECT * FROM notes").all()
  ```

### `findById(id)`

Move the logic for `GET /notes/:id` here:

```js
db.prepare("SELECT * FROM notes WHERE id = ?").get(id)
```

### `create(userId, title, content)`

Move the logic for `POST /notes` here:

```js
db
  .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
  .run(userId, title, content)
```

### `update(id, userId, title, content)`

Move the logic for `PATCH /notes/:id` here:

```js
db
  .prepare("UPDATE notes SET userId = COALESCE(?, userId), title = COALESCE(?, title), content = COALESCE(?, content) WHERE id = ?")
  .run(userId, title, content, id)
```

The model should only interact with SQLite. Keep HTTP validation, status codes, and `res.json()` calls in `server.js` for now.

### `delete(id)`

Move the logic for `DELETE /notes/:id` here:

```js
db.prepare("DELETE FROM notes WHERE id = ?").run(id)
```

After creating `noteModels.js`, replace the note SQL in `server.js` with calls to the model:

- `noteModels.findAll(userId)`
- `noteModels.findById(id)`
- `noteModels.create(userId, title, content)`
- `noteModels.update(id, userId, title, content)`
- `noteModels.delete(id)`

### After(noteModels.js)
```js
const db = require("./database");

// Convert JavaScript undefined values to null because SQLite cannot
// store undefined directly.
function orNull(value) {
  return value === undefined ? null : value;
}

// This model contains only note-related database operations.
// Controllers call these functions instead of writing SQL themselves.
const noteModel = {
  findAll(userId) {
    if (userId !== undefined) {
      return db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId);
    }
    return db.prepare("SELECT * FROM notes").all();
  },

  findById(id) {
    return db.prepare("SELECT * FROM notes WHERE id = ?").get(id);
  },

  create(userId, title, content) {
    return db
      .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
      .run(userId, orNull(title), orNull(content));
  },

  update(id, userId, title, content) {
    return db
      .prepare("UPDATE notes SET userId = COALESCE(?, userId), title = COALESCE(?, title), content = COALESCE(?, content) WHERE id = ?")
      .run(orNull(userId), orNull(title), orNull(content), id);
  },

  delete(id) {
    return db.prepare("DELETE FROM notes WHERE id = ?").run(id);
  },
};

module.exports = noteModel;
```


## Step 3: Add a route and controller for `GET /notes`

### Create the note route

Create a new file named `routes/noteRoutes.js`.

Import Express and create a router:

```js
const express = require("express");

const router = express.Router();
```

Import the note controller:

```js
const noteController = require("../controllers/noteController");
```

Add a route for `GET /notes` and `POST /notes`:

```js
// GET /notes
router.get("/", noteController.getAllNotes);
// POST /notes
router.post("/", noteController.createNote);
```

Export the router:

```js
module.exports = router;
```

### Create the note controller

Create a new file named `controllers/noteController.js`.

Import the note model:

```js
const noteModels = require("../models/noteModels");
```

Create a controller function for `GET /notes` and `POST /notes`:

```js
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
```

Export the controller function:

```js
module.exports = {
  getAllNotes, createNote
};
```

### Use the route in `server.js`

Remove the existing `app.get("/notes", ...)` route from `server.js`.
The section is marked in `server.js` with the `Move this GET /notes route` and
`End section to remove` comments. Delete the complete section between these comments
after the route and controller are working.

Import and mount the note router:

```js
const noteRoutes = require("./routes/noteRoutes");

app.use("/notes", noteRoutes);
```

The `GET /notes` request now moves through these components:

1. `routes/noteRoutes.js` matches `GET /notes`
2. `controllers/noteController.js` reads the `userId` query parameter
3. `models/noteModels.js` retrieves the notes from SQLite
4. The controller sends the result as JSON

### Test the note APIs

Start the server:

```bash
npm start 
```
OR,
```bash
node server.js
```

Get all notes:

```bash
curl http://localhost:3000/notes
```

Create a note:

```bash
curl -X POST http://localhost:3000/notes \
  -H "Content-Type: application/json" \
  -d '{"userId":1,"title":"Learn MVC","content":"Practice routes, controllers, and models"}'
```

Create another note to check that the API accepts title and content values:

```bash
curl -X POST http://localhost:3000/notes \
  -H "Content-Type: application/json" \
  -d '{"userId":1,"title":"Study REST APIs","content":"Test GET and POST requests"}'
```

## Step 4: Add basic middleware to the notes project

Middleware is a function that runs while a request is moving through Express. It can inspect or change the request, send a response, or pass control to the next middleware or route by calling `next()`.

In this step, create middleware that appends each request to a `requests.log` file in the project root.

Create a `middleware` folder and add a file named `requestLogger.js`:

```js
const fs = require("node:fs");
const path = require("node:path");

const logFile = path.join(__dirname, "..", "requests.log");

function requestLogger(req, res, next) {
  const entry = `${new Date().toISOString()} ${req.method} ${req.path}\n`;

  fs.appendFile(logFile, entry, (err) => {
    if (err) {
      return next(err);
    }
    next();
  });
}

module.exports = requestLogger;
```

In `server.js`, import the middleware:

```js
const requestLogger = require("./middleware/requestLogger");
```

Use it before mounting the notes routes. Middleware runs in the order it is registered, so put it before `app.use("/notes", noteRoutes)`:

```js
app.use("/notes", requestLogger);
app.use("/notes", noteRoutes);
```

The `"/notes"` prefix means this logger runs for requests to the notes API, such as `GET /notes` and `POST /notes`.

Restart the server and send a request:

```bash
curl http://localhost:3000/notes
```

Open `requests.log` in the project root. It should contain a line similar to:

```text
2026-12-17T00:00:00.000Z GET /notes
```

Try a `POST` request as well and confirm that a `POST /notes` line is added. Each request is appended on a new line. If writing the log fails, the middleware passes the error to Express with `next(err)`; otherwise, it calls `next()` so the request can continue to the route.
