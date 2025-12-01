// 云函数调用封装
// 用途：统一处理云函数调用、错误提示、日志记录

/**
 * 云函数返回结果接口
 */
interface CloudFunctionResult {
  success: boolean
  data?: any
  message?: string
  errorCode?: string
  errorDetail?: string
}

/**
 * 云服务类
 */
class CloudService {
  /**
   * 调用云函数
   * @param functionName 云函数名称
   * @param data 传递给云函数的数据
   * @returns 云函数返回的数据
   */
  async call(functionName: string, data: any = {}): Promise<any> {
    try {
      console.log(`☁️ 调用云函数: ${functionName}`, data)
      
      const res = await wx.cloud.callFunction({
        name: functionName,
        data: data
      })
      
      const result = res.result as CloudFunctionResult
      
      if (result.success) {
        console.log(`✅ 云函数成功: ${functionName}`, result.data)
        return result.data
      } else {
        // 显示详细的错误信息（包括错误码）
        const errorMsg = result.errorCode 
          ? `${result.message} (错误码: ${result.errorCode})`
          : result.message || '操作失败'
        
        console.error(`❌ 云函数业务失败: ${functionName}`, {
          message: result.message,
          errorCode: result.errorCode,
          errorDetail: result.errorDetail
        })
        
        wx.showToast({
          title: errorMsg,
          icon: 'none',
          duration: 3000
        })
        throw new Error(errorMsg)
      }
    } catch (err: any) {
      console.error(`❌ 云函数调用失败: ${functionName}`, err)
      
      // 统一错误处理
      const errorMessage = err.errMsg || err.message || '网络请求失败'
      
      wx.showToast({
        title: errorMessage,
        icon: 'none',
        duration: 3000
      })
      
      throw err
    }
  }
  
  /**
   * 静默调用云函数（不显示错误提示）
   * @param functionName 云函数名称
   * @param data 传递给云函数的数据
   * @returns 云函数返回的数据或 null
   */
  async callSilent(functionName: string, data: any = {}): Promise<any | null> {
    try {
      const res = await wx.cloud.callFunction({
        name: functionName,
        data: data
      })
      
      const result = res.result as CloudFunctionResult
      
      if (result.success) {
        return result.data
      } else {
        console.warn(`⚠️ 云函数失败: ${functionName}`, result.message)
        return null
      }
    } catch (err) {
      console.error(`❌ 云函数失败: ${functionName}`, err)
      return null
    }
  }
}

// 导出单例
export default new CloudService()
