import { useCallback, useEffect, useRef, useState } from "react";
import type { Message, WebRTCProps } from "../types/types";
import { socket } from "../config/socket";
import api from "../config/api";

// Merge messages and remove duplicates using their database IDs
const mergeMessages = (...groups: Message[][]): Message[] => {
    const uniqueMessages = new Map<string, Message>();

    groups.flat().forEach((message) => {
        uniqueMessages.set(message.id, message);
    });

    return Array.from(uniqueMessages.values()).sort((a, b) => Number(a.id) - Number(b.id));
};

export const useChat = ({ roomId, user }: Pick<WebRTCProps, "roomId" | "user">) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isChatOpen, setIsChatOpen] = useState(false);

    const isChatOpenRef = useRef(isChatOpen);

    useEffect(() => {
        isChatOpenRef.current = isChatOpen;
    }, [isChatOpen]);

    // Load message history and listen for new messages
    useEffect(() => {
        if (!roomId) return;

        let isActive = true;

        // setMessages([]);
        // setUnreadCount(0);

        const handleReceiveMessage = (message: Message) => {
            setMessages((prev) => mergeMessages(prev, [message]));

            if (!isChatOpenRef.current) {
                setUnreadCount((prev) => prev + 1);
            }
        };

        // Register listener before fetching history
        socket.on("receive-message", handleReceiveMessage);

        const fetchMessages = async () => {
            try {
                const { data } = await api.get<{ messages: Message[] }>(`/api/meetings/${roomId}/messages`);

                if (!isActive) return;

                setMessages((prev) => mergeMessages(prev, data.messages));

            } catch (error) {
                if (!isActive) return;
                console.error("Error fetching chat history:", error);
            }
        };

        void fetchMessages();

        return () => {
            isActive = false;
            socket.off("receive-message", handleReceiveMessage);
        };
    }, [roomId]);

    // Send a new message
    const sendMessage = useCallback((text: string) => {
        if (!text.trim() || !user || !roomId) return;

        socket.emit("send-message", {
            roomId,
            message: {
                text: text.trim()
            }
        });
    }, [user, roomId]);

    // Toggle chat panel
    const toggleChat = useCallback(() => {
        setIsChatOpen((prev) => {
            if (!prev) setUnreadCount(0);
            return !prev;
        });
    }, []);

    return {
        messages,
        sendMessage,
        unreadCount,
        isChatOpen,
        toggleChat
    };
};