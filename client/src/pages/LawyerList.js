import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { lawyerApi } from '../services/api';

const LawyerList = () => {
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    specialization: '',
    minRating: ''
  });

  const specializations = [
    '民事纠纷',
    '刑事辩护',
    '合同纠纷',
    '婚姻家庭',
    '劳动争议',
    '知识产权',
    '房产纠纷',
    '公司法务'
  ];

  useEffect(() => {
    fetchLawyers();
  }, [filters]);

  const fetchLawyers = async () => {
    try {
      const params = {};
      if (filters.search) params.search = filters.search;
      if (filters.specialization) params.specialization = filters.specialization;
      if (filters.minRating) params.minRating = filters.minRating;

      const response = await lawyerApi.getAll(params);
      setLawyers(response.data);
    } catch (error) {
      console.error('获取律师列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value
    });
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
      <h1 className="page-title">律师列表</h1>

      <div className="card mb-4">
        <div className="grid grid-cols-3">
          <div className="form-group">
            <label>搜索律师</label>
            <input
              type="text"
              name="search"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="输入律师姓名或用户名"
            />
          </div>
          <div className="form-group">
            <label>专业领域</label>
            <select
              name="specialization"
              value={filters.specialization}
              onChange={handleFilterChange}
            >
              <option value="">全部</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>最低评分</label>
            <select
              name="minRating"
              value={filters.minRating}
              onChange={handleFilterChange}
            >
              <option value="">全部</option>
              <option value="4">4星及以上</option>
              <option value="3">3星及以上</option>
              <option value="2">2星及以上</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading">
          <div className="spinner"></div>
        </div>
      ) : lawyers.length === 0 ? (
        <div className="card text-center">
          <p className="text-muted">暂无符合条件的律师</p>
        </div>
      ) : (
        <div className="grid grid-cols-2">
          {lawyers.map((lawyer) => (
            <Link
              key={lawyer._id}
              to={`/lawyers/${lawyer.userId?._id || lawyer._id}`}
              style={{ textDecoration: 'none' }}
            >
              <div className="lawyer-card" style={{ cursor: 'pointer' }}>
                <div className="lawyer-avatar">
                  {lawyer.userId?.fullName?.charAt(0)?.toUpperCase() || '律'}
                </div>
                <div className="lawyer-info">
                  <h3 className="lawyer-name">{lawyer.userId?.fullName || '律师'}</h3>
                  <div className="lawyer-specialization">
                    {lawyer.specialization?.slice(0, 3).map((spec, idx) => (
                      <span key={idx} className="specialization-tag">{spec}</span>
                    ))}
                  </div>
                  <div style={{ marginTop: '0.5rem', color: '#6b7280' }}>
                    执业 {lawyer.experienceYears || 0} 年
                    {lawyer.location && ` · ${lawyer.location}`}
                  </div>
                  <div className="flex items-center justify-between" style={{ marginTop: '0.5rem' }}>
                    <div className="lawyer-rating">
                      {renderStars(lawyer.rating || 0)}
                      <span style={{ marginLeft: '0.5rem' }}>({lawyer.reviewCount || 0})</span>
                    </div>
                    <div className="lawyer-rate">¥{lawyer.hourlyRate || 0}/小时</div>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default LawyerList;
