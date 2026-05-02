import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      const token = localStorage.getItem('token');
      
      socketRef.current = io('http://localhost:5000', {
        auth: { token }
      });

      socketRef.current.on('connect', () => {
        console.log('Socket连接成功');
        setConnected(true);
      });

      socketRef.current.on('disconnect', () => {
        console.log('Socket连接断开');
        setConnected(false);
      });

      socketRef.current.on('connect_error', (error) => {
        console.error('Socket连接错误:', error);
        setConnected(false);
      });

      return () => {
        if (socketRef.current) {
          socketRef.current.disconnect();
        }
      };
    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
    }
  }, [isAuthenticated, user]);

  const joinRoom = (roomId) => {
    if (socketRef.current) {
      socketRef.current.emit('join_room', roomId);
    }
  };

  const leaveRoom = (roomId) => {
    if (socketRef.current) {
      socketRef.current.emit('leave_room', roomId);
    }
  };

  const sendMessage = (data) => {
    if (socketRef.current) {
      socketRef.current.emit('send_message', data);
    }
  };

  const markAsRead = (messageId) => {
    if (socketRef.current) {
      socketRef.current.emit('mark_read', { messageId });
    }
  };

  const startTyping = (roomId) => {
    if (socketRef.current) {
      socketRef.current.emit('typing', { roomId });
    }
  };

  const stopTyping = (roomId) => {
    if (socketRef.current) {
      socketRef.current.emit('stop_typing', { roomId });
    }
  };

  const on = (event, callback) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback);
    }
  };

  const off = (event, callback) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback);
    }
  };

  const value = {
    socket: socketRef.current,
    connected,
    joinRoom,
    leaveRoom,
    sendMessage,
    markAsRead,
    startTyping,
    stopTyping,
    on,
    off,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
