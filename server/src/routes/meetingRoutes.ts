import express from "express";
import { protect } from "../middleware/auth";
import { createMeeting, getMeeting, getMeetingMessages, getMeetingStats, getSessionDetails, getUserSessions } from "../controllers/meetingController";

const meetingRouter = express.Router();

meetingRouter.post("/", protect, createMeeting);
meetingRouter.get("/stats", protect, getMeetingStats);
meetingRouter.get("/sessions", protect, getUserSessions);
meetingRouter.get("/:meetingId", protect, getMeeting);
meetingRouter.get("/sessions/:id", protect, getSessionDetails);
meetingRouter.get("/:meetingId/messages", protect, getMeetingMessages);

export default meetingRouter;