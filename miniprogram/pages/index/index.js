// pages/index/index.js - 首页逻辑
const { recognizeImage, getHistoryList } = require('../../utils/cloud');
const { formatTime, showLoading, hideLoading, showError, ACTION_MAP } = require('../../utils/common');

const app = getApp();

Page({
  data: {
    loading: false,
    loadingText: '处理中...',
    recentList: [],
    functions: []
  },

  onLoad() {
    // 初始化功能列表
    const functions = Object.entries(ACTION_MAP).map(([key, val]) => ({
      key,
      ...val
    }));
    this.setData({ functions });
  },

  onShow() {
    this.loadRecentHistory();
  },

  // 加载最近的历史记录
  async loadRecentHistory() {
    try {
      const list = await getHistoryList(0, 5);
      const recentList = list.map(item => ({
        ...item,
        inputPreview: (item.input || '').substring(0, 50),
        actionLabel: ACTION_MAP[item.action]?.label || item.action,
        icon: ACTION_MAP[item.action]?.icon || '📄',
        timeStr: formatTime(item.createdAt)
      }));
      this.setData({ recentList });
    } catch (e) {
      console.log('加载历史记录失败', e);
    }
  },

  // 拍照
  handleCamera() {
    this._chooseImage('camera');
  },

  // 从相册选择
  handleAlbum() {
    this._chooseImage('album');
  },

  // 选择图片并进行 OCR
  async _chooseImage(sourceType) {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: [sourceType],
        sizeType: ['compressed']
      });

      const tempFilePath = res.tempFiles[0].tempFilePath;
      this.setData({ loading: true, loadingText: '上传图片中...' });

      // 先上传到云存储，获取 fileID
      const cloudPath = 'ocr-images/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: tempFilePath
      });
      const fileID = uploadRes.fileID;

      this.setData({ loadingText: '正在识别文字...' });
      const result = await recognizeImage(fileID);

      // 识别完成后删除云存储临时文件
      wx.cloud.deleteFile({ fileList: [fileID] }).catch(() => {});

      hideLoading();
      this.setData({ loading: false });

      // 跳转到 AI 处理页，携带识别出的文字
      const text = result.text || result.fullText || '';
      if (!text.trim()) {
        showError('未能识别出文字，请更换清晰图片');
        return;
      }
      app.globalData.tempResult = {
        type: 'ocr',
        input: text,
        imageFilePath: tempFilePath
      };
      wx.navigateTo({ url: '/pages/process/process' });
    } catch (err) {
      hideLoading();
      this.setData({ loading: false });
      if (err.errMsg && err.errMsg.includes('cancel')) return;
      const msg = err.message || err.errMsg || 'OCR识别失败，请重试';
      showError(msg.length > 20 ? 'OCR识别失败，请重试' : msg);
    }
  },

  // 顶部导航
  handleNavHome() {},
  handleNavFav() {
    wx.showToast({ title: '收藏功能即将上线', icon: 'none' });
  },
  handleNavSearch() {
    wx.navigateTo({ url: '/pages/process/process?mode=paste' });
  },

  // 底部标签栏
  handleTabSettings() {
    wx.switchTab({ url: '/pages/profile/profile' });
  },
  handleTabShop() {
    wx.showToast({ title: '商城即将上线 🛍️', icon: 'none' });
  },
  handleTabNotify() {
    wx.showToast({ title: '暂无新通知 🔔', icon: 'none' });
  },

  // 粘贴文本
  handlePaste() {
    wx.navigateTo({ url: '/pages/process/process?mode=paste' });
  },

  // 直接点击功能图标（先输入文本）
  handleFuncTap(e) {
    const action = e.currentTarget.dataset.action;
    app.globalData.tempResult = { type: 'func-first', action };
    wx.navigateTo({ url: '/pages/process/process?mode=paste&action=' + action });
  },

  // 点击最近记录
  handleRecentTap(e) {
    const item = e.currentTarget.dataset.item;
    app.globalData.tempResult = {
      type: 'history',
      input: item.input,
      output: item.output,
      action: item.action
    };
    wx.navigateTo({ url: '/pages/result/result' });
  }
});
