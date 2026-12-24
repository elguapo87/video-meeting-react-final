/* eslint-disable react-refresh/only-export-components */
import { createContext, useEffect, useState, type ReactNode } from "react";
import { socket } from "../config/socket";

interface AppContextType {
    onlineUsers: string[];
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

const AppContextProvider = ({ children }: { children: ReactNode }) => {
    const [onlineUsers, setOnlineUsers] = useState<string[]>([]);

    useEffect(() => {
        const handleOnlineUsers = (userIds: string[]) => {
            setOnlineUsers(userIds);
        };

        const handleUserOnline = ({ userId }: { userId: string }) => {
            setOnlineUsers(prev =>
                prev.includes(userId) ? prev : [...prev, userId]
            );
        };

        const handleUserOffline = ({ userId }: { userId: string }) => {
            setOnlineUsers(prev =>
                prev.filter(id => id !== userId)
            );
        };

        socket.on("online-users", handleOnlineUsers);
        socket.on("user-online", handleUserOnline);
        socket.on("user-offline", handleUserOffline);

        return () => {
            socket.off("online-users", handleOnlineUsers);
            socket.off("user-online", handleUserOnline);
            socket.off("user-offline", handleUserOffline);
        };
    }, []);

    const value: AppContextType = {
        onlineUsers
    };

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    );
};

export default AppContextProvider;
