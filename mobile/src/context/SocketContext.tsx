import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_BASE } from '../services/api';

export interface MobileNotification {
  id: string;
  type: 'match' | 'connection' | 'accepted' | 'relationship';
  title: string;
  message: string;
  timestamp: Date;
  data: any;
}

interface SocketContextType {
  socket: Socket | null;
  notifications: MobileNotification[];
  clearNotification: (id: string) => void;
  clearAllNotifications: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [notifications, setNotifications] = useState<MobileNotification[]>([]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      setNotifications([]);
      return;
    }

    const socketUrl = API_BASE.replace(/\/api\/?$/, '');
    const newSocket = io(socketUrl, {
      query: { userId: user.id },
      transports: ['websocket', 'polling']
    });

    newSocket.on('match:found', (data: any) => {
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}-${Math.random()}`,
          type: 'match',
          title: 'New Member Match Found!',
          message: `Potential ${data.score}% match for ${data.yourMember?.firstName || ''} ${data.yourMember?.lastName || ''} with ${data.otherUser?.name || 'another user'}.`,
          timestamp: new Date(),
          data
        },
        ...prev
      ]);
    });

    newSocket.on('connection:requested', (data: any) => {
      const relation = (data.relationType || 'FAMILY').toLowerCase();
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}-${Math.random()}`,
          type: 'connection',
          title: 'Connection Request',
          message: `${data.requester?.name || 'Someone'} wants to connect with you as ${relation}.`,
          timestamp: new Date(),
          data
        },
        ...prev
      ]);
    });

    newSocket.on('connection:accepted', (data: any) => {
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}-${Math.random()}`,
          type: 'accepted',
          title: 'Connection Accepted!',
          message: `${data.acceptedBy?.name || 'Your connection'} accepted your request${data.kinshipTitle ? `: ${data.kinshipTitle}` : ''}.`,
          timestamp: new Date(),
          data
        },
        ...prev
      ]);
    });

    newSocket.on('relationship:requested', (data: any) => {
      const role = (data.role || 'relative').toLowerCase();
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}-${Math.random()}`,
          type: 'relationship',
          title: 'Family Relationship Request',
          message: `${data.requester?.name || 'Someone'} wants to link you in their tree as ${role}.`,
          timestamp: new Date(),
          data
        },
        ...prev
      ]);
    });

    newSocket.on('relationship:accepted', (data: any) => {
      const role = (data.role || 'relative').toLowerCase();
      setNotifications(prev => [
        {
          id: `notif-${Date.now()}-${Math.random()}`,
          type: 'accepted',
          title: 'Family Relationship Confirmed!',
          message: `${data.acceptedBy?.name || 'Your connection'} accepted your ${role} link.`,
          timestamp: new Date(),
          data
        },
        ...prev
      ]);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user?.id]);

  const clearNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  return (
    <SocketContext.Provider value={{ socket, notifications, clearNotification, clearAllNotifications }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = (): SocketContextType => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within a SocketProvider');
  return ctx;
};
