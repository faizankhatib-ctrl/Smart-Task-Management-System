import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { resolveApiBaseUrl } from '../services/api';

const SocketContext = createContext(null);

const resolveSocketBaseUrl = () => {
  const baseUrl = resolveApiBaseUrl();
  if (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')) {
    return baseUrl.replace(/\/api\/?$/, '');
  }
  return import.meta.env.DEV ? 'http://localhost:5000' : '';
};

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const baseUrl = resolveSocketBaseUrl();
    const instance = io(baseUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });

    instance.on('connect', () => setConnected(true));
    instance.on('disconnect', () => setConnected(false));

    setSocket(instance);

    return () => {
      instance.disconnect();
      setConnected(false);
    };
  }, [isAuthenticated, token]);

  const joinProjectRoom = useCallback(
    (projectId) => {
      if (socket && projectId) {
        socket.emit('join:project', projectId);
      }
    },
    [socket]
  );

  const leaveProjectRoom = useCallback(
    (projectId) => {
      if (socket && projectId) {
        socket.emit('leave:project', projectId);
      }
    },
    [socket]
  );

  const value = useMemo(
    () => ({
      socket,
      connected,
      joinProjectRoom,
      leaveProjectRoom,
    }),
    [socket, connected, joinProjectRoom, leaveProjectRoom]
  );

  return (
    <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return ctx;
}
