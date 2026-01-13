// 云函数：生成房间小程序码
// 用途：为房间生成可扫描的小程序码，用于快速加入房间
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  try {
    const { OPENID } = cloud.getWXContext()
    const { roomCode } = event  // 房间号
    
    console.log('🎨 生成小程序码请求')
    console.log('- 房间号:', roomCode)
    console.log('- OPENID:', OPENID)
    
    // 验证房间号
    if (!roomCode || roomCode.length !== 6) {
      console.error('❌ 房间号格式错误:', roomCode)
      return {
        success: false,
        message: '无效的房间号'
      }
    }
    
    // 调用微信接口生成小程序码
    // scene 参数格式: code=123456 (最大32字符)
    console.log('📡 调用微信接口生成小程序码...')
    
    const result = await cloud.openapi.wxacode.getUnlimited({
      scene: `code=${roomCode}`,  // 场景值，扫码后会在 onLoad 的 options.scene 中获取
      // 不传 page 参数，让微信自动跳转到小程序首页（app.json 中 pages 数组第一个页面）
      // 这样可以避免真机环境对页面路径匹配的严格要求
      width: 280,  // 二维码宽度（像素），默认430
      autoColor: false,  // 不自动配置线条颜色
      lineColor: {  // 设置线条颜色为棕色（麻将主题色）
        r: 93,
        g: 64,
        b: 55
      },
      isHyaline: false  // 不透明背景
    })
    
    // 检查生成结果
    if (!result || !result.buffer) {
      console.error('❌ 微信接口返回数据异常:', result)
      return {
        success: false,
        message: '生成小程序码失败：微信接口返回数据为空'
      }
    }
    
    console.log('✅ 小程序码生成成功，大小:', result.buffer.length, 'bytes')
    
    // 将 Buffer 上传到云存储
    console.log('📤 上传到云存储...')
    const uploadResult = await cloud.uploadFile({
      cloudPath: `qrcodes/room_${roomCode}_${Date.now()}.png`,  // 云存储路径
      fileContent: result.buffer  // 文件内容（Buffer）
    })
    
    console.log('✅ 小程序码已上传到云存储:', uploadResult.fileID)
    
    // 获取临时下载链接（有效期7天）
    console.log('🔗 获取临时下载链接...')
    const tempUrlResult = await cloud.getTempFileURL({
      fileList: [uploadResult.fileID]
    })
    
    const tempUrl = tempUrlResult.fileList[0].tempFileURL
    
    console.log('✅ 临时链接生成成功')
    
    return {
      success: true,
      data: {
        fileID: uploadResult.fileID,  // 云存储文件ID
        tempUrl: tempUrl  // 临时下载链接
      },
      message: '小程序码生成成功'
    }
    
  } catch (err) {
    console.error('❌ 生成小程序码失败:', err)
    console.error('错误详情:', JSON.stringify(err))
    
    // 返回详细的错误信息
    return {
      success: false,
      message: err.errMsg || err.message || '生成小程序码失败',
      errorCode: err.errCode || 'UNKNOWN',
      errorDetail: err.toString()
    }
  }
}

