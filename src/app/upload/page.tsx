'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-path';

interface Persona {
  id: string;
  name: string;
  description: string | null;
  avatarEmoji: string | null;
  personality: string;
}

interface ImageItem {
  file: File;
  preview: string;
}

export default function UploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [description, setDescription] = useState('');
  const [background, setBackground] = useState('');
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersona, setSelectedPersona] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const isWorking = uploading || processing;

  useEffect(() => {
    fetch(api('/api/personas'))
      .then(res => res.json())
      .then(data => {
        setPersonas(data.personas || []);
        if (data.personas?.length > 0) {
          setSelectedPersona(data.personas[0].id);
        }
      });
  }, []);

  const addImages = useCallback((newFiles: File[]) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024;
    const errors: string[] = [];

    const validFiles = newFiles.filter(f => {
      if (!allowedTypes.includes(f.type)) {
        errors.push(`${f.name} format not supported`);
        return false;
      }
      if (f.size > maxSize) {
        errors.push(`${f.name} exceeds 5MB`);
        return false;
      }
      return true;
    });

    if (errors.length > 0) {
      setError(errors.join('; '));
    } else {
      setError('');
    }

    const newItems: ImageItem[] = validFiles.map(file => ({
      file,
      preview: URL.createObjectURL(file),
    }));

    setImages(prev => [...prev, ...newItems]);
  }, []);

  const removeImage = (index: number) => {
    setImages(prev => {
      const item = prev[index];
      if (item) URL.revokeObjectURL(item.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) addImages(files);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 粘贴图片
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        addImages(imageFiles);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [addImages]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length > 0) addImages(files);
  };

  const handleSubmit = async () => {
    if (images.length === 0) {
      setError('请先上传图片');
      return;
    }

    setUploading(true);
    const countText = images.length > 1 ? `${images.length}张` : '';
    setProgress(`正在上传${countText}图片...`);

    try {
      const formData = new FormData();
      images.forEach(img => formData.append('file', img.file));

      const uploadRes = await fetch(api('/api/upload'), {
        method: 'POST',
        body: formData,
      });

      if (!uploadRes.ok) {
        const text = await uploadRes.text();
        let msg = `上传失败(${uploadRes.status})`;
        try { msg = JSON.parse(text).error || msg; } catch {}
        throw new Error(msg);
      }

      const uploadData = await uploadRes.json();
      const urls: string[] = uploadData.urls || [uploadData.url];

      setProgress('AI正在分析图片,请稍候...');
      setProcessing(true);

      const evalRes = await fetch(api('/api/generate-evaluation'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrls: urls,
          description: description || undefined,
          background: background || undefined,
          personaId: selectedPersona,
        }),
      });

      if (!evalRes.ok) {
        const text = await evalRes.text();
        let msg = `评价生成失败(${evalRes.status})`;
        try { msg = JSON.parse(text).error || msg; } catch {}
        throw new Error(msg);
      }

      const { postId } = await evalRes.json();
      router.push(`/post/${postId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败,请稍后重试');
      setProcessing(false);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    return () => {
      images.forEach(img => URL.revokeObjectURL(img.preview));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">上传聊天截图</h1>
        <p className="text-gray-500">让AI帮你评评理,犀利点评不容错过</p>
      </div>

      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
        {/* 图片上传区域 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            聊天截图 <span className="text-red-500">*</span>
            <span className="text-gray-400 text-xs ml-2">支持多张,可直接粘贴(Ctrl+V)</span>
          </label>

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
              {images.map((img, index) => (
                <div key={index} className="relative rounded-xl overflow-hidden border border-gray-200 group">
                  <img
                    src={img.preview}
                    alt={`截图${index + 1}`}
                    className="w-full h-40 object-cover bg-gray-50"
                  />
                  <div className="absolute top-1 left-1 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
                    {index + 1}
                  </div>
                  {!isWorking && (
                    <button
                      onClick={() => removeImage(index)}
                      className="absolute top-1 right-1 bg-black/50 text-white w-6 h-6 flex items-center justify-center rounded-full text-xs hover:bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {!isWorking && (
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-red-300 hover:bg-red-50/50 transition-colors">
                  <span className="text-2xl text-gray-400">+</span>
                  <span className="text-xs text-gray-400 mt-1">添加更多</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                    ref={fileInputRef}
                  />
                </label>
              )}
            </div>
          )}

          {images.length === 0 && (
            <div
              ref={dropRef}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
                dragOver ? 'border-red-400 bg-red-50' : 'border-gray-300 hover:border-red-300 hover:bg-red-50/50'
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="text-4xl mb-2">📷</span>
              <span className="text-sm text-gray-500">点击、拖拽或粘贴(Ctrl+V)上传图片</span>
              <span className="text-xs text-gray-400 mt-1">支持多张,格式 JPG/PNG/GIF/WebP,每张最大5MB</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
                ref={fileInputRef}
              />
            </div>
          )}
        </div>

        {/* 用户描述 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">你的诉求</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="例如:评评理、帮我看看谁对谁错..."
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-200 text-sm"
            disabled={isWorking}
          />
        </div>

        {/* 背景信息 */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            事件背景 <span className="text-gray-400 text-xs">(可选)</span>
          </label>
          <textarea
            value={background}
            onChange={(e) => setBackground(e.target.value)}
            placeholder="补充一些背景信息,让AI更好地理解上下文..."
            rows={3}
            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-200 text-sm resize-none"
            disabled={isWorking}
          />
        </div>

        {/* 选择AI人设 */}
        {personas.length > 0 && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">选择AI评委</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {personas.map((persona) => (
                <button
                  key={persona.id}
                  onClick={() => setSelectedPersona(persona.id)}
                  className={`p-3 rounded-xl border-2 text-center transition-all ${
                    selectedPersona === persona.id
                      ? 'border-red-500 bg-red-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  disabled={isWorking}
                >
                  <span className="text-2xl block mb-1">{persona.avatarEmoji || '🤖'}</span>
                  <span className="text-xs font-medium block">{persona.name}</span>
                  {persona.description && (
                    <span className="text-xs text-gray-400 block mt-0.5 line-clamp-1">{persona.description}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 错误信息 */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
            {error}
          </div>
        )}

        {/* 进度提示 */}
        {isWorking && (
          <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-xl text-center">
            <div className="animate-pulse text-blue-600 font-medium mb-2">🤖 {progress}</div>
            <div className="text-xs text-gray-500">AI正在认真分析中,通常需要30-60秒</div>
          </div>
        )}

        {/* 提交按钮 */}
        <button
          onClick={handleSubmit}
          disabled={isWorking || images.length === 0}
          className="w-full btn-primary py-4 text-base"
        >
          {isWorking ? progress : `开始AI评价${images.length > 1 ? ` (${images.length}张截图)` : ''}`}
        </button>
      </div>
    </div>
  );
}
