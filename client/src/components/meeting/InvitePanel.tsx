import { ArrowDownIcon, UserIcon } from 'lucide-react'
import type { InvitePanelProps, MeetingUser } from '../../types/types'
import { useContext, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import api from '../../config/api';
import { AxiosError } from 'axios';
import toast from 'react-hot-toast';
import { AppContext } from '../../context/AppContext';
import { socket } from '../../config/socket';

const InvitePanel = ({
    isInviteOpen,
    setIsInviteOpen,
    setIsInputOpen,
    setSelectedUser,
    meetingId,
    isHost,
    participants
}: InvitePanelProps) => {

    const { getToken } = useAuth();
    const [users, setUsers] = useState<MeetingUser[]>([]);

    const appContext = useContext(AppContext);
    if (!appContext) throw new Error("InvitePanel must be within AppContextProvider");
    const { onlineUsers } = appContext;

    useEffect(() => {
        if (!isHost) return;

        const fetchUsers = async () => {
            try {
                const token = await getToken();

                const { data } = await api.get(`/api/meetings/${meetingId}/users`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                setUsers(data.users);
            } catch (error) {
                if (error instanceof AxiosError) {
                    const errMessage = error.response?.data?.error || "Failed to fetch users";
                    toast.error(errMessage);
                }
            }
        };

        fetchUsers();
    }, [meetingId, getToken, isHost]);

    useEffect(() => {
        const handleInvitationCreated = (invitation: {
            id: number;
            meetingId: string;
            inviteeId: string;
            status: "pending";
        }) => {
            // Only update users for this meeting.
            if (invitation.meetingId !== meetingId) return;

            setUsers((prev) =>
                prev.map((user) =>
                    user.id === invitation.inviteeId
                        ? { ...user, invitation_status: "pending" }
                        : user
                )
            );
        };

        socket.on("invitation-created", handleInvitationCreated);
        return () => {
            socket.off("invitation-created", handleInvitationCreated);
        };
    }, [meetingId])

    useEffect(() => {
        const handleInvitationDeclined = (invitation: {
            id: number;
            meetingId: string;
            inviteeId: string;
            status: "declined";
        }) => {
            // Only update users for this meeting.
            if (invitation.meetingId !== meetingId) return;

            setUsers((prev) => 
                prev.map((user) => 
                    user.id === invitation.inviteeId
                        ? {...user, invitation_status: "available"}
                        : user
                )
            );
        };

        socket.on("invitation-declined", handleInvitationDeclined);

        return () => {
            socket.off("invitation-declined", handleInvitationDeclined);
        }
    }, [meetingId]);

    const formattedUsers = users.filter((user) => !participants.some((p) => p.userId === user.id)).map((user) => ({
        ...user,
        status: onlineUsers.includes(user.id!)
            ? "online"
            : "offline"
    }));

    const handleInvite = (selected: MeetingUser) => {
        if (selected.status !== "online") {
            toast("You can send invitation only to online users");
            return;
        }

        setSelectedUser(selected);
        setIsInputOpen(true);
        setIsInviteOpen(false);
    };

    return (
        <div>
            {isHost && onlineUsers.length > 0 && (
                <div onClick={() => setIsInviteOpen(prev => !prev)}>
                    <ArrowDownIcon
                        size={20}
                        className={`cursor-pointer ${isInviteOpen
                            ? "rotate-180 ease-in-out transition-all duration-200"
                            : "rotate-360 ease-in-out transition-all duration-200"}`}
                    />
                </div>
            )}

            {isInviteOpen && (
                <div
                    className="absolute top-18 md:top-10 right-0 md:-right-30 flex flex-col w-full
                        gap-2 rounded bg-white/80"
                >
                    {formattedUsers.map((user) => (
                        <div
                            key={user.id}
                            className="flex items-center justify-between w-full hover:bg-stone-100
                                hover:rounded p-2"
                        >
                            <div className='flex items-center gap-2'>
                                <span><UserIcon size={20} /></span>
                                <div className=''>
                                    <p className='text-sm'>{user.name}</p>
                                    <p className='text-sm'>{user.email}</p>
                                </div>
                            </div>

                            <button onClick={() => handleInvite(user)} disabled={user.invitation_status === "pending"}>
                                {user.invitation_status === "pending" ? (
                                    <span className="rounded-full bg-yellow-100 px-2 py-1 text-sm text-yellow-700">
                                        Pending
                                    </span>
                                ) : (
                                    <span
                                        className={`rounded-full px-2 py-1 text-sm 
                                            cursor-pointer ${user.status === "online"
                                                ? "bg-green-100 text-green-700"
                                                : "bg-slate-100 text-slate-600"
                                            }`}
                                    >
                                        {user.status}
                                    </span>
                                )}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default InvitePanel
