import { useNavigate, useParams } from "react-router-dom"
import { useCallback, useEffect, useMemo, useState } from "react";
import useWebRTC from "../hooks/useWebRTC";
import VideoGrid from "../components/meeting/VideoGrid";
import { useChat } from "../hooks/useChat";
import ChatPanel from "../components/meeting/ChatPanel";
import ParticipantList from "../components/meeting/ParticipantList";
import ControlBar from "../components/meeting/ControlBar";
import toast from "react-hot-toast";
import { useAuth, useUser } from "@clerk/react";
import type { Meeting, MeetingUser } from "../types/types";
import api from "../config/api";
import { AxiosError } from "axios";
import Loader from "../components/Loader";
import InvitePanel from "../components/meeting/InvitePanel";

const MeetingRoom = () => {
  const { meetingId } = useParams() as { meetingId: string };

  const navigate = useNavigate();

  const { user } = useUser();

  const { getToken } = useAuth();

  const userData = useMemo(() => {
    if (!user) return null;

    return {
      id: user.id,
      name: user.fullName || user.firstName || user.primaryEmailAddress?.emailAddress?.split("@")[0] || "user",
      email: user.primaryEmailAddress?.emailAddress || "",
      image: user.imageUrl || ""
    };
  }, [user]);

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loadingMeeting, setLoadingMeeting] = useState(true);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [isInputOpen, setIsInputOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<MeetingUser | null>(null);

  // Fetch meeting details to verify validity before enabling WebRTC camera access
  useEffect(() => {
    const fetchMeeting = async () => {
      try {
        const token = await getToken();

        const { data } = await api.get(`/api/meetings/${meetingId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (data.meeting.status === "ended") {
          toast.error("This meeting has ended");
          navigate("/dashboard");
          return;
        }

        setMeeting(data.meeting);
      } catch (error) {
        if (error instanceof AxiosError) {
          const errMessage = error.response?.data?.error || "Meeting not found or has ended";
          toast.error(errMessage);
          navigate("/dashboard");
        }
      } finally {
        setLoadingMeeting(false);
      }
    };

    fetchMeeting();
  }, [meetingId, navigate, getToken]);

  const handleMeetingEnded = useCallback(() => {
    navigate("/dashboard");
  }, [navigate]);

  // Initialize WebRTC
  const {
    localStream,
    remoteUsers,
    participants,
    audioEnabled,
    videoEnabled,
    toggleAudio,
    toggleVideo,
    endMeeting
  } = useWebRTC({
    roomId: meetingId,
    user: userData,
    onMeetingEnded: handleMeetingEnded,
    enabled: Boolean(userData && meeting && !loadingMeeting)
  });

  // Initialize chat 
  const {
    messages,
    sendMessage,
    unreadCount,
    isChatOpen,
    toggleChat
  } = useChat({ roomId: meetingId, user: userData });

  if (!userData) return null;

  const hostId = meeting?.host?.id || meeting?.host;
  const isHost = Boolean(userData?.id && hostId && hostId.toString() === userData.id.toString());

  const handleLeave = () => {
    toast("You left the meeting");
    navigate("/dashboard");
  };

  const handleEndMeeting = () => {
    endMeeting();
    toast("Meeting ended for all participants");
    navigate("/dashboard");
  };

  if (loadingMeeting) {
    return <Loader text="Joining meeting room..." />
  }

  return (
    <div
      className="h-screen w-screen bg-slate-100 text-slate-900 flex flex-col overflow-hidden relative font-sans"
    >
      {/* Top Bar */}
      <header
        className="w-full bg-white/90 backdrop-blur-md px-6 py-3 border-b border-slate-200
          flex items-center justify-between z-30 shadow-xs"
      >
        <div className=" relative flex max-md:flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900 tracking-tight">
              {meeting?.title} ({meetingId})
            </h2>
            <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          </div>

          <InvitePanel
            meeting={meeting}
            user={userData}
            isInviteOpen={isInviteOpen}
            setIsInviteOpen={setIsInviteOpen}
            isInputOpen={isInputOpen}
            setIsInputOpen={setIsInputOpen}
            setSelectedUser={setSelectedUser}
            meetingId={meetingId}
          />

        </div>
      </header>

      {/* Main content area (video grid  + side panels) */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Video grid center */}
        <VideoGrid
          localStream={localStream}
          localUser={userData}
          remoteUsers={remoteUsers}
          audioEnabled={audioEnabled}
          videoEnabled={videoEnabled}
        />

        {/* In-meeting chat drawer */}
        <ChatPanel
          isOpen={isChatOpen}
          onClose={toggleChat}
          messages={messages}
          onSendMessage={sendMessage}
          currentUser={userData}
        />

        {/* Participants drawer */}
        <ParticipantList
          isOpen={isParticipantsOpen}
          onClose={() => setIsParticipantsOpen(false)}
          localUser={userData}
          localAudio={audioEnabled}
          localVideo={videoEnabled}
          participants={participants}
          meetingHostId={meeting?.host.id || ""}
        />
      </div>
      {/* Bottom floating control bar */}
      <ControlBar
        roomId={meetingId}
        audioEnabled={audioEnabled}
        videoEnabled={videoEnabled}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onToggleChat={toggleChat}
        onToggleParticipants={() => setIsParticipantsOpen((prev) => !prev)}
        isChatOpen={isChatOpen}
        isParticipantsOpen={isParticipantsOpen}
        unreadCount={unreadCount}
        participantCount={1 + participants.length}
        isHost={isHost}
        onLeave={handleLeave}
        onEndMeeting={handleEndMeeting}
      />

      {/* Input modal */}
      {isInputOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center">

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
                className="text-sm rounded-full bg-red-500 px-3 py-1 font-semibold cursor-pointer text-white"
              >
                Cancel
              </button>

              <button
                className="text-sm rounded-full bg-green-500 px-3 py-1 font-semibold cursor-pointer text-white"
              >
                Send Invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MeetingRoom
