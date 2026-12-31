/**
 * 正規化單位名稱以進行嚴格重複比對：
 * - 移除所有半形空白、全形空白 (\u3000)、換行、Tab 與零寬隱藏字元
 * - 統一異體字（臺 -> 台）與全形括號
 * - 轉小寫
 */
export function normalizeUnitName(name = '') {
  return String(name || '')
    .replace(/[\s\u3000\u200B-\u200D\uFEFF]+/g, '')
    .replace(/臺/g, '台')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .toLowerCase();
}

/**
 * 清理可儲存的顯示名稱（移除首尾空白與隱藏零寬字元、將多個連續空白壓為單一空格）
 */
export function cleanUnitDisplayName(name = '') {
  return String(name || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\r\n\t]+/g, '')
    .trim();
}
