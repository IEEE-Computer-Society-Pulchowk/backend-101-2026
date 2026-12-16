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

