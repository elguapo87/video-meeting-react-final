import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { Participant, RemoteUser, WebRTCProps } from "../types/types";
import { socket } from "../config/socket";

const ICE_SERVERS = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
    ],
};

const useWebRTC = ({ roomId, user, onMeetingEnded, enabled = true }: WebRTCProps) => {

    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [remoteUsers, setRemoteUsers] = useState<RemoteUser[]>([]);
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [videoEnabled, setVideoEnabled] = useState(true);

    const [participants, setParticipants] = useState<Participant[]>([]);

    const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map()); // socketId -> RTCPeerConnection                 
    const localStreamRef = useRef<MediaStream | null>(null);

    // Initialize local camera stream if available in browser
    const initLocalStream = useCallback(async () => {
        try {
            if (!navigator?.mediaDevices?.getUserMedia) {
                setAudioEnabled(false);
                setVideoEnabled(false);
                return null;
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });

            localStreamRef.current = stream;
            setLocalStream(stream);

            setAudioEnabled(stream.getAudioTracks().length > 0);
            setVideoEnabled(stream.getVideoTracks().length > 0);

            return stream;

        } catch (error) {
            console.error("Media devices access error:", error);

            // Fallback: try audio only
            try {
                const audioStream = await navigator.mediaDevices.getUserMedia({
                    audio: true
                });

                localStreamRef.current = audioStream;
                setLocalStream(audioStream);

                setAudioEnabled(audioStream.getAudioTracks().length > 0);
                setVideoEnabled(false);

                return audioStream;

            } catch (err) {
                console.error("Audio-only fallback error:", err);

                setAudioEnabled(false);
                setVideoEnabled(false);

                return null;
            }
        }
    }, []);

    // Create RTCPeerConnection for a target socket
    const createPeerConnection = useCallback((targetSocketId: string, targetUser: Participant) => {
        if (peersRef.current.has(targetSocketId)) {
            return peersRef.current.get(targetSocketId);
        }

        const peer = new RTCPeerConnection(ICE_SERVERS);

        const stream = localStreamRef.current;

        // Add local tracks to peer connection
        if (stream) {
            stream.getTracks().forEach((track) => {
                peer.addTrack(track, stream);
            });
        }

        // Handle ICE candidates
        peer.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit("ice-candidate", {
                    targetSocketId,
                    senderSocketId: socket.id,
                    candidate: event.candidate,
                });
            }
        };

        // Handle incoming remote stream tracks
        peer.ontrack = (event) => {
            const remoteStream = event.streams[0];
            setRemoteUsers((prev) => {
                const existingIndex = prev.findIndex((u) => u.socketId === targetSocketId);
                if (existingIndex > -1) {
                    const updated = [...prev];
                    updated[existingIndex] = {
                        ...updated[existingIndex],
                        stream: remoteStream,
                    };
                    return updated;
                } else {
                    return [
                        ...prev,
                        {
                            socketId: targetSocketId,
                            userId: targetUser?.userId,
                            userName: targetUser?.userName || "Participant",
                            stream: remoteStream,
                            audioEnabled: targetUser?.audioEnabled ?? true,
                            videoEnabled: targetUser?.videoEnabled ?? true,
                        },
                    ];
                }
            });
        };

        peersRef.current.set(targetSocketId, peer);
        return peer;
    }, []);

    // Main WebRTC & Socket signaling setup effect
    useEffect(() => {
        if (!roomId || !user || !enabled) return;

        let isMounted = true;
        const peers = peersRef.current;

        const startSession = async () => {
            const stream = await initLocalStream();

            if (!isMounted) return;

            if (!socket.connected) {
                socket.connect();
            }

            // 1. Receive all existing users in room
            socket.on("all-users", (existingUsers: Participant[]) => {
                setParticipants(existingUsers);

                existingUsers.forEach((existingUser: Participant) => {
                    const peer = createPeerConnection(existingUser.socketId, existingUser);

                    if (!peer) return;

                    peer.createOffer()
                        .then((offer) => peer.setLocalDescription(offer))
                        .then(() => {
                            socket.emit("offer", {
                                targetSocketId: existingUser.socketId,
                                callerSocketId: socket.id,
                                sdp: peer.localDescription,
                            });
                        })
                        .catch((err) => console.error("Error creating offer:", err));
                });
            });

            // 2. Someone new joined -> add to state
            socket.on("user-joined", (newUser: Participant) => {
                toast(`${newUser.userName} joined the meeting`, { icon: "👋" });

                setParticipants((prev) => {
                    if (prev.some((p) => p.socketId === newUser.socketId)) {
                        return prev;
                    }

                    return [...prev, newUser];
                });

                createPeerConnection(newUser.socketId, newUser);
            });

            // 3. Receive offer from caller
            socket.on("offer", async ({ callerSocketId, sdp, callerUser }) => {
                const peer = createPeerConnection(callerSocketId, callerUser);
                try {
                    if (!peer) return;

                    await peer.setRemoteDescription(new RTCSessionDescription(sdp));
                    const answer = await peer.createAnswer();
                    await peer.setLocalDescription(answer);

                    socket.emit("answer", {
                        targetSocketId: callerSocketId,
                        responderSocketId: socket.id,
                        sdp: peer.localDescription,
                    });
                } catch (err) {
                    console.error("Error handling offer:", err);
                }
            });

            // 4. Receive answer from responder
            socket.on("answer", async ({ responderSocketId, sdp }) => {
                const peer = peersRef.current.get(responderSocketId);
                if (peer) {
                    try {
                        await peer.setRemoteDescription(new RTCSessionDescription(sdp));
                    } catch (err) {
                        console.error("Error setting remote description from answer:", err);
                    }
                }
            });

            // 5. Receive ICE candidate
            socket.on("ice-candidate", async ({ senderSocketId, candidate }) => {
                const peer = peersRef.current.get(senderSocketId);
                if (peer && candidate) {
                    try {
                        await peer.addIceCandidate(new RTCIceCandidate(candidate));
                    } catch (err) {
                        console.error("Error adding ICE candidate:", err);
                    }
                }
            });

            // 6. Handle peer audio toggle
            socket.on("user-toggled-audio", ({ socketId, audioEnabled }) => {
                setRemoteUsers((prev) => prev.map((u) => (u.socketId === socketId ? { ...u, audioEnabled } : u)));
            });

            // 7. Handle peer video toggle
            socket.on("user-toggled-video", ({ socketId, videoEnabled }) => {
                setRemoteUsers((prev) => prev.map((u) => (u.socketId === socketId ? { ...u, videoEnabled } : u)));
            });

            // 8. Handle peer left
            socket.on("user-left", ({ socketId, user: leftUser }) => {
                if (leftUser) {
                    toast(`${leftUser.userName} left the meeting`);
                }

                setParticipants((prev) =>
                    prev.filter((p) => p.socketId !== socketId)
                );

                const peer = peersRef.current.get(socketId);

                if (peer) {
                    peer.close();
                    peersRef.current.delete(socketId);
                }

                setRemoteUsers((prev) =>
                    prev.filter((u) => u.socketId !== socketId)
                );
            });

            // 9. Handle meeting ended by host
            socket.on("meeting-ended", ({ message }) => {
                toast.error(message || "This meeting has ended");
                if (onMeetingEnded) {
                    onMeetingEnded();
                }
            });

            // Emit join room
            socket.emit("join-room", {
                roomId,
                user,
                audioEnabled: Boolean(stream?.getAudioTracks().length),
                videoEnabled: Boolean(stream?.getVideoTracks().length),
            });
        };

        startSession();

        // Cleanup on leave/unmount
        return () => {
            isMounted = false;

            // Stop local tracks
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((track) => track.stop());
            }

            // Close all peer connections
            peers.forEach((peer) => peer.close());
            peers.clear();

            // Off socket listeners
            socket.off("all-users");
            socket.off("user-joined");
            socket.off("offer");
            socket.off("answer");
            socket.off("ice-candidate");
            socket.off("user-toggled-audio");
            socket.off("user-toggled-video");
            socket.off("user-left");
            socket.off("meeting-ended");

            socket.disconnect();
        };
    }, [roomId, user, user?.id, enabled, createPeerConnection, initLocalStream, onMeetingEnded]);

    const toggleAudio = () => {
        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0];
            if (audioTrack) {
                const newState = !audioEnabled;
                audioTrack.enabled = newState;
                setAudioEnabled(newState);
                socket.emit("toggle-audio", { roomId, audioEnabled: newState });
            }
        }
    };

    // Toggle local camera
    const toggleVideo = () => {
        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0];
            if (videoTrack) {
                const newState = !videoEnabled;
                videoTrack.enabled = newState;
                setVideoEnabled(newState);
                socket.emit("toggle-video", { roomId, videoEnabled: newState });
            }
        }
    };

    // End meeting for everyone
    const endMeeting = useCallback(() => {
        if (roomId) {
            socket.emit("end-meeting", { roomId });
        }
    }, [roomId]);

    return {
        localStream,
        remoteUsers,
        participants,
        audioEnabled,
        videoEnabled,
        toggleAudio,
        toggleVideo,
        endMeeting
    }
}

export default useWebRTC
