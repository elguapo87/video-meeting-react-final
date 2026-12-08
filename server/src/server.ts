import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { initDB } from "./config/db";

dotenv.config();

const app = express();

const origins = process.env.ORIGINS;

const allowedOrigins = origins?.split(",").map((origin) => origin.trim()) ?? [];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json());

app.get("/", (req, res) => res.send("API is live"));

const port = Number(process.env.PORT) || 3000;



async function startServer() {
    try {
        await initDB();

        app.listen(port, () => {
            console.log(`Server is running on http://localhost:${port}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
}

startServer();