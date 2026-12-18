
// ======================================
// 1. GET HTML ELEMENTS
// ======================================

const registerForm = document.querySelector("#register-form");
const loginForm = document.querySelector("#login-form");
const noteForm = document.querySelector("#note-form");
const notesList = document.querySelector("#notes-list");
const logoutButton = document.querySelector("#logout-button");

// Add the remaining input selectors here.


// ======================================
// 2. REUSABLE API FUNCTION
// ======================================

async function apiRequest(url, options = {}) {
  // TODO 1:
  // Get the token from localStorage.

  // TODO 2:
  // Add the Authorization header if a token exists, preserving any existing headers.

  // TODO 3:
  // Send the request using fetch().

  // TODO 4:
  // Convert the response into JSON.

  // TODO 5:
  // Check response.ok and throw an error if needed.

  // TODO 6:
  // Return the response data.
}


// ======================================
// 3. REGISTER
// ======================================

if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // TODO:
    // 1. Get name, email and password.
    // 2. Send POST /users.
    // 3. Display success or error.
  });
}


// ======================================
// 4. LOGIN
// ======================================

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // TODO:
    // 1. Get email and password.
    // 2. Send POST /auth/login.
    // 3. Save the returned JWT in localStorage.
    // 4. Call loadNotes().
  });
}


// ======================================
// 5. LOAD NOTES
// ======================================

async function loadNotes() {
  // TODO:
  // 1. Request GET /notes.
  // 2. Read the returned notes.
  // 3. Call renderNotes().
}


// ======================================
// 6. RENDER NOTES
// ======================================

function renderNotes(notes) {
  // TODO:
  // 1. Clear the notes container.
  // 2. Loop through notes.
  // 3. Create HTML elements.
  // 4. Display title and content.
  // 5. Add Edit and Delete buttons.
}


// ======================================
// 7. CREATE NOTE
// ======================================

// TODO:
// Connect the note form to POST /notes.


// ======================================
// 8. UPDATE NOTE
// ======================================

async function updateNote(noteId) {
  // TODO:
  // Send PATCH /notes/:id.
}


// ======================================
// 9. DELETE NOTE
// ======================================

async function deleteNote(noteId) {
  // TODO:
  // Send DELETE /notes/:id.
}


// ======================================
// 10. LOGOUT
// ======================================

function logout() {
  // TODO:
  // Remove the token.
  // Clear the notes from the page.
}


// ======================================
// 11. RESTORE SESSION
// ======================================

// TODO:
// If a token exists, call loadNotes().
