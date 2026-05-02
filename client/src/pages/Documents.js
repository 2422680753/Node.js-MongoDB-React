import React, { useState, useEffect, useRef } from 'react';
import { documentApi, chunkUploadApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

const Documents = () => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingFile, setUploadingFile] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [showAnnotationModal, setShowAnnotationModal] = useState(false);
  const [newAnnotation, setNewAnnotation] = useState('');
  
  const fileInputRef = useRef(null);
  const { user } = useAuth();

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const response = await documentApi.getMyDocuments();
      setDocuments(response.data);
    } catch (error) {
      console.error('获取文档列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      alert('文件大小不能超过100MB');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setUploadingFile(file.name);

    try {
      const result = await chunkUploadApi.uploadFileWithChunks(
        file, 
        null, 
        (progress) => {
          setUploadProgress(Math.round(progress));
        }
      );
      
      if (result.success) {
        fetchDocuments();
        alert(result.exists ? '文件已存在，跳过上传！' : '文档上传成功！');
      }
    } catch (error) {
      console.error('上传失败:', error);
      alert(error.response?.data?.message || '上传失败，请重试');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setUploadingFile(null);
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

  const handleDeleteDocument = async (doc) => {
    if (!confirm('确定要删除此文档吗？')) return;
    
    try {
      await documentApi.delete(doc._id);
      setDocuments(prev => prev.filter(d => d._id !== doc._id));
      if (selectedDocument?._id === doc._id) {
        setSelectedDocument(null);
      }
    } catch (error) {
      alert(error.response?.data?.message || '删除失败');
    }
  };

  const handleAddAnnotation = async () => {
    if (!selectedDocument || !newAnnotation.trim()) return;

    try {
      await documentApi.addAnnotation(selectedDocument._id, {
        content: newAnnotation,
        position: { start: 0, end: 0 }
      });
      
      const response = await documentApi.getById(selectedDocument._id);
      setSelectedDocument(response.data);
      setNewAnnotation('');
      setShowAnnotationModal(false);
      alert('标注添加成功！');
    } catch (error) {
      alert(error.response?.data?.message || '添加标注失败');
    }
  };

  const getFileIcon = (fileType) => {
    if (fileType?.includes('pdf')) return '📄';
    if (fileType?.includes('word') || fileType?.includes('document')) return '📝';
    if (fileType?.includes('excel') || fileType?.includes('spreadsheet')) return '📊';
    if (fileType?.includes('text')) return '📃';
    return '📄';
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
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
      <div className="flex justify-between items-center mb-4">
        <h1 className="page-title" style={{ margin: 0 }}>我的文档</h1>
        <button
          className="btn btn-primary"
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
          multiple
        />
      </div>

      {uploading && (
        <div className="card mb-4">
          <div className="flex justify-between items-center mb-2">
            <span>正在上传: {uploadingFile}</span>
            <span>{uploadProgress}%</span>
          </div>
          <div style={{ 
            width: '100%', 
            height: '10px', 
            backgroundColor: '#e5e7eb', 
            borderRadius: '5px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${uploadProgress}%`,
              height: '100%',
              backgroundColor: '#2563eb',
              borderRadius: '5px',
              transition: 'width 0.3s ease'
            }} />
          </div>
          <div className="text-muted text-center" style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
            支持分片上传和断点续传，大文件更稳定
          </div>
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <div>
          {documents.length === 0 ? (
            <div className="card text-center">
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📁</div>
              <p className="text-muted">暂无文档</p>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                支持上传 PDF、Word、Excel、文本等格式的法律文档
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {documents.map((doc) => (
                <div
                  key={doc._id}
                  className={`document-item ${selectedDocument?._id === doc._id ? 'active' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedDocument(doc)}
                >
                  <div className="document-info">
                    <div className="document-icon">{getFileIcon(doc.fileType)}</div>
                    <div className="document-details">
                      <h4 style={{ margin: 0, fontWeight: '600' }}>{doc.title}</h4>
                      <div className="document-meta">
                        {formatFileSize(doc.fileSize)} · {new Date(doc.createdAt).toLocaleDateString('zh-CN')}
                      </div>
                      {doc.annotations?.length > 0 && (
                        <div className="document-meta" style={{ color: '#2563eb' }}>
                          {doc.annotations.length} 条标注
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          {selectedDocument ? (
            <div className="card">
              <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
                <div>
                  <div className="flex items-center gap-2">
                    <div className="document-icon" style={{ width: '60px', height: '60px', fontSize: '2rem' }}>
                      {getFileIcon(selectedDocument.fileType)}
                    </div>
                    <div>
                      <h2 style={{ margin: 0 }}>{selectedDocument.title}</h2>
                      <div className="text-muted" style={{ marginTop: '0.5rem' }}>
                        {formatFileSize(selectedDocument.fileSize)} · 
                        版本 {selectedDocument.version} · 
                        {new Date(selectedDocument.createdAt).toLocaleDateString('zh-CN')}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn btn-primary"
                    onClick={() => handleDownloadDocument(selectedDocument)}
                  >
                    下载
                  </button>
                  {user?.role === 'lawyer' && (
                    <button
                      className="btn btn-outline"
                      onClick={() => setShowAnnotationModal(true)}
                    >
                      添加标注
                    </button>
                  )}
                  <button
                    className="btn btn-danger"
                    onClick={() => handleDeleteDocument(selectedDocument)}
                  >
                    删除
                  </button>
                </div>
              </div>

              {selectedDocument.description && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>描述</h4>
                  <p className="text-muted">{selectedDocument.description}</p>
                </div>
              )}

              {selectedDocument.annotations?.length > 0 && (
                <div>
                  <h4 style={{ marginBottom: '1rem' }}>标注与修改建议 ({selectedDocument.annotations.length})</h4>
                  <div style={{ display: 'grid', gap: '1rem' }}>
                    {selectedDocument.annotations.map((annotation, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '1rem',
                          backgroundColor: '#fef3c7',
                          borderLeft: '4px solid #f59e0b',
                          borderRadius: '0.25rem'
                        }}
                      >
                        <div style={{ marginBottom: '0.5rem', fontWeight: '600' }}>
                          标注 #{idx + 1}
                        </div>
                        <p style={{ margin: 0 }}>{annotation.content}</p>
                        <div className="text-muted" style={{ marginTop: '0.5rem', fontSize: '0.875rem' }}>
                          {annotation.userId?.fullName || '律师'} · 
                          {new Date(annotation.createdAt).toLocaleString('zh-CN')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedDocument.annotations?.length === 0 && (
                <div className="text-center p-4 text-muted">
                  暂无标注
                </div>
              )}
            </div>
          ) : (
            <div className="card text-center">
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>👆</div>
              <p className="text-muted">请选择一个文档查看详情</p>
            </div>
          )}
        </div>
      </div>

      {showAnnotationModal && selectedDocument && (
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
          <div className="card" style={{ width: '500px' }}>
            <div className="flex justify-between items-center" style={{ marginBottom: '1.5rem' }}>
              <h3>添加标注</h3>
              <button
                onClick={() => setShowAnnotationModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}
              >
                ×
              </button>
            </div>
            
            <div className="form-group">
              <label>标注内容</label>
              <textarea
                value={newAnnotation}
                onChange={(e) => setNewAnnotation(e.target.value)}
                placeholder="请输入修改建议或标注内容..."
                rows={5}
              />
            </div>
            
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowAnnotationModal(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAddAnnotation}
                disabled={!newAnnotation.trim()}
              >
                添加标注
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Documents;
