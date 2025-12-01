// 本地存储封装
// 用途：统一处理本地数据存储，支持类型安全

/**
 * 本地存储服务类
 */
class StorageService {
  /**
   * 保存数据
   * @param key 键名
   * @param value 值（会自动序列化）
   */
  set(key: string, value: any): boolean {
    try {
      wx.setStorageSync(key, value)
      return true
    } catch (err) {
      console.error('❌ 保存数据失败:', key, err)
      return false
    }
  }
  
  /**
   * 获取数据
   * @param key 键名
   * @param defaultValue 默认值
   * @returns 存储的值或默认值
   */
  get<T = any>(key: string, defaultValue: T | null = null): T | null {
    try {
      const value = wx.getStorageSync(key)
      return value !== '' ? value : defaultValue
    } catch (err) {
      console.error('❌ 读取数据失败:', key, err)
      return defaultValue
    }
  }
  
  /**
   * 删除数据
   * @param key 键名
   */
  remove(key: string): boolean {
    try {
      wx.removeStorageSync(key)
      return true
    } catch (err) {
      console.error('❌ 删除数据失败:', key, err)
      return false
    }
  }
  
  /**
   * 清空所有数据
   */
  clear(): boolean {
    try {
      wx.clearStorageSync()
      return true
    } catch (err) {
      console.error('❌ 清空数据失败:', err)
      return false
    }
  }
  
  /**
   * 异步保存数据
   */
  async setAsync(key: string, value: any): Promise<boolean> {
    try {
      await wx.setStorage({
        key: key,
        data: value
      })
      return true
    } catch (err) {
      console.error('❌ 异步保存数据失败:', key, err)
      return false
    }
  }
  
  /**
   * 异步获取数据
   */
  async getAsync<T = any>(key: string, defaultValue: T | null = null): Promise<T | null> {
    try {
      const res = await wx.getStorage({ key: key })
      return res.data !== undefined ? res.data : defaultValue
    } catch (err) {
      return defaultValue
    }
  }
}

// 导出单例
export default new StorageService()

// 常用的存储键名
export const StorageKeys = {
  USER_INFO: 'userInfo',
  ROOM_INFO: 'roomInfo',
  GAME_RULES: 'gameRules',
  RECENT_ROOMS: 'recentRooms'
}

