// 车牌规范化：全角转半角、去掉分隔符与空白、统一大写
export const normalizePlate = (value) => String(value || '')
  .normalize('NFKC')
  .toUpperCase()
  .replace(/[\s\-—_·•．.]/g, '')

const PROVINCE_CHARS = '京津冀晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川贵云藏陕甘青宁新'

// 识别常见蓝牌与小型新能源绿牌：绿牌为 8 位且序号首位为 D/F。
// 无法按该规则判定的号码返回 unknown，不误标为新能源。
export const getPlateType = (value) => {
  const plate = normalizePlate(value)
  if (plate.length !== 7 && plate.length !== 8) return 'unknown'
  if (!PROVINCE_CHARS.includes(plate[0]) || !/[A-Z]/.test(plate[1])) return 'unknown'

  const serial = plate.slice(2)
  if (!/^[0-9A-Z]+$/.test(serial)) return 'unknown'
  if (plate.length === 8 && /^[DF][0-9A-Z]{5}$/.test(serial)) return 'green'
  return plate.length === 7 && serial.length === 5 ? 'blue' : 'unknown'
}
