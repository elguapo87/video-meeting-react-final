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

        // Join the meeting whenever the global socket connects.
        // This also handles Socket.IO reconnections.
        const handleConnect = () => {
            if (!isMounted) return;

            socket.emit("join-room", {
                roomId,
                user,
                audioEnabled: Boolean(localStreamRef.current?.getAudioTracks().length),
                videoEnabled: Boolean(localStreamRef.current?.getVideoTracks().length),
            });
        };

        // 1. Receive all existing users in room
        const handleAllUsers = (existingUsers: Participant[]) => {
            if (!isMounted) return;

            setParticipants(existingUsers);

            existingUsers.forEach((existingUser) => {
                const peer = createPeerConnection(
                    existingUser.socketId,
                    existingUser
                );

                if (!peer) return;

                peer.createOffer()
                    .then((offer) => peer.setLocalDescription(offer))
                    .then(() => {
                        socket.emit("offer", {
                            targetSocketId: existingUser.socketId,
                            callerSocketId: socket.id!,
                            sdp: peer.localDescription!,
                        });
                    })
                    .catch((err) => console.error("Error creating offer:", err));
            });
        };

        // 2. Someone new joined
        const handleUserJoined = (newUser: Participant) => {
            if (!isMounted) return;

            toast(`${newUser.userName} joined the meeting`, {
                icon: "👋",
            });

            setParticipants((prev) => {
                if (prev.some((p) => p.socketId === newUser.socketId)) {
                    return prev;
                }

                return [...prev, newUser];
            });

            createPeerConnection(newUser.socketId, newUser);
        };

        // 3. Receive offer
        const handleOffer = async ({
            callerSocketId,
            sdp,
            callerUser,
        }: {
            callerSocketId: string;
            sdp: RTCSessionDescriptionInit;
            callerUser: Participant | null;
        }) => {
            if (!isMounted) return;

            const peer = createPeerConnection(
                callerSocketId,
                callerUser as Participant
            );

            try {
                if (!peer) return;

                await peer.setRemoteDescription(
                    new RTCSessionDescription(sdp)
                );

                const answer = await peer.createAnswer();
                await peer.setLocalDescription(answer);

                socket.emit("answer", {
                    targetSocketId: callerSocketId,
                    responderSocketId: socket.id!,
                    sdp: peer.localDescription!,
                });
            } catch (err) {
                console.error("Error handling offer:", err);
            }
        };

        // 4. Receive answer
        const handleAnswer = async ({
            responderSocketId,
            sdp,
        }: {
            responderSocketId: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            const peer = peersRef.current.get(responderSocketId);

            if (peer && isMounted) {
                try {
                    await peer.setRemoteDescription(
                        new RTCSessionDescription(sdp)
                    );
                } catch (err) {
                    console.error(
                        "Error setting remote description from answer:",
                        err
                    );
                }
            }
        };

        // 5. Receive ICE candidate
        const handleIceCandidate = async ({
            senderSocketId,
            candidate,
        }: {
            senderSocketId: string;
            candidate: RTCIceCandidateInit;
        }) => {
            const peer = peersRef.current.get(senderSocketId);

            if (peer && candidate && isMounted) {
                try {
                    await peer.addIceCandidate(
                        new RTCIceCandidate(candidate)
                    );
                } catch (err) {
                    console.error("Error adding ICE candidate:", err);
                }
            }
        };

        // 6. Handle audio toggle
        const handleAudioToggle = ({
            socketId,
            audioEnabled,
        }: {
            socketId: string;
            audioEnabled: boolean;
        }) => {
            setRemoteUsers((prev) =>
                prev.map((u) =>
                    u.socketId === socketId ? { ...u, audioEnabled } : u
                )
            );
        };

        // 7. Handle video toggle
        const handleVideoToggle = ({
            socketId,
            videoEnabled,
        }: {
            socketId: string;
            videoEnabled: boolean;
        }) => {
            setRemoteUsers((prev) =>
                prev.map((u) =>
                    u.socketId === socketId ? { ...u, videoEnabled } : u
                )
            );
        };

        // 8. Handle participant leaving
        const handleUserLeft = ({
            socketId,
            user: leftUser,
        }: {
            socketId: string;
            user: Participant | null;
        }) => {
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
        };

        // 9. Handle meeting ended
        const handleMeetingEnded = ({ message }: { message: string }) => {
            toast.error(message || "This meeting has ended");

            if (onMeetingEnded) {
                onMeetingEnded();
            }
        };

        // Handle temporary socket disconnection.
        // The SocketProvider will handle reconnection.
        const handleSocketDisconnect = () => {
            peers.forEach((peer) => peer.close());
            peers.clear();

            setParticipants([]);
            setRemoteUsers([]);
        };

        // Register meeting-specific listeners
        socket.on("all-users", handleAllUsers);
        socket.on("user-joined", handleUserJoined);
        socket.on("offer", handleOffer);
        socket.on("answer", handleAnswer);
        socket.on("ice-candidate", handleIceCandidate);
        socket.on("user-toggled-audio", handleAudioToggle);
        socket.on("user-toggled-video", handleVideoToggle);
        socket.on("user-left", handleUserLeft);
        socket.on("meeting-ended", handleMeetingEnded);
        socket.on("disconnect", handleSocketDisconnect);
        socket.on("connect", handleConnect);

        const startSession = async () => {
            const stream = await initLocalStream();

            if (!isMounted) {
                stream?.getTracks().forEach((track) => track.stop());
                return;
            }

            // Do not connect the socket here.
            // SocketProvider owns the global connection.
            if (socket.connected) {
                handleConnect();
            }
            // Otherwise, handleConnect will run when the socket connects.
        };

        void startSession();

        return () => {
            isMounted = false;

            // Leave the meeting, but preserve the global socket connection.
            if (socket.connected) {
                socket.emit("leave-room", { roomId });
            }

            // Stop local media tracks
            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((track) => track.stop());
                localStreamRef.current = null;
            }

            setLocalStream(null);

            // Close peer connections
            peers.forEach((peer) => peer.close());
            peers.clear();

            // Remove only this hook's listeners
            socket.off("all-users", handleAllUsers);
            socket.off("user-joined", handleUserJoined);
            socket.off("offer", handleOffer);
            socket.off("answer", handleAnswer);
            socket.off("ice-candidate", handleIceCandidate);
            socket.off("user-toggled-audio", handleAudioToggle);
            socket.off("user-toggled-video", handleVideoToggle);
            socket.off("user-left", handleUserLeft);
            socket.off("meeting-ended", handleMeetingEnded);
            socket.off("disconnect", handleSocketDisconnect);
            socket.off("connect", handleConnect);
        };
    }, [roomId, user, enabled, createPeerConnection, initLocalStream, onMeetingEnded,]);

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
