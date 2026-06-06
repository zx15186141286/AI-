// utils/cloud.js - 云函数调用封装
const db = wx.cloud.database();

/**
 * 调用 OCR 云函数，识别图片中的文字
 * @param {string} filePath - 本地图片临时路径
 * @returns {Promise<{text: string, fullText: string}>}
 */
function recognizeImage(filePath) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'ocr',
      data: { filePath }
    }).then(res => {
      if (res.result && res.result.code === 0) {
        resolve(res.result.data);
      } else {
        reject(new Error(res.result ? res.result.message : 'OCR识别失败'));
      }
    }).catch(err => {
      reject(err);
    });
  });
}

/**
 * 调用 AI 处理云函数
 * @param {string} text - 原始文本
 * @param {string} action - 功能类型：summarize/polish/translate/expand/outline/qa
 * @param {string} [question] - 问答模式下的用户提问
 * @param {boolean} [autoDetect] - 翻译是否自动检测（兼容旧逻辑）
 * @param {string} [targetLang] - 翻译目标语言 code，如 en/ja/ko
 * @returns {Promise<string>} AI 处理后的文本
 */
function aiProcess(text, action, question = '', autoDetect = true, targetLang = 'auto') {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'aiProcess',
      data: { text, action, question, autoDetect, targetLang }
    }).then(res => {
      if (res.result && res.result.code === 0) {
        resolve(res.result.data.result);
      } else {
        reject(new Error(res.result ? res.result.message : 'AI处理失败'));
      }
    }).catch(err => {
      reject(err);
    });
  });
}

/**
 * 保存历史记录
 * @param {object} record - { type, input, output, action }
 * @returns {Promise}
 */
function saveHistory(record) {
  return db.collection('history').add({
    data: {
      ...record,
      createdAt: db.serverDate()
    }
  });
}

/**
 * 获取历史记录列表
 * @param {number} [page=0] - 页码
 * @param {number} [pageSize=20] - 每页数量
 * @returns {Promise<Array>}
 */
function getHistoryList(page = 0, pageSize = 20) {
  return db.collection('history')
    .orderBy('createdAt', 'desc')
    .skip(page * pageSize)
    .limit(pageSize)
    .get()
    .then(res => res.data);
}

/**
 * 删除单条历史记录（通过云函数）
 * @param {string} id - 记录 _id
 * @returns {Promise}
 */
function deleteHistory(id) {
  return wx.cloud.callFunction({
    name: 'historyManage',
    data: { action: 'delete', id }
  }).then(res => {
    if (res.result && res.result.code !== 0) throw new Error(res.result.message);
  });
}

/**
 * 清空所有历史记录（通过云函数）
 * @returns {Promise}
 */
function clearAllHistory() {
  return wx.cloud.callFunction({
    name: 'historyManage',
    data: { action: 'clearAll' }
  }).then(res => {
    if (res.result && res.result.code !== 0) throw new Error(res.result.message);
  });
}

module.exports = {
  recognizeImage,
  aiProcess,
  saveHistory,
  getHistoryList,
  deleteHistory,
  clearAllHistory
};
