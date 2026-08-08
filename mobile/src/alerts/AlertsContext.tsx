import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { createAlertChannel } from "./index";
import type { Alert, AlertChannel, ChannelStatus } from "./channel";

const MAX_ALERTS = 100;

interface AlertsState {
  alerts: Alert[];
  status: ChannelStatus;
  statusDetail: string | null;
  isFallback: boolean;
  reconnect: () => void;
  clear: () => void;
}

const AlertsContext = createContext<AlertsState | null>(null);

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const { session, handleAuthFailure } = useAuth();
  const token = session?.token ?? null;

  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [status, setStatus] = useState<ChannelStatus>("connecting");
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const channelRef = useRef<AlertChannel | null>(null);

  useEffect(() => {
    if (!token) return;

    let active = true;

    const start = async () => {
      let deviceIds: string[] = [];
      try {
        deviceIds = (await api.listDevices(token)).map((device) => device.id);
      } catch (err) {
        if (!active) return;
        setStatus("offline");
        setStatusDetail(err instanceof Error ? err.message : "Unknown error");
        return;
      }
      if (!active) return;

      const { channel, isFallback: fallback } = createAlertChannel({
        token,
        deviceIds,
        handlers: {
          onAlert: (alert) => {
            setAlerts((current) =>
              current.some((existing) => existing.id === alert.id)
                ? current
                : [alert, ...current].slice(0, MAX_ALERTS),
            );
          },
          onStatus: (next, detail) => {
            setStatus(next);
            setStatusDetail(detail ?? null);
          },
          onAuthFailure: handleAuthFailure,
        },
      });

      setIsFallback(fallback);
      channelRef.current = channel;
      channel.open();
    };

    void start();

    return () => {
      active = false;
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [token, attempt, handleAuthFailure]);

  const reconnect = useCallback(() => {
    channelRef.current?.close();
    channelRef.current = null;
    setStatus("connecting");
    setStatusDetail(null);
    setAttempt((value) => value + 1);
  }, []);

  const clear = useCallback(() => {
    setAlerts([]);
  }, []);

  const value = useMemo<AlertsState>(
    () => ({ alerts, status, statusDetail, isFallback, reconnect, clear }),
    [alerts, status, statusDetail, isFallback, reconnect, clear],
  );

  return (
    <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>
  );
}

export function useAlerts(): AlertsState {
  const context = useContext(AlertsContext);
  if (!context) {
    throw new Error("useAlerts must be used inside an AlertsProvider");
  }
  return context;
}
