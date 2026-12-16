const db = require("./database");

// Convert JavaScript undefined values to null because SQLite cannot
// store undefined directly.
function orNull(value) {
  return value === undefined ? null : value;
}

// This model contains only note-related database operations.
// Controllers call these functions instead of writing SQL themselves.
// Every operation scopes notes to their authenticated owner.
const noteModel = {
  findAll(userId) {
    return db.prepare("SELECT * FROM notes WHERE userId = ?").all(userId);
  },

  findById(id, userId) {
    return db
      .prepare("SELECT * FROM notes WHERE id = ? AND userId = ?")
      .get(id, userId);
  },

  create(userId, title, content) {
    return db
      .prepare("INSERT INTO notes (userId, title, content) VALUES (?, ?, ?)")
      .run(userId, orNull(title), orNull(content));
  },

  update(id, userId, title, content) {
    return db
      .prepare("UPDATE notes SET title = COALESCE(?, title), content = COALESCE(?, content) WHERE id = ? AND userId = ?")
      .run(orNull(title), orNull(content), id, userId);
  },

  delete(id, userId) {
    return db
      .prepare("DELETE FROM notes WHERE id = ? AND userId = ?")
      .run(id, userId);
  },
};

module.exports = noteModel;

