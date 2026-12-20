import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js';
import Project from '../models/Project.js';

let ioInstance = null;

const initSocket = (httpServer, allowedOrigins = []) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error('Socket CORS not allowed'), false);
      },
      credentials: true,
    },
  });

  // Authenticate socket connection via JWT token
  ioInstance.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : '');

      if (!rawToken || !process.env.JWT_SECRET) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Invalid authentication token'));
    }
  });

  ioInstance.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    try {
      const workspace = await Workspace.findOne({
        $or: [{ owner: socket.user._id }, { 'members.user': socket.user._id }],
      }).select('_id');

      if (workspace) {
        socket.join(`workspace:${workspace._id}`);
      }
    } catch {
      // Ignore room join lookup error
    }

    socket.on('join:project', async (projectId) => {
      try {
        if (!projectId) return;
        const hasAccess = await Project.exists({
          _id: projectId,
          $or: [{ owner: socket.user._id }, { members: socket.user._id }],
        });
        if (hasAccess) {
          socket.join(`project:${projectId}`);
        }
      } catch {
        // Ignore invalid project room join
      }
    });

    socket.on('leave:project', (projectId) => {
      if (projectId) {
        socket.leave(`project:${projectId}`);
      }
    });
  });

  return ioInstance;
};

const getIO = () => ioInstance;

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
};

const emitToWorkspace = (workspaceId, event, payload) => {
  if (!ioInstance || !workspaceId) return;
  ioInstance.to(`workspace:${String(workspaceId)}`).emit(event, payload);
};

const emitToProject = (projectId, event, payload) => {
  if (!ioInstance || !projectId) return;
  ioInstance.to(`project:${String(projectId)}`).emit(event, payload);
};

export { initSocket, getIO, emitToUser, emitToWorkspace, emitToProject };
