import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { DefaultEventsMap, Server as SocketIOServer } from 'socket.io';
import { ENV } from './env.js';
import type { AuthenticatedUser } from '../middleware/auth.middleware.js';

interface LibraryBookingEvent {
  bookingId: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  bookId: string;
  bookTitle: string;
  accessionNumber: string;
  status: string;
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  renewalCount: number;
  createdAt: string;
}

interface ServerToClientEvents {
  new_announcement: (payload: {
    id: string;
    title: string;
    category: string;
    author: string;
    content: string;
    date: string;
    isUrgent: boolean;
  }) => void;
  'library:booking-created': (payload: LibraryBookingEvent) => void;
  'library:booking-updated': (payload: LibraryBookingEvent) => void;
}

interface SocketData {
  user: AuthenticatedUser;
}

type AuthenticatedSocketServer = SocketIOServer<
  DefaultEventsMap,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

let io: AuthenticatedSocketServer | null = null;

export const initSocket = (httpServer: HttpServer): AuthenticatedSocketServer => {
  io = new SocketIOServer<
    DefaultEventsMap,
    ServerToClientEvents,
    DefaultEventsMap,
    SocketData
  >(httpServer, {
    cors: {
      origin: [ENV.CLIENT_URL, 'http://localhost:3000'],
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const authToken = socket.handshake.auth?.token;
    const authorization = socket.handshake.headers.authorization;
    const rawToken =
      typeof authToken === 'string'
        ? authToken
        : typeof authorization === 'string' && authorization.startsWith('Bearer ')
          ? authorization.slice('Bearer '.length)
          : undefined;

    if (!rawToken) {
      next(new Error('Unauthorized'));
      return;
    }

    try {
      const decoded = jwt.verify(rawToken, ENV.JWT_SECRET, { audience: 'user' });
      if (
        typeof decoded === 'string' ||
        typeof decoded.userId !== 'string' ||
        !Object.values(Role).includes(decoded.role as Role) ||
        decoded.role === Role.ADMIN
      ) {
        next(new Error('Unauthorized'));
        return;
      }

      socket.data.user = decoded as AuthenticatedUser;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.userId}`);
    if (user.role === Role.LIBRARIAN) socket.join('role:librarian');
  });

  return io;
};

export const getIO = (): AuthenticatedSocketServer => {
  if (!io) {
    throw new Error('Socket.io has not been initialized yet!');
  }
  return io;
};

