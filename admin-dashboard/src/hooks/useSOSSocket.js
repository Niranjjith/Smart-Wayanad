import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "../services/api.js";

const SOS_EVENTS = [
  "sos:new",
  "sos:updated",
  "sos:priority-changed",
  "sos:team-assigned",
  "sos:team-updated",
  "sos:status-changed",
  "sos:resolved",
  "sos:location-updated",
  "sos:deleted",
  "sos:stats",
];

export default function useSOSSocket(onEvent) {
  const handlerRef = useRef(onEvent);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState("");

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setConnected(false);
      setConnectionError("Administrator session is unavailable.");
      return undefined;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    const handleConnect = () => {
      setConnected(true);
      setConnectionError("");
    };
    const handleDisconnect = () => setConnected(false);
    const handleError = (error) => {
      setConnected(false);
      setConnectionError(error?.message || "Emergency live updates are unavailable.");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleError);
    SOS_EVENTS.forEach((eventName) => {
      socket.on(eventName, (payload) => handlerRef.current?.(eventName, payload));
    });

    return () => {
      SOS_EVENTS.forEach((eventName) => socket.off(eventName));
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleError);
      socket.disconnect();
    };
  }, []);

  return { connected, connectionError };
}