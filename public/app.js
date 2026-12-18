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
