import { useAuth } from '@clerk/react';
import api from '../../config/api'
import type { MeetingInvitation } from '../../types/types'
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { AxiosError } from 'axios';

type DashboardProps = {
  invitations: MeetingInvitation[];
  setInvitations: React.Dispatch<React.SetStateAction<MeetingInvitation[]>>;
};

const InvitationList = ({ invitations, setInvitations }: DashboardProps) => {
  const { getToken } = useAuth();

  const navigate = useNavigate()

  const acceptInvitation = async (invitationId: number) => {
    try {
      const token = await getToken();

      const { data } = await api.patch(`/api/meetings/invitations/${invitationId}/accept`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
      toast.success(data.message);
      navigate(`/meeting/${data.meetingId}`);

    } catch (error) {
      if (error instanceof AxiosError) {
        toast.error(error.response?.data?.error || error.message);
      } else {
        toast.error("Something went wrong while accepting invitation.");
      }
    }
  };

  const declineInvitation = async (invitationId: number) => {
    try {
      const token = await getToken();

      const { data } = await api.patch(`/api/meetings/invitations/${invitationId}/decline`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
      toast.success(data.message);


    } catch (error) {
      if (error instanceof AxiosError) {
        toast.error(error.response?.data?.error || error.message);
      } else {
        toast.error("Something went wrong while declining invitation.");
      }
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 w-80 max-w-[calc(100vw-2rem)]">
      {invitations.map((inv) => (
        <div
          key={inv.id}
          className="bg-white dark:bg-gray-800 shadow-xl rounded-xl border border-gray-200 dark:border-gray-700 p-4"
        >
          <div className="mb-4">
            <p className="font-semibold text-gray-900 dark:text-white">
              Meeting invitation
            </p>

            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              You are invited to <span className="font-medium">{inv.meeting_title}</span>.
            </p>

            <p className="text-xs text-gray-500 mt-2">
              Invited by: {inv.inviter_name}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => declineInvitation(inv.id)}
              className="px-3 py-2 text-sm rounded-lg bg-gray-200 hover:bg-gray-300 dark:bg-gray-700
                 dark:hover:bg-gray-600 cursor-pointer"
            >
              Decline
            </button>

            <button
              onClick={() => acceptInvitation(inv.id)}
              className="px-3 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              Accept
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default InvitationList

