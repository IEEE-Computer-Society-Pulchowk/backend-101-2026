const express = require("express");

// Routes define which URL and HTTP method requests should match.
// They send matching requests to a controller function.
const userRoutes = require("./routes/userRoutes");
const noteRoutes = require("./routes/noteRoutes");

const app = express();

// Convert JSON request bodies into req.body before routes run.
app.use(express.json());

// Mount the route groups:
//   /users/1 -> userRoutes
//   /notes/1 -> noteRoutes
app.use("/users", userRoutes);
app.use("/notes", noteRoutes);

const PORT = 3000;

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
