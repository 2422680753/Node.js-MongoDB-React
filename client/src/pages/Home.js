import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { lawyerApi } from '../services/api';

const Home = () => {
  const [featuredLawyers, setFeaturedLawyers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeaturedLawyers();
  }, []);

  const fetchFeaturedLawyers = async () => {
    try {
      const response = await lawyerApi.getAll({ minRating: 4 });
      setFeaturedLawyers(response.data.slice(0, 6));
    } catch (error) {
      console.error('获取推荐律师失败:', error);
    } finally {
      setLoading(false);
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

  return (
    <div className="container">
      <section style={{ textAlign: 'center', padding: '4rem 0' }}>
        <h1 style={{ fontSize: '3rem', marginBottom: '1rem', color: '#1e40af' }}>
          专业法律咨询平台
        </h1>
        <p style={{ fontSize: '1.25rem', color: '#6b7280', marginBottom: '2rem', maxWidth: '600px', margin: '0 auto 2rem' }}>
          连接用户与专业律师，提供在线法律咨询、文档审核和法律意见服务
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <Link to="/lawyers" className="btn btn-primary" style={{ fontSize: '1.1rem', padding: '0.75rem 2rem' }}>
            查找律师
          </Link>
          <Link to="/register" className="btn btn-outline" style={{ fontSize: '1.1rem', padding: '0.75rem 2rem' }}>
            免费注册
          </Link>
        </div>
      </section>

      <section style={{ padding: '3rem 0' }}>
        <h2 className="page-title" style={{ textAlign: 'center' }}>我们的服务</h2>
        <div className="grid grid-cols-3">
          <div className="card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>💬</div>
            <h3 style={{ marginBottom: '0.5rem' }}>实时文字咨询</h3>
            <p className="text-muted">与律师实时在线交流，获取即时法律建议</p>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📄</div>
            <h3 style={{ marginBottom: '0.5rem' }}>文档审核</h3>
            <p className="text-muted">上传合同、协议等法律文档，律师在线审核并标注修改建议</p>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⭐</div>
            <h3 style={{ marginBottom: '0.5rem' }}>专业律师团队</h3>
            <p className="text-muted">经过认证的专业律师，提供可靠的法律咨询服务</p>
          </div>
        </div>
      </section>

      <section style={{ padding: '3rem 0' }}>
        <h2 className="page-title" style={{ textAlign: 'center' }}>推荐律师</h2>
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="grid grid-cols-3">
            {featuredLawyers.map((lawyer) => (
              <Link 
                key={lawyer._id} 
                to={`/lawyers/${lawyer.userId?._id || lawyer._id}`}
                style={{ textDecoration: 'none' }}
              >
                <div className="card" style={{ height: '100%' }}>
                  <div className="lawyer-card" style={{ flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                    <div className="lawyer-avatar" style={{ width: '100px', height: '100px', fontSize: '2rem' }}>
                      {lawyer.userId?.fullName?.charAt(0)?.toUpperCase() || '律'}
                    </div>
                    <div className="lawyer-info">
                      <h3 className="lawyer-name">{lawyer.userId?.fullName || '律师'}</h3>
                      <div className="lawyer-specialization" style={{ justifyContent: 'center' }}>
                        {lawyer.specialization?.slice(0, 2).map((spec, idx) => (
                          <span key={idx} className="specialization-tag">{spec}</span>
                        ))}
                      </div>
                      <div className="lawyer-rating">
                        {renderStars(lawyer.rating || 0)}
                        <span style={{ marginLeft: '0.5rem' }}>({lawyer.reviewCount || 0}评价)</span>
                      </div>
                      <div className="lawyer-rate">¥{lawyer.hourlyRate || 0}/小时</div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <Link to="/lawyers" className="btn btn-primary">
            查看更多律师
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Home;
