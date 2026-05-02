import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { lawyerApi, consultationApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const LawyerDashboard = () => {
  const { user, lawyerInfo } = useAuth();
  const navigate = useNavigate();
  
  const [consultations, setConsultations] = useState([]);
  const [stats, setStats] = useState({
    totalConsultations: 0,
    pendingConsultations: 0,
    activeConsultations: 0,
    completedConsultations: 0,
    totalReviews: 0,
    averageRating: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const consultationsRes = await lawyerApi.getMyConsultations();
      const consultations = consultationsRes.data;
      
      setConsultations(consultations);
      
      const pending = consultations.filter(c => c.status === 'pending').length;
      const active = consultations.filter(c => c.status === 'active').length;
      const completed = consultations.filter(c => c.status === 'completed').length;
      
      setStats({
        totalConsultations: consultations.length,
        pendingConsultations: pending,
        activeConsultations: active,
        completedConsultations: completed,
        totalReviews: lawyerInfo?.reviewCount || 0,
        averageRating: lawyerInfo?.rating || 0
      });
    } catch (error) {
      console.error('获取工作台数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptConsultation = async (consultationId) => {
    try {
      await consultationApi.updateStatus(consultationId, 'active');
      fetchDashboardData();
      alert('咨询已接受！');
    } catch (error) {
      alert(error.response?.data?.message || '操作失败');
    }
  };

  const handleStartChat = (consultationId) => {
    navigate(`/chat/${consultationId}`);
  };

  const handleCompleteConsultation = async (consultationId) => {
    try {
      await consultationApi.updateStatus(consultationId, 'completed');
      fetchDashboardData();
      alert('咨询已结束！');
    } catch (error) {
      alert(error.response?.data?.message || '操作失败');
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

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <span key={i} className={i <= rating ? 'star filled' : 'star'}>
          ★
        </span>
      );
    }
    return <div className="stars">{stars}</div>;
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
      <div className="flex justify-between items-center" style={{ marginBottom: '2rem' }}>
        <h1 className="page-title" style={{ margin: 0 }}>律师工作台</h1>
        <Link to="/profile" className="btn btn-outline">
          编辑资料
        </Link>
      </div>

      <div className="card" style={{ marginBottom: '2rem' }}>
        <div className="flex items-center gap-4">
          <div className="avatar" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
            {user?.fullName?.charAt(0)?.toUpperCase() || '律'}
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ marginBottom: '0.5rem' }}>{user?.fullName}</h2>
            <div className="lawyer-specialization" style={{ marginBottom: '0.5rem' }}>
              {lawyerInfo?.specialization?.slice(0, 4).map((spec, idx) => (
                <span key={idx} className="specialization-tag">{spec}</span>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <div>
                {renderStars(stats.averageRating)}
                <span style={{ marginLeft: '0.5rem' }}>
                  {stats.averageRating?.toFixed(1) || 0} ({stats.totalReviews}条评价)
                </span>
              </div>
              <div style={{ color: '#2563eb', fontWeight: '600' }}>
                ¥{lawyerInfo?.hourlyRate || 0}/小时
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4" style={{ marginBottom: '2rem' }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: '700', color: '#2563eb' }}>
            {stats.totalConsultations}
          </div>
          <div className="text-muted">总咨询数</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: '700', color: '#f59e0b' }}>
            {stats.pendingConsultations}
          </div>
          <div className="text-muted">待处理</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: '700', color: '#10b981' }}>
            {stats.activeConsultations}
          </div>
          <div className="text-muted">进行中</div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', fontWeight: '700', color: '#6b7280' }}>
            {stats.completedConsultations}
          </div>
          <div className="text-muted">已完成</div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginBottom: '1.5rem' }}>咨询列表</h2>
        
        {consultations.length === 0 ? (
          <div className="text-center p-4 text-muted">
            暂无咨询记录
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {consultations.slice(0, 10).map((consultation) => (
              <div key={consultation._id} className="document-item">
                <div className="flex items-center gap-3" style={{ flex: 1 }}>
                  <div className="avatar">
                    {consultation.userId?.fullName?.charAt(0)?.toUpperCase() || '用'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 style={{ margin: 0 }}>{consultation.title}</h4>
                      {getStatusBadge(consultation.status)}
                    </div>
                    <div className="text-muted" style={{ marginTop: '0.25rem' }}>
                      用户: {consultation.userId?.fullName || '未知'} · 
                      创建时间: {new Date(consultation.createdAt).toLocaleDateString('zh-CN')}
                    </div>
                    {consultation.description && (
                      <p className="text-muted" style={{ marginTop: '0.5rem', marginBottom: 0, fontSize: '0.875rem' }}>
                        {consultation.description.length > 50
                          ? consultation.description.substring(0, 50) + '...'
                          : consultation.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  {consultation.status === 'pending' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleAcceptConsultation(consultation._id)}
                    >
                      接受咨询
                    </button>
                  )}

                  {(consultation.status === 'active' || consultation.status === 'pending') && (
                    <button
                      className="btn btn-outline"
                      onClick={() => handleStartChat(consultation._id)}
                    >
                      开始聊天
                    </button>
                  )}

                  {consultation.status === 'active' && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleCompleteConsultation(consultation._id)}
                    >
                      结束咨询
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {consultations.length > 10 && (
          <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
            <Link to="/consultations" className="btn btn-outline">
              查看全部咨询
            </Link>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: '2rem' }}>
        <h2 style={{ marginBottom: '1rem' }}>快速操作</h2>
        <div className="grid grid-cols-3">
          <Link to="/consultations" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ textAlign: 'center', cursor: 'pointer' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>💬</div>
              <div>管理咨询</div>
            </div>
          </Link>
          <Link to="/documents" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ textAlign: 'center', cursor: 'pointer' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📄</div>
              <div>文档管理</div>
            </div>
          </Link>
          <Link to="/profile" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ textAlign: 'center', cursor: 'pointer' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚙️</div>
              <div>设置资料</div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LawyerDashboard;
