const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const results = {};

  // Step 1: 创建 history 集合
  try {
    await db.createCollection('history');
    results.history = 'created';
  } catch (e) {
    // -502012 = collection already exists
    if (e.errCode === -502012 || (e.errMsg && e.errMsg.includes('already exists'))) {
      results.history = 'already exists';
    } else {
      results.history = 'error: ' + JSON.stringify(e);
    }
  }

  // Step 2: 验证可写入
  try {
    const addRes = await db.collection('history').add({
      data: { _init: true, createdAt: db.serverDate() }
    });
    results.writeTest = 'ok, test id: ' + addRes._id;
    // 清理测试数据
    await db.collection('history').doc(addRes._id).remove();
    results.cleanTest = 'ok';
  } catch (e) {
    results.writeTest = 'error: ' + JSON.stringify(e);
  }

  return results;
};
