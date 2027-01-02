import { Server } from "socket.io";
import { ClientToServerEvents, Participant, ServerToClientEvents } from "./types/socket";
import { sql } from "./config/db";

// Database row types
interface MeetingRow {
    id: number;
    meeting_id: string;
    host_id: string;
    status: string;
};

// Socket.IO server type
type MeetingServer = Server<
    ClientToServerEvents,
    ServerToClientEvents
>;

// Room state: roomId -> Map<socketId, participant>
const rooms = new Map<string, Map<string, Participant>>();

// Global presence: userId -> Set of connected socket IDs
const onlineUsers = new Map<string, Set<string>>();

export function setupSocketIO(io: MeetingServer): void {
    io.on("connection", (socket) => {
        // GLOBAL USER PRESENCE
        const userId = socket.data.userId as string;

        // Each user gets a private room shared by all their connections.
        void socket.join(`user:${userId}`);

        let userSockets = onlineUsers.get(userId);

        const isFirstConnection = !userSockets;

        if (!userSockets) {
            userSockets = new Set<string>();
            onlineUsers.set(userId, userSockets);
        }

        userSockets.add(socket.id);

        // Send the current online users to the newly connected client.
        // Exclude the current user from their own online list.
        socket.emit(
            "online-users",
            Array.from(onlineUsers.keys()).filter(id => id !== userId)
        );

        // Notify other users only when this is the user's first connection.
        if (isFirstConnection) {
            socket.broadcast.emit("user-online", { userId });
        }

        let currentRoomId: string | null = null;
        let currentUser: Participant | null = null;


        const leaveCurrentRoom = async () => {
            const roomId = currentRoomId;
            const participant = currentUser;

            if (!roomId) return;

            // Reset socket-specific meeting state first.
            currentRoomId = null;
            currentUser = null;

            const roomParticipants = rooms.get(roomId);

            if (roomParticipants) {
                roomParticipants.delete(socket.id);

                // Check whether the same user still has another socket
                // connected to this meeting.
                const userStillInRoom = participant?.userId
                    ? Array.from(roomParticipants.values()).some(
                        p => p.userId === participant.userId
                    )
                    : false;

                // Update the database only when the user's last
                // socket in this meeting has left.
                if (participant?.userId && !userStillInRoom) {
                    try {
                        await sql`
                    UPDATE meeting_participants
                    SET left_at = NOW()
                    WHERE meeting_id = (
                        SELECT id FROM meetings
                        WHERE meeting_id = ${roomId}
                    )
                    AND user_id = ${participant.userId}
                    AND left_at IS NULL
                `;
                    } catch (error) {
                        console.error("Error updating participant leave time:", error);
                    }
                }

                if (roomParticipants.size === 0) {
                    rooms.delete(roomId);
                } else {
                    socket.to(roomId).emit("user-left", {
                        socketId: socket.id,
                        user: participant
                    });
                }
            }

            await socket.leave(roomId);
        };

        // JOIN MEETING ROOM
        socket.on("join-room", async ({ roomId, user, audioEnabled = true, videoEnabled = true }) => {
            try {
                // Check if meeting exists
                const meetings = await sql`
                    SELECT id, meeting_id, host_id, status
                    FROM meetings
                    WHERE meeting_id = ${roomId}
                `;

                const meeting = meetings[0] as MeetingRow | undefined;

                if (!meeting) {
                    socket.emit("meeting-ended", {
                        message: "Meeting not found."
                    });
                    return;
                }

                if (meeting?.status === "ended") {
                    socket.emit("meeting-ended", {
                        message: "This meeting has already ended."
                    });
                    return;
                }

                const maxParticipants = 10;

                // Get or create room
                let roomParticipants = rooms.get(roomId);

                if (!roomParticipants) {
                    roomParticipants = new Map<string, Participant>();
                    rooms.set(roomId, roomParticipants);
                }

                // Check room capacity
                if (roomParticipants.size >= maxParticipants) {
                    socket.emit("meeting-ended", {
                        message: `Meeting capacity limit reached. Maximum ${maxParticipants} participants allowed.`
                    });
                    return;
                }

                // Identify participant
                const userId = socket.data.userId;

                const users = userId
                    ? await sql`
                        SELECT name, image
                        FROM users
                        WHERE id = ${userId}
                    `
                    : [];

                // const isHost = Boolean(userId && meeting.host_id === userId);
                const isHost = meeting.host_id === userId;

                const participant: Participant = {
                    socketId: socket.id,
                    userId: userId ?? undefined,
                    userName: users[0]?.name || user?.name || "Anonymous",
                    userImage: users[0]?.image ?? null,
                    isHost,
                    audioEnabled,
                    videoEnabled
                };

                // Get existing participants before adding newcomer
                const existingUsers = Array.from(roomParticipants.values());

                // Join room and save participant in memory
                await socket.join(roomId);

                currentRoomId = roomId;
                currentUser = participant;

                roomParticipants.set(socket.id, participant);

                // Check whether participant already exists in DB
                const existingParticipants =
                    userId
                        ? await sql`
                            SELECT id FROM meeting_participants
                            WHERE meeting_id = ${meeting.id}
                            AND user_id = ${userId}
                            AND left_at IS NULL
                        `
                        : await sql`
                            SELECT id FROM meeting_participants
                            WHERE meeting_id = ${meeting.id}
                            AND user_id IS NULL
                            AND name = ${participant.userName}
                            AND left_at IS NULL
                        `;

                // Insert participant if not already present
                if (existingParticipants.length === 0) {
                    await sql`
                        INSERT INTO meeting_participants (meeting_id, user_id, name, joined_at)
                        VALUES (${meeting.id}, ${userId}, ${participant.userName}, NOW())
                    `;
                }

                // Send existing users to newcomer
                socket.emit("all-users", existingUsers);

                // Notify other participants
                socket.to(roomId).emit("user-joined", participant);

            } catch (error) {
                console.error("Error joining room:", error);

                // Clean up if joining failed
                if (currentRoomId === roomId) {
                    rooms.get(roomId)?.delete(socket.id);
                    await socket.leave(roomId);

                    const newParticipants = rooms.get(roomId);

                    if (newParticipants?.size === 0) {
                        rooms.delete(roomId);
                    }

                    currentRoomId = null;
                    currentUser = null;
                }

                socket.emit("meeting-ended", {
                    message: "Failed to join room."
                });
            }
        });

        // WEBRTC OFFER
        socket.on("offer", ({ targetSocketId, sdp }) => {
            if (!currentRoomId || !currentUser) return;

            const targetSocket = io.sockets.sockets.get(targetSocketId);

            if (!targetSocket?.rooms.has(currentRoomId)) return;

            io.to(targetSocketId).emit("offer", {
                callerSocketId: socket.id,
                sdp,
                callerUser: currentUser
            });
        });

        // WEBRTC ANSWER
        socket.on("answer", ({ targetSocketId, sdp }) => {
            if (!currentRoomId) return;

            const targetSocket = io.sockets.sockets.get(targetSocketId);

            if (!targetSocket?.rooms.has(currentRoomId)) return;

            io.to(targetSocketId).emit("answer", {
                responderSocketId: socket.id,
                sdp
            });
        });

        // WEBRTC ICE CANDIDATE
        socket.on("ice-candidate", ({ targetSocketId, candidate }) => {
            if (!currentRoomId) return;

            const targetSocket = io.sockets.sockets.get(targetSocketId);

            if (!targetSocket?.rooms.has(currentRoomId)) return;

            io.to(targetSocketId).emit("ice-candidate", {
                senderSocketId: socket.id,
                candidate
            });
        });

        // TOGGLE AUDIO
        socket.on("toggle-audio", ({ roomId, audioEnabled }) => {
            if (currentRoomId !== roomId) return;

            const participant = rooms.get(roomId)?.get(socket.id);

            if (!participant) return;

            participant.audioEnabled = audioEnabled;

            socket.to(roomId).emit("user-toggled-audio", {
                socketId: socket.id,
                audioEnabled
            });
        });

        // TOGGLE VIDEO
        socket.on("toggle-video", ({ roomId, videoEnabled }) => {
            if (currentRoomId !== roomId) return;

            const participant = rooms.get(roomId)?.get(socket.id);

            if (!participant) return;

            participant.videoEnabled = videoEnabled;

            socket.to(roomId).emit("user-toggled-video", {
                socketId: socket.id,
                videoEnabled
            });
        });

        // SEND CHAT MESSAGE
        socket.on("send-message", async ({ roomId, message }) => {
            try {
                if (currentRoomId !== roomId || !currentUser || !message.text.trim()) return;

                const meetings = await sql`
                    SELECT id, status FROM meetings
                    WHERE meeting_id = ${roomId}
                `;

                if (meetings.length === 0 || meetings[0].status === "ended") return;

                const meetingId = meetings[0].id;

                const [savedMessage] = await sql`
                    INSERT INTO meeting_messages (meeting_id, sender_id, sender_name, text, timestamp)
                    VALUES (${meetingId}, ${currentUser.userId ?? null}, ${currentUser.userName}, ${message.text}, NOW())
                    RETURNING id, sender_id, sender_name, text, timestamp
                `;

                io.to(roomId).emit("receive-message", {
                    id: String(savedMessage.id),
                    senderId: savedMessage.sender_id ?? "",
                    senderName: savedMessage.sender_name,
                    text: savedMessage.text,
                    time: new Date(savedMessage.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                    })
                });

            } catch (error) {
                console.error("Error saving chat message:", error);
            }
        });

        // LEAVE MEETING ROOM
        socket.on("leave-room", async ({ roomId }) => {
            if (currentRoomId !== roomId) return;

            await leaveCurrentRoom();
        });

        // END MEETING
        socket.on("end-meeting", async ({ roomId }) => {
            try {
                // Only the host can end the meeting
                if (currentRoomId !== roomId || !currentUser?.isHost) return;

                const result = await sql`
                    UPDATE meetings
                    SET status = 'ended', ended_at = NOW()
                    WHERE meeting_id = ${roomId}
                    AND status != 'ended'
                    RETURNING id
                `;

                if (result.length === 0) return;

                io.to(roomId).emit("meeting-ended", {
                    message: "The meeting has been ended by the host."
                });

                rooms.delete(roomId);

            } catch (error) {
                console.error("Error ending meeting:", error);
            }
        });

        // DISCONNECT
        socket.on("disconnect", () => {
            // Clean up meeting participation.
            void leaveCurrentRoom();

            // Clean up global user presence.
            const userId = socket.data.userId as string;

            const userSockets = onlineUsers.get(userId);

            if (!userSockets) return;

            userSockets.delete(socket.id);

            // Only mark the user offline when their last socket disconnects.
            if (userSockets.size === 0) {
                onlineUsers.delete(userId);

                socket.broadcast.emit("user-offline", { userId });
            }
        });
    });
}