import { ArrowDownIcon, ArrowUpIcon, UserIcon } from 'lucide-react'
import type { InvitePanelProps, MeetingUser } from '../../types/types'
import { useContext, useEffect, useState } from 'react';
import { useAuth } from '@clerk/react';
import api from '../../config/api';
import { AxiosError } from 'axios';
import toast from 'react-hot-toast';
import { AppContext } from '../../context/AppContext';

const InvitePanel = ({
    meeting,
    user,
    isInviteOpen,
    setIsInviteOpen,
    setIsInputOpen,
    setSelectedUser,
    meetingId
}: InvitePanelProps) => {

    const { getToken } = useAuth();
    const [users, setUsers] = useState<MeetingUser[]>([]);

    const appContext = useContext(AppContext);
    if (!appContext) throw new Error("InvitePanel must be within AppContextProvider");
    const { onlineUsers } = appContext;

    const isHost = meeting?.host.id === user?.id;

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
    
    // const formattedUsers = users.map((user) => ({
    //     ...user,
    //     status: onlineUsers.includes(user.id!) 
    //         ? "online"
    //         : "offline"
    // }));
    console.log(onlineUsers);

    const dummyUsers = [
        {
            id: "1",
            name: "John Doe",
            email: "john@example.com",
            status: "online",
            image: ""
        },
        {
            id: "2",
            name: "Jane Smith",
            email: "jane@example.com",
            status: "offline",
            image: ""
        },
        {
            id: "3",
            name: "Ivan Drago",
            email: "drago@example.com",
            status: "online",
            image: ""
        }
    ];

    const handleInvite = (selected: MeetingUser) => {
        setSelectedUser(selected);
        setIsInputOpen(true);
        setIsInviteOpen(false);
    };

    return (
        <div>
            {(meeting?.host.id === user?.id) && dummyUsers.length > 0 && (
                <div onClick={() => setIsInviteOpen(prev => !prev)}>
                    {isInviteOpen ? (
                        <ArrowDownIcon size={20} className="cursor-pointer" />

                    ) : (
                        <ArrowUpIcon size={20} className="cursor-pointer" />
                    )}
                </div>
            )}

            {isInviteOpen && (
                <div
                    className="absolute top-18 md:top-10 right-0 md:-right-30 flex flex-col w-full
                        gap-2 rounded bg-white/80"
                >
                    {dummyUsers.map((user) => (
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

                            <button
                                onClick={() => handleInvite(user)}
                                className={`text-sm rounded-full
                                    border-none outline-none 
                                    ${user.status === "online"
                                        ? "bg-green-500 px-2 py-1 font-semibold cursor-pointer text-stone-50"
                                        : "bg-slate-300 px-1 py-0.5 text-stone-100"}`}
                            >
                                {user.status === "online" ? "Online" : "Offline"}
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default InvitePanel
