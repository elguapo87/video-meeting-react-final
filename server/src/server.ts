import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import http from "http";
import cookieParser from "cookie-parser";
import { initDB } from "./config/db";
import { handleClerkWebhook } from "./controllers/webhookController";
import { clerkMiddleware } from "@clerk/express";
import { verifyToken } from "@clerk/backend";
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

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (typeof token !== "string" || !token) {
            return next(new Error("Authentication required"));
        }

        const secretKey = process.env.CLERK_SECRET_KEY;
        if (!secretKey) {
            throw new Error("CLERK_SECRET_KEY is not configured");
        }

        const payload = await verifyToken(token, {
            secretKey,
            authorizedParties: allowedOrigins
        });
        if (!payload.sub) {
            return next(new Error("Invalid authentication token"));
        }

        // Identity comes from Clerk's verified token.
        socket.data.userId = payload.sub;

        next();
    } catch (error) {
        console.error("Socket authentication failed:", error);
        next(new Error("Invalid or expired authentication token"));
    }
});

setupSocketIO(io);

app.set("io", io);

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