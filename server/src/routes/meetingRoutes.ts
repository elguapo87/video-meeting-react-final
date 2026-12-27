import express from "express";
import { protect } from "../middleware/auth";
import { createMeeting, deleteSession, getMeeting, getMeetingMessages, getMeetingStats, getSessionDetails, getUsers, getUserSessions, sendMeetingInvitation } from "../controllers/meetingController";

const meetingRouter = express.Router();

meetingRouter.post("/", protect, createMeeting);
meetingRouter.get("/stats", protect, getMeetingStats);
meetingRouter.get("/sessions", protect, getUserSessions);
meetingRouter.get("/:meetingId", protect, getMeeting);
meetingRouter.get("/sessions/:id", protect, getSessionDetails);
meetingRouter.get("/:meetingId/messages", protect, getMeetingMessages);
meetingRouter.delete("/sessions/:id", protect, deleteSession);
meetingRouter.get("/:meetingId/users", protect, getUsers);
meetingRouter.post("/:meetingId/invitations", protect, sendMeetingInvitation);

export default meetingRouter;