import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import http from "http";
import cookieParser from "cookie-parser";
import { initDB } from "./config/db";
import { handleClerkWebhook } from "./controllers/webhookController";
import { clerkMiddleware } from "@clerk/express";
import meetingRouter from "./routes/meetingRoutes";
import { Server } from "socket.io";
import { setupSocketIO } from "./socketio";

dotenv.config();

const app = express();

const server = http.createServer(app);

const origins = process.env.ORIGINS;

const allowedOrigins = origins?.split(",").map((origin) => origin.trim()) ?? [];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(cookieParser());

app.use("/api/clerk", express.raw({ type: "application/json" }), handleClerkWebhook)

app.use(express.json());

app.use(clerkMiddleware());

app.get("/", (req, res) => res.send("API is live"));

app.use("/api/meetings", meetingRouter);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true
    }
});

setupSocketIO(io);

const port = Number(process.env.PORT) || 3000;

async function startServer() {
    try {
        await initDB();

        server.listen(port, () => {
            console.log(`Server is running on http://localhost:${port}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();