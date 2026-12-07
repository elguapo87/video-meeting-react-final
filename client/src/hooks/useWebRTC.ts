import { useCallback, useEffect, useRef, useState } from "react";
import type { WebRTCProps } from "../types/types";
import { dummyRemoteParticipants } from "../assets/asset";
import toast from "react-hot-toast";

const useWebRTC = ({ onMeetingEnded }: WebRTCProps) => {
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const remoteUsers = dummyRemoteParticipants;
    const [audioEnabled, setAudioEnabled] = useState(true);
    const [videoEnabled, setVideoEnabled] = useState(true);

    const localStreamRef = useRef<MediaStream | null>(null);

    // Initialize local camera stream if available in browser
    // const initLocalStream = useCallback(async () => {
    //     try {
    //         if (navigator?.mediaDevices?.getUserMedia) {
    //             const stream = await navigator.mediaDevices.getUserMedia({
    //                 video: true,
    //                 audio: true
    //             });
    //             localStreamRef.current = stream;
    //             setLocalStream(stream);
    //         }
    //     } catch (error) {
    //         console.log("Mock WebRTC: Running in camera preview fallback mode", error);
    //     }

    //     return null;
    // }, []);

    // useEffect(() => {
    //     initLocalStream();

    //     return () => {
    //         if (localStreamRef.current) {
    //             localStreamRef.current.getTracks().forEach((track) => track.stop());
    //         }
    //     }
    // }, [initLocalStream]);

    useEffect(() => {
        let cancelled = false;

        const startLocalStream = async () => {
            try {
                if (navigator?.mediaDevices?.getUserMedia) {
                    const stream = await navigator.mediaDevices.getUserMedia({
                        video: true,
                        audio: true
                    });

                    // If the component was unmounted while waiting,
                    // stop the tracks instead of updating state.
                    if (cancelled) {
                        stream.getTracks().forEach((track) => track.stop());
                        return;
                    }

                    localStreamRef.current = stream;
                    setLocalStream(stream);
                }
            } catch (error) {
                if (!cancelled) {
                    console.log(
                        "Mock WebRTC: Running in camera preview fallback mode",
                        error
                    );
                }
            }
        };

        void startLocalStream();

        return () => {
            cancelled = true;

            if (localStreamRef.current) {
                localStreamRef.current.getTracks().forEach((track) => track.stop());
                localStreamRef.current = null;
            }
        };
    }, []);


    // Toggle local mic
    const toggleAudio = () => {
        const newState = !audioEnabled;
        setAudioEnabled(newState);

        if (localStreamRef.current) {
            const audioTrack = localStreamRef.current.getAudioTracks()[0];
            if (audioTrack) audioTrack.enabled = newState;
        }

        toast(newState ? "Microphone turned on" : "Microphone muted", {
            icon: newState ? "🎤" : "🔇"
        });
    };

    // Toggle local camera
    const toggleVideo = () => {
        const newState = !videoEnabled;
        setVideoEnabled(newState);

        if (localStreamRef.current) {
            const videoTrack = localStreamRef.current.getVideoTracks()[0];
            if (videoTrack) videoTrack.enabled = newState;
        }

        toast(newState ? "Camera turned on" : "Camera turned off", {
            icon: newState ? "📹" : "🚫"
        });
    };

    // End meeting for everyone
    const endMeeting = useCallback(() => {
        onMeetingEnded();
    }, [onMeetingEnded]);

    return {
        localStream,
        remoteUsers,
        audioEnabled,
        videoEnabled,
        toggleAudio,
        toggleVideo,
        endMeeting
    };
};

export default useWebRTC;