import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Header = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="header">
      <div className="container">
        <div className="header-content">
          <Link to="/" className="logo">
            法律咨询平台
          </Link>
          
          <nav className="nav-links">
            <Link to="/">首页</Link>
            <Link to="/lawyers">律师列表</Link>
            
            {isAuthenticated ? (
              <>
                <Link to="/consultations">我的咨询</Link>
                <Link to="/documents">我的文档</Link>
                
                {user?.role === 'lawyer' && (
                  <Link to="/lawyer/dashboard">律师工作台</Link>
                )}
                
                <Link to="/profile">
                  <div className="avatar">
                    {user?.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                </Link>
                
                <button className="btn btn-outline" onClick={handleLogout}>
                  退出登录
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline">
                  登录
                </Link>
                <Link to="/register" className="btn btn-primary">
                  注册
                </Link>
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
