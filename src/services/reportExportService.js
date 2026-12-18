/**
 * 報表匯出服務 (5-Tab 完整月報表聚合器與 Google Apps Script 傳輸)
 */
import { calculateWorkdayOverdueDays } from '../utils/deadlineCalculator';

export const DEFAULT_A_UNIT_NAME = '悠康事業有限公司附設新北市私立悠康居家長照機構';

const SUCCESS_DISPATCH_RESULTS = new Set([
  '服務提供',
  '服務提供(第二輪)',
  '出備已派案',
  '案主指定(本單位)',
  '外單位自開案',
]);

const BC_SERVICE_CODES = new Set([
  'BA', 'BA09', 'BB', 'BC', 'BD',
  'CA', 'CB', 'CC', 'CD',
]);

function isReferralCase(item = {}) {
  return (
    item.recordCategory === 'referral' ||
    Boolean(item.referralType) ||
    (item.serviceContent || '').startsWith('轉介_')
  );
}

function isYukangUnit(unitName = '') {
  return String(unitName || '').includes('悠康');
}

/**
 * 將日期時間字串統一整理為 YYYY/MM/DD（供報表欄位整潔顯示）
 */
export function formatDateOnly(dateStr = '') {
  if (!dateStr) return '';
  const raw = String(dateStr).trim();
  const datePart = raw.split(/[T\s]/)[0];
  const parts = datePart.split(/[\/\-]/);
  if (parts.length >= 3) {
    let year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      if (year < 1911) year += 1911;
      return `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
    }
  }
  return datePart;
}

/**
 * 取得有效工作天數（優先使用表單計算值，否則以 0.5 天為單位依工作天重算）
 */
export function getEffectiveOverdueDays(item = {}) {
  if (
    item.overdueDays !== undefined &&
    item.overdueDays !== null &&
    item.overdueDays !== '' &&
    !isNaN(Number(item.overdueDays))
  ) {
    return Number(item.overdueDays);
  }
  if (item.aUnitNotifyDate && item.firstServiceDate) {
    const { overdueDays } = calculateWorkdayOverdueDays(item.aUnitNotifyDate, item.firstServiceDate, 3);
    return overdueDays;
  }
  return null;
}

/**
 * 將西元年與月份轉為民國年月字串
 * @param {number} year 西元年 (例如: 2026)
 * @param {number} month 月份 (1~12)
 * @returns {string} 例如: "115年12月"
 */
export function formatRocMonth(year, month) {
  const rocYear = year - 1911;
  const monthPad = String(month).padStart(2, '0');
  return `${rocYear}年${monthPad}月`;
}

/**
 * 過濾出指定西元年月之個案
 * - 派案紀錄（表 1 / 4 / 5）：優先以 A單位照會日 (aUnitNotifyDate) 歸屬月份，無則退回送審日 -> 建檔日
 * - 轉介紀錄（表 2 / 3）：優先以轉介日期 (referralDate) 歸屬月份，無則退回建檔日
 */
export function filterCasesByMonth(cases = [], year, month) {
  const targetYear = Number(year);
  const targetMonth = Number(month);

  return cases.filter((item) => {
    if (!item) return false;
    const caseDate = isReferralCase(item)
      ? (item.referralDate || item.date || '')
      : (item.aUnitNotifyDate || item.approvalDate || item.date || '');

    if (!caseDate) return false;

    const parts = String(caseDate).trim().split(/[\/\-\sT]/);
    if (parts.length >= 2) {
      let y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (isNaN(y) || isNaN(m)) return false;
      if (y < 1911) y += 1911; // 支援民國年字串
      return y === targetYear && m === targetMonth;
    }
    return false;
  });
}

/**
 * 建立 Sheet 1: 派案情形回復表 (21 欄: A ~ U)
 * - 悠康排第 1 列（黃底紅字），僅「服務提供」計入次數（與內轉定義一致）
 * - 外單位所有成功接案結果皆計入（未接案不計）
 * - C 欄 = 全系統所有在案量（不含結案，依不重複案號計）、D 欄 = 當月非自行發掘、E 欄 = 當月自行發掘
 */
export function buildSheet1Matrix(cases = [], aUnitName = DEFAULT_A_UNIT_NAME, allCases = null) {
  const dispatchCases = cases.filter((c) => !isReferralCase(c));
  if (dispatchCases.length === 0) return [];

  // C 欄：全系統所有在案量（不含結案，與「個案」頁面總個案數一致）
  const activePool = Array.isArray(allCases) ? allCases : cases;
  const totalActiveCases = new Set(
    activePool.filter((c) => c && !c.isClosed && c.id).map((c) => c.id)
  ).size;

  // D / E 欄：當月不重複案號統計（E = 自行發掘、D = 照管當月派案非自行發掘）
  const selfIds = new Set();
  const cmsIds = new Set();
  dispatchCases.forEach((c) => {
    if (!c.id) return;
    if (c.dispatchType === '自行發掘') {
      selfIds.add(c.id);
    }
  });
  dispatchCases.forEach((c) => {
    if (!c.id) return;
    if (!selfIds.has(c.id)) {
      cmsIds.add(c.id);
    }
  });
  const selfDispatches = selfIds.size;
  const cmsDispatches = cmsIds.size;
  const totalCases = totalActiveCases;

  const bUnitMap = {};

  dispatchCases.forEach((item) => {
    const bName = (item.bUnitName || '').trim();
    if (!bName) return;

    const yukang = isYukangUnit(bName);
    const result = item.dispatchResult || '';

    // 悠康僅「服務提供」計入；外單位所有成功接案結果皆計入
    const isCounted = yukang
      ? result === '服務提供'
      : SUCCESS_DISPATCH_RESULTS.has(result);

    if (!isCounted) return;

    if (!bUnitMap[bName]) {
      bUnitMap[bName] = {
        name: bName,
        isYukang: yukang,
        ba: 0, bb: 0, bc: 0,
        ca: 0, cb: 0, cc: 0, cd: 0,
        transport: 0,
        homeRespite: 0, dayRespite: 0, instRespite: 0,
        smallScale: 0, cStation: 0, shortRespite: 0,
        remarks: new Set(),
      };
    }

    const svc = (item.serviceContent || '').trim();
    if (svc === 'BA' || svc === 'BA09') bUnitMap[bName].ba += 1;
    else if (svc === 'BB') bUnitMap[bName].bb += 1;
    else if (svc === 'BC') bUnitMap[bName].bc += 1;
    else if (svc === 'CA') bUnitMap[bName].ca += 1;
    else if (svc === 'CB') bUnitMap[bName].cb += 1;
    else if (svc === 'CC') bUnitMap[bName].cc += 1;
    else if (svc === 'CD') bUnitMap[bName].cd += 1;
    else if (svc === 'DA') bUnitMap[bName].transport += 1;
    else if (svc === 'GA09') bUnitMap[bName].homeRespite += 1;
    else if (svc === 'GA03' || svc === 'GA04' || svc === 'GA03_04') bUnitMap[bName].dayRespite += 1;
    else if (svc === 'GA05') bUnitMap[bName].instRespite += 1;
    else if (svc === 'GA06') bUnitMap[bName].smallScale += 1;
    else if (svc === 'GA07') bUnitMap[bName].cStation += 1;
    else if (svc === 'SC09' || svc === 'SC03') bUnitMap[bName].shortRespite += 1;

    if (item.remarks && item.remarks.trim()) {
      bUnitMap[bName].remarks.add(item.remarks.trim());
    }
  });

  // 悠康永遠置頂排第 1 列
  const bUnits = Object.values(bUnitMap).sort((a, b) => {
    if (a.isYukang !== b.isYukang) return a.isYukang ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-Hant');
  });

  if (bUnits.length === 0) return [];

  const fmt = (val) => (val > 0 ? val : '');

  return bUnits.map((b, index) => [
    index === 0 ? aUnitName : '',           // A: A單位名稱 (僅第 1 列顯示，第 9 列起不重複代入)
    index + 1,                              // B: 序號 (依出現 B 單位名稱依序排列 1, 2, 3...)
    index === 0 ? totalCases : '',          // C: 單位總在案量 (全系統在案總數，不含結案)
    index === 0 ? cmsDispatches : '',       // D: 照管當月派案量 (含新/復評案)
    index === 0 ? selfDispatches : '',      // E: 當月自行發掘之個案數
    b.name,                                 // F: B單位名稱
    fmt(b.ba),                              // G: BA
    fmt(b.bb),                              // H: BB
    fmt(b.bc),                              // I: BC
    fmt(b.ca),                              // J: CA
    fmt(b.cb),                              // K: CB
    fmt(b.cc),                              // L: CC
    fmt(b.cd),                              // M: CD
    fmt(b.transport),                       // N: 交通接送 (DA)
    fmt(b.homeRespite),                     // O: 居喘 (GA09)
    fmt(b.dayRespite),                      // P: 日照喘息 (GA03/04)
    fmt(b.instRespite),                     // Q: 機喘 (GA05)
    fmt(b.smallScale),                      // R: 小規模多機能 (GA06)
    fmt(b.cStation),                        // S: 巷弄長照站 (GA07)
    fmt(b.shortRespite),                    // T: 短照服務 (SC09/03)
    Array.from(b.remarks).join('；'),       // U: 備註
  ]);
}

/**
 * 建立 Sheet 2: 其他長照服務資源連結表 (26 欄: A ~ Z)
 */
export function buildSheet2Matrix(cases = [], aUnitName = DEFAULT_A_UNIT_NAME) {
  const referrals = cases.filter(
    (c) =>
      isReferralCase(c) &&
      (c.referralType === '其他長照服務連結' ||
        (!c.referralType && c.serviceContent === '轉介_其他長照'))
  );

  if (referrals.length === 0) return [];

  return referrals.map((item, index) => {
    // 14 個資源連結項目 (H ~ U: 專業資源 10 項 + 醫療相關資源 4 項)
    const res = new Array(14).fill('');
    const target = (item.referralTarget || '').trim();
    const count = Math.max(1, Number(item.serviceCount) || 1);

    if (target === '失智症社區服務據點' || target.includes('失智')) res[0] = count;
    else if (target === '緊急救援' || target.includes('救援')) res[1] = count;
    else if (target === '緊急安置' || target.includes('安置')) res[2] = count;
    else if (target === '家照服務' || target.includes('家照')) res[3] = count;
    else if (target === '二手輔具/輔具資源中心' || target.includes('輔具')) res[4] = count;
    else if (target === '急難救助' || target.includes('急難')) res[5] = count;
    else if (target === '物資補助' || target.includes('物資')) res[6] = count;
    else if (target === '到宅修繕' || target.includes('修繕')) res[7] = count;
    else if (target === '志工關懷訪視' || target.includes('志工') || target.includes('訪視')) res[8] = count;
    else if (target === '其他說明 (專業資源)') res[9] = count;
    else if (target === '居家醫療' || target.includes('居家醫療')) res[10] = count;
    else if (target === '安寧緩和' || target.includes('安寧')) res[11] = count;
    else if (target === '健保居家護理' || target.includes('健保') || target.includes('居家護理')) res[12] = count;
    else if (target === '其他說明 (醫療相關資源)' || target.includes('醫療')) res[13] = count;
    else if (target) res[9] = count;

    return [
      index + 1,                                         // A: 序號
      aUnitName,                                         // B: A單位名稱
      item.area || '',                                   // C: 行政區
      item.id || '',                                     // D: 案號
      formatDateOnly(item.referralDate || item.date),    // E: 轉介日期
      item.referralUnitName || item.bUnitName || '',     // F: 服務單位名稱
      item.referralReason || '',                         // G: 轉介原因摘要
      ...res,                                            // H ~ U: 14 項資源服務筆數
      item.referralRemarks || '',                        // V: 備註
      formatDateOnly(item.referralReplyDate),            // W: 轉介回復日期
      item.referralFollowUp || '',                       // X: 轉介追蹤回覆說明
      item.hasReferralForm ? '是' : '否',                // Y: 是否有轉介單
      item.isCMSRecorded ? '是' : '否',                  // Z: 是否已完成服務紀錄登載
    ];
  });
}

/**
 * 建立 Sheet 3: 轉介醫事C巷弄長照站連結表 (18 欄: A ~ R)
 */
export function buildSheet3Matrix(cases = [], aUnitName = DEFAULT_A_UNIT_NAME) {
  const cCases = cases.filter(
    (c) =>
      isReferralCase(c) &&
      (c.referralType === '轉介醫事C巷弄長照站連結' ||
        c.serviceContent === '轉介_醫事C')
  );

  if (cCases.length === 0) return [];

  return cCases.map((item, index) => {
    // 5 個資源分類 (I ~ M)
    const cats = new Array(5).fill('');
    const target = (item.referralTarget || '').trim();
    const count = Math.max(1, Number(item.serviceCount) || 1);

    if (target === '2-3級轉介巷弄長照站' || target.includes('2-3級')) cats[0] = count;
    else if (target === '複評結果未達2級(結案)' || target.includes('未達2級')) cats[1] = count;
    else if (target === '提供社照C巷弄長照站資訊' || target.includes('社照C')) cats[2] = count;
    else if (
      target === '居家/社區照顧服務不符合需求或入住機構' ||
      target.includes('入住機構') ||
      target.includes('不符')
    ) cats[3] = count;
    else if (target === '提供住宿式機構資訊' || target.includes('住宿式機構')) cats[4] = count;

    return [
      index + 1,                                         // A: 序號
      aUnitName,                                         // B: A單位名稱
      formatDateOnly(item.referralDate || item.date),    // C: 轉介日期
      formatDateOnly(item.referralReplyDate),            // D: 轉介追蹤日期
      item.area || '',                                   // E: 行政區
      item.referralUnitName || item.bUnitName || '',     // F: 服務單位名稱
      item.id || '',                                     // G: 案號
      item.name || '',                                   // H: 個案姓名
      ...cats,                                           // I ~ M: 5 項資源分類服務筆數
      item.isCMSRecorded ? '是' : '否',                  // N: 是否已完成CMS系統服務紀錄登載
      item.hasReferralForm ? '是' : '否',                // O: 填寫轉介單
      item.referralFollowUp || '',                       // P: 轉介追蹤情形
      item.emailSentStatus || '',                        // Q: 當月是否已完成轉介單一併寄至承辦人信箱
      item.referralRemarks || '',                        // R: 備註
    ];
  });
}

/**
 * 建立 Sheet 4: 追蹤B碼服務時效性回復表 (9 欄: A ~ I)
 * - 僅針對 B 碼 (BA/BA09/BB/BC/BD) 與 C 碼 (CA/CB/CC/CD) 且有填寫首次服務日期之成功派案
 * - 依「單位 × 碼別」分列，僅列出當月有派案的組合
 * - 統一採用介面「超過天數（工作天，0.5 天為單位）」分組
 */
export function buildSheet4Matrix(cases = []) {
  const bUnitStats = {};

  cases.forEach((item) => {
    if (isReferralCase(item)) return;
    const svc = (item.serviceContent || '').trim();
    if (!BC_SERVICE_CODES.has(svc)) return;
    if (!SUCCESS_DISPATCH_RESULTS.has(item.dispatchResult || '')) return;
    if (!item.firstServiceDate) return;

    const bName = (item.bUnitName || '').trim() || '未指定單位';
    const groupKey = `${bName}__${svc}`;

    if (!bUnitStats[groupKey]) {
      bUnitStats[groupKey] = {
        name: bName,
        isYukang: isYukangUnit(bName),
        serviceItem: svc,
        total: 0,
        d1_3: 0,
        d4_5: 0,
        d6_7: 0,
        d8_13: 0,
        d14plus: 0,
      };
    }

    const days = getEffectiveOverdueDays(item) ?? 0;
    bUnitStats[groupKey].total += 1;

    if (days <= 3) bUnitStats[groupKey].d1_3 += 1;
    else if (days <= 5) bUnitStats[groupKey].d4_5 += 1;
    else if (days <= 7) bUnitStats[groupKey].d6_7 += 1;
    else if (days <= 13) bUnitStats[groupKey].d8_13 += 1;
    else bUnitStats[groupKey].d14plus += 1;
  });

  const list = Object.values(bUnitStats).sort((a, b) => {
    if (a.isYukang !== b.isYukang) return a.isYukang ? -1 : 1;
    const nameDiff = a.name.localeCompare(b.name, 'zh-Hant');
    if (nameDiff !== 0) return nameDiff;
    return a.serviceItem.localeCompare(b.serviceItem);
  });

  if (list.length === 0) return [];

  return list.map((item, index) => [
    index + 1,           // A: 序號
    item.name,           // B: 服務單位名稱
    item.serviceItem,    // C: 照顧服務項目 (B/C 碼別)
    item.total,          // D: 總人數 (GAS 寫入時會保護/設定 SUM 公式)
    item.d1_3,           // E: 1-3天
    item.d4_5,           // F: 4-5天
    item.d6_7,           // G: 6-7天
    item.d8_13,          // H: 8-13天
    item.d14plus,        // I: 14天以上
  ]);
}

/**
 * 建立 Sheet 5: 追蹤服務異常回復表 (17 欄: A ~ Q)
 * - 所有碼別（含 B/C/D/G/S）只要「超過天數 > 3 天」或「有填寫原因分類」皆收錄
 * - J 欄派案日期 = A單位照會日、K 欄接案日期 = 首次服務日期
 * - M 欄品質類異常事項留空（不連結系統資料）
 */
export function buildSheet5Matrix(
  cases = [],
  aUnitName = DEFAULT_A_UNIT_NAME,
  targetRocMonthStr = ''
) {
  const anomalies = cases.filter((c) => {
    if (isReferralCase(c)) return false;
    const days = getEffectiveOverdueDays(c);
    const isOverThreeDays = days !== null && days > 3;
    const hasReasonType = Boolean(c.anomalyReasonType && c.anomalyReasonType.trim() !== '');
    return isOverThreeDays || hasReasonType;
  });

  if (anomalies.length === 0) return [];

  return anomalies.map((item, index) => {
    const days = getEffectiveOverdueDays(item);

    return [
      index + 1,                                 // A: 序號
      aUnitName,                                 // B: A單位名稱(請寫單位全銜)
      item.area || '',                           // C: 行政區/責任次分區
      item.bUnitName || '',                      // D: 單位名稱(請寫單位全銜)
      item.id || '',                             // E: 案號
      targetRocMonthStr,                         // F: 月份
      item.serviceContent || '',                 // G: 服務碼別項目
      item.anomalyReasonType || '',              // H: 原因分類(單位/案家)
      formatDateOnly(item.anomalyDate),          // I: 異常發生日(設定日期)
      formatDateOnly(item.aUnitNotifyDate),      // J: 派案日期 (A單位照會日)
      formatDateOnly(item.firstServiceDate),     // K: 接案日期 (首次服務日期)
      days !== null ? days : '',                 // L: 超過天數
      '',                                        // M: 品質類-異常事項 (不連結系統資料，留空)
      item.anomalySummary || '',                 // N: 異常內容摘述
      item.followUpStatus || '',                 // O: 後續追蹤/辦理情形
      item.otherNote || '',                      // P: 其他
      item.remarks || '',                        // Q: 備註
    ];
  });
}

/**
 * 預覽指定月份 5 張報表各抓取的資料筆數
 */
export function buildMonthlyReportPreview({ cases = [], year, month, aUnitName = DEFAULT_A_UNIT_NAME }) {
  const rocMonthStr = formatRocMonth(year, month);
  const filteredCases = filterCasesByMonth(cases, year, month);
  return {
    rocMonthStr,
    totalMatchedRecords: filteredCases.length,
    sheet1Count: buildSheet1Matrix(filteredCases, aUnitName, cases).length,
    sheet2Count: buildSheet2Matrix(filteredCases, aUnitName).length,
    sheet3Count: buildSheet3Matrix(filteredCases, aUnitName).length,
    sheet4Count: buildSheet4Matrix(filteredCases).length,
    sheet5Count: buildSheet5Matrix(filteredCases, aUnitName, rocMonthStr).length,
  };
}

/**
 * 執行完整 5-Tab 月報表匯出 (透過 Form POST 直連 GAS，一次產製同時提供 Google Sheet 連結與 Excel 下載)
 */
export async function exportMonthlyReport({
  cases = [],
  year,
  month,
  aUnitName = DEFAULT_A_UNIT_NAME,
  exportType = 'both',
}) {
  const rocMonthStr = formatRocMonth(year, month);
  const reportFileName = `悠康居家社區整合型服務中心A單位派案B單位-每月情形回復表_${rocMonthStr}`;
  const filteredCases = filterCasesByMonth(cases, year, month);

  const payload = {
    targetMonthStr: rocMonthStr,
    fileName: reportFileName,
    aUnitFullName: aUnitName,
    exportType, // 'both' | 'sheet' | 'excel'
    sheet1Data: buildSheet1Matrix(filteredCases, aUnitName, cases),
    sheet2Data: buildSheet2Matrix(filteredCases, aUnitName),
    sheet3Data: buildSheet3Matrix(filteredCases, aUnitName),
    sheet4Data: buildSheet4Matrix(filteredCases),
    sheet5Data: buildSheet5Matrix(filteredCases, aUnitName, rocMonthStr),
  };

  const gasUrl = import.meta.env.VITE_GAS_REPORT_EXPORT_URL;

  if (!gasUrl) {
    console.warn('⚠️ VITE_GAS_REPORT_EXPORT_URL 未設定，開啟範本網址。');
    const fallbackUrl =
      exportType === 'excel'
        ? 'https://docs.google.com/spreadsheets/d/10gAo61b7d3_V4DMcxApDmfqNiDANAoet5z3vmcxVSrM/export?format=xlsx'
        : 'https://docs.google.com/spreadsheets/d/10gAo61b7d3_V4DMcxApDmfqNiDANAoet5z3vmcxVSrM/edit';

    window.open(fallbackUrl, '_blank');
    return {
      success: true,
      isSimulated: true,
      fileName: reportFileName,
    };
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = gasUrl;
  form.target = '_blank';

  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'payload';
  input.value = JSON.stringify(payload);
  form.appendChild(input);

  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);

  return {
    success: true,
    fileName: reportFileName,
  };
}
