export type User = {
    id: string;
    fullName: string;
    firstName: string;
    lastName: string;
    name: string;
    primaryEmailAddress: {
        emailAddress: string
    };
    imageUrl: string;
};

export type WebRTCProps = {
    _roomId: string;
    user: User;
    onMeetingEnded: () => void;
    _enabled: boolean;
};

export type RemoteUser = {
    socketId: string;
    userId: string;
    userName: string;
    stream: MediaStream | null;
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type VideoGridProps = {
    localStream: MediaStream | null;
    localUser: User;
    remoteUsers: RemoteUser[];
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type VideoTileProps = {
    stream: MediaStream | null;
    name: string;
    isLocal: boolean;
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type Message = {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    time: string;
};

export type ChatPanelProps = {
    isOpen: boolean;
    onClose: () => void;
    messages: Message[];
    onSendMessage: (text: string) => void;
    currentUser: User;
}

export type ParticipantListProps = {
    isOpen: boolean;
    onClose: () => void;
    localUser: User;
    localAudio: boolean
    localVideo: boolean;
    remoteUsers: RemoteUser[];
    meetingHostId: string;
};

export type ControlBarProps = {
    roomId: string
    audioEnabled: boolean;
    videoEnabled: boolean;
    onToggleAudio: () => void;
    onToggleVideo: () => void;
    onToggleChat: () => void;
    onToggleParticipants: () => void;
    isChatOpen: boolean;
    isParticipantsOpen: boolean;
    unreadCount: number;
    participantCount: number;
    isHost: boolean;
    onLeave: () => void;
    onEndMeeting: () => void;
};

// Session types                                             
export type SessionStatus = "active" | "ended";

export type SessionHost = {
    id: string;
    name: string;
    email: string;
};

export type SessionParticipant = {
    user: {
        id: string;
        email: string;
    };
    name: string;
    joinedAt: string;
    leftAt: string | null;
};

export type SessionMessage = {
    id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: string;
};

export type Session = {
    id: number;
    meetingId: string;
    title: string;
    status: SessionStatus;
    createdAt: string;
    endedAt: string | null;
    host: {
        id: string;
        name: string;
        email: string;
    };
    participants: SessionParticipant[];
    messages: SessionMessage[];
};

export type SessionCardProps = {
    session: Session;
    onOpenDetails: (sessionId: string) => void;
    onRejoin: (meetingId: string) => void;
};


export type SessionDetailModalProps = {
    session: Session | null;
    onClose: () => void;
};

export type MeetingStats = {
    remainingMeetings: number;
    monthlyCount: number;
    monthlyLimit: number | null;
    maxParticipants: number;
};