'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api-path';

interface Persona {
  id: string;
  name: string;
  description: string | null;
  personality: string;
  systemPrompt: string;
  avatarEmoji: string | null;
  isActive: boolean;
  isDefault: boolean;
  createdAt: string;
}

const EMOJI_OPTIONS = ['🔥', '🌸', '🧠', '😂', '🤖', '👨‍⚖️', '💖', '🎭', '🦊', '🐱', '👻', '🎪'];

export default function PersonasPage() {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    personality: '',
    systemPrompt: '',
    avatarEmoji: '🤖',
  });

  useEffect(() => {
    fetchPersonas();
  }, []);

  const fetchPersonas = async () => {
    try {
      const res = await fetch(api('/api/personas'));
      const data = await res.json();
      setPersonas(data.personas || []);
    } catch (error) {
      console.error('获取人设失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.personality || !formData.systemPrompt) {
      alert('名称、性格和系统提示词为必填项');
      return;
    }

    try {
      if (editingId) {
        await fetch(api('/api/personas'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingId, ...formData }),
        });
      } else {
        await fetch(api('/api/personas'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
      }

      setFormData({ name: '', description: '', personality: '', systemPrompt: '', avatarEmoji: '🤖' });
      setEditingId(null);
      setShowForm(false);
      fetchPersonas();
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败,请重试');
    }
  };

  const handleEdit = (persona: Persona) => {
    setFormData({
      name: persona.name,
      description: persona.description || '',
      personality: persona.personality,
      systemPrompt: persona.systemPrompt,
      avatarEmoji: persona.avatarEmoji || '🤖',
    });
    setEditingId(persona.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个人设吗?')) return;
    try {
      await fetch(api(`/api/personas?id=${id}`), { method: 'DELETE' });
      fetchPersonas();
    } catch (error) {
      console.error('删除失败:', error);
    }
  };

  const toggleActive = async (persona: Persona) => {
    try {
      await fetch(api('/api/personas'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: persona.id, isActive: !persona.isActive }),
      });
      fetchPersonas();
    } catch (error) {
      console.error('切换状态失败:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">AI人设管理</h1>
          <p className="text-gray-500 mt-1">创建和管理AI评委的人设,不同人设会带来不同风格的评价</p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setEditingId(null); setFormData({ name: '', description: '', personality: '', systemPrompt: '', avatarEmoji: '🤖' }); }}
          className="btn-primary"
        >
          {showForm ? '取消' : '+ 新建人设'}
        </button>
      </div>

      {/* 表单 */}
      {showForm && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8">
          <h3 className="font-bold text-lg mb-4">{editingId ? '编辑人设' : '新建人设'}</h3>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">名称 *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="如:毒舌评委"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">头像</label>
              <div className="flex gap-2 flex-wrap">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setFormData({...formData, avatarEmoji: emoji})}
                    className={`text-2xl p-1 rounded-lg transition-colors ${
                      formData.avatarEmoji === emoji ? 'bg-red-100 ring-2 ring-red-300' : 'hover:bg-gray-100'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="简短描述这个人设的特点"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200 text-sm"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">性格特征 *</label>
            <input
              type="text"
              value={formData.personality}
              onChange={(e) => setFormData({...formData, personality: e.target.value})}
              placeholder="如:毒舌、犀利、直白"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200 text-sm"
            />
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">系统提示词 *</label>
            <textarea
              value={formData.systemPrompt}
              onChange={(e) => setFormData({...formData, systemPrompt: e.target.value})}
              placeholder="详细描述AI的行为方式和评价风格..."
              rows={5}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200 text-sm resize-none"
            />
          </div>

          <div className="flex gap-2">
            <button onClick={handleSubmit} className="btn-primary">
              {editingId ? '更新' : '创建'}
            </button>
            <button
              onClick={() => { setShowForm(false); setEditingId(null); }}
              className="px-4 py-2 rounded-lg border border-gray-200 text-sm hover:bg-gray-50"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* 人设列表 */}
      {loading ? (
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-gray-200 rounded-xl" />
          ))}
        </div>
      ) : personas.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-6xl mb-4">🤖</p>
          <p className="text-gray-500">还没有AI人设,点击上方按钮创建第一个吧!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {personas.map((persona) => (
            <div key={persona.id} className="bg-white rounded-xl border border-gray-100 p-4 flex items-start gap-4">
              <span className="text-3xl">{persona.avatarEmoji || '🤖'}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold">{persona.name}</h3>
                  {persona.isDefault && (
                    <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded">预设</span>
                  )}
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    persona.isActive ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {persona.isActive ? '启用中' : '已停用'}
                  </span>
                </div>
                {persona.description && (
                  <p className="text-sm text-gray-500 mb-1">{persona.description}</p>
                )}
                <p className="text-xs text-gray-400">性格: {persona.personality}</p>
                <details className="mt-2">
                  <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">
                    查看系统提示词
                  </summary>
                  <pre className="text-xs text-gray-500 mt-1 p-2 bg-gray-50 rounded whitespace-pre-wrap max-h-40 overflow-y-auto">
                    {persona.systemPrompt}
                  </pre>
                </details>
              </div>
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => toggleActive(persona)}
                  className={`text-xs px-3 py-1 rounded ${
                    persona.isActive ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-green-100 text-green-600 hover:bg-green-200'
                  }`}
                >
                  {persona.isActive ? '停用' : '启用'}
                </button>
                <button
                  onClick={() => handleEdit(persona)}
                  className="text-xs px-3 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100"
                >
                  编辑
                </button>
                <button
                  onClick={() => handleDelete(persona.id)}
                  className="text-xs px-3 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100"
                >
                  删除
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
