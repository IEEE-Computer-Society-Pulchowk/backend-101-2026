// This is a simple backend server using Express.js
//
// First step is to install express using npm:
// npm install express
//
// To acttually get access to express, we need to import it into our file using require() function.
// the require() function is used to import modules in Node.js. It takes the name of the module as an argument and returns the module's exports. In this case, we are importing the express module and assigning it to a variable called express.
// In this case the express is a constant variable that holds the express module. We can use this variable to create an instance of the express application and define routes for our server.
const express = require("express");
// Next, we create an instance of the express application by calling the express() function. This instance is stored in a variable called app. We can use this variable to define routes and middleware for our server.
const app = express();

// Next, we define a route for the root URL ("/") of our server. When a GET request is made to this URL, the callback function is executed, which sends a response back to the client with the text "Hello world".
// this url is http://localhost:3000/ and when we visit this url in our browser, we will see the text "Hello world" displayed on the page.
app.get("/",(req, res)=>{
    res.send("Hello world")
})

// Next, we define another route for the URL "/about". When a GET request is made to this URL, the callback function is executed, which sends a response back to the client with the text "About me: I am Nirdesh Timilsina".
app.get("/about",(req,res)=>{
    res.send("About me: I am Nirdesh Timilsina")
})

// We are adding a console.log statement to indicate that the backend server is starting. This will help us know when the server is up and running.
// Many of us were confused and thought that the script froze during the workshop as there was no indication that the backend server was starting. So we added this console.log statement to indicate that the backend server is starting.
console.log("Backend starting...");

// Finally, we start the server by calling the listen() method on the app instance. This method takes two arguments: the port number (3000 in this case) and a callback function that is executed when the server is successfully started. In this case, we are logging a message to the console indicating that the server is listening on http://localhost:3000.
// In workshop we just used app.listen(3000) without the callback function, but we added this callback function to indicate that the server is successfully started and listening on http://localhost:3000.
// In this case the callback function is called after the server is successfully started and listening on the specified port. This is a good practice to ensure that the server is running before we start making requests to it.
app.listen(3000, () => console.log("Listening on http://localhost:3000"));

