import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_BASE_URL || "http://localhost:3000";

export const socket = io(SOCKET_URL, {
    autoConnect: false,
    withCredentials: true
});

export const connectSocket = (
    getToken: () => Promise<string | null>
) => {
    socket.auth = async (callback) => {
        try {
            const token = await getToken();
            callback({ token });
        } catch (error) {
            console.error("Failed to get Clerk token for Socket.IO:", error);
            callback({ token: null });
        }
    };

    socket.connect();
};