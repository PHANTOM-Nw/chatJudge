'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api-path';
import { parseImageUrls } from '@/lib/image-url';

interface Post {
  id: string;
  imageUrl: string;
  description: string | null;
  background: string | null;
  ocrText: string | null;
  aiEvaluation: string | null;
  personaId: string | null;
  personaName: string | null;
  status: string;
  likes: number;
  shares: number;
  createdAt: string;
}

interface Comment {
  id: string;
  content: string;
  authorType: string;
  authorName: string;
  authorAvatar: string | null;
  likes: number;
  createdAt: string;
  replies?: Comment[];
}

export default function PostDetailPage() {
  const params = useParams();
  const postId = params?.id as string;
  
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [liked, setLiked] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // 解析图片URL(兼容单图字符串和多图JSON数组)
  const getImageUrls = (imageUrl: string): string[] => parseImageUrls(imageUrl);

  const fetchPost = useCallback(async () => {
    try {
      const res = await fetch(api(`/api/post/${postId}`));
      if (res.ok) {
        const data = await res.json();
        setPost(data.post);
      }
    } catch (error) {
      console.error('获取帖子失败:', error);
    }
  }, [postId]);

  const fetchComments = async () => {
    try {
      const res = await fetch(api(`/api/comments?postId=${postId}`));
      const data = await res.json();
      setComments(data.comments || []);
    } catch (error) {
      console.error('获取评论失败:', error);
    }
  };

  useEffect(() => {
    if (postId) {
      Promise.all([fetchPost(), fetchComments()]).finally(() => setLoading(false));
    }
  }, [postId, fetchPost]);

  // 自动刷新: 如果状态为processing,每3秒刷新一次
  useEffect(() => {
    if (post?.status === 'processing') {
      const interval = setInterval(() => {
        fetchPost().then(() => fetchComments());
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [post?.status, fetchPost]);

  const handleLike = async () => {
    if (liked) return;
    setLiked(true);
    try {
      await fetch(api('/api/posts'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, action: 'like' }),
      });
      setPost(prev => prev ? { ...prev, likes: prev.likes + 1 } : null);
    } catch {}
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // 回退方案
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
    
    try {
      await fetch(api('/api/posts'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, action: 'share' }),
      });
    } catch {}
  };

  const handleComment = async () => {
    if (!commentText.trim() || submitting) return;
    
    setSubmitting(true);
    try {
      await fetch(api('/api/comments'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId,
          content: commentText.trim(),
          authorName: authorName.trim() || '匿名用户',
          triggerAiReply: true,
        }),
      });
      setCommentText('');
      // 延迟刷新评论(AI回复需要时间)
      await fetchComments();
      setTimeout(() => fetchComments(), 3000);
      setTimeout(() => fetchComments(), 8000);
    } catch (error) {
      console.error('评论失败:', error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-96 bg-gray-200 rounded-2xl mb-6" />
          <div className="h-32 bg-gray-200 rounded-2xl mb-6" />
          <div className="h-48 bg-gray-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-6xl mb-4">😕</p>
        <p className="text-gray-500 text-lg mb-4">帖子不存在或已被删除</p>
        <Link href="/" className="btn-primary inline-block">返回首页</Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* 状态提示 */}
      {post.status === 'processing' && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl text-center animate-pulse">
          <span className="text-blue-600 font-medium">🤖 AI正在分析中,请稍候...</span>
        </div>
      )}

      {post.status === 'failed' && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-center">
          <span className="text-red-600 font-medium">{post.aiEvaluation || 'AI分析失败'}</span>
        </div>
      )}

      {/* 聊天截图(支持多图轮播) */}
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 mb-6">
        <div className="relative">
          {(() => {
            const urls = getImageUrls(post.imageUrl);
            const hasMultiple = urls.length > 1;
            return (
              <>
                <img
                  src={urls[currentImageIndex] || urls[0]}
                  alt="聊天截图"
                  className="w-full max-h-[500px] object-contain bg-gray-50"
                />
                {hasMultiple && (
                  <>
                    {/* 图片计数 */}
                    <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-3 py-1 rounded-full">
                      {currentImageIndex + 1} / {urls.length}
                    </div>
                    {/* 左右箭头 */}
                    {currentImageIndex > 0 && (
                      <button
                        onClick={() => setCurrentImageIndex(prev => prev - 1)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 text-white w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/60"
                      >
                        ‹
                      </button>
                    )}
                    {currentImageIndex < urls.length - 1 && (
                      <button
                        onClick={() => setCurrentImageIndex(prev => prev + 1)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 text-white w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/60"
                      >
                        ›
                      </button>
                    )}
                    {/* 底部缩略图指示器 */}
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                      {urls.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setCurrentImageIndex(i)}
                          className={`w-2 h-2 rounded-full transition-all ${i === currentImageIndex ? 'bg-white scale-125' : 'bg-white/50'}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </>
            );
          })()}
          {post.personaName && (
            <div className="absolute top-3 left-3 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full backdrop-blur-sm">
              AI评委: {post.personaName}
            </div>
          )}
        </div>
        
        {/* 用户描述 */}
        {post.description && (
          <div className="p-4 border-t border-gray-100">
            <p className="text-sm text-gray-600">
              <span className="font-medium text-gray-800">用户诉求:</span> {post.description}
            </p>
          </div>
        )}
        
        {post.background && (
          <div className="px-4 pb-4">
            <p className="text-sm text-gray-600">
              <span className="font-medium text-gray-800">背景:</span> {post.background}
            </p>
          </div>
        )}
      </div>

      {/* AI评价卡片 */}
      {post.aiEvaluation && post.status === 'completed' && (
        <div className="evaluation-card mb-6">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">🎯</span>
            <h2 className="text-lg font-bold text-gray-800">AI评价</h2>
            {post.personaName && (
              <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                {post.personaName}
              </span>
            )}
          </div>
          <div className="text-gray-700 leading-relaxed whitespace-pre-wrap">
            {post.aiEvaluation}
          </div>
        </div>
      )}

      {/* 识别的文本(可折叠) */}
      {post.ocrText && (
        <details className="mb-6 bg-white rounded-xl border border-gray-100 overflow-hidden">
          <summary className="px-4 py-3 cursor-pointer text-sm text-gray-500 hover:text-gray-700">
            📋 查看识别的聊天内容
          </summary>
          <div className="px-4 pb-4 text-sm text-gray-600 whitespace-pre-wrap border-t border-gray-100 pt-3">
            {post.ocrText}
          </div>
        </details>
      )}

      {/* 互动按钮 */}
      <div className="flex items-center gap-4 mb-6 p-4 bg-white rounded-xl border border-gray-100">
        <button
          onClick={handleLike}
          className={`flex items-center gap-1 px-4 py-2 rounded-full transition-colors ${
            liked ? 'bg-red-50 text-red-500' : 'hover:bg-gray-50 text-gray-600'
          }`}
        >
          {liked ? '❤️' : '🤍'} <span className="text-sm">{post.likes}</span>
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-1 px-4 py-2 rounded-full hover:bg-gray-50 text-gray-600 transition-colors"
        >
          {shareCopied ? '✅' : '📤'} <span className="text-sm">{shareCopied ? '已复制' : '分享'}</span>
        </button>
        <span className="flex items-center gap-1 text-gray-400 text-sm ml-auto">
          💬 {comments.length}条评论
        </span>
      </div>

      {/* 评论区 */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 mb-6">
        <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
          <span>💬</span> 评论区
        </h3>

        {/* 评论列表 */}
        <div className="space-y-4 mb-6">
          {comments.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-4">暂无评论,来当第一个评论的人吧!</p>
          ) : (
            comments.map((comment) => (
              <CommentItem key={comment.id} comment={comment} />
            ))
          )}
        </div>

        {/* 评论输入框 */}
        <div className="border-t border-gray-100 pt-4">
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="你的昵称"
              className="w-32 px-3 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200"
            />
            <div className="flex-1 relative">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleComment()}
                placeholder="写下你的评论... (AI会自动回复)"
                className="w-full px-4 py-2 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-red-200 pr-20"
                disabled={submitting}
              />
              <button
                onClick={handleComment}
                disabled={submitting || !commentText.trim()}
                className="absolute right-1 top-1/2 -translate-y-1/2 px-3 py-1 text-xs bg-red-500 text-white rounded-md disabled:opacity-50 hover:bg-red-600 transition-colors"
              >
                {submitting ? '发送中...' : '发送'}
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400">AI评委会自动回复你的评论</p>
        </div>
      </div>

      {/* 分享链接 */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
        <p className="text-sm text-gray-500 mb-2">分享此评价给朋友:</p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={typeof window !== 'undefined' ? window.location.href : ''}
            className="flex-1 px-3 py-2 text-xs bg-gray-50 rounded-lg border border-gray-200"
            onFocus={(e) => e.target.select()}
          />
          <button
            onClick={handleShare}
            className="btn-primary text-xs py-2 px-4"
          >
            {shareCopied ? '已复制!' : '复制'}
          </button>
        </div>
      </div>
    </div>
  );
}

// 评论项组件
function CommentItem({ comment }: { comment: Comment }) {
  const isAI = comment.authorType === 'AI';
  
  return (
    <div className="space-y-2">
      <div className={`p-3 rounded-xl ${isAI ? 'ai-comment' : 'comment-bubble'}`}>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-lg">{comment.authorAvatar || (isAI ? '🤖' : '👤')}</span>
          <span className={`text-xs font-medium ${isAI ? 'text-red-600' : 'text-gray-600'}`}>
            {comment.authorName}
            {isAI && <span className="ml-1 text-xs bg-red-100 px-1.5 py-0.5 rounded">AI</span>}
          </span>
          <span className="text-xs text-gray-400 ml-auto">
            {new Date(comment.createdAt).toLocaleString('zh-CN', {
              month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            })}
          </span>
        </div>
        <p className="text-sm text-gray-700 whitespace-pre-wrap pl-8">
          {comment.content}
        </p>
      </div>
      
      {/* 嵌套回复 */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="ml-6 space-y-2">
          {comment.replies.map((reply) => (
            <CommentItem key={reply.id} comment={reply} />
          ))}
        </div>
      )}
    </div>
  );
}
