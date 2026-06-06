const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

/**
 * login 云函数 - 微信标准 Code 换 Session 登录
 * 流程：
 *   1. 小程序端 wx.login() 获取 code
 *   2. 云函数自动执行 jscode2session（无需手动传 code）
 *   3. 返回真实 openid + unionid（如果有）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const unionid = wxContext.UNIONID || '';
  const nickName = event.nickName || '';
  const avatarUrl = event.avatarUrl || '';

  // 写入/更新 users 集合（记录真实用户身份）
  try {
    const db = cloud.database();
    const { data } = await db.collection('users').where({ openid }).get();

    if (data.length === 0) {
      // 新用户：写入记录
      await db.collection('users').add({
        data: {
          openid,
          unionid,
          nickName,
          avatarUrl,
          createdAt: db.serverDate()
        }
      });
      console.log('新用户已写入 users 集合，openid:', openid);
    } else {
      // 已有用户：更新登录时间（可选：如果传了昵称/头像也更新）
      const updateData = {};
      if (nickName) updateData.nickName = nickName;
      if (avatarUrl) updateData.avatarUrl = avatarUrl;
      updateData.lastLoginAt = db.serverDate();

      await db.collection('users').where({ openid }).update({ data: updateData });
      console.log('用户已存在，更新 lastLoginAt，openid:', openid);
    }
  } catch (err) {
    // users 集合可能还没创建，打印日志但不阻断登录
    console.warn('users 集合操作失败（请在云开发控制台新建 users 集合）:', err.message);
  }

  return {
    code: 0,
    data: {
      openid,
      unionid,
      nickName,
      avatarUrl
    }
  };
};
