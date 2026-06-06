// utils/common.js - 公共工具函数

/**
 * 格式化日期为可读字符串
 * @param {Date|string|number} date
 * @returns {string} 如 "2026-06-01 14:30"
 */
function formatTime(date) {
  if (!date) return '';
  if (typeof date === 'string' || typeof date === 'number') {
    date = new Date(date);
  }
  const y = date.getFullYear();
  const m = padZero(date.getMonth() + 1);
  const d = padZero(date.getDate());
  const h = padZero(date.getHours());
  const min = padZero(date.getMinutes());
  return `${y}-${m}-${d} ${h}:${min}`;
}

function padZero(n) {
  return n < 10 ? '0' + n : '' + n;
}

/**
 * 节流
 */
function throttle(fn, delay = 500) {
  let timer = null;
  return function (...args) {
    if (timer) return;
    fn.apply(this, args);
    timer = setTimeout(() => { timer = null; }, delay);
  };
}

/**
 * 显示加载提示
 */
function showLoading(title = '处理中...') {
  wx.showLoading({ title, mask: true });
}

/**
 * 隐藏加载提示
 */
function hideLoading() {
  wx.hideLoading();
}

/**
 * 显示成功提示
 */
function showSuccess(title = '操作成功') {
  wx.showToast({ title, icon: 'success' });
}

/**
 * 显示错误提示
 */
function showError(title = '操作失败') {
  wx.showToast({ title, icon: 'none', duration: 2000 });
}

/**
 * 功能类型映射
 */
const ACTION_MAP = {
  summarize: { label: '智能总结', icon: '📝', desc: '提取关键信息，生成精简摘要' },
  polish:    { label: '文字润色', icon: '🌟', desc: '优化表达，提升文字质量' },
  translate: { label: '多语翻译', icon: '🌍', desc: '多国语言互译，支持十余种语言' },
  expand:    { label: '内容扩写', icon: '📖', desc: '丰富内容，扩展详细描述' },
  outline:   { label: '生成大纲', icon: '📋', desc: '梳理结构，生成文档大纲' },
  qa:        { label: '智能问答', icon: '💬', desc: '基于文本内容进行问答' }
};

/**
 * 翻译目标语言选项（code 传给云函数，auto 为自动检测中英互译）
 */
const LANG_OPTIONS = [
  { code: 'auto', label: '自动检测' },
  { code: 'en',   label: '英语' },
  { code: 'ja',   label: '日语' },
  { code: 'ko',   label: '韩语' },
  { code: 'fr',   label: '法语' },
  { code: 'de',   label: '德语' },
  { code: 'ru',   label: '俄语' },
  { code: 'es',   label: '西班牙语' },
  { code: 'pt',   label: '葡萄牙语' },
  { code: 'th',   label: '泰语' }
];

module.exports = {
  formatTime,
  throttle,
  showLoading,
  hideLoading,
  showSuccess,
  showError,
  ACTION_MAP,
  LANG_OPTIONS
};
