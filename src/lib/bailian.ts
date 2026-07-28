import axios from 'axios';
import fs from 'fs';
import path from 'path';

// 百炼API基础URL
const BAILIAN_MULTIMODAL_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';
const BAILIAN_TEXT_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation';

// AI人设接口
interface PersonaConfig {
  id: string;
  name: string;
  systemPrompt: string;
  personality: string;
}

// 将本地图片路径转为base64 data URI
export function imagePathToBase64(imageUrl: string): string {
  if (imageUrl.startsWith('data:') || imageUrl.startsWith('http')) {
    return imageUrl;
  }
  
  // 处理相对路径如 /uploads/xxx.jpg
  const filePath = imageUrl.startsWith('/') 
    ? path.join(process.cwd(), 'public', imageUrl)
    : imageUrl;
  
  const imageBuffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', 
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  };
  const mimeType = mimeMap[ext] || 'image/jpeg';
  return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
}

// 分析聊天图片 - 使用百炼多模态模型 (支持单图或多图)
export async function analyzeChatImage(
  imageUrl: string | string[],
  persona: PersonaConfig,
  userDescription?: string,
  background?: string
): Promise<{ evaluation: string; ocrText: string }> {
  const apiKey = process.env.BAILIAN_API_KEY;
  
  if (!apiKey || apiKey === 'your_new_bailian_api_key_here') {
    throw new Error('请配置有效的百炼API密钥');
  }

  // 统一转为数组
  const imageUrls = Array.isArray(imageUrl) ? imageUrl : [imageUrl];
  
  // 所有图片转base64
  const imageBase64List = imageUrls.map(url => {
    return url.startsWith('data:') ? url : imagePathToBase64(url);
  });

  const imageCountText = imageUrls.length > 1 ? `${imageUrls.length}张` : '这张';

  // 百炼原生多模态API不支持system消息,把指令放在user消息中
  const instructionPart = `${persona.systemPrompt}

你的任务是:
1. 仔细分析${imageCountText}聊天记录截图,提取所有对话内容
2. 基于你的人设给出一段评价(200-500字,有观点有态度,符合你的人设风格)

请严格按以下JSON格式输出,不要输出任何其他内容,不要用markdown包裹:
{"ocrText":"提取的对话内容","evaluation":"你的评价文字"}

注意: evaluation字段必须是你写的评价,不是OCR文本。`;

  let userText: string;
  if (userDescription || background) {
    userText = `请分析${imageCountText}聊天记录截图并给出评价。`;
    if (userDescription) userText += `\n\n用户的诉求: ${userDescription}`;
    if (background) userText += `\n\n事件背景: ${background}`;
  } else {
    userText = `请分析${imageCountText}聊天记录截图并给出评价。`;
  }

  // 构建content数组: 多张图片 + 文本
  const contentArray: Record<string, string>[] = imageBase64List.map(img => ({ image: img }));
  contentArray.push({ text: `${instructionPart}\n\n${userText}` });

  try {
    const response = await axios.post(
      BAILIAN_MULTIMODAL_URL,
      {
        model: 'qwen-vl-max',
        input: {
          messages: [
            {
              role: 'user',
              content: contentArray
            }
          ]
        },
        parameters: {
          result_format: 'message'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 120000,
      }
    );

    // 解析响应
    const choices = response.data?.output?.choices;
    if (!choices || choices.length === 0) {
      throw new Error('AI返回了空内容');
    }

    const messageContent = choices[0]?.message?.content;
    let content = '';
    
    // content可能是数组或字符串
    if (Array.isArray(messageContent)) {
      content = messageContent.map((item: Record<string, string>) => item.text || '').join('');
    } else if (typeof messageContent === 'string') {
      content = messageContent;
    }
    
    if (!content) {
      throw new Error('AI返回了空内容');
    }

    console.log('AI原始返回:', content.substring(0, 500));

    // 去除可能的markdown代码块包裹
    let cleanContent = content.trim();
    if (cleanContent.startsWith('```')) {
      cleanContent = cleanContent.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
    }

    // 尝试解析JSON
    try {
      const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const evaluation = (parsed.evaluation && typeof parsed.evaluation === 'string' && parsed.evaluation.length > 10)
          ? parsed.evaluation
          : null;
        const ocrText = parsed.ocrText || '';
        
        if (evaluation) {
          return { evaluation, ocrText };
        }
        // evaluation为空但有ocrText, 说明AI未按格式返回
        console.warn('AI未返回有效evaluation, 原始内容:', cleanContent.substring(0, 300));
      }
    } catch (parseErr) {
      console.warn('JSON解析失败:', parseErr instanceof Error ? parseErr.message : 'unknown');
    }

    // 回退: 返回原始内容作为评价
    return { evaluation: cleanContent, ocrText: '' };
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data;
      console.error('百炼API错误详情:', JSON.stringify(errorData, null, 2));
      const errorMsg = errorData?.message || errorData?.code || error.message;
      throw new Error(`AI服务调用失败: ${errorMsg}`);
    }
    throw error;
  }
}

// AI生成评论回复
export async function generateCommentReply(
  postContent: string,
  userComment: string,
  persona: PersonaConfig
): Promise<string> {
  const apiKey = process.env.BAILIAN_API_KEY;
  
  if (!apiKey) {
    throw new Error('请配置百炼API密钥');
  }

  try {
    const response = await axios.post(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
      {
        model: 'qwen-max',
        input: {
          messages: [
            { 
              role: 'system', 
              content: `${persona.systemPrompt}\n\n之前你评价了一段聊天记录,现在有用户对你的评价发表了评论,请基于你的人设进行回复。回复要简洁有趣,50-150字。`
            },
            { 
              role: 'user', 
              content: `聊天记录内容概要: ${postContent}\n\n用户的评论: ${userComment}\n\n请回复:`
            }
          ]
        },
        parameters: {
          result_format: 'message'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    const content = response.data?.output?.choices?.[0]?.message?.content;
    return content || '抱歉,我暂时无法回复。';
  } catch (error: unknown) {
    console.error('AI回复生成失败:', error);
    return '让我想想...这个问题有点意思,容后再议!';
  }
}

// 生成模拟评论(新帖子创建时)
export async function generateMockComments(
  postContent: string,
  persona: PersonaConfig,
  count: number = 3
): Promise<string[]> {
  const apiKey = process.env.BAILIAN_API_KEY;
  
  if (!apiKey) return [];

  try {
    const response = await axios.post(
      'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
      {
        model: 'qwen-max',
        input: {
          messages: [
            { 
              role: 'system', 
              content: `你是一个社交媒体平台的内容编辑。请为一段聊天记录评价生成${count}条模拟的用户评论,风格多样,有的支持,有的反对,有的搞笑。每条20-80字。
回复JSON数组格式: ["评论1", "评论2", ...]`
            },
            { 
              role: 'user', 
              content: `评价内容: ${postContent}\n\n请生成${count}条模拟评论:`
            }
          ]
        },
        parameters: {
          result_format: 'message'
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      }
    );

    const content = response.data?.output?.choices?.[0]?.message?.content;
    if (!content) return [];

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return [];
  } catch (error) {
    console.error('模拟评论生成失败:', error);
    return [];
  }
}
