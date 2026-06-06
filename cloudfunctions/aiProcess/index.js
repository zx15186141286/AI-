const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// ============================================================
// AI 处理云函数 - 支持总结/润色/翻译/扩写/大纲/问答
// ============================================================
// 可选的 AI 服务商（取消注释即可切换）：
//   1. DeepSeek（默认，性价比最高）
//   2. 硅基流动 SiliconFlow（便宜稳定）
//   3. 通义千问 Qwen（阿里云）

// === 服务商配置 ===
const AI_SERVICES = {
  // DeepSeek 推荐：https://platform.deepseek.com
  deepseek: {
    url: 'https://api.deepseek.com/chat/completions',
    key: 'YOUR_DEEPSEEK_API_KEY',
    model: 'deepseek-chat',
    name: 'DeepSeek'
  },
  // 硅基流动：https://cloud.siliconflow.cn
  siliconflow: {
    url: 'https://api.siliconflow.cn/v1/chat/completions',
    key: '请填入你的 SiliconFlow API Key',
    model: 'Qwen/Qwen2-7B-Instruct',
    name: 'SiliconFlow'
  },
  // 通义千问：https://dashscope.console.aliyun.com
  qwen: {
    url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    key: '请填入你的通义千问 API Key',
    model: 'qwen-plus',
    name: 'Qwen'
  }
};

// ★ 在这里切换服务商 ★
const CURRENT_SERVICE = 'deepseek';

// Prompt 模板
const PROMPTS = {
  summarize: '请对以下文本进行智能总结，提取核心要点，生成一段简洁明了的摘要（200字以内）：',
  polish: '请对以下文本进行润色优化，改善语句流畅度、用词准确性和表达力，但保持原意不变：',
  translate: '请将以下文本翻译为英文。如果原文是英文，请翻译为中文。保持原文的语气和格式：',
  expand: '请对以下文本进行扩写，增加细节描述和论据支撑，使内容更加充实饱满：',
  outline: '请根据以下文本生成一份结构化的大纲，包含标题和各层级要点（使用数字编号格式）：',
  qa: '请基于以下文本内容回答用户的问题。如果文本中没有相关信息，请如实说明：\n\n【文本内容】\n'
};

// 外部调用 AI 服务（兼容 OpenAI 格式）
async function callAI(messages) {
  const svc = AI_SERVICES[CURRENT_SERVICE];

  // 使用云函数的 http 请求能力（需要在云函数中引入 got 或使用 wx-server-sdk 的 callFunction）
  // 这里使用 Node.js 原生 https 模块
  const url = new URL(svc.url);
  const https = require('https');

  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: svc.model,
      messages: messages,
      temperature: 0.7,
      max_tokens: 2000,
      stream: false
    });

    const options = {
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${svc.key}`,
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.choices && json.choices[0]) {
            resolve(json.choices[0].message.content.trim());
          } else if (json.error) {
            reject(new Error(json.error.message || 'AI服务返回错误'));
          } else {
            reject(new Error('AI服务返回异常'));
          }
        } catch (e) {
          reject(new Error('解析AI响应失败'));
        }
      });
    });

    // 请求级超时：扩写/大纲等长文本生成耗时较久，给足 50s（云函数整体 60s）
    // 避免上游缓慢时一直挂起到云函数被强杀，改为返回明确的超时错误
    req.setTimeout(50000, () => {
      req.destroy(new Error('AI服务响应超时，请重试或缩短文本'));
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// 翻译目标语言映射
const LANG_NAMES = {
  en: '英语',
  ja: '日语',
  ko: '韩语',
  fr: '法语',
  de: '德语',
  ru: '俄语',
  es: '西班牙语',
  pt: '葡萄牙语',
  th: '泰语'
};

// 根据目标语言生成翻译提示词
function buildTranslatePrompt(targetLang, autoDetect) {
  // 自动检测：中英互译，其他语言统一译为中文（兼容旧逻辑）
  if (!targetLang || targetLang === 'auto' || autoDetect === true) {
    return '请将以下文本翻译。如果是中文则译为英文，如果是英文则译为中文，其他语言统一译为中文。只输出译文，保持原文格式：';
  }
  const langName = LANG_NAMES[targetLang];
  if (!langName) {
    // 未知语言码兜底
    return '请将以下文本翻译。如果是中文则译为英文，如果是英文则译为中文，其他语言统一译为中文。只输出译文，保持原文格式：';
  }
  return `请将以下文本翻译为${langName}。如果原文已是${langName}，则翻译为中文。只输出译文，不要解释，保持原文格式：`;
}

exports.main = async (event, context) => {
  try {
    const { text, action, question, autoDetect = true, targetLang = 'auto' } = event;

    if (!text) {
      return { code: -1, message: '请提供文本内容' };
    }
    if (!action || !PROMPTS[action]) {
      return { code: -1, message: '不支持的操作类型' };
    }

    let prompt = PROMPTS[action];

    // 翻译：根据目标语言生成提示词
    if (action === 'translate') {
      prompt = buildTranslatePrompt(targetLang, autoDetect);
    }

    // 问答模式需要拼接用户问题
    if (action === 'qa') {
      if (!question) {
        return { code: -1, message: '请输入你的问题' };
      }
      prompt = prompt + text + '\n\n【用户问题】\n' + question;
    } else {
      prompt = prompt + text;
    }

    const messages = [
      { role: 'system', content: '你是一个专业的文档处理助手，擅长分析、总结、改写和翻译各类文本。请用清晰、专业的语言回复。' },
      { role: 'user', content: prompt }
    ];

    const result = await callAI(messages);

    return {
      code: 0,
      data: { result }
    };
  } catch (err) {
    console.error('AI Process error:', err);
    return { code: -1, message: err.message || 'AI处理失败' };
  }
};
