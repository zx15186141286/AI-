const cloud = require('wx-server-sdk');
const https = require('https');
const crypto = require('crypto');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

// ============================================================
// 腾讯云 OCR 配置
// 控制台获取 Key：https://console.cloud.tencent.com/cam/capi
// 开通 OCR：https://console.cloud.tencent.com/ocr/overview
// ============================================================
const SECRET_ID  = 'YOUR_TENCENT_SECRET_ID';
const SECRET_KEY = 'YOUR_TENCENT_SECRET_KEY';

// TC3-HMAC-SHA256 签名（腾讯云 API v3）
function sign(secretKey, date, service, stringToSign) {
  const kDate    = crypto.createHmac('sha256', 'TC3' + secretKey).update(date).digest();
  const kService = crypto.createHmac('sha256', kDate).update(service).digest();
  const kSigning = crypto.createHmac('sha256', kService).update('tc3_request').digest();
  return crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
}

// 调用腾讯云 OCR GeneralBasicOCR（通用印刷体识别）
async function callTencentOCR(base64Image) {
  const service   = 'ocr';
  const host      = 'ocr.tencentcloudapi.com';
  const action    = 'GeneralBasicOCR';
  const version   = '2018-11-19';
  const region    = 'ap-guangzhou';
  const algorithm = 'TC3-HMAC-SHA256';

  const now       = Math.floor(Date.now() / 1000);
  const date      = new Date(now * 1000).toISOString().slice(0, 10);

  const payload = JSON.stringify({ ImageBase64: base64Image });
  const payloadHash = crypto.createHash('sha256').update(payload).digest('hex');

  const canonicalHeaders = `content-type:application/json\nhost:${host}\n`;
  const signedHeaders    = 'content-type;host';
  const canonicalRequest = [
    'POST', '/', '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign    = [
    algorithm,
    now,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex')
  ].join('\n');

  const signature   = sign(SECRET_KEY, date, service, stringToSign);
  const authorization = `${algorithm} Credential=${SECRET_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: host,
      port: 443,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Host': host,
        'X-TC-Action': action,
        'X-TC-Version': version,
        'X-TC-Region': region,
        'X-TC-Timestamp': String(now),
        'Authorization': authorization
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.Response && json.Response.Error) {
            reject(new Error(json.Response.Error.Message || '腾讯云OCR返回错误'));
          } else {
            resolve(json.Response);
          }
        } catch (e) {
          reject(new Error('解析OCR响应失败'));
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

exports.main = async (event, context) => {
  try {
    const { filePath } = event;
    if (!filePath) {
      return { code: -1, message: '请提供图片路径' };
    }

    // 从云存储下载图片 → 转 Base64
    const fileRes = await cloud.downloadFile({ fileID: filePath });
    const base64Image = fileRes.fileContent.toString('base64');

    // 调用腾讯云 OCR
    const ocrRes = await callTencentOCR(base64Image);

    const items = ocrRes.TextDetections || [];
    if (items.length === 0) {
      return { code: -1, message: '未能识别出文字，请确保图片清晰' };
    }

    const lines = items.map(item => item.DetectedText).filter(Boolean);
    const text  = lines.join('\n');

    return {
      code: 0,
      data: { text, fullText: text, lineCount: lines.length }
    };
  } catch (err) {
    console.error('OCR error:', err);
    return { code: -1, message: err.message || 'OCR识别失败' };
  }
};
