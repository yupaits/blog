// 车牌规范化：全角转半角、去掉分隔符与空白、统一大写
export const normalizePlate = (value) => String(value || '')
  .normalize('NFKC')
  .toUpperCase()
  .replace(/[\s\-—_·•．.]/g, '')
