const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { action, id } = event;

  try {
    if (action === 'delete' && id) {
      // 删除单条
      await db.collection('history').doc(id).remove();
      return { code: 0, message: '已删除' };
    }

    if (action === 'clearAll') {
      // 云函数端批量删除（不受前端权限限制，一次清空全部）
      const res = await db.collection('history')
        .where({ _openid: db.command.exists(true) })
        .remove();
      return { code: 0, message: `已清空 ${res.deleted} 条记录` };
    }

    return { code: -1, message: '未知操作' };
  } catch (err) {
    console.error('historyManage error:', err);
    return { code: -1, message: err.message || '操作失败' };
  }
};
