import express from "express";
import { protect } from "../middleware/auth";
import { createMeeting, getMeeting, getMeetingStats, getSessionDetails, getUserSessions } from "../controllers/meetingController";

const meetingRouter = express.Router();

meetingRouter.post("/", protect, createMeeting);
meetingRouter.get("/stats", protect, getMeetingStats);
meetingRouter.get("/sessions", protect, getUserSessions);
meetingRouter.get("/:meetingId", protect, getMeeting);
meetingRouter.get("/sessions/:id", protect, getSessionDetails);

export default meetingRouter;