# Day 4 — Backend Architecture and Authentication

**Backend 101 · 2026 · IEEE Computer Society Pulchowk Student Branch Chapter**

**Presenter: **Prabesh Bastola.  
4th Year Computer Engineering, IOE Pulchowk Campus.  



---

## Learning outcomes

By the end of Day 4, you should be able to:

- Explain how routes, controllers, and models divide responsibilities.
- Move SQL operations out of route handlers and into model functions.
- Use middleware for request logging, error handling, and authentication.
- Hash passwords and issue short-lived JWTs after login.
- Restrict note operations to the user identified by a verified token.

---

## One-slide recap: what Day 3 left us with

- An Express server with routes for users and notes.
- SQLite persistence, schema migrations, and foreign-key relationships.
- At the start of this lesson, route handlers still mix HTTP handling and database queries in `server.js`.

Today we keep the API behavior while separating responsibilities, then add middleware and authentication.

## What changes today

| Component | Responsibility |
| --- | --- |
| `routes/` | Match an HTTP method and path to a controller |
| `controllers/` | Validate request data and create HTTP responses |
| `models/` | Run database queries and return their results |
| `middleware/` | Handle cross-cutting request behavior such as logging and authentication |

The request flow becomes:

```text
HTTP request → route → middleware → controller → model → SQLite
```

The protected endpoints introduced today are:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/login` | Verify credentials and return a JWT |
| `GET` | `/users/:id/notes` | List notes for the authenticated user |
| `GET` / `POST` | `/notes` | List or create notes for the authenticated user |
| `GET` / `PATCH` / `DELETE` | `/notes/:id` | Read or change one of the authenticated user's notes |

## Setup

Use Node.js 22.13 or newer for the built-in `node:sqlite` module. From the project directory, install the dependencies and check your Node version:

```bash
# Confirm the runtime and install project dependencies.
node --version
npm install
```

Stop the server with `Ctrl + C` before editing or restarting it.

## Step-by-step: backend architecture and authentication

### Step 1 — Move the database setup into `models/database.js`

Create `models/database.js` and move the database setup from `server.js` into it:

- Import `path` and `node:sqlite`.
- Open the `app.db` database connection.
- Enable foreign-key constraints.
- Store the migration SQL and run pending migrations.

Export the database connection:

```js
module.exports = db;
```

Import it from `server.js` and from any model that needs database access:

```js
const db = require("./models/database");
```

### Step 2 — Create `models/noteModels.js`

Create `models/noteModels.js` and import the connection:

```js
const db = require("./database");
```

Move each note-related SQL operation out of `server.js` and into a model function. The model should only interact with SQLite; keep HTTP validation, status codes, and `res.json()` calls in the controller.

Group the functions in one model object:

```js
// Group note-related database operations in one model.
const noteModels = {
  findAll(userId) {},
  findById(id) {},
  create(userId, title, content) {},
  update(id, userId, title, content) {},
  delete(id) {},
};
```

Export the model:

```js
// Make the model available to controllers.
module.exports = noteModels;
```

#### `findAll(userId)`

Move the logic for `GET /notes` here.

- If `userId` is provided, use:

  ```js
  db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId)
  ```

- Otherwise, use:

  ```js
  db.prepare("SELECT * FROM notes").all()
  ```

#### `findById(id)`

Move the logic for `GET /notes/:id` here:

```js
db.prepare("SELECT * FROM notes WHERE id = ?").get(id)
```

#### `create(userId, title, content)`

Move the logic for `POST /notes` here:

```js
db
  .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
  .run(userId, title, content)
```

#### `update(id, userId, title, content)`

Move the logic for `PATCH /notes/:id` here:

```js
db
  .prepare("UPDATE notes SET userId = COALESCE(?, userId), title = COALESCE(?, title), content = COALESCE(?, content) WHERE id = ?")
  .run(userId, title, content, id)
```

The model should only interact with SQLite. Keep HTTP validation, status codes, and `res.json()` calls in `server.js` for now.

#### `delete(id)`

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

#### Example completed model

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


### Step 3 — Add a route and controller for `GET /notes`

#### Create the note route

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

#### Create the note controller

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

#### Use the route in `server.js`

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

#### Test the note APIs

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

### Step 4 — Add basic middleware to the notes project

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

### Step 5 — Add basic error handling

Add a not-found handler and an error-handling middleware to `server.js`. The not-found handler responds when no route matches. The error handler catches errors passed to Express, logs their details in the server terminal, and sends a safe response to the client.

Add these handlers after all route definitions and before `app.listen()`:

```js
// Return a clear response when no route matches.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Log server errors while keeping internal details out of responses.
app.use((err, req, res, next) => {
  console.error(err);

  if (res.headersSent) {
    return next(err);
  }

  const status = Number.isInteger(err.status) ? err.status : 500;
  const message =
    status === 500 ? "Internal server error" : err.message;

  res.status(status).json({ message });
});
```

Express recognizes error-handling middleware by its four parameters: `err`, `req`, `res`, and `next`. Keep all four parameters, even if you do not use `next` in every case. The not-found handler must come after the routes, and the error handler must be last so errors from earlier middleware and routes can reach it.

The request logger already calls `next(err)` if writing to the log file fails. That sends the error to this error handler instead of continuing to a route. In Express 5, errors thrown by route handlers are also forwarded to error-handling middleware.

Test a URL that does not have a route:

```bash
# Check that an unmatched URL returns a 404 response.
curl -i http://localhost:3000/does-not-exist
```

It should return HTTP `404` and:

```json
{"message":"Route not found"}
```

For an unexpected server error, the terminal shows the error details while the client receives a generic HTTP `500` response. Do not send internal error details or stack traces to API clients.

### Step 6 — Add JWT authentication

JWT authentication lets a user log in once and send a signed token with later requests. The server verifies the token before allowing access to protected routes.

#### Install the packages

From the project directory, install packages for password hashing, JWTs, and loading environment variables:

```bash
# Install password hashing, JWT, and environment-variable packages.
npm install bcryptjs jsonwebtoken dotenv
```

#### Configure a secret

Generate a random secret:

```bash
# Generate a random secret for signing JWTs.
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Add the generated value to a `.env` file in the project root:

```text
# Keep the generated signing secret private.
JWT_SECRET=paste_the_generated_value_here
```

The project `.gitignore` already excludes `.env`. Never commit the secret or share it in source code. Load environment variables at the very beginning of `server.js`, before importing files that use them:

```js
// Load the local environment configuration.
require("dotenv").config();
```

Check that the secret is configured during startup, rather than issuing tokens with an empty or missing secret:

```js
// Fail fast if token signing cannot be configured securely.
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in the environment");
}
```

#### Add a password hash column

Do not store users' plain-text passwords. Add a nullable `passwordHash` column to the `users` table using a new database migration. Append a migration; do not edit a migration that may already have run:

```sql
-- Add storage for one-way password hashes.
ALTER TABLE users ADD COLUMN passwordHash TEXT;
```

Update the user model with functions to find a user by email and create a user with a password hash. When returning user data from the API, select and return only fields such as `id`, `name`, and `email`; never send `passwordHash` to the client.

Migration should look like:
```js
const MIGRATIONS = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE
   );
   CREATE TABLE notes (
     id INTEGER PRIMARY KEY,
     userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     title TEXT,
     content TEXT
   );
   INSERT INTO users (name, email) VALUES ('Ari', 'ari@example.com');
   INSERT INTO notes (userId, title, content) VALUES
     (1, 'Learn Node.js', 'Understand the basics of Node.js'),
     (1, 'Learn Express', 'Build APIs using Express');`,
    // Add password-hash storage as a new, append-only migration.
    `ALTER TABLE users ADD COLUMN passwordHash TEXT;`,
];
```

#### Hash passwords when registering

First add this on top of ```server.js```.
```js
// Load the password-hashing and token-signing libraries.
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
```

Update the user registration endpoint to accept a password. Hash it before saving it:

```js
// Hash the password before saving the account.
const passwordHash = await bcrypt.hash(password, 12);
```

Save `passwordHash` in the database instead of saving the original password. Require a non-empty password and return a `400` response if required registration fields are missing. Since hashing is asynchronous, make the controller function `async`.

User registration endpoint should look like:
``` js
// Hash the submitted password before storing the new user.
app.post("/users", async (req, res) => {
  const name = req.body.name;
  const email = req.body.email;
  const password = req.body.password;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "name, email and password are required",
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const result = db
      .prepare("INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)")
      .run(name, email, passwordHash);
    res.status(201).json({ id: result.lastInsertRowid, name: name, email: email });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ message: "Email already in use" });
    }
    throw err;
  }
});
```

#### Add a login endpoint

Create `POST /auth/login`. It should:

1. Read the email and password from the request body.
2. Find the user by email.
3. Use `await bcrypt.compare(password, user.passwordHash)` to check the password.
4. If the user does not exist or the password is incorrect, return the same `401` response, such as `{ "message": "Invalid email or password" }`.
5. If credentials are valid, sign and return a short-lived token:

```js
// Verify credentials and return a short-lived token.
app.post("/auth/login", async (req, res) => {
  const email = req.body.email;
  const password = req.body.password;

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  const token = jwt.sign(
    { sub: String(user.id) },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  res.json({ token });
});
```

The `sub` claim identifies the user. Do not put a password or password hash in the token.

#### Create authentication middleware

Create `middleware/requireAuth.js`. Read the token from the `Authorization: Bearer <token>` header and verify it with the same secret used to sign it:

```js
// Verify a bearer token and attach its user ID to the request.
const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required" });
  }

  let payload;
  try {
    const token = authorization.slice("Bearer ".length);
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ message: "Invalid token" });
  }

  req.userId = userId;
  next();
}

module.exports = requireAuth;
```

#### Protect notes and scope them to the logged-in user

Add this on the top of server.js
```js
// Load the middleware that protects note routes.
const requireAuth = require("./middleware/requireAuth");
```
Use `requireAuth` on the notes routes, but leave the login route unprotected. For example, register the middleware before the notes router:

```js
// Authenticate requests before passing them to note routes.
app.use("/notes", requireAuth, noteRoutes);
```

Authentication alone is not enough: every note query must also be restricted to the authenticated user. Use `req.userId` in the controller and model rather than trusting a `userId` supplied in a query string or request body. For example, create a note for `req.userId`, and query a note by both its ID and `req.userId`. This prevents one logged-in user from reading or changing another user's notes.

Update the note model so `findAll`, `findById`, `update`, and `delete` all receive the authenticated user ID and include it in their SQL conditions. The create function should take its `userId` from `req.userId`, not from the request body.

#### Test login and a protected request

Create a user with name , email and password:
```bash
# Create an account with a password to hash during registration.
curl -X POST http://localhost:3000/users \
   -H "Content-Type: application/json" \
   -d '{"name":"Ram", "email":"ram@example.com","password":"Ram123"}'
```

Log in and copy the token from the response:

```bash
# Exchange the account credentials for a JWT.
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ram@example.com","password":"Ram123"}'
```

Send the token with a request to a protected notes endpoint:

```bash
# Send the JWT to access the protected notes endpoint.
curl http://localhost:3000/notes \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Without a token, the protected endpoint should return HTTP `401`. For this test to succeed, create a user through the updated registration endpoint first; the existing sample user has no password hash.

### Step 7 — Keep routes, controllers, and models separate

Keep each responsibility in its own component:

| File or folder | Responsibility |
| --- | --- |
| `routes/noteRoutes.js`, `routes/userRoutes.js`, `routes/authRoutes.js` | Map HTTP paths to controller functions |
| `controllers/noteController.js`, `controllers/userController.js`, `controllers/authController.js` | Validate input and send HTTP responses |
| `models/noteModels.js`, `models/userModels.js` | Run note and user database queries |
| `middleware/` | Log requests and verify bearer tokens |
| `server.js` | Configure Express, mount routes, and start the server |

Note handlers should use the authenticated `req.userId`, not a user ID from the request body or query string. Include the ID in note lookups, updates, and deletes so one user cannot access another user's notes.

## Run and verify

Start the server after configuring `JWT_SECRET` in `.env`:

```bash
# Start the API after setting the signing secret.
npm start
```

Use the registration, login, and protected-request examples above to verify the API. A successful registration returns `201` without exposing `passwordHash`; a successful login returns a token; a protected notes request without a valid token returns `401`.

### Checklist

- [ ] `models/database.js` owns the SQLite connection and migration runner.
- [ ] Routes call controller functions; controllers call models for database operations.
- [ ] Registration stores a password hash, not the original password.
- [ ] Login returns a short-lived JWT only when credentials are valid.
- [ ] Notes requests require a valid bearer token.
- [ ] Note list, read, update, and delete operations are scoped to `req.userId`.
- [ ] Error responses do not expose internal stack traces.

## Common pitfalls

- **`JWT_SECRET must be set` at startup:** create a `.env` file and set `JWT_SECRET`.
- **Registration fails while hashing:** validate that name, email, and password are present before calling `bcrypt.hash`.
- **Protected notes return `401`:** send the login token in `Authorization: Bearer <token>`.
- **One user can see another user's notes:** use the verified `req.userId` in every note query.
- **Passwords or password hashes appear in API responses:** select only public user fields such as `id`, `name`, and `email`.
- **Database code remains in a route/controller:** move SQL into the related model module.

## Known limitations

> **This is a teaching server, not production-ready.**
>
> - User registration and basic user reads are available without a token.
> - Access tokens expire after one hour, but there is no refresh or revocation mechanism.
> - Email format and password-strength validation are outside this lesson's scope.

## Key takeaways

- Routes, controllers, models, and middleware each have a distinct responsibility.
- Passwords should be hashed before they are stored; tokens should contain identity claims, not credentials.
- Authentication verifies who made a request; owner-scoped queries decide which notes they can access.
- Load and validate the JWT secret at startup, and never expose it or password hashes.

## Further reading & resources

- [Express middleware guide](https://expressjs.com/en/guide/using-middleware.html) — middleware order and `next()`.
- [Express error-handling guide](https://expressjs.com/en/guide/error-handling.html) — not-found and error middleware.
- [JSON Web Token introduction](https://jwt.io/introduction) — token structure and claims.
- [jsonwebtoken package](https://www.npmjs.com/package/jsonwebtoken) — signing and verifying tokens in Node.js.
- [bcryptjs package](https://www.npmjs.com/package/bcryptjs) — asynchronous password hashing and comparison.
- [dotenv package](https://www.npmjs.com/package/dotenv) — loading local environment variables.
