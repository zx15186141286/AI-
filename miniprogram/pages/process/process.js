// pages/process/process.js - AI处理页逻辑
const { aiProcess, saveHistory } = require('../../utils/cloud');
const { showLoading, hideLoading, showSuccess, showError, ACTION_MAP, LANG_OPTIONS } = require('../../utils/common');

const app = getApp();

Page({
  data: {
    inputText: '',
    imageFilePath: '',
    currentAction: 'summarize',
    question: '',
    processing: false,
    functions: [],
    actionDesc: '',
    autoDetect: true,
    langOptions: LANG_OPTIONS,
    targetLang: 'auto',
    mode: 'ocr' // ocr | paste
  },

  onLoad(options) {
    const functions = Object.entries(ACTION_MAP).map(([key, val]) => ({
      key, ...val
    }));

    this.setData({
      functions,
      mode: options.mode || 'ocr'
    });

    // 从全局数据获取输入
    const tempData = app.globalData.tempResult;
    if (tempData) {
      this.setData({
        inputText: tempData.input || '',
        imageFilePath: tempData.imageFilePath || '',
        currentAction: tempData.action || 'summarize'
      });
      // 如果从首页点击了具体功能
      if (tempData.action) {
        this.setData({ actionDesc: ACTION_MAP[tempData.action]?.desc || '' });
      }
    }

    // 设置标题
    if (options.mode === 'paste') {
      wx.setNavigationBarTitle({ title: '粘贴文本' });
    }
  },

  handleInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  handleQuestionInput(e) {
    this.setData({ question: e.detail.value });
  },

  handleSelectAction(e) {
    const action = e.currentTarget.dataset.action;
    this.setData({
      currentAction: action,
      actionDesc: ACTION_MAP[action]?.desc || ''
    });
  },

  handleSelectLang(e) {
    const lang = e.currentTarget.dataset.lang;
    this.setData({
      targetLang: lang,
      autoDetect: lang === 'auto'
    });
  },

  handlePasteBtn() {
    wx.getClipboardData({
      success: (res) => {
        if (res.data) {
          this.setData({ inputText: res.data });
          showSuccess('已粘贴');
        }
      }
    });
  },

  handleClear() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空输入文本吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData({ inputText: '', question: '' });
        }
      }
    });
  },

  previewImage() {
    if (this.data.imageFilePath) {
      wx.previewImage({
        urls: [this.data.imageFilePath]
      });
    }
  },

  // 核心：调用 AI 处理
  async handleProcess() {
    const { inputText, currentAction, question } = this.data;

    if (!inputText.trim()) {
      showError('请先输入文本');
      return;
    }

    if (currentAction === 'qa' && !question.trim()) {
      showError('请输入你的问题');
      return;
    }

    this.setData({ processing: true });
    showLoading('AI 正在处理...');

    try {
      const result = await aiProcess(inputText, currentAction, question, this.data.autoDetect, this.data.targetLang);

      hideLoading();
      this.setData({ processing: false });

      // 保存到历史记录
      try {
        await saveHistory({
          type: this.data.imageFilePath ? 'ocr' : 'text',
          input: inputText,
          output: result,
          action: currentAction,
          inputPreview: inputText.substring(0, 100)
        });
      } catch (e) {
        console.log('保存历史记录失败', e);
      }

      // 跳转结果页
      app.globalData.tempResult = {
        type: 'ai',
        input: inputText,
        output: result,
        action: currentAction,
        question
      };
      wx.navigateTo({ url: '/pages/result/result' });

    } catch (err) {
      hideLoading();
      this.setData({ processing: false });
      showError(err.message || '处理失败，请重试');
    }
  }
});
