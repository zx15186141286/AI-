// pages/profile/profile.js - 个人中心逻辑
const { getHistoryList, deleteHistory, clearAllHistory } = require('../../utils/cloud');
const { formatTime, showLoading, hideLoading, showSuccess, showError, ACTION_MAP } = require('../../utils/common');

const app = getApp();

Page({
  data: {
    historyList: [],
    loading: false,
    totalCount: 0,
    todayCount: 0,
    userInfo: null,
    hasLogin: false,
    tempAvatarUrl: '',    // chooseAvatar 临时选择的头像
    tempNickname: ''      // 输入框临时昵称
  },

  onShow() {
    this.checkLogin();
    this.loadHistory();
  },

  // 检查本地是否已有登录信息（以 openid 为准）
  checkLogin() {
    try {
      const userInfo = wx.getStorageSync('userInfo');
      if (userInfo && userInfo.openid) {
        this.setData({ userInfo, hasLogin: true });
      } else {
        this.setData({ hasLogin: false });
      }
    } catch (e) {
      this.setData({ hasLogin: false });
    }
  },

  // 微信一键登录（获取真实 openid）
  async handleLogin() {
    try {
      showLoading('登录中...');

      const { code } = await wx.login();
      const loginRes = await wx.cloud.callFunction({
        name: 'login',
        data: { code }
      });

      hideLoading();

      if (!loginRes.result || loginRes.result.code !== 0) {
        showError('登录失败，请重试');
        return;
      }

      const openid = loginRes.result.data.openid;
      const userInfo = { avatarUrl: '', nickName: 'AI文档助手用户', openid };
      wx.setStorageSync('userInfo', userInfo);

      this.setData({ userInfo, hasLogin: true });
      console.log('用户登录成功，openid:', openid);
    } catch (err) {
      hideLoading();
      console.error('登录失败', err);
      showError('登录失败，请重试');
    }
  },

  // chooseAvatar 组件回调：用户从微信选择头像
  onChooseAvatar(e) {
    const avatarUrl = e.detail.avatarUrl || '';
    this.setData({ tempAvatarUrl: avatarUrl });
  },

  // 昵称输入
  onNicknameInput(e) {
    this.setData({ tempNickname: e.detail.value || '' });
  },

  // 保存资料：有头像就上传，没头像也允许保存昵称
  async onSaveProfile() {
    const { tempAvatarUrl, tempNickname, userInfo } = this.data;
    const nickName = tempNickname.trim();

    if (!nickName) {
      showError('请输入昵称');
      return;
    }

    try {
      showLoading('保存中...');
      let savedAvatarUrl = userInfo.avatarUrl || '';

      // 有选择新头像就上传
      if (tempAvatarUrl) {
        const cloudPath = 'user-avatars/' + userInfo.openid + '-' + Date.now() + '.jpg';
        const uploadRes = await wx.cloud.uploadFile({
          cloudPath,
          filePath: tempAvatarUrl
        });
        savedAvatarUrl = uploadRes.fileID;
      }

      // 写入云数据库
      await wx.cloud.callFunction({
        name: 'login',
        data: { avatarUrl: savedAvatarUrl, nickName }
      });

      // 存本地
      const newUserInfo = { ...userInfo, avatarUrl: savedAvatarUrl, nickName };
      wx.setStorageSync('userInfo', newUserInfo);
      this.setData({ userInfo: newUserInfo, tempAvatarUrl: '', tempNickname: '' });
      hideLoading();
      showSuccess('资料已保存');
    } catch (err) {
      hideLoading();
      console.error('保存资料失败', err);
      showError('保存失败，请重试');
    }
  },

  // 退出登录
  handleLogout() {
    wx.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('userInfo');
          this.setData({ userInfo: null, hasLogin: false });
          showSuccess('已退出');
        }
      }
    });
  },

  async loadHistory() {
    this.setData({ loading: true });
    try {
      const list = await getHistoryList(0, 50);

      const today = new Date();
      const todayStr = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
      let todayCount = 0;

      const historyList = list.map(item => {
        const actionInfo = ACTION_MAP[item.action] || {};
        const createdAt = item.createdAt ? new Date(item.createdAt) : null;
        const dayStr = createdAt ? `${createdAt.getFullYear()}-${createdAt.getMonth() + 1}-${createdAt.getDate()}` : '';
        if (dayStr === todayStr) todayCount++;

        return {
          ...item,
          inputPreview: (item.input || '').substring(0, 80),
          actionLabel: actionInfo.label || item.action,
          actionIcon: actionInfo.icon || '🤖',
          timeStr: formatTime(createdAt)
        };
      });

      this.setData({
        historyList,
        totalCount: list.length,
        todayCount,
        loading: false
      });
    } catch (e) {
      console.error('加载历史失败', e);
      this.setData({ loading: false });
    }
  },

  handleHistoryTap(e) {
    const item = e.currentTarget.dataset.item;
    app.globalData.tempResult = {
      type: 'history',
      input: item.input,
      output: item.output,
      action: item.action
    };
    wx.navigateTo({ url: '/pages/result/result' });
  },

  handleDeleteItem(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条记录吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await deleteHistory(id);
            showSuccess('已删除');
            this.loadHistory();
          } catch (err) {
            showError('删除失败');
          }
        }
      }
    });
  },

  handleClearAll() {
    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有历史记录吗？此操作不可恢复。',
      success: async (res) => {
        if (res.confirm) {
          try {
            await clearAllHistory();
            showSuccess('已清空');
            this.setData({ historyList: [], totalCount: 0, todayCount: 0 });
          } catch (err) {
            showError('清空失败');
          }
        }
      }
    });
  },

  handleAbout() {
    wx.showModal({
      title: '关于AI文档助手',
      content: '版本 1.0.0\n\n一款轻量级AI文档处理工具，支持拍照识字、智能总结、文字润色、多语翻译等功能。\n\n技术栈：微信小程序 + 微信云开发',
      showCancel: false
    });
  },

  handleFeedback() {
    wx.showModal({
      title: '意见反馈',
      content: '如有建议或问题，请通过小程序「意见反馈」功能提交，或发送邮件至开发者邮箱。',
      showCancel: false
    });
  }
});
