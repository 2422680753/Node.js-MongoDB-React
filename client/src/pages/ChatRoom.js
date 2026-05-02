import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { messageApi, consultationApi, documentApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const ChatRoom = () => {
  const { consultationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { connected, joinRoom, leaveRoom, sendMessage, on, off } = useSocket();

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [consultation, setConsultation] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDocumentUpload, setShowDocumentUpload] = useState(false);
  const [uploading, setUploading] = useState(false);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchConsultationData();
    
    if (connected && consultationId) {
      joinRoom(consultationId);
      
      on('new_message', handleNewMessage);
      on('message_read', handleMessageRead);
      on('user_joined', handleUserJoined);
      on('user_left', handleUserLeft);
      
      return () => {
        leaveRoom(consultationId);
        off('new_message', handleNewMessage);
        off('message_read', handleMessageRead);
        off('user_joined', handleUserJoined);
        off('user_left', handleUserLeft);
      };
    }
  }, [connected, consultationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchConsultationData = async () => {
    try {
      const [consultationRes, messagesRes, documentsRes] = await Promise.all([
        consultationApi.getById(consultationId),
        messageApi.getByConsultation(consultationId),
        documentApi.getByConsultation(consultationId)
      ]);
      
      setConsultation(consultationRes.data);
      setMessages(messagesRes.data);
      setDocuments(documentsRes.data);
    } catch (error) {
      console.error('获取咨询数据失败:', error);
      alert('无法获取咨询数据');
      navigate('/consultations');
    } finally {
      setLoading(false);
    }
  };

  const handleNewMessage = (data) => {
    setMessages(prev => [...prev, data.message]);
  };

  const handleMessageRead = (data) => {
    setMessages(prev =>
      prev.map(msg =>
        msg._id === data.messageId ? { ...msg, isRead: true, readAt: data.readAt } : msg
      )
    );
  };

  const handleUserJoined = (data) => {
    console.log('用户加入:', data);
  };

  const handleUserLeft = (data) => {
    console.log('用户离开:', data);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const receiverId = user.role === 'user'
      ? consultation?.lawyerId?.userId
      : consultation?.userId;

    sendMessage({
      roomId: consultationId,
      receiverId,
      content: newMessage,
      type: 'text'
    });

    setNewMessage('');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('document', file);
    formData.append('consultationId', consultationId);
    formData.append('title', file.name);

    try {
      const response = await documentApi.upload(formData);
      setDocuments(prev => [...prev, response.data.document]);
      
      const receiverId = user.role === 'user'
        ? consultation?.lawyerId?.userId
        : consultation?.userId;

      sendMessage({
        roomId: consultationId,
        receiverId,
        content: `上传了文档: ${file.name}`,
        type: 'file'
      });

      alert('文档上传成功！');
    } catch (error) {
      alert(error.response?.data?.message || '上传失败');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDownloadDocument = (doc) => {
    const link = document.createElement('a');
    link.href = documentApi.download(doc._id);
    link.download = doc.originalName || doc.title;
    link.click();
  };

  const getOtherPartyName = () => {
    if (!consultation) return '';
    if (user.role === 'user') {
      return consultation.lawyerId?.userId?.fullName || '律师';
    }
    return consultation.userId?.fullName || '用户';
  };

  const getOtherPartyAvatar = () => {
    return getOtherPartyName().charAt(0).toUpperCase();
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="chat-container">
      <div className="chat-sidebar">
        <div className="chat-sidebar-header">
          <h3>咨询文档</h3>
          <button
            className="btn btn-primary"
            style={{ fontSize: '0.875rem', padding: '0.375rem 0.75rem' }}
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? '上传中...' : '+ 上传文档'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
            accept=".pdf,.doc,.docx,.txt,.rtf,.xls,.xlsx"
          />
        </div>
        <div className="chat-sidebar-content">
          {documents.length === 0 ? (
            <div className="text-center p-4 text-muted">
              暂无文档
            </div>
          ) : (
            documents.map((doc) => (
              <div key={doc._id} className="document-item">
                <div className="document-info">
                  <div className="document-icon">📄</div>
                  <div className="document-details">
                    <h4>{doc.title}</h4>
                    <div className="document-meta">
                      {new Date(doc.createdAt).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                </div>
                <button
                  className="btn btn-outline"
                  style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                  onClick={() => handleDownloadDocument(doc)}
                >
                  下载
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="chat-main">
        <div className="chat-header">
          <div className="flex items-center gap-2">
            <div className="avatar">{getOtherPartyAvatar()}</div>
            <div>
              <div style={{ fontWeight: '600' }}>{getOtherPartyName()}</div>
              <div className="text-muted" style={{ fontSize: '0.875rem' }}>
                {connected ? '在线' : '离线'}
              </div>
            </div>
          </div>
        </div>

        <div className="chat-messages">
          {messages.map((msg) => {
            const isSent = msg.senderId?._id === user._id || msg.senderId === user._id;
            return (
              <div key={msg._id} className={`message ${isSent ? 'sent' : 'received'}`}>
                <div className="message-content">
                  <div>{msg.content}</div>
                  <div className="flex justify-between items-center">
                    <div className="message-time">
                      {new Date(msg.createdAt).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    {isSent && msg.isRead && (
                      <div className="message-time" style={{ marginLeft: '0.5rem' }}>已读</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input">
          <form onSubmit={handleSendMessage}>
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="输入消息..."
              disabled={!connected}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!connected || !newMessage.trim()}
            >
              发送
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChatRoom;
