# Day 5 — Connecting the Frontend to the API

**Backend 101 · 2026 · IEEE Computer Society Pulchowk Student Branch Chapter**

## Learning outcomes

By the end of Day 5, you should be able to:

- Connect a browser form to an Express API with `fetch`.
- Register and sign in using the existing API.
- Send a JWT as a bearer token when requesting protected routes.
- Display, create, edit, and delete notes.
- Render user-provided text safely with `textContent`.
- Explain what should change before using browser token storage in a production app.

## What we are building

The existing page in `public/index.html` contains the forms and note-list container. The frontend runs on `http://localhost:8000` and the API runs on `http://localhost:3000`, so the API enables CORS to let the browser call it. The API already provides:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/users` | Register with a name, email, and password |
| `POST` | `/auth/login` | Sign in and receive a JWT |
| `GET` | `/notes` | List the signed-in user's notes |
| `POST` | `/notes` | Create a note for the signed-in user |
| `PATCH` | `/notes/:id` | Update one of the signed-in user's notes |
| `DELETE` | `/notes/:id` | Delete one of the signed-in user's notes |

The browser sends the JWT in the `Authorization: Bearer <token>` header for protected note requests. The server determines the note owner from that verified token; the browser must not send a `userId`.

## Running both servers

Use two terminals from the project root.

**Terminal 1 — backend API on port 3000:**

```bash
npm run dev
```

**Terminal 2 — frontend on port 8000:**

```bash
npm run frontend
```

Open `http://localhost:8000` in the browser. The backend must be running on port 3000; the frontend alone cannot register, sign in, or load notes.

### Why CORS is needed

Browsers enforce the same-origin policy: a page served from `http://localhost:8000` cannot read responses from `http://localhost:3000` unless the API sends CORS headers. The `cors` middleware in `server.js` adds those headers and answers the browser's preflight `OPTIONS` request. Without it, the browser blocks the request even though the API is running.

## Copy-ready frontend

Once the class has discussed the flow, replace the contents of `public/app.js` with the complete version below. It uses the IDs and routes already present in this project.

```js
const authForm = document.querySelector("#auth-form");
const authView = document.querySelector("#auth-view");
const notesView = document.querySelector("#notes-view");
const authMessage = document.querySelector("#auth-message");
const nameField = document.querySelector("#name-field");
const nameInput = document.querySelector("#name");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const authSubmit = document.querySelector("#auth-submit");
const authTabs = document.querySelectorAll(".tab");
const logoutButton = document.querySelector("#logout");
const noteForm = document.querySelector("#note-form");
const noteIdInput = document.querySelector("#note-id");
const titleInput = document.querySelector("#title");
const contentInput = document.querySelector("#content");
const saveNoteButton = document.querySelector("#save-note");
const cancelEditButton = document.querySelector("#cancel-edit");
const statusMessage = document.querySelector("#status");
const notesList = document.querySelector("#notes-list");

const API_BASE = "http://localhost:3000";

let authMode = "login";

function setStatus(message) {
  statusMessage.textContent = message;
}

function setAuthMode(mode) {
  authMode = mode;
  const isRegistering = mode === "register";

  nameField.classList.toggle("hidden", !isRegistering);
  nameInput.required = isRegistering;
  passwordInput.autocomplete = isRegistering ? "new-password" : "current-password";
  authSubmit.textContent = isRegistering ? "Create account" : "Sign in";
  authMessage.textContent = isRegistering
    ? "Create an account to start saving notes."
    : "Sign in to manage your notes.";

  authTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.mode === mode);
  });
}

async function apiRequest(url, options = {}) {
  const token = localStorage.getItem("token");
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${url}`, { ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(
      data?.message || `Request failed with status ${response.status}`
    );
    error.status = response.status;
    throw error;
  }

  if (!contentType.includes("application/json")) {
    throw new Error("The server returned an unexpected response.");
  }

  return data;
}

async function register(name, email, password) {
  await apiRequest("/users", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });

  setAuthMode("login");
  emailInput.value = email;
  passwordInput.value = "";
  authMessage.textContent = "Account created. Sign in with your new account.";
}

async function login(email, password) {
  const data = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  localStorage.setItem("token", data.token);
  authView.classList.add("hidden");
  notesView.classList.remove("hidden");
  await loadNotes();
}

authTabs.forEach((tab) => {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.mode));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  try {
    if (authMode === "register") {
      await register(name, email, password);
    } else {
      await login(email, password);
    }
  } catch (error) {
    authMessage.textContent = error.message;
  }
});

async function loadNotes() {
  try {
    const notes = await apiRequest("/notes");
    renderNotes(notes);
    setStatus(notes.length === 0 ? "You don't have any notes yet." : "");
    return true;
  } catch (error) {
    if (error.status === 401) {
      logout();
      authMessage.textContent = "Your session expired. Please sign in again.";
    } else {
      setStatus(error.message);
    }
    return false;
  }
}

function renderNotes(notes) {
  notesList.replaceChildren();

  notes.forEach((note) => {
    const card = document.createElement("article");
    card.className = "card note";

    const title = document.createElement("h2");
    title.textContent = note.title || "(Untitled)";

    const content = document.createElement("p");
    content.textContent = note.content || "";

    const actions = document.createElement("div");
    actions.className = "note-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => beginEditing(note));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteNote(note.id));

    actions.append(editButton, deleteButton);
    card.append(title, content, actions);
    notesList.append(card);
  });
}

function beginEditing(note) {
  noteIdInput.value = String(note.id);
  titleInput.value = note.title || "";
  contentInput.value = note.content || "";
  saveNoteButton.textContent = "Update note";
  cancelEditButton.classList.remove("hidden");
  setStatus("Editing note. Save your changes when you're ready.");
  titleInput.focus();
}

function resetNoteForm() {
  noteForm.reset();
  noteIdInput.value = "";
  saveNoteButton.textContent = "Add note";
  cancelEditButton.classList.add("hidden");
}

noteForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const noteId = noteIdInput.value;
  const url = noteId ? `/notes/${encodeURIComponent(noteId)}` : "/notes";
  const method = noteId ? "PATCH" : "POST";
  const body = {
    title: titleInput.value.trim(),
    content: contentInput.value.trim(),
  };

  try {
    await apiRequest(url, {
      method,
      body: JSON.stringify(body),
    });

    resetNoteForm();
    if (await loadNotes()) {
      setStatus(noteId ? "Note updated." : "Note added.");
    }
  } catch (error) {
    setStatus(error.message);
  }
});

cancelEditButton.addEventListener("click", () => {
  resetNoteForm();
  setStatus("");
});

async function deleteNote(noteId) {
  if (!window.confirm("Delete this note?")) {
    return;
  }

  try {
    await apiRequest(`/notes/${encodeURIComponent(noteId)}`, {
      method: "DELETE",
    });

    if (noteIdInput.value === String(noteId)) {
      resetNoteForm();
    }
    if (await loadNotes()) {
      setStatus("Note deleted.");
    }
  } catch (error) {
    setStatus(error.message);
  }
}

function logout() {
  localStorage.removeItem("token");
  passwordInput.value = "";
  notesList.replaceChildren();
  resetNoteForm();
  notesView.classList.add("hidden");
  authView.classList.remove("hidden");
  setAuthMode("login");
  setStatus("");
}

logoutButton.addEventListener("click", logout);

async function restoreSession() {
  if (!localStorage.getItem("token")) {
    return;
  }

  authView.classList.add("hidden");
  notesView.classList.remove("hidden");
  await loadNotes();
}

setAuthMode("login");
restoreSession();
```

## Walkthrough and checkpoints

1. **Authentication controls:** switch between the sign-in and registration tabs. Notice that registration makes the name field required.
2. **Reusable API helper:** inspect how `API_BASE` targets the API on port 3000, how `Headers` preserves headers supplied by the caller, and how the bearer token is attached.
3. **Register and sign in:** register a new account, then sign in. The login response contains a token, which is saved for subsequent requests.
4. **Load notes:** ask what the server uses to decide which notes belong to this user. The answer is the verified JWT, not a `userId` supplied by the browser.
5. **Render safely:** note titles and content use `textContent`, so entered text is displayed as text rather than interpreted as HTML.
6. **Create, edit, delete:** the hidden note ID determines whether the form sends `POST` or `PATCH`; deletion sends `DELETE`.
7. **Restore and sign out:** refresh while signed in, then sign out and refresh again.

## Important teaching note

This workshop stores a short-lived JWT in `localStorage` to make the browser/API flow easy to see. That is a teaching simplification, not a production security recommendation: JavaScript can read local storage, so an XSS bug can expose the token. Production applications commonly use appropriately configured `HttpOnly`, `Secure`, and `SameSite` cookies and add the corresponding CSRF protections.

Start both servers using the steps in [commands.md](./commands.md), then open `http://localhost:8000`.
