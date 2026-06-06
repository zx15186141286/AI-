// pages/result/result.js - 结果页逻辑
const { showSuccess, showError, ACTION_MAP } = require('../../utils/common');

const app = getApp();

Page({
  data: {
    input: '',
    output: '',
    action: '',
    question: '',
    actionLabel: '',
    actionIcon: '',
    showInput: true
  },

  onLoad() {
    const data = app.globalData.tempResult;
    if (!data) {
      showError('无结果数据');
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    const actionInfo = ACTION_MAP[data.action] || {};

    this.setData({
      input: data.input || '',
      output: data.output || '',
      action: data.action || '',
      question: data.question || '',
      actionLabel: actionInfo.label || '处理结果',
      actionIcon: actionInfo.icon || '🤖'
    });
  },

  toggleInput() {
    this.setData({ showInput: !this.data.showInput });
  },

  handleCopy() {
    wx.setClipboardData({
      data: this.data.output,
      success: () => {
        showSuccess('已复制到剪贴板');
      }
    });
  },

  handleShare() {
    wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage'] });
  },

  onShareAppMessage() {
    return {
      title: 'AI文档助手 - ' + this.data.actionLabel,
      path: '/pages/index/index'
    };
  },

  handleBackHome() {
    wx.switchTab({ url: '/pages/index/index' });
  }
});
