import express from "express";
import { protect } from "../middleware/auth";
import { acceptMeetingInvitation, createMeeting, declineMeetingInvitation, deleteSession, getMeeting, getMeetingMessages, getMeetingStats, getPendingInvitations, getSessionDetails, getUsers, getUserSessions, sendMeetingInvitation } from "../controllers/meetingController";

const meetingRouter = express.Router();

meetingRouter.post("/", protect, createMeeting);
meetingRouter.get("/stats", protect, getMeetingStats);
meetingRouter.get("/sessions", protect, getUserSessions);
meetingRouter.get("/:meetingId", protect, getMeeting);
meetingRouter.get("/sessions/:id", protect, getSessionDetails);
meetingRouter.get("/invitations/pending", protect, getPendingInvitations);
meetingRouter.patch("/invitations/:invitationId/accept", protect, acceptMeetingInvitation);
meetingRouter.patch("/invitations/:invitationId/decline", protect, declineMeetingInvitation);
meetingRouter.get("/:meetingId/messages", protect, getMeetingMessages);
meetingRouter.delete("/sessions/:id", protect, deleteSession);
meetingRouter.get("/:meetingId/users", protect, getUsers);
meetingRouter.post("/:meetingId/invitations", protect, sendMeetingInvitation);

export default meetingRouter;