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
    roomId: string;
    user: MeetingUser | null;
    onMeetingEnded: () => void;
    enabled: boolean;
};

export type RemoteUser = {
    socketId: string;
    userId?: string;
    userName: string;
    stream: MediaStream | null;
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type VideoGridProps = {
    localStream: MediaStream | null;
    localUser: MeetingUser;
    remoteUsers: RemoteUser[];
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type VideoTileProps = {
    stream: MediaStream | null;
    name: string;
    image: string | null;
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
    currentUser: MeetingUser;
}

export type ParticipantListProps = {
    isOpen: boolean;
    onClose: () => void;
    localUser: MeetingUser;
    localAudio: boolean
    localVideo: boolean;
    participants: Participant[];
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
    handleDelete: (id: number) => Promise<void>;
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

export type Participant = {
    socketId: string;
    userId?: string;
    userName: string;
    userImage: string | null;
    isHost: boolean;
    audioEnabled: boolean;
    videoEnabled: boolean;
};

export type Meeting = {
    id: number;
    meetingId: string;
    title: string;
    status: SessionStatus;
    createdAt: string;
    host: SessionHost;
};

export type MeetingUser = {
    id: string;
    name: string;
    email: string;
    image: string;
    status?: string;
    invitation_status?: "available" | "pending";
};

export type InvitePanelProps = {
    isInviteOpen: boolean;
    setIsInviteOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setIsInputOpen: React.Dispatch<React.SetStateAction<boolean>>;
    setSelectedUser: React.Dispatch<React.SetStateAction<MeetingUser | null>>;
    meetingId: string;
    isHost: boolean;
    participants: Participant[];
};

export type InputModalProps = {
    isInputOpen: boolean;
    setIsInputOpen: React.Dispatch<React.SetStateAction<boolean>>;
    selectedUser: MeetingUser | null;
    meetingId: string;
};

export type MeetingInvitation = {
    id: number;
    status: string;
    created_at: string;
    expires_at: string;
    meeting_id: string;
    meeting_title: string;
    inviter_id: string;
    inviter_name: string;
    inviter_image: string | null;
};