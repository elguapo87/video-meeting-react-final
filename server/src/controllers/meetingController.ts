import { Request, Response } from "express";
import { sql } from "../config/db";
import type { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "../types/socket";

type MeetingServer = Server<
    ClientToServerEvents,
    ServerToClientEvents
>;

const MONTHLY_MEETING_LIMIT = 10;

const generatedMeetingId = () => {
    const chars = "abcdefghijklmnopqrstuvwxyz";

    const segment = (len: number) => {
        return Array.from({ length: len }, () =>
            chars[Math.floor(Math.random() * chars.length)]
        ).join("");
    };

    const separator = chars[Math.floor(Math.random() * chars.length)];

    return `${segment(6)}-${separator}-${segment(6)}`;
}

// Create meeting 
export const createMeeting = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        const { title } = req.body;

        // Fetch user details
        const [user] = await sql`
            SELECT name FROM users
            WHERE id = ${userId}
        `;

        if (!user) {
            res.status(404).json({
                error: "User not found",
            });
            return;
        }

        // Check monthly meeting limit
        const monthlyCountResult = await sql`
            SELECT COUNT(*) AS count from meetings
            WHERE host_id = ${userId}
            AND created_at >= DATE_TRUNC('month', NOW())
            AND created_at < DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
        `;

        const monthlyCount = Number(monthlyCountResult[0]?.count ?? 0)

        if (monthlyCount >= MONTHLY_MEETING_LIMIT) {
            res.status(403).json({
                error: `Monthly meeting limit reached. You can create a maximum of ${MONTHLY_MEETING_LIMIT} meetings per month.`,
                limitReached: true,
                monthlyCount,
                limit: MONTHLY_MEETING_LIMIT
            });
            return;
        }

        // Generate a unique meeting ID
        let meetingId = generatedMeetingId();

        let existing = await sql`
            SELECT id FROM meetings
            WHERE meeting_id = ${meetingId}
        `;

        while (existing.length > 0) {
            meetingId = generatedMeetingId();

            existing = await sql`
                SELECT id FROM meetings
                WHERE meeting_id = ${meetingId}
            `;
        }

        // Create meeting
        const meetingTitle = typeof title === "string" && title.trim().length > 0 ? title.trim() : "Instant Meeting";

        const [meeting] = await sql`
            INSERT INTO meetings (meeting_id, title, host_id, status)
            VALUES (${meetingId}, ${meetingTitle}, ${userId}, 'active')
            RETURNING id, meeting_id, title, host_id, status, created_at
        `;

        // Add host as the first participant
        await sql`
            INSERT INTO meeting_participants (meeting_id, user_id, name)
            VALUES (${meeting.id}, ${userId}, ${user.name || "Host"})
        `;

        res.status(201).json({
            meeting: {
                id: meeting.id,
                meetingId: meeting.meeting_id,
                title: meeting.title,
                host: meeting.host_id,
                status: meeting.status,
                createdAt: meeting.created_at,
            },
            monthlyUsage: {
                count: monthlyCount + 1,
                limit: MONTHLY_MEETING_LIMIT,
                remaining: MONTHLY_MEETING_LIMIT - monthlyCount - 1
            }

        })

    } catch (error) {
        console.error("Error creating meeting:", error)
        res.status(500).json({ message: "Failed to create meeting" });
    }
};

// Get meeting by id
export const getMeeting = async (req: Request, res: Response): Promise<void> => {
    try {
        const { meetingId } = req.params;

        const meetings = await sql`
            SELECT m.*, u.id AS host_user_id, u.name AS host_name, u.email AS host_email
            FROM meetings m JOIN users u ON m.host_id = u.id
            WHERE m.meeting_id = ${meetingId}
        `;

        if (meetings.length === 0) {
            res.status(404).json({ error: "Meeting not found" });
            return;
        }

        const meeting = meetings[0];

        if (meeting.status === "ended") {
            res.status(400).json({ error: "This meeting is ended" });
            return;
        }

        res.status(200).json({
            meeting: {
                id: meeting.id,
                meetingId: meeting.meeting_id,
                title: meeting.title,
                status: meeting.status,
                createdAt: meeting.created_at,
                host: {
                    id: meeting.host_user_id,
                    name: meeting.host_name,
                    email: meeting.host_email
                }
            }
        });

    } catch (error) {
        console.error("Error fetch meeting:", error);
        res.status(500).json({ message: "Failed to fetch meeting" });
    }
};

// Get all user's meetings sessions
export const getUserSessions = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        // Fetch meetings where user is host or listed in participants
        const meetings = await sql`
            SELECT DISTINCT m.id, m.meeting_id, m.title, m.host_id, m.status, m.created_at, m.ended_at,
            u.id AS host_user_id, u.name AS host_name, u.email AS host_email
            FROM meetings m 
            JOIN users u ON m.host_id = u.id
            LEFT JOIN meeting_participants mp ON m.id = mp.meeting_id
            WHERE m.host_id = ${userId} OR mp.user_id = ${userId}
            ORDER BY created_at DESC
        `;

        const formattedMeetings = await Promise.all(
            meetings.map(async (m) => {
                const participants = await sql`
                    SELECT DISTINCT ON (mp.user_id)
                        mp.*,
                        u.email
                    FROM meeting_participants mp
                    LEFT JOIN users u ON mp.user_id = u.id
                    WHERE mp.meeting_id = ${m.id}
                    ORDER BY mp.user_id, mp.joined_at DESC
                `;

                const messages = await sql`
                    SELECT id, sender_id, sender_name, text, timestamp FROM meeting_messages
                    WHERE meeting_id = ${m.id}
                    ORDER BY timestamp ASC
                `;

                return {
                    id: m.id,
                    meetingId: m.meeting_id,
                    title: m.title,
                    status: m.status,
                    createdAt: m.created_at,
                    endedAt: m.ended_at,
                    host: {
                        id: m.host_user_id,
                        name: m.host_name,
                        email: m.host_email
                    },
                    participants: participants.map((p) => ({
                        user: p.user_id ? { id: p.user_id, email: p.email } : null,
                        name: p.name,
                        joinedAt: p.joined_at,
                        leftAt: p.left_at
                    })),
                    messages: messages.map((msg) => ({
                        id: msg.id,
                        sender: msg.sender_id,
                        senderName: msg.sender_name,
                        text: msg.text,
                        timestamp: msg.timestamp
                    }))
                }
            })
        );

        res.status(200).json({ meetings: formattedMeetings });

    } catch (error) {
        console.error("Error get meetings sessions:", error);
        res.status(500).json({ message: "Failed to get meetings sessions" });
    }
};

// Get meeting session details by id
export const getSessionDetails = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;

        const userId = req.user?.id;

        const meetings = await sql`
            SELECT m.*, u.id AS host_user_id, u.name AS host_name, u.email AS host_email
            FROM meetings m
            JOIN users u ON m.host_id = u.id
            WHERE m.meeting_id = ${id}
        `;

        if (meetings.length === 0) {
            res.status(404).json({ error: "Session details not found" });
            return;
        }

        const meeting = meetings[0];

        if (meeting.host_id !== userId) {
            const membership = await sql`
                SELECT 1 FROM meeting_participants
                WHERE meeting_id = ${meeting.id}
                AND user_id = ${userId} LIMIT 1
            `;

            if (membership.length === 0) {
                res.status(404).json({ error: "Session details not found" });
                return;
            }
        }

        const participants = await sql`
            SELECT DISTINCT ON (mp.user_id)
                mp.*,
                u.email
            FROM meeting_participants mp
            LEFT JOIN users u ON mp.user_id = u.id
            WHERE mp.meeting_id = ${meeting.id}
            ORDER BY mp.user_id, mp.joined_at DESC
        `;

        const messages = await sql`
            SELECT id, sender_id, sender_name, text, timestamp
            FROM meeting_messages
            WHERE meeting_id = ${meeting.id}
            ORDER BY timestamp ASC
        `;

        const formattedMeeting = {
            id: meeting.id,
            meetingId: meeting.meeting_id,
            title: meeting.title,
            status: meeting.status,
            createdAt: meeting.created_at,
            endedAt: meeting.ended_at,
            host: {
                id: meeting.host_user_id,
                name: meeting.host_name,
                email: meeting.host_email
            },
            participants: participants.map((p) => ({
                user: p.user_id ? { id: p.user_id, email: p.email } : null,
                name: p.name,
                joinedAt: p.joined_at,
                leftAt: p.left_at
            })),
            messages: messages.map((msg) => ({
                id: msg.id,
                sender: msg.sender_id,
                senderName: msg.sender_name,
                text: msg.text,
                timestamp: msg.timestamp
            }))
        };

        res.status(200).json({ meeting: formattedMeeting });

    } catch (error) {
        console.error("Error get meetings session details:", error);
        res.status(500).json({ message: "Failed to get meeting session details" });
    }
};

// Get meeting statistics for user dashboard
export const getMeetingStats = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        // Check if user exists
        const [user] = await sql`SELECT id FROM users WHERE id = ${userId}`;

        if (!user) {
            res.status(404).json({
                error: "User not found",
            });
            return;
        }

        // Get monthly meeting count
        const monthlyCountResult = await sql`
            SELECT COUNT(*) AS count FROM meetings
            WHERE host_id = ${userId}
            AND created_at >= DATE_TRUNC('month', NOW())
            AND created_at < DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
        `;

        const monthlyCount = Number(monthlyCountResult[0]?.count ?? 0);

        const monthlyLimit = 10;

        res.status(200).json({
            monthlyCount,
            monthlyLimit,
            remainingMeetings: Math.max(0, monthlyLimit - monthlyCount),
            maxParticipants: 10,
        });

    } catch (error) {
        console.error("Error getting meeting statistics:", error);
        res.status(500).json({ message: "Failed to get meeting statistics" });
    }
};


// Get meeting messages
export const getMeetingMessages = async (req: Request, res: Response): Promise<void> => {
    try {
        const { meetingId } = req.params;

        const userId = req.user?.id;

        const meetings = await sql`
            SELECT id, host_id FROM meetings
            WHERE meeting_id = ${meetingId}
        `;

        if (meetings.length === 0) {
            res.status(404).json({ error: "Meeting not found" });
            return;
        }

        const meeting = meetings[0];

        if (meeting.host_id !== userId) {
            const membership = await sql`
                SELECT 1 FROM meeting_participants
                WHERE meeting_id = ${meeting.id}
                AND user_id = ${userId}
                LIMIT 1
            `;

            if (membership.length === 0) {
                res.status(403).json({ error: "Access denied" });
                return;
            }
        }

        const messages = await sql`
            SELECT id, sender_id, sender_name, text, timestamp FROM meeting_messages
            WHERE meeting_id = ${meeting.id}
            ORDER BY timestamp ASC, id ASC
        `;

        const formattedMessages = messages.map((msg) => ({
            id: String(msg.id),
            senderId: msg.sender_id ?? "",
            senderName: msg.sender_name,
            text: msg.text,
            time: new Date(msg.timestamp).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit"
            })
        }));

        res.status(200).json({ messages: formattedMessages });

    } catch (error) {
        console.error("Error fetching meeting messages:", error);
        res.status(500).json({ message: "Failed to fetch meeting messages" });
    }
};

// Delete session
export const deleteSession = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id

        const { id } = req.params;

        const [meeting] = await sql`
            SELECT id, host_id FROM meetings
            WHERE id = ${id}
        `;

        if (!meeting) {
            res.status(404).json({ error: "Session not found" });
            return;
        }

        if (meeting.host_id !== userId) {
            res.status(403).json({ error: "Unauthorized action" });
            return;
        }

        await sql`
            DELETE FROM meetings
            WHERE id = ${id}
        `;

        res.status(200).json({ message: "Session deleted successfully" });

    } catch (error) {
        console.error("Error deleting meeting:", error);
        res.status(500).json({ message: "Failed to delete meeting" });
    }
};

// Get users
export const getUsers = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        const { meetingId } = req.params;

        if (!meetingId) {
            res.status(400).json({ error: "Meeting ID is required" });
            return;
        }

        // Verify that the meeting exists and that the current user is its host
        const meetings = await sql`
            SELECT id, host_id, status FROM meetings
            WHERE meeting_id = ${meetingId}
        `;

        if (meetings.length === 0) {
            res.status(404).json({ error: "Meeting not found" });
            return;
        }

        const meeting = meetings[0];

        if (meeting.host_id !== userId) {
            res.status(403).json({ error: "Only the host can invite users" });
            return;
        }

        if (meeting.status !== "active") {
            res.status(400).json({ error: "Meeting is no longer active" });
            return;
        }

        const users = await sql`
            SELECT
                u.id,
                u.name,
                u.email,
                u.image,
                CASE
                    WHEN mi.id IS NOT NULL THEN 'pending'
                    ELSE 'available'
                END AS invitation_status
            FROM users u
            LEFT JOIN meeting_invitations mi
                ON mi.invitee_id = u.id
                AND mi.meeting_id = ${meeting.id}
                AND mi.status = 'pending'
                AND mi.expires_at > NOW()
            WHERE u.id <> ${userId}
            AND NOT EXISTS (
                SELECT 1
                FROM meeting_participants mp
                WHERE mp.meeting_id = ${meeting.id}
                AND mp.user_id = u.id
                AND mp.left_at IS NULL
            )
            ORDER BY u.name ASC
        `;

        res.status(200).json({ users });

    } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Failed to fetch users" });
    }
};

export const sendMeetingInvitation = async (req: Request, res: Response): Promise<void> => {
    try {
        const inviterId = req.user?.id;
        const { meetingId } = req.params;
        const { inviteeId } = req.body;

        if (!inviterId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        if (!meetingId || !inviteeId) {
            res.status(400).json({
                error: "Meeting ID and invitee ID are required"
            });
            return;
        }

        // 1. Find the meeting using its public meeting ID.
        const meetings = await sql`
            SELECT
                m.id,
                m.meeting_id,
                m.title,
                m.host_id,
                m.status,
                u.name AS host_name,
                u.image AS host_image
            FROM meetings m
            JOIN users u ON u.id = m.host_id
            WHERE m.meeting_id = ${meetingId}
        `;

        if (meetings.length === 0) {
            res.status(404).json({ error: "Meeting not found" });
            return;
        }

        const meeting = meetings[0];

        // 2. Only the meeting host can send invitations.
        if (meeting.host_id !== inviterId) {
            res.status(403).json({
                error: "Only the host can send meeting invitations"
            });
            return;
        }

        if (meeting.status !== "active") {
            res.status(400).json({
                error: "Cannot invite users to an inactive meeting"
            });
            return;
        }

        // 3. Make sure the invitee exists.
        const invitees = await sql`
            SELECT id, name, email
            FROM users
            WHERE id = ${inviteeId}
        `;

        if (invitees.length === 0) {
            res.status(404).json({ error: "User not found" });
            return;
        }

        if (inviteeId === inviterId) {
            res.status(400).json({
                error: "You cannot invite yourself"
            });
            return;
        }

        // 4. Do not invite someone who is already in the meeting.
        const activeParticipants = await sql`
            SELECT id
            FROM meeting_participants
            WHERE meeting_id = ${meeting.id}
              AND user_id = ${inviteeId}
              AND left_at IS NULL
        `;

        if (activeParticipants.length > 0) {
            res.status(409).json({
                error: "This user is already in the meeting"
            });
            return;
        }

        // 5. Expire any previous pending invitation whose expiry has passed.
        await sql`
            UPDATE meeting_invitations
            SET status = 'expired'
            WHERE meeting_id = ${meeting.id}
              AND invitee_id = ${inviteeId}
              AND status = 'pending'
              AND expires_at <= NOW()
        `;

        // 6. Create the invitation.
        const invitations = await sql`
            INSERT INTO meeting_invitations (
                meeting_id,
                inviter_id,
                invitee_id
            )
            VALUES (
                ${meeting.id},
                ${inviterId},
                ${inviteeId}
            )
            RETURNING id, status, created_at, expires_at
        `;

        const invitation = invitations[0];

        const io = req.app.get("io") as MeetingServer;

        // Notify the invited user on all their connected devices.
        io.to(`user:${inviteeId}`).emit("meeting-invitation", {
            id: invitation.id,
            meetingId: meeting.meeting_id,
            meetingTitle: meeting.title,
            inviter: {
                id: inviterId,
                name: meeting.host_name,
                image: meeting.host_image
            },
            expiresAt: invitation.expires_at
        });

        // Notify the inviter's other connected devices.
        io.to(`user:${inviterId}`).emit("invitation-created", {
            id: invitation.id,
            meetingId: meeting.meeting_id,
            inviteeId,
            status: "pending"
        });

        res.status(201).json({
            message: "Meeting invitation sent successfully",
            invitation: {
                id: invitation.id,
                meetingId: meeting.meeting_id,
                meetingTitle: meeting.title,
                inviter: {
                    id: inviterId
                },
                invitee: {
                    id: invitees[0].id,
                    name: invitees[0].name,
                    email: invitees[0].email
                },
                status: invitation.status,
                createdAt: invitation.created_at,
                expiresAt: invitation.expires_at
            }
        });

    } catch (error) {
        // The partial unique index prevents two pending invitations
        // for the same meeting and invitee.
        const dbError = error as { code?: string };

        if (dbError.code === "23505") {
            res.status(409).json({
                error: "A pending invitation already exists for this user"
            });
            return;
        }

        console.error("Error sending meeting invitation:", error);

        res.status(500).json({
            error: "Failed to send meeting invitation"
        });
    }
};

export const getPendingInvitations = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        // Mark expired invitations and invitations for ended meetings.
        await sql`
            UPDATE meeting_invitations mi
            SET status = 'expired'
            WHERE mi.invitee_id = ${userId}
              AND mi.status = 'pending'
              AND (
                  mi.expires_at <= NOW()
                  OR EXISTS (
                      SELECT 1
                      FROM meetings m
                      WHERE m.id = mi.meeting_id
                        AND m.status = 'ended'
                  )
              )
        `;

        // Retrieve the user's remaining pending invitations.
        const invitations = await sql`
            SELECT
                mi.id,
                mi.status,
                mi.created_at,
                mi.expires_at,
                m.meeting_id,
                m.title AS meeting_title,
                u.id AS inviter_id,
                u.name AS inviter_name,
                u.image AS inviter_image
            FROM meeting_invitations mi
            JOIN meetings m
                ON m.id = mi.meeting_id
            JOIN users u
                ON u.id = mi.inviter_id
            WHERE mi.invitee_id = ${userId}
              AND mi.status = 'pending'
              AND mi.expires_at > NOW()
              AND m.status = 'active'
            ORDER BY mi.created_at DESC
        `;

        res.status(200).json({ invitations });

    } catch (error) {
        console.error("Error fetching pending invitations:", error);

        res.status(500).json({
            error: "Failed to fetch pending invitations"
        });
    }
};

export const acceptMeetingInvitation = async (req: Request, res: Response): Promise<void> => {
    try {
        const { invitationId } = req.params;

        const inviteeId = req.user?.id;

        // Check authentication
        if (!inviteeId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        // Validate invitation ID
        const parsedInvitationId = Number(invitationId);

        if (!Number.isInteger(parsedInvitationId) || parsedInvitationId <= 0) {
            res.status(400).json({ error: "Invalid invitation ID" });
            return;
        }

        // Accept invitation only if all conditions are satisfied
        const acceptedInvitation = await sql`
            UPDATE meeting_invitations AS mi
            SET status = 'accepted'
            FROM meetings AS m
            WHERE mi.id = ${parsedInvitationId}
                AND mi.meeting_id = m.id
                AND mi.invitee_id = ${inviteeId}
                AND mi.status = 'pending'
                AND mi.expires_at > NOW()
                AND m.status = 'active'
            RETURNING
                mi.id,
                mi.status,
                m.meeting_id,
                m.title;
        `;

        if (acceptedInvitation.length === 0) {
            res.status(400).json({
                error: "This invitation is no longer available or has expired."
            });
            return;
        }

        const invitation = acceptedInvitation[0];

        res.status(200).json({
            message: "Meeting invitation accepted successfully",
            meetingId: invitation.meeting_id
        });

    } catch (error) {
        console.error("Error accepting meeting invitation:", error);
        res.status(500).json({ error: "Failed to accept meeting invitation" });
    }
};

// Decline meeting invitation
export const declineMeetingInvitation = async (req: Request, res: Response): Promise<void> => {
    try {
        const { invitationId } = req.params;
        const inviteeId = req.user?.id;

        if (!inviteeId) {
            res.status(401).json({ error: "Unauthorized" });
            return;
        }

        const parsedInvitationId = Number(invitationId);

        if (!Number.isInteger(parsedInvitationId) || parsedInvitationId <= 0) {
            res.status(400).json({ error: "Invalid invitation ID" });
            return;
        }

        const declinedInvitation = await sql`
            UPDATE meeting_invitations AS mi
            SET status = 'declined'
            FROM meetings AS m
            WHERE mi.id = ${parsedInvitationId}
                AND mi.meeting_id = m.id
                AND mi.invitee_id = ${inviteeId}
                AND mi.status = 'pending'
                AND mi.expires_at > NOW()
            RETURNING
                mi.id,
                mi.inviter_id,
                mi.invitee_id,
                m.meeting_id;
        `;

        if (declinedInvitation.length === 0) {
            res.status(400).json({ error: "This invitation is no longer available or has expired." });
            return;
        }

        const invitation = declinedInvitation[0];

        const io = req.app.get("io") as MeetingServer;

        io.to(`user:${invitation.inviter_id}`).emit("invitation-declined", {
            id: invitation.id,
            meetingId: invitation.meeting_id,
            inviteeId: invitation.invitee_id,
            status: "declined"
        });

        res.status(200).json({
            message: "Meeting invitation declined successfully"
        });

    } catch (error) {
        console.error("Error declining meeting invitation:", error);
        res.status(500).json({ error: "Failed to decline meeting invitation" });
    }
};