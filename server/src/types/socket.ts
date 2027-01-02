export interface MeetingUser {
    id?: string;
    name?: string;
}

export interface Participant {
    socketId: string;
    userId?: string;
    userName: string;
    userImage: string | null;
    isHost: boolean;
    audioEnabled: boolean;
    videoEnabled: boolean;
}

export interface ChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    time: string;
}

export interface NewChatMessage {
    text: string;
}

export interface ClientToServerEvents {
    "join-room": (data: {
        roomId: string;
        user?: MeetingUser;
        audioEnabled?: boolean;
        videoEnabled?: boolean;
    }) => void;

    offer: (data: {
        targetSocketId: string;
        callerSocketId: string;
        sdp: RTCSessionDescriptionInit;
    }) => void;

    answer: (data: {
        targetSocketId: string;
        responderSocketId: string;
        sdp: RTCSessionDescriptionInit;
    }) => void;

    "ice-candidate": (data: {
        targetSocketId: string;
        senderSocketId: string;
        candidate: RTCIceCandidateInit;
    }) => void;

    "toggle-audio": (data: {
        roomId: string;
        audioEnabled: boolean;
    }) => void;

    "toggle-video": (data: {
        roomId: string;
        videoEnabled: boolean;
    }) => void;

    "send-message": (data: {
        roomId: string;
        message: NewChatMessage;
    }) => void;

    "end-meeting": (data: {
        roomId: string;
    }) => void;

    "leave-room": (data: {
        roomId: string;
    }) => void;
}

export interface ServerToClientEvents {
    "meeting-invitation": (invitation: {
        id: number;
        meetingId: string;
        meetingTitle: string;
        inviter: {
            id: string;
            name: string;
            image: string | null;
        };
        expiresAt: string;
    }) => void;

    "invitation-created": (invitation: {
        id: number;
        meetingId: string;
        inviteeId: string;
        status: "pending";
    }) => void;

    "invitation-declined": (invitation: {
        id: number;
        meetingId: string;
        inviteeId: string;
        status: "declined";
    }) => void;

    "online-users": (userIds: string[]) => void;
    "user-online": (data: { userId: string }) => void;
    "user-offline": (data: { userId: string }) => void;

    "meeting-ended": (data: {
        message: string;
    }) => void;

    "all-users": (users: Participant[]) => void;

    "user-joined": (user: Participant) => void;

    "user-left": (data: {
        socketId: string;
        user: Participant | null;
    }) => void;

    "user-toggled-audio": (data: {
        socketId: string;
        audioEnabled: boolean;
    }) => void;

    "user-toggled-video": (data: {
        socketId: string;
        videoEnabled: boolean;
    }) => void;

    "offer": (data: {
        callerSocketId: string;
        sdp: RTCSessionDescriptionInit;
        callerUser: Participant | null;
    }) => void;

    "answer": (data: {
        responderSocketId: string;
        sdp: RTCSessionDescriptionInit;
    }) => void;

    "ice-candidate": (data: {
        senderSocketId: string;
        candidate: RTCIceCandidateInit;
    }) => void;

    "receive-message": (message: ChatMessage) => void;
}
