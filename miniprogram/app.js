// app.js - AI文档助手小程序入口
App({
  globalData: {
    // 云开发环境ID，部署后请替换为你自己的环境ID
    cloudEnv: 'zx-15186141286-d5gmyzyzq09011f1d',
    userInfo: null,
    // 临时传递给结果页的数据
    tempResult: null
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: this.globalData.cloudEnv,
      traceUser: true
    });
  }
});
