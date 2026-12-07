import { io, type Socket } from 'socket.io-client';
import { getAuthToken } from './api';

const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

let socketInstance: Socket | null = null;
let activeToken: string | null = null;

export function connectSocket(tokenOverride?: string | null): Socket | null {
  const token = tokenOverride ?? getAuthToken();
  if (!token) {
    disconnectSocket();
    return null;
  }

  if (socketInstance && activeToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  activeToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  activeToken = null;
}

export function subscribeToSocketEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void
): () => void {
  const socket = connectSocket();
  if (!socket) {
    return () => {};
  }

  socket.on(event, handler);
  return () => {
    socket.off(event, handler);
  };
}
