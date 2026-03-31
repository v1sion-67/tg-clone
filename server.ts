import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import multer from "multer";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://host.docker.internal:11434";
const JWT_SECRET = process.env.JWT_SECRET || "ultima_secret_key_777";
const USERS_FILE = path.join(process.cwd(), "users.json");

// Helper to load/save users
const loadUsers = () => {
  if (!fs.existsSync(USERS_FILE)) return [];
  return JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
};
const saveUsers = (users: any[]) => {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  app.use(express.json());

  // --- Auth API ---
  app.post("/api/auth/register", async (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();
    if (users.find((u: any) => u.username === username)) {
      return res.status(400).json({ error: "User already exists" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = { id: Date.now().toString(), username, password: hashedPassword };
    users.push(newUser);
    saveUsers(users);
    const token = jwt.sign({ id: newUser.id, username }, JWT_SECRET);
    res.json({ token, user: { id: newUser.id, username } });
  });

  app.post("/api/auth/login", async (req, res) => {
    const { username, password } = req.body;
    const users = loadUsers();
    const user = users.find((u: any) => u.username === username);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = jwt.sign({ id: user.id, username }, JWT_SECRET);
    res.json({ token, user: { id: user.id, username } });
  });

  // --- API Routes ---

  // Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", engine: "ULTIMA-TG v7.0" });
  });

  // Ollama Proxy
  app.post("/api/ai/chat", async (req, res) => {
    const { model, prompt, stream = false } = req.body;
    try {
      const response = await axios.post(`${OLLAMA_HOST}/api/generate`, {
        model: model === "deepseek" ? "deepseek-r1:14b" : "gemma3:12b",
        prompt,
        stream
      });
      res.json(response.data);
    } catch (error) {
      res.status(500).json({ error: "AI Engine Offline", details: error.message });
    }
  });

  // Chunked Upload Simulation (Tus Protocol style)
  const upload = multer({ dest: "uploads/temp/" });
  app.post("/api/upload/chunk", upload.single("file"), (req: any, res) => {
    const { chunkIndex, totalChunks, fileName } = req.body;
    const chunkPath = req.file?.path;
    const finalPath = path.join("uploads", fileName);

    if (!fs.existsSync("uploads")) fs.mkdirSync("uploads");

    // Append chunk to final file
    const data = fs.readFileSync(chunkPath!);
    fs.appendFileSync(finalPath, data);
    fs.unlinkSync(chunkPath!);

    if (parseInt(chunkIndex) === parseInt(totalChunks) - 1) {
      res.json({ status: "complete", url: `/uploads/${fileName}` });
    } else {
      res.json({ status: "uploading", progress: Math.round((chunkIndex / totalChunks) * 100) });
    }
  });

  // --- WebSockets ---
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("message:send", (data) => {
      // Broadcast to all clients (Telegram-like sync)
      io.emit("message:receive", {
        ...data,
        id: Date.now().toString(),
        timestamp: new Date().toISOString()
      });

      // AI Bot Logic
      if (data.text.startsWith("@Gemma_Bot") || data.text.startsWith("@DeepSeek_Expert")) {
        const botType = data.text.startsWith("@DeepSeek_Expert") ? "deepseek" : "gemma";
        const prompt = data.text.replace(/^@[^\s]+/, "").trim();

        // Simulate AI response stream
        setTimeout(async () => {
          io.emit("status:typing", { bot: botType, status: true });
          
          try {
            // In a real scenario, we'd stream from Ollama
            // For now, we simulate a response with <thought> for DeepSeek
            let responseText = `Response from ${botType === "deepseek" ? "DeepSeek-R1" : "Gemma-3"}: I am processing your request...`;
            let thought = "";

            if (botType === "deepseek") {
              thought = "Analyzing the user's intent... Searching internal knowledge base... Formulating a high-performance architecture response.";
              responseText = "ULTIMA-TG architecture is optimized for RTX 4070. Use NVENC for 10x faster encoding.";
            }

            io.emit("message:receive", {
              id: Date.now().toString(),
              text: responseText,
              thought: thought,
              sender: botType === "deepseek" ? "@DeepSeek_Expert" : "@Gemma_Bot",
              timestamp: new Date().toISOString(),
              isBot: true
            });
          } catch (e) {
            console.error("AI Error:", e);
          } finally {
            io.emit("status:typing", { bot: botType, status: false });
          }
        }, 1000);
      }
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`ULTIMA-TG Server running on http://localhost:${PORT}`);
  });
}

startServer();
