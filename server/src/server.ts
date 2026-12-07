import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

dotenv.config();

const app = express();

const origins = process.env.ORIGINS;

const allowedOrigins = origins?.split(",").map((origin) => origin.trim()) ?? [];

app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(cookieParser());

app.use(express.json());

app.get("/", (req, res) => res.send("API is live"));

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});