import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Session } from "../types/types";
import { ArrowLeftIcon } from "lucide-react";
import EmptySessions from "../components/sessions/EmptySessions";
import SessionCard from "../components/sessions/SessionCard";
import SessionDetailModal from "../components/sessions/SessionDetailModal";
import { useAuth } from "@clerk/react";
import api from "../config/api";
import toast from "react-hot-toast";
import Loader from "../components/Loader";

const Sessions = () => {
  const [sessions, setSessions] = useState<Session[]>([]);

  const [selectedSession, setSelectedSession] = useState<Session | null>(null);

  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);

  const { isLoaded, isSignedIn, getToken } = useAuth();

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    const fetchSessions = async () => {
      try {
        const token = await getToken();
        if (!token) return;

        const { data } = await api.get("/api/meetings/sessions", {
          headers: { Authorization: `Bearer ${token}` }
        });

        setSessions(data.meetings || []);

      } catch (error) {
        console.error(error);
        toast.error("Failed to load meeting sessions")
      } finally {
        setLoading(false);
      }
    };

    fetchSessions();
  }, [isLoaded, isSignedIn, getToken]);

  const openSessionDetails = async (meetingId: string) => {
    try {
      const token = await getToken();

      const { data } = await api.get(`/api/meetings/sessions/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSelectedSession(data.meeting);
    } catch (error) {
      console.error(error);
      toast.error("Could not fetch sessions details");
    }
  };

  if (loading) return <Loader text="Loading meeting history..." />

  return (
    <main className='flex-1 max-w-7xl w-full mx-auto p-6 md:p-12'>
      {/* Page title & navigation header */}
      <Link
        to="/dashboard"
        className="flex items-center text-sm gap-1 mb-4 text-slate-500 hover:text-slate-900 transition-colors"
      >
        <ArrowLeftIcon size={14} /> Go to Dashobard
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-medium tracking-tight text-slate-900">Meetion sessions.</h1>
        <p className="text-sm text-slate-500 mt-1">Review your past and active meeting history, participants logs, and chat transcripts.</p>
      </div>

      {/* Sessions grid / empty state */}
      {sessions.length === 0 ? (
        <EmptySessions />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              onOpenDetails={openSessionDetails}
              onRejoin={(meetingId: string) => navigate(`/meeting/${meetingId}`)}
            />
          ))}
        </div>
      )}

      {/* Session detail modal */}
      <SessionDetailModal session={selectedSession} onClose={() => setSelectedSession(null)} />
    </main>
  )
}

export default Sessions
