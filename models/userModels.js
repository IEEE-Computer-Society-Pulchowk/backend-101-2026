const db = require("./database");

// Return only public user fields except for the login lookup.
const userModels = {
  findAll() {
    return db.prepare("SELECT id, name, email FROM users").all();
  },

  findById(id) {
    return db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(id);
  },

  findByEmail(email) {
    return db
      .prepare("SELECT id, name, email, passwordHash FROM users WHERE email = ?")
      .get(email);
  },

  exists(id) {
    return db.prepare("SELECT id FROM users WHERE id = ?").get(id) !== undefined;
  },

  findNotes(id) {
    return db.prepare("SELECT * FROM notes WHERE userId = ?").all(id);
  },

  create(name, email, passwordHash) {
    return db
      .prepare("INSERT INTO users (name, email, passwordHash) VALUES (?, ?, ?)")
      .run(name, email, passwordHash);
  },

  update(id, name, email) {
    return db
      .prepare("UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email) WHERE id = ?")
      .run(name ?? null, email ?? null, id);
  },

  delete(id) {
    return db.prepare("DELETE FROM users WHERE id = ?").run(id);
  },
};

module.exports = userModels;
