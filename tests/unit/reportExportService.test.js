import { describe, it, expect } from 'vitest';
import {
  formatRocMonth,
  filterCasesByMonth,
  buildSheet1Matrix,
  buildSheet2Matrix,
  buildSheet3Matrix,
  buildSheet4Matrix,
  buildSheet5Matrix,
  buildMonthlyReportPreview,
} from '../../src/services/reportExportService';

describe('reportExportService', () => {
  it('correctly converts West year and month to Republic of China year string', () => {
    expect(formatRocMonth(2026, 3)).toBe('115年03月');
    expect(formatRocMonth(2026, 12)).toBe('115年12月');
  });

  it('filters dispatch cases by aUnitNotifyDate first and referral cases by referralDate first', () => {
    const mockCases = [
      { id: 'D1', recordCategory: 'dispatch', date: '2026/11/28', aUnitNotifyDate: '2026-12-02T10:00:00' },
      { id: 'D2', recordCategory: 'dispatch', date: '2026/12/05', aUnitNotifyDate: '2026-11-29T10:00:00' },
      { id: 'R1', recordCategory: 'referral', referralType: '其他長照服務連結', date: '2026/11/25', referralDate: '2026-12-03' },
      { id: 'R2', recordCategory: 'referral', referralType: '轉介醫事C巷弄長照站連結', date: '2026/12/01', referralDate: '2026-11-30' },
    ];
    const filtered = filterCasesByMonth(mockCases, 2026, 12);
    expect(filtered.map((c) => c.id)).toEqual(['D1', 'R1']);
  });

  it('Sheet 1: puts Yukang first (only 服務提供), counts external successful results, and dedupes C/D/E by case id', () => {
    const mockCases = [
      // 悠康 - 服務提供 (計入)
      { id: 'C001', recordCategory: 'dispatch', dispatchType: '新案_初評', serviceContent: 'BA', bUnitName: '悠康事業有限公司附設新北市私立悠康居家長照機構', dispatchResult: '服務提供' },
      // 悠康 - 案主指定(本單位) (依內轉規則，悠康不計入)
      { id: 'C001', recordCategory: 'dispatch', dispatchType: '新案_初評', serviceContent: 'GA09', bUnitName: '悠康事業有限公司附設新北市私立悠康居家長照機構', dispatchResult: '案主指定(本單位)' },
      // 外單位 - 第二輪接案 (外單位成功接案皆計入)
      { id: 'C002', recordCategory: 'dispatch', dispatchType: '自行發掘', serviceContent: 'DA', bUnitName: '大同居服', dispatchResult: '服務提供(第二輪)' },
      // 外單位 - 失敗派案 (不計入)
      { id: 'C003', recordCategory: 'dispatch', dispatchType: '複評', serviceContent: 'CA', bUnitName: '中山長照', dispatchResult: '無人力' },
    ];

    const allSystemCases = [
      ...mockCases,
      // 其他月份但在案中（應計入 C 欄總在案量）
      { id: 'OLD_ACTIVE', isClosed: false, serviceContent: 'BA' },
      // 已結案個案（不計入 C 欄總在案量）
      { id: 'CLOSED_1', isClosed: true, serviceContent: 'BA' },
    ];

    const matrix = buildSheet1Matrix(mockCases, '悠康機構', allSystemCases);
    expect(matrix.length).toBe(2);
    // 第 1 列必定是悠康，且 A 單位名稱僅出現在第 1 列
    expect(matrix[0][0]).toBe('悠康機構');
    expect(matrix[0][1]).toBe(1);
    expect(matrix[0][5]).toContain('悠康');
    expect(matrix[0][2]).toBe(4); // C: 全系統未結案在案總人數 (C001, C002, C003, OLD_ACTIVE；排除 CLOSED_1)
    expect(matrix[0][3]).toBe(2); // D: 當月非自行發掘 (C001, C003)
    expect(matrix[0][4]).toBe(1); // E: 當月自行發掘 (C002)
    expect(matrix[0][6]).toBe(1); // G: BA = 1
    expect(matrix[0][14]).toBe(''); // O: GA09 不計

    // 第 2 列是大同居服：A 欄留空、B 欄序號依序遞增為 2
    expect(matrix[1][0]).toBe('');
    expect(matrix[1][1]).toBe(2);
    expect(matrix[1][5]).toBe('大同居服');
    expect(matrix[1][13]).toBe(1); // N: DA (交通接送) = 1
  });

  it('Sheet 2: outputs 26 columns (A~Z) with serviceCount and V column remarks', () => {
    const mockCases = [
      {
        id: 'R001',
        area: '新莊區',
        recordCategory: 'referral',
        referralType: '其他長照服務連結',
        referralDate: '2026-12-05',
        referralReplyDate: '2026-12-08',
        referralUnitName: '新北市輔具資源中心',
        referralTarget: '家照服務',
        serviceCount: 3,
        referralReason: '案家照顧負荷重',
        referralFollowUp: '已連結並安排訪視',
        referralRemarks: 'V欄備註測試',
        hasReferralForm: true,
        isCMSRecorded: false,
      },
    ];

    const s2 = buildSheet2Matrix(mockCases, '悠康機構');
    expect(s2.length).toBe(1);
    expect(s2[0].length).toBe(26);
    expect(s2[0][4]).toBe('2026/12/05'); // E: 轉介日期
    expect(s2[0][5]).toBe('新北市輔具資源中心'); // F: 服務單位名稱
    expect(s2[0][6]).toBe('案家照顧負荷重'); // G: 轉介原因摘要
    expect(s2[0][10]).toBe(3); // K: 家照服務 = 3 筆
    expect(s2[0][21]).toBe('V欄備註測試'); // V: 備註
    expect(s2[0][22]).toBe('2026/12/08'); // W: 轉介回復日期
    expect(s2[0][23]).toBe('已連結並安排訪視'); // X: 轉介追蹤回覆說明
    expect(s2[0][24]).toBe('是'); // Y: 是否有轉介單
    expect(s2[0][25]).toBe('否'); // Z: 是否已完成服務紀錄登載
  });

  it('Sheet 3: outputs 18 columns (A~R) for C-station referrals with serviceCount and tracking date', () => {
    const mockCases = [
      {
        id: 'C100',
        name: '王小明',
        area: '三重區',
        recordCategory: 'referral',
        referralType: '轉介醫事C巷弄長照站連結',
        referralDate: '2026-12-01',
        referralReplyDate: '2026-12-10',
        referralUnitName: '三重醫事C站',
        referralTarget: '2-3級轉介巷弄長照站',
        serviceCount: 2,
        referralFollowUp: '穩定參與據點活動',
        emailSentStatus: '已寄出',
        referralRemarks: 'R欄備註測試',
        hasReferralForm: true,
        isCMSRecorded: true,
      },
      // 一般派案 CA 碼不可誤入表 3
      {
        id: 'D100',
        recordCategory: 'dispatch',
        serviceContent: 'CA',
        bUnitName: '大同居服',
      },
    ];

    const s3 = buildSheet3Matrix(mockCases, '悠康機構');
    expect(s3.length).toBe(1);
    expect(s3[0].length).toBe(18);
    expect(s3[0][3]).toBe('2026/12/10'); // D: 轉介追蹤日期
    expect(s3[0][7]).toBe('王小明'); // H: 個案姓名
    expect(s3[0][8]).toBe(2); // I: 2-3級轉介巷弄長照站 = 2
    expect(s3[0][13]).toBe('是'); // N: CMS
    expect(s3[0][14]).toBe('是'); // O: 填寫轉介單
    expect(s3[0][15]).toBe('穩定參與據點活動'); // P: 轉介追蹤情形
    expect(s3[0][16]).toBe('已寄出'); // Q: 寄信
    expect(s3[0][17]).toBe('R欄備註測試'); // R: 備註
  });

  it('Sheet 4: includes only B/C codes with firstServiceDate, grouped by unit x code using workday overdueDays', () => {
    const mockCases = [
      { id: '1', recordCategory: 'dispatch', serviceContent: 'BA', bUnitName: '大同居服', dispatchResult: '服務提供', firstServiceDate: '2026-12-03T10:00', overdueDays: 2.5 },
      { id: '2', recordCategory: 'dispatch', serviceContent: 'CA', bUnitName: '大同居服', dispatchResult: '服務提供', firstServiceDate: '2026-12-08T10:00', overdueDays: 4.5 },
      // 非 B/C 碼 (DA / GA09) 不列入表 4
      { id: '3', recordCategory: 'dispatch', serviceContent: 'DA', bUnitName: '大同居服', dispatchResult: '服務提供', firstServiceDate: '2026-12-08T10:00', overdueDays: 4 },
      { id: '4', recordCategory: 'dispatch', serviceContent: 'GA09', bUnitName: '大同居服', dispatchResult: '服務提供', firstServiceDate: '2026-12-08T10:00', overdueDays: 4 },
      // 未填首次服務日期不列入表 4
      { id: '5', recordCategory: 'dispatch', serviceContent: 'BA', bUnitName: '大同居服', dispatchResult: '服務提供', firstServiceDate: '', overdueDays: 5 },
    ];

    const s4 = buildSheet4Matrix(mockCases);
    expect(s4.length).toBe(2);
    const baRow = s4.find((r) => r[2] === 'BA');
    const caRow = s4.find((r) => r[2] === 'CA');
    expect(baRow[3]).toBe(1); // D: 總人數
    expect(baRow[4]).toBe(1); // E: 1-3天 (2.5天)
    expect(caRow[5]).toBe(1); // F: 4-5天 (4.5天)
  });

  it('Sheet 5: captures all codes >3 days or with anomalyReasonType, maps J=notifyDate K=firstServiceDate and leaves M blank', () => {
    const mockCases = [
      {
        id: 'A001',
        area: '永和區',
        recordCategory: 'dispatch',
        bUnitName: '大安喘息',
        serviceContent: 'GA09', // 非 B/C 碼只要 >3 天也列入表 5
        aUnitNotifyDate: '2026-12-01T09:00:00',
        firstServiceDate: '2026-12-08T10:00:00',
        overdueDays: 5,
        anomalyReasonType: '案家',
        anomalyDate: '2026-12-04',
        anomalySummary: '配合案家時間',
        followUpStatus: '已順利進場',
        otherNote: '其他說明',
        remarks: '備註說明',
      },
      {
        id: 'A002',
        area: '新莊區',
        recordCategory: 'dispatch',
        bUnitName: '大同居服',
        serviceContent: 'BA',
        aUnitNotifyDate: '2026-12-01T09:00:00',
        firstServiceDate: '2026-12-03T10:00:00',
        overdueDays: 2,
        anomalyReasonType: '',
      },
    ];

    const s5 = buildSheet5Matrix(mockCases, '悠康機構', '115年12月');
    expect(s5.length).toBe(1);
    expect(s5[0].length).toBe(17);
    expect(s5[0][5]).toBe('115年12月'); // F: 月份
    expect(s5[0][6]).toBe('GA09'); // G: 服務碼別項目
    expect(s5[0][7]).toBe('案家'); // H: 原因分類
    expect(s5[0][8]).toBe('2026/12/04'); // I: 異常發生日
    expect(s5[0][9]).toBe('2026/12/01'); // J: 派案日期 = A單位照會日
    expect(s5[0][10]).toBe('2026/12/08'); // K: 接案日期 = 首次服務日期
    expect(s5[0][11]).toBe(5); // L: 超過天數
    expect(s5[0][12]).toBe(''); // M: 品質類異常事項不連結系統資料（留空）
    expect(s5[0][13]).toBe('配合案家時間'); // N: 異常內容摘述
    expect(s5[0][14]).toBe('已順利進場'); // O: 後續追蹤/辦理情形
    expect(s5[0][15]).toBe('其他說明'); // P: 其他
    expect(s5[0][16]).toBe('備註說明'); // Q: 備註
  });

  it('returns empty arrays cleanly and computes preview counts', () => {
    expect(buildSheet1Matrix([])).toEqual([]);
    expect(buildSheet2Matrix([])).toEqual([]);
    expect(buildSheet3Matrix([])).toEqual([]);
    expect(buildSheet4Matrix([])).toEqual([]);
    expect(buildSheet5Matrix([])).toEqual([]);

    const preview = buildMonthlyReportPreview({ cases: [], year: 2026, month: 12 });
    expect(preview.rocMonthStr).toBe('115年12月');
    expect(preview.totalMatchedRecords).toBe(0);
  });
});
