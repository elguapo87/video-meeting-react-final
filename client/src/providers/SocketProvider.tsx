import { useAuth } from "@clerk/react";
import { useEffect, type ReactNode } from "react";
import { connectSocket, socket } from "../config/socket";

const SocketProvider = ({ children }: { children: ReactNode }) => {
    const { isLoaded, isSignedIn, getToken } = useAuth();

    useEffect(() => {
        if (!isLoaded) return;

        if (!isSignedIn) {
            socket.disconnect();
            return;
        }

        connectSocket(getToken);

        const handleConnect = () => {                         //
            console.log("Socket connected:", socket.id);
        };

        const handleConnectError = (error: Error) => {
            console.error("Socket connection error:", error.message);
        };

        socket.on("connect", handleConnect);
        socket.on("connect_error", handleConnectError);

        return () => {
            socket.disconnect();
            socket.off("connect", handleConnect);            //
            socket.off("connect_error", handleConnectError); //
        }
    }, [isLoaded, isSignedIn, getToken]);

    return <>{children}</>
};

export default SocketProvider;