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
