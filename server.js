const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const SECRET = process.env.JWT_SECRET || "SUPER_SECRET_KEY";
const users = []; // Pour production, remplacer par MongoDB

// AUTH
app.post("/register", async (req, res) => {
  const { username, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);
  users.push({ username, password: hashed });
  res.json({ success: true });
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);
  if (!user) return res.status(401).json({ error: "User not found" });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: "Invalid password" });

  const token = jwt.sign({ username }, SECRET, { expiresIn: "8h" });
  res.json({ token });
});

// SOCKET.IO SIGNALING
io.on("connection", socket => {
  socket.on("join-room", room => {
    socket.join(room);
    socket.to(room).emit("user-joined", socket.id);
  });

  socket.on("offer", ({ room, offer }) => {
    socket.to(room).emit("offer", { offer, from: socket.id });
  });

  socket.on("answer", ({ room, answer }) => {
    socket.to(room).emit("answer", { answer, from: socket.id });
  });

  socket.on("ice-candidate", ({ room, candidate }) => {
    socket.to(room).emit("ice-candidate", { candidate, from: socket.id });
  });

  socket.on("disconnecting", () => {
    const rooms = Object.keys(socket.rooms).filter(r => r !== socket.id);
    rooms.forEach(room => socket.to(room).emit("user-left", socket.id));
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));