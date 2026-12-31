import * as XLSX from 'xlsx';

function getTodayStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatDateTime(ts) {
  if (!ts) return '無紀錄';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * 匯出「派案合作單位總表」Excel (.xlsx)
 * @param {Array} unitsList 單位清單（含統計欄位）
 * @param {Object} options { scopeLabel?: string }
 */
export function exportDispatchUnitsToExcel(unitsList = [], options = {}) {
  const { scopeLabel = '全部' } = options;

  const rows = unitsList.map((u, idx) => ({
    順位: u.isStopped ? '停派' : idx + 1,
    單位ID: u.id || '',
    單位名稱: u.name || '',
    合作狀態: u.isStopped ? '停派/未合作' : '合作中',
    意向書簽署: u.hasLetterOfIntent ? '已簽署' : '未簽署',
    服務區域: Array.isArray(u.serviceAreas) ? u.serviceAreas.join('、') : '',
    可提供服務: Array.isArray(u.services) ? u.services.join(', ') : '',
    星級評分: u.rating ? `${u.rating} 星` : '無',
    總派案: u.dispatchCount || 0,
    成功輪派: u.successCount || 0,
    指定本單位: u.designatedThis || 0,
    指定它單位: u.designatedOther || 0,
    違規停派: u.stopCount || 0,
    最後成功接案日: formatDateTime(u.latestSuccessTime),
    最新留言備註:
      Array.isArray(u.comments) && u.comments.length > 0
        ? u.comments.map((c) => `${c.author || ''}: ${c.content || ''}`).join(' | ')
        : '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);

  // 設定合理欄寬，開啟 Excel 直接清晰可讀且支援篩選
  worksheet['!cols'] = [
    { wch: 8 },  // 順位
    { wch: 10 }, // 單位ID
    { wch: 44 }, // 單位名稱
    { wch: 12 }, // 合作狀態
    { wch: 12 }, // 意向書簽署
    { wch: 22 }, // 服務區域
    { wch: 28 }, // 可提供服務
    { wch: 10 }, // 星級評分
    { wch: 10 }, // 總派案
    { wch: 10 }, // 成功輪派
    { wch: 12 }, // 指定本單位
    { wch: 12 }, // 指定它單位
    { wch: 10 }, // 違規停派
    { wch: 20 }, // 最後成功接案日
    { wch: 36 }, // 最新留言備註
  ];

  if (rows.length > 0) {
    worksheet['!autofilter'] = { ref: `A1:O${rows.length + 1}` };
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '派案單位總表');

  const safeLabel = scopeLabel === '全部' ? '' : `_${scopeLabel}`;
  const fileName = `悠康A單位_派案合作單位總表${safeLabel}_${getTodayStamp()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return { fileName, count: rows.length };
}

/**
 * 匯出「轉介合作單位總表」Excel (.xlsx)
 */
export function exportReferralUnitsToExcel(unitsList = [], statsMap = {}) {
  const rows = unitsList.map((u, idx) => {
    const st = statsMap[u.name] || { count: 0, latestDate: null };
    return {
      順位: u.isStopped ? '已停用' : idx + 1,
      單位ID: u.id || '',
      轉介單位名稱: u.name || '',
      合作狀態: u.isStopped ? '已停用' : '合作中',
      意向書簽署: u.hasLetterOfIntent ? '已簽署' : '未簽署',
      服務區域: Array.isArray(u.serviceAreas) ? u.serviceAreas.join('、') : '',
      轉介服務項目: Array.isArray(u.services) ? u.services.join('、') : '',
      星級評分: u.rating ? `${u.rating} 星` : '無',
      累計轉介次數: st.count || 0,
      最近轉介日期: st.latestDate ? String(st.latestDate).split('T')[0] : '無紀錄',
      最新留言備註:
        Array.isArray(u.comments) && u.comments.length > 0
          ? u.comments.map((c) => `${c.author || ''}: ${c.content || ''}`).join(' | ')
          : '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 10 },
    { wch: 36 },
    { wch: 10 },
    { wch: 12 },
    { wch: 22 },
    { wch: 44 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 36 },
  ];

  if (rows.length > 0) {
    worksheet['!autofilter'] = { ref: `A1:K${rows.length + 1}` };
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '轉介單位總表');

  const fileName = `悠康A單位_轉介合作單位總表_${getTodayStamp()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
  return { fileName, count: rows.length };
}
