import { useState } from "react";
import toast from "react-hot-toast";
import type { InputModalProps } from "../../types/types";
import api from "../../config/api";
import { useAuth } from "@clerk/react";
import { AxiosError } from "axios";

const InputModal = ({ isInputOpen, setIsInputOpen, selectedUser, meetingId }: InputModalProps) => {
    const { getToken } = useAuth();
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.SyntheticEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const token = await getToken();
            if (!selectedUser) return;

            await api.post(`/api/meetings/${meetingId}/invitations`, { inviteeId: selectedUser.id }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            toast.success("Meeting invitation send");
            setIsInputOpen(false);

        } catch (error) {
            if (error instanceof AxiosError) {
                toast.error(error.response?.data?.error || "Failed to send invitation");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {isInputOpen && (
                <form onSubmit={handleSubmit} className="absolute inset-0 z-50 flex items-center justify-center">

                    {/* Background overlay */}
                    <div
                        className="absolute inset-0 bg-black/20 backdrop-blur-sm"
                        onClick={() => setIsInputOpen(false)}
                    />

                    {/* Modal content */}
                    <div className="relative z-10 w-fit bg-white rounded-2xl shadow-xl p-6">

                        <div className="mb-5 text-center flex items-center gap-2 justify-center">
                            <span className="text-slate-600 text-lg">Invite</span>
                            <span className="text-slate-900 text-xl">
                                {selectedUser?.name}
                            </span>
                        </div>

                        <p className="mb-5 text-slate-600 text-center text-base">
                            Share this meeting invitation
                        </p>

                        <div className="mb-8 flex items-center gap-1 justify-center">
                            <span className="text-slate-600 text-lg">Meeting ID:</span>
                            <span className="text-slate-900 text-xl">{meetingId}</span>
                        </div>

                        <div className="flex justify-between">
                            <button
                                onClick={() => setIsInputOpen(false)}
                                className="text-sm rounded-full bg-red-500 px-3 py-1 font-semibold cursor-pointer
                                text-white hover:bg-red-400 hover:text-white/90 duration-200 transition-all"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className={`text-sm rounded-full bg-green-500 px-3 py-1 font-semibold cursor-pointer 
                                text-white hover:bg-green-400 hover:text-white/90 duration-200 transition-all" 
                                    ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
                                disabled={loading}
                            >
                                Send Invitation
                            </button>
                        </div>
                    </div>
                </form>
            )}
        </>
    )
}

export default InputModal
