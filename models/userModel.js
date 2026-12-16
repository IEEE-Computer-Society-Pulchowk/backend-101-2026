const db = require("./database");

// Convert JavaScript undefined values to null because SQLite cannot
// store undefined directly.
function orNull(value) {
  return value === undefined ? null : value;
}

// This model contains only user-related database operations.
// Controllers call these functions instead of writing SQL themselves.
const userModel = {
  findAll() {
    return db.prepare("SELECT * FROM users").all();
  },

  findById(id) {
    return db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  },

  exists(id) {
    return db.prepare("SELECT id FROM users WHERE id = ?").get(id) !== undefined;
  },

  create(name, email) {
    return db
      .prepare("INSERT INTO users (name, email) VALUES (?, ?)")
      .run(name, email);
  },

  update(id, name, email) {
    return db
      .prepare("UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email) WHERE id = ?")
      .run(orNull(name), orNull(email), id);
  },

  delete(id) {
    return db.prepare("DELETE FROM users WHERE id = ?").run(id);
  },

  findNotesByUserId(userId) {
    return db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId);
  },
};

module.exports = userModel;
