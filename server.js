const express = require("express");
const app = express();

app.get("/",(req, res)=>{
    res.send("Hello world")
})

app.get("/about",(req,res)=>{
    res.send("About me: I am Nirdesh Timilsina")
})

console.log("Backend starting...");

app.listen(3000, () => console.log("Listening on http://localhost:3000"));

