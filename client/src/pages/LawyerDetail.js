import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { lawyerApi, consultationApi, reviewApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const LawyerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  
  const [lawyer, setLawyer] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [consultationForm, setConsultationForm] = useState({
    title: '',
    description: '',
    category: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const categories = [
    '民事纠纷',
    '刑事辩护',
    '合同纠纷',
    '婚姻家庭',
    '劳动争议',
    '知识产权',
    '房产纠纷',
    '公司法务',
    '其他'
  ];

  useEffect(() => {
    fetchLawyerDetail();
    fetchReviews();
  }, [id]);

  const fetchLawyerDetail = async () => {
    try {
      const response = await lawyerApi.getById(id);
      setLawyer(response.data.lawyer);
    } catch (error) {
      console.error('获取律师详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await reviewApi.getByLawyer(id);
      setReviews(response.data.reviews);
    } catch (error) {
      console.error('获取律师评价失败:', error);
    }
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

  const handleConsultationSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const response = await consultationApi.create({
        ...consultationForm,
        lawyerId: lawyer._id
      });
      
      alert('咨询申请已提交！');
      setShowConsultationModal(false);
      navigate('/consultations');
    } catch (error) {
      alert(error.response?.data?.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <div className="container">
        <div className="card text-center">
          <p className="text-muted">律师不存在</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="card">
        <div className="flex items-center gap-4">
          <div className="lawyer-avatar" style={{ width: '120px', height: '120px', fontSize: '3rem' }}>
            {lawyer.userId?.fullName?.charAt(0)?.toUpperCase() || '律'}
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ marginBottom: '0.5rem' }}>{lawyer.userId?.fullName || '律师'}</h1>
            <div className="lawyer-specialization" style={{ marginBottom: '1rem' }}>
              {lawyer.specialization?.map((spec, idx) => (
                <span key={idx} className="specialization-tag">{spec}</span>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <div className="lawyer-rating" style={{ fontSize: '1.25rem' }}>
                {renderStars(lawyer.rating || 0)}
                <span style={{ marginLeft: '0.5rem', color: '#6b7280' }}>
                  {lawyer.rating?.toFixed(1) || 0} ({lawyer.reviewCount || 0}条评价)
                </span>
              </div>
              <div className="lawyer-rate" style={{ fontSize: '1.5rem' }}>
                ¥{lawyer.hourlyRate || 0}/小时
              </div>
            </div>
          </div>
          <div>
            {isAuthenticated && user?.role === 'user' && (
              <button
                className="btn btn-primary"
                style={{ fontSize: '1.1rem', padding: '0.75rem 2rem' }}
                onClick={() => setShowConsultationModal(true)}
              >
                发起咨询
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2" style={{ marginTop: '2rem' }}>
        <div>
          <div className="card">
            <h3 style={{ marginBottom: '1rem' }}>律师简介</h3>
            <p className="text-muted">
              {lawyer.bio || '暂无简介'}
            </p>
          </div>

          <div className="card mt-4">
            <h3 style={{ marginBottom: '1rem' }}>基本信息</h3>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <div className="flex justify-between">
                <span className="text-muted">执业年限</span>
                <span>{lawyer.experienceYears || 0} 年</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">所在地</span>
                <span>{lawyer.location || '未填写'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">语言</span>
                <span>{lawyer.languages?.join(', ') || '中文'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">执业证号</span>
                <span>{lawyer.licenseNumber || '未认证'}</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <h3 style={{ marginBottom: '1rem' }}>教育背景</h3>
            {lawyer.education?.length > 0 ? (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {lawyer.education.map((edu, idx) => (
                  <div key={idx}>
                    <div style={{ fontWeight: '600' }}>{edu.degree}</div>
                    <div className="text-muted">{edu.university} · {edu.year}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted">暂无教育信息</p>
            )}
          </div>

          <div className="card mt-4">
            <h3 style={{ marginBottom: '1rem' }}>职业认证</h3>
            {lawyer.certifications?.length > 0 ? (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {lawyer.certifications.map((cert, idx) => (
                  <div key={idx}>
                    <div style={{ fontWeight: '600' }}>{cert.name}</div>
                    <div className="text-muted">{cert.issuingAuthority}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted">暂无认证信息</p>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '2rem' }}>
        <h3 style={{ marginBottom: '1rem' }}>用户评价 ({lawyer.reviewCount || 0})</h3>
        {reviews.length > 0 ? (
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            {reviews.map((review) => (
              <div key={review._id} style={{ paddingBottom: '1.5rem', borderBottom: '1px solid #e5e7eb' }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="avatar">
                      {review.isAnonymous ? '匿' : review.userId?.fullName?.charAt(0)?.toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: '600' }}>
                        {review.isAnonymous ? '匿名用户' : review.userId?.fullName}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.875rem' }}>
                        {new Date(review.createdAt).toLocaleDateString('zh-CN')}
                      </div>
                    </div>
                  </div>
                  {renderStars(review.rating)}
                </div>
                {review.comment && (
                  <p style={{ marginTop: '0.75rem', color: '#4b5563' }}>{review.comment}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted text-center">暂无评价</p>
        )}
      </div>

      {showConsultationModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div className="card" style={{ width: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
              <h3>发起咨询</h3>
              <button
                onClick={() => setShowConsultationModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={handleConsultationSubmit}>
              <div className="form-group">
                <label>咨询标题</label>
                <input
                  type="text"
                  value={consultationForm.title}
                  onChange={(e) => setConsultationForm({ ...consultationForm, title: e.target.value })}
                  placeholder="请简要描述您的问题"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>咨询类别</label>
                <select
                  value={consultationForm.category}
                  onChange={(e) => setConsultationForm({ ...consultationForm, category: e.target.value })}
                  required
                >
                  <option value="">请选择类别</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>详细描述</label>
                <textarea
                  value={consultationForm.description}
                  onChange={(e) => setConsultationForm({ ...consultationForm, description: e.target.value })}
                  placeholder="请详细描述您的法律问题"
                  rows={5}
                  required
                />
              </div>
              
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowConsultationModal(false)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? '提交中...' : '提交申请'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LawyerDetail;
