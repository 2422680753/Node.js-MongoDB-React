import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { consultationApi, lawyerApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const Consultations = () => {
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchConsultations();
  }, [user]);

  const fetchConsultations = async () => {
    try {
      let response;
      if (user?.role === 'lawyer') {
        response = await lawyerApi.getMyConsultations();
      } else {
        response = await consultationApi.getMyConsultations();
      }
      setConsultations(response.data);
    } catch (error) {
      console.error('获取咨询记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { label: '待处理', color: '#f59e0b', bg: '#fef3c7' },
      active: { label: '进行中', color: '#2563eb', bg: '#dbeafe' },
      completed: { label: '已完成', color: '#10b981', bg: '#d1fae5' },
      cancelled: { label: '已取消', color: '#6b7280', bg: '#f3f4f6' }
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span style={{
        padding: '0.25rem 0.75rem',
        borderRadius: '1rem',
        fontSize: '0.875rem',
        fontWeight: '500',
        backgroundColor: config.bg,
        color: config.color
      }}>
        {config.label}
      </span>
    );
  };

  const filteredConsultations = consultations.filter((c) => {
    if (filter === 'all') return true;
    return c.status === filter;
  });

  const handleStartChat = (consultationId) => {
    navigate(`/chat/${consultationId}`);
  };

  const handleUpdateStatus = async (consultationId, status) => {
    try {
      await consultationApi.updateStatus(consultationId, status);
      fetchConsultations();
    } catch (error) {
      alert(error.response?.data?.message || '操作失败');
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="page-title">我的咨询</h1>

      <div className="card mb-4">
        <div className="flex gap-2">
          <button
            className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter('all')}
          >
            全部
          </button>
          <button
            className={`btn ${filter === 'pending' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter('pending')}
          >
            待处理
          </button>
          <button
            className={`btn ${filter === 'active' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter('active')}
          >
            进行中
          </button>
          <button
            className={`btn ${filter === 'completed' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter('completed')}
          >
            已完成
          </button>
        </div>
      </div>

      {filteredConsultations.length === 0 ? (
        <div className="card text-center">
          <p className="text-muted">暂无咨询记录</p>
          <div style={{ marginTop: '1rem' }}>
            <Link to="/lawyers" className="btn btn-primary">
              查找律师
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {filteredConsultations.map((consultation) => (
            <div key={consultation._id} className="card">
              <div className="flex justify-between items-start">
                <div style={{ flex: 1 }}>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 style={{ margin: 0 }}>{consultation.title}</h3>
                    {getStatusBadge(consultation.status)}
                  </div>
                  
                  {consultation.category && (
                    <span className="specialization-tag" style={{ marginBottom: '0.5rem' }}>
                      {consultation.category}
                    </span>
                  )}
                  
                  {consultation.description && (
                    <p className="text-muted" style={{ marginTop: '0.5rem' }}>
                      {consultation.description.length > 100
                        ? consultation.description.substring(0, 100) + '...'
                        : consultation.description}
                    </p>
                  )}
                  
                  <div className="flex gap-4 mt-2" style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                    <div>
                      {user?.role === 'user'
                        ? `律师: ${consultation.lawyerId?.userId?.fullName || '未知'}`
                        : `用户: ${consultation.userId?.fullName || '未知'}`}
                    </div>
                    <div>
                      创建时间: {new Date(consultation.createdAt).toLocaleDateString('zh-CN')}
                    </div>
                    {consultation.duration && (
                      <div>
                        时长: {Math.round(consultation.duration)} 分钟
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {(consultation.status === 'active' || consultation.status === 'pending') && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleStartChat(consultation._id)}
                    >
                      开始聊天
                    </button>
                  )}

                  {user?.role === 'lawyer' && consultation.status === 'pending' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleUpdateStatus(consultation._id, 'active')}
                    >
                      接受咨询
                    </button>
                  )}

                  {user?.role === 'lawyer' && consultation.status === 'active' && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleUpdateStatus(consultation._id, 'completed')}
                    >
                      结束咨询
                    </button>
                  )}

                  {consultation.status === 'completed' && !consultation.hasReviewed && user?.role === 'user' && (
                    <Link
                      to={`/lawyers/${consultation.lawyerId?.userId?._id}`}
                      className="btn btn-outline"
                    >
                      评价律师
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Consultations;
