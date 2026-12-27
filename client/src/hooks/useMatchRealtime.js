import { useEffect, useRef, useState } from 'react';
import { api, getWsBaseUrl } from '../api/client';

/**
 * Manages live match state, sequence-ordered ball stream, chat messages,
 * and automatic WebSocket reconnection with `since=<lastSeq>` delta recovery.
 */
export const useMatchRealtime = (matchId) => {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [wsStatus, setWsStatus] = useState('connecting'); // connecting | connected | reconnecting
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);

  // Initial REST snapshot + chat history
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setBalls([]);
    lastSeqRef.current = 0;
    seenSeqsRef.current = new Set();

    const loadSnapshot = async () => {
      try {
        const [matchRes, ballsRes, chatRes] = await Promise.all([
          api.get(`/matches/${matchId}`),
          api.get(`/matches/${matchId}/balls?since=0`),
          api.get(`/matches/${matchId}/chat?limit=50`),
        ]);
        if (cancelled) return;

        const loadedMatch = matchRes.data.match;
        const loadedBalls = ballsRes.data.balls || [];
        loadedBalls.forEach((b) => {
          seenSeqsRef.current.add(b.seq);
          if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
        });

        setMatch(loadedMatch);
        setBalls(loadedBalls);
        setChatMessages(chatRes.data.messages || []);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.error?.message || 'Failed to load match data');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadSnapshot();

    return () => {
      cancelled = true;
    };
  }, [matchId]);

  // Native WebSocket connection + exponential backoff reconnect
  useEffect(() => {
    if (loading || error) return undefined;

    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const since = lastSeqRef.current;
      const wsUrl = `${getWsBaseUrl()}?matchId=${encodeURIComponent(matchId)}&since=${since}`;
      setWsStatus(attemptRef.current > 0 ? 'reconnecting' : 'connecting');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        attemptRef.current = 0;
        setWsStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);

          if (payload.type === 'ball' && payload.ball) {
            const incomingBall = payload.ball;
            if (!seenSeqsRef.current.has(incomingBall.seq)) {
              seenSeqsRef.current.add(incomingBall.seq);
              if (incomingBall.seq > lastSeqRef.current) {
                lastSeqRef.current = incomingBall.seq;
              }
              setBalls((prev) => [...prev, incomingBall].slice(-300));
            }
            if (payload.match) {
              setMatch((prev) => ({ ...(prev || {}), ...payload.match }));
            }
            return;
          }

          if (payload.type === 'commentary_update') {
            setBalls((prev) =>
              prev.map((b) =>
                b.seq === payload.seq ? { ...b, aiCommentary: payload.aiCommentary } : b
              )
            );
            return;
          }

          if (payload.type === 'match_cycle' && payload.match) {
            setMatch((prev) => ({ ...(prev || {}), ...payload.match }));
            setBalls([]);
            return;
          }

          if (payload.type === 'simulation_status' && payload.simulationSettings) {
            setMatch((prev) =>
              prev ? { ...prev, simulationSettings: payload.simulationSettings } : prev
            );
            return;
          }

          if (payload.type === 'chat' && payload.message) {
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === payload.message.id)) return prev;
              return [...prev, payload.message].slice(-100);
            });
            return;
          }

          if (payload.type === 'chat_reaction') {
            setChatMessages((prev) =>
              prev.map((m) =>
                m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m
              )
            );
            return;
          }

          if (payload.type === 'chat_deleted') {
            setChatMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setWsStatus('reconnecting');
        const delay = Math.min(1000 * 2 ** attemptRef.current, 10000);
        attemptRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [matchId, loading, error]);

  return {
    match,
    balls,
    chatMessages,
    wsStatus,
    loading,
    error,
    setMatch,
  };
};
