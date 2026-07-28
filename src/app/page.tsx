'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api-path';
import { getFirstImage } from '@/lib/image-url';

interface Post {
  id: string;
  imageUrl: string;
  description: string | null;
  aiEvaluation: string | null;
  personaName: string | null;
  likes: number;
  shares: number;
  createdAt: string;
  _count: {
    comments: number;
    interactions: number;
  };
}

export default function HomePage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchPosts();
  }, [sort, search]);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort, search });
      const res = await fetch(api(`/api/posts?${params}`));
      const data = await res.json();
      setPosts(data.posts || []);
    } catch (error) {
      console.error('获取帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero区域 */}
      <div className="text-center mb-12">
        <h1 className="text-4xl sm:text-5xl font-bold mb-4">
          <span className="bg-gradient-to-r from-red-500 to-pink-500 bg-clip-text text-transparent">
            ChatJudge
          </span>
          {' '}让AI帮你评评理
        </h1>
        <p className="text-gray-500 text-lg max-w-2xl mx-auto">
          上传聊天截图,选择AI人格,获取犀利点评。分享给朋友,一起讨论!
        </p>
        <Link href="/upload" className="inline-block mt-6 btn-primary text-lg px-8 py-3">
          开始评价
        </Link>
      </div>

      {/* 筛选和排序 */}
      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <input
          type="text"
          placeholder="搜索评价..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-red-200 text-sm"
        />
        <div className="flex gap-2">
          <button
            onClick={() => setSort('newest')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              sort === 'newest' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            最新
          </button>
          <button
            onClick={() => setSort('popular')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              sort === 'popular' ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            最热
          </button>
        </div>
      </div>

      {/* 帖子网格 */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="xhs-card animate-pulse">
              <div className="aspect-[3/4] bg-gray-200" />
              <div className="p-4">
                <div className="h-4 bg-gray-200 rounded mb-2" />
                <div className="h-3 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-6xl mb-4">📭</p>
          <p className="text-gray-500 text-lg">还没有评价,快来上传第一个截图吧!</p>
          <Link href="/upload" className="inline-block mt-4 btn-primary">
            立即上传
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <Link key={post.id} href={`/post/${post.id}`} className="xhs-card block">
              <div className="relative aspect-[3/4] overflow-hidden">
                <Image
                  src={getFirstImage(post.imageUrl)}
                  alt={post.description || '聊天截图'}
                  fill
                  className="object-cover"
                />
                {post.personaName && (
                  <div className="absolute top-3 left-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
                    {post.personaName}
                  </div>
                )}
              </div>
              <div className="p-4">
                <p className="text-sm text-gray-800 line-clamp-2 mb-3">
                  {post.description || post.aiEvaluation?.slice(0, 100) || '查看评价'}
                </p>
                <div className="flex items-center justify-between text-xs text-gray-400">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      ❤️ {post.likes}
                    </span>
                    <span className="flex items-center gap-1">
                      💬 {post._count.comments}
                    </span>
                  </div>
                  <span>
                    {new Date(post.createdAt).toLocaleDateString('zh-CN')}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
