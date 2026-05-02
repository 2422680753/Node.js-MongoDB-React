import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { lawyerApi } from '../services/api';

const Profile = () => {
  const { user, lawyerInfo, updateProfile } = useAuth();
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || ''
  });
  const [lawyerFormData, setLawyerFormData] = useState({
    licenseNumber: lawyerInfo?.licenseNumber || '',
    specialization: lawyerInfo?.specialization || [],
    experienceYears: lawyerInfo?.experienceYears || 0,
    hourlyRate: lawyerInfo?.hourlyRate || 0,
    bio: lawyerInfo?.bio || '',
    languages: lawyerInfo?.languages || [],
    location: lawyerInfo?.location || ''
  });
  const [selectedSpecializations, setSelectedSpecializations] = useState(lawyerInfo?.specialization || []);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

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

  const languages = [
    '中文',
    '英语',
    '日语',
    '韩语',
    '法语',
    '德语'
  ];

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleLawyerChange = (e) => {
    const { name, value, type } = e.target;
    setLawyerFormData({
      ...lawyerFormData,
      [name]: type === 'number' ? Number(value) : value
    });
  };

  const handleSpecializationToggle = (spec) => {
    setSelectedSpecializations(prev => {
      if (prev.includes(spec)) {
        return prev.filter(s => s !== spec);
      }
      return [...prev, spec];
    });
  };

  const handleLanguageToggle = (lang) => {
    setLawyerFormData(prev => {
      const languages = prev.languages || [];
      if (languages.includes(lang)) {
        return { ...prev, languages: languages.filter(l => l !== lang) };
      }
      return { ...prev, languages: [...languages, lang] };
    });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    const result = await updateProfile(formData);
    
    if (result.success) {
      setMessage({ type: 'success', text: '个人信息更新成功！' });
    } else {
      setMessage({ type: 'error', text: result.message });
    }
    
    setSaving(false);
  };

  const handleSaveLawyerProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      await lawyerApi.updateProfile({
        ...lawyerFormData,
        specialization: selectedSpecializations
      });
      setMessage({ type: 'success', text: '律师资料更新成功！' });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || '更新失败' });
    }
    
    setSaving(false);
  };

  if (!user) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="page-title">个人资料</h1>

      {message.text && (
        <div className={`alert alert-${message.type === 'success' ? 'success' : 'error'}`}>
          {message.text}
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: user.role === 'lawyer' ? '1fr 1fr' : '1fr' }}>
        <div>
          <div className="card">
            <h2 style={{ marginBottom: '1.5rem' }}>基本信息</h2>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
              <div className="avatar" style={{ width: '80px', height: '80px', fontSize: '2rem' }}>
                {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div>
                <div style={{ fontWeight: '600', fontSize: '1.25rem' }}>{user.username}</div>
                <div className="text-muted">{user.email}</div>
                <div className="specialization-tag" style={{ marginTop: '0.5rem', display: 'inline-block' }}>
                  {user.role === 'lawyer' ? '律师' : user.role === 'admin' ? '管理员' : '普通用户'}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label>真实姓名</label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />
              </div>
              
              <div className="form-group">
                <label>手机号</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="请输入手机号"
                />
              </div>
              
              <div className="form-group">
                <label>邮箱</label>
                <input
                  type="email"
                  value={user.email}
                  disabled
                  className="text-muted"
                />
                <div className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
                  邮箱不可修改
                </div>
              </div>
              
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? '保存中...' : '保存修改'}
              </button>
            </form>
          </div>
        </div>

        {user.role === 'lawyer' && (
          <div>
            <div className="card">
              <h2 style={{ marginBottom: '1.5rem' }}>律师资料</h2>
              
              {lawyerInfo?.isVerified && (
                <div className="alert alert-success">
                  ✓ 您的律师身份已通过认证
                </div>
              )}
              
              {!lawyerInfo?.isVerified && (
                <div className="alert alert-info">
                  ⓘ 请完善您的律师资料以便进行认证
                </div>
              )}

              <form onSubmit={handleSaveLawyerProfile}>
                <div className="form-group">
                  <label>执业证号</label>
                  <input
                    type="text"
                    name="licenseNumber"
                    value={lawyerFormData.licenseNumber}
                    onChange={handleLawyerChange}
                    placeholder="请输入执业证号"
                    required
                  />
                </div>
                
                <div className="form-group">
                  <label>专业领域</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                    {specializations.map((spec) => (
                      <label
                        key={spec}
                        style={{
                          padding: '0.5rem 1rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '1rem',
                          cursor: 'pointer',
                          backgroundColor: selectedSpecializations.includes(spec) ? '#dbeafe' : 'white',
                          borderColor: selectedSpecializations.includes(spec) ? '#2563eb' : '#d1d5db',
                          color: selectedSpecializations.includes(spec) ? '#1e40af' : 'inherit'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedSpecializations.includes(spec)}
                          onChange={() => handleSpecializationToggle(spec)}
                          style={{ display: 'none' }}
                        />
                        {spec}
                      </label>
                    ))}
                  </div>
                </div>
                
                <div className="grid grid-cols-2">
                  <div className="form-group">
                    <label>执业年限</label>
                    <input
                      type="number"
                      name="experienceYears"
                      value={lawyerFormData.experienceYears}
                      onChange={handleLawyerChange}
                      min="0"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>小时费率 (元)</label>
                    <input
                      type="number"
                      name="hourlyRate"
                      value={lawyerFormData.hourlyRate}
                      onChange={handleLawyerChange}
                      min="0"
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>所在地</label>
                  <input
                    type="text"
                    name="location"
                    value={lawyerFormData.location}
                    onChange={handleLawyerChange}
                    placeholder="例如：北京市朝阳区"
                  />
                </div>
                
                <div className="form-group">
                  <label>语言能力</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                    {languages.map((lang) => (
                      <label
                        key={lang}
                        style={{
                          padding: '0.5rem 1rem',
                          border: '1px solid #d1d5db',
                          borderRadius: '1rem',
                          cursor: 'pointer',
                          backgroundColor: lawyerFormData.languages?.includes(lang) ? '#dbeafe' : 'white',
                          borderColor: lawyerFormData.languages?.includes(lang) ? '#2563eb' : '#d1d5db',
                          color: lawyerFormData.languages?.includes(lang) ? '#1e40af' : 'inherit'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={lawyerFormData.languages?.includes(lang)}
                          onChange={() => handleLanguageToggle(lang)}
                          style={{ display: 'none' }}
                        />
                        {lang}
                      </label>
                    ))}
                  </div>
                </div>
                
                <div className="form-group">
                  <label>个人简介</label>
                  <textarea
                    name="bio"
                    value={lawyerFormData.bio}
                    onChange={handleLawyerChange}
                    rows={4}
                    placeholder="请介绍您的专业背景和擅长领域..."
                  />
                </div>
                
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? '保存中...' : '保存律师资料'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;
