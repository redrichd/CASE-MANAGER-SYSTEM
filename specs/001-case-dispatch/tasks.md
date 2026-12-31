# 任務列表：悠康A單位個案管理系統

**輸入**: 來自 `/specs/001-case-dispatch/` 的設計文件

**前提條件**: plan.md (必填), spec.md (使用者故事必填), research.md, data-model.md, contracts/

**測試**: 本專案遵循憲法規範，實施測試驅動開發 (TDD) 的精神。所有核心邏輯皆包含測試任務，且需先撰寫測試確保失敗後再實作。

**組織結構**: 任務依使用者故事 (User Story) 進行分組，以便獨立實作和測試每個故事。

## 格式：`[ID] [P?] [Story] 描述`

- **[P]**: 代表可並行執行（不同檔案，無相依關係）
- **[Story]**: 該任務所屬的使用者故事（例如：US1, US2, US3, US4）
- 描述中需包含確切的檔案路徑

---

## Phase 1: 專案設定 (共享基礎設施)

**目的**: 專案初始化與基礎結構建立

- [x] T001 根據實作計畫書建立專案目錄結構
- [x] T002 初始化具有 React、Tailwind CSS、Lucide React 依賴項的專案
- [x] T003 [P] 設定 ESLint 與 Prettier 代碼格式化工具以規範品質
- [x] T004 [P] 設定 Vitest 測試框架於 package.json

---

## Phase 2: 基礎建設 (阻擋性前提任務)

**目的**: 在實作任何使用者故事之前，「必須」完成的核心基礎建設

**⚠️ 關鍵警告**: 在此階段完成前，不得開始任何使用者故事的工作。

- [x] T005 實作共用 Context 管理 In-Memory 狀態（個案與單位資料）於 src/contexts/CaseContext.jsx 與 src/contexts/UnitContext.jsx
- [x] T006 [P] 實作共用 Dialog 與防呆確認元件於 src/components/ConfirmDialog.jsx
- [x] T007 [P] 實作台灣假日與補班日判定常數與邏輯於 src/utils/twCalendar.js
- [x] T008 配置全域環境變數與 API 客戶端於 src/services/geminiClient.js

**檢查點**: 基礎建設就緒——使用者故事實作現在可以並行開始。

---

## Phase 3: 使用者故事 1 - 個案建立與時效管控 (優先級：P1) 🎯 MVP

**目標**: 實作個案建立表單與自動時效展延計算，並在逾期時強制要求填寫逾時說明。

**獨立測試方法**: 執行時效計算單元測試，並於網頁輸入照專起日，檢查是否正確顯示中午 12:00 完成期限及逾期攔截。

### 使用者故事 1 的測試

> **注意：必須先編寫這些測試，並確保在實作前測試失敗**

- [x] T009 [P] [US1] 於 tests/unit/deadlineCalculator.test.js 撰寫自動時效展延計算邏輯的單元測試
- [x] T010 [P] [US1] 於 tests/integration/caseForm.test.js 撰寫個案表單輸入與逾時攔截的整合測試

### 使用者故事 1 的實作

- [x] T011 [P] [US1] 實作時效計算工具函式於 src/utils/deadlineCalculator.js
- [x] T012 [P] [US1] 建立個案表單元件於 src/components/CaseForm.jsx，整合時效計算與逾期時強制要求填寫 delayReason 邏輯
- [x] T013 [US1] 整合 CaseForm.jsx 至主頁面以供新增與編輯個案

**檢查點**: 此時，使用者故事 1 應該是完全可用且能獨立測試的。

---

## Phase 4: 使用者故事 2 - 公平輪排派案 (優先級：P1)

**目標**: 實作 B 單位公平輪排排序邏輯（首發、輪值、停派梯隊）與重複派案二次確認。

**獨立測試方法**: 執行排序演算法單元測試，並在個案編輯派案時選擇近期已成功派案的單位，檢查是否彈出警告。

### 使用者故事 2 的測試

- [x] T014 [P] [US2] 於 tests/unit/unitSorter.test.js 撰寫輪排排序演算法與過濾邏輯的單元測試
- [x] T015 [P] [US2] 於 tests/integration/dispatchWarning.test.js 撰寫重複派案二次確認的整合測試

### 使用者故事 2 的實作

- [x] T016 [P] [US2] 實作單位排序與過濾算法工具函式於 src/utils/unitSorter.js
- [x] T017 [US2] 於 src/components/CaseForm.jsx 整合 B 單位下拉選單，根據服務內容過濾並隱藏停派單位
- [x] T018 [US2] 於 src/components/CaseForm.jsx 實作重複派案攔截與警告對話框邏輯

**檢查點**: 此時，使用者故事 1 和故事 2 都應該能獨立運作。

---

## Phase 5: 使用者故事 3 - AI 智能輔助撰寫 (優先級：P2)

**目標**: 整合 Gemini API，實作白話逾時說明潤飾為正式公文說明，以及一鍵生成派案交接短訊。

**獨立測試方法**: 點擊潤飾按鈕，檢查逾時說明是否轉換為 50-100 字正式文字；點擊交接按鈕，檢查剪貼簿中是否有複製的完整交接簡訊。

### 使用者故事 3 的測試

- [x] T019 [P] [US3] 於 tests/unit/aiService.test.js 撰寫 AI 服務的 Mock 單元測試

### 使用者故事 3 的實作

- [x] T020 [P] [US3] 實作 AI 整合服務於 src/services/aiService.js，包含潤飾逾時說明與生成交接短訊
- [x] T021 [US3] 於 src/components/CaseForm.jsx 整合 AI 潤飾按鈕與交接短訊生成/複製功能

**檢查點**: 使用者故事 1, 2, 3 現在都應該能獨立運作。

---

## Phase 6: 使用者故事 4 - 案件狀態與列表管理 (優先級：P2)

**目標**: 實作個案、結案、單位三大分頁視圖切換與全域關鍵字模糊搜尋，以及結案防呆鎖定。

**獨立測試方法**: 點擊各頁籤切換，於搜尋列輸入關鍵字測試模糊搜尋，並操作個案結案檢查是否移至結案分頁且唯讀。

### 使用者故事 4 的測試

- [x] T022 [P] [US4] 於 tests/integration/viewManagement.test.js 撰寫分頁切換與模糊搜尋的整合測試

### 使用者故事 4 的實作

- [x] T023 [P] [US4] 實作個案列表視圖元件於 src/pages/ActiveCases.jsx，支援搜尋與編輯/結案操作
- [x] T024 [P] [US4] 實作已結案列表視圖元件於 src/pages/ClosedCases.jsx，呈現唯讀狀態
- [x] T025 [P] [US4] 實作單位狀態列表視圖元件於 src/pages/Units.jsx，顯示統計數據與排序順位
- [x] T026 [US4] 於主要應用程式元件 src/App.jsx 整合導覽列與分頁切換邏輯

**檢查點**: 所有使用者故事現在都應該能獨立運作。

---

## Phase 8: 使用者故事 5 - 單位回覆時效與五大報表數據收集 (優先級：P1)

**目標**: 實作五大報表（回復表、轉介清冊、時效性回復表、異常回復表）匯出數據所需的細部欄位、單位回覆時效計算與轉介紀錄。

- [x] T030 [US5] 於 src/components/CaseForm.jsx 新增「四、單位回覆時效與轉介/異常追蹤」UI 區塊
- [x] T031 [US5] 實作 B單位回復日期 (`bUnitReplyDate`)、第一次服務日期 (`firstServiceDate`)、異常原因與轉介資源欄位
- [x] T032 [US5] 實作單位回覆時效即時計算邏輯（計算照會日至回復日天數，>3 天時標示異常 warning）
- [x] T033 [US5] 於 src/contexts/CaseContext.jsx 更新個案資料結構，支援完整五大報表欄位持久化

---

## Phase 9: 使用者故事 6 - 個案重複編輯與重開復原 (優先級：P2)

**目標**: 允許一般使用者對已登載及已結案個案進行重複編輯與補全資料，並提供已結案個案重新恢復在案的功能。

- [x] T034 [US6] 於 src/contexts/CaseContext.jsx 增加 `reopenCase` 方法，支援重開個案（`isClosed: false`）
- [x] T035 [US6] 於 src/pages/ClosedCases.jsx 新增「編輯」與「重開」按鈕，允許使用者開表單補全資料
- [x] T036 [US6] 於 src/pages/ActiveCases.jsx 更新結案 Prompt 說明，明確告知結案後仍可重複編輯與補全資料
- [x] T037 [US6] 執行 Vitest 測試套件，確保全部 29 項測試皆 100% 通過

---

## Phase 10: 收尾與跨功能考量

**目的**: 影響多個使用者故事的改進與優化

- [x] T027 於 docs/ 中更新系統使用說明文檔
- [x] T028 程式碼清理與 ESLint 靜態檢查修正
- [x] T029 執行 quickstart.md 驗證前端應用啟動與測試是否正常

---

## Phase 11: 五大月報表精準對齊、個案表單強化與系統更名 (2026-11 ~ 2026-12)

**目標**: 系統正式更名為「悠康A單位個案管理系統」，完善個案表單異常追蹤防呆與多筆轉介，並讓 5 張新北市 A 單位月報表 100% 精準對應雲端範本與雙格式產製。

- [x] T038 [US1/US5] 更新 `src/utils/deadlineCalculator.js`：工作天改以 0.5 天為單位、異常門檻下修為 > 3 天，新增 `calculateAnomalyDate`（照會後第 4 天）
- [x] T039 [US5] 強化 `src/components/CaseForm.jsx`：表頭顯示個案姓名、多碼別與多筆轉介皆改為往上新增、標題旁動態碼別／轉介資源標籤、「新案_出備」照會日例外免報錯、大於 3 天強制檢核原因分類必填（不可選無異常）、轉介補齊「服務筆數」「備註」「轉介追蹤日期」，以及同案號一般派案與轉介並存不互相覆蓋
- [x] T040 [US5] 重寫 `src/services/reportExportService.js`：月份歸屬優先照會日／轉介日；表 1 悠康置頂（僅服務提供計入）、C 欄改統計全系統在案總數（不含結案）、A 單位名稱僅首列顯示且序號依 B 單位遞增；表 2 完整 26 欄、表 3 完整 18 欄、表 4 僅收 B/C 碼依工作天分組、表 5 收錄全碼別異常且品質類 M 欄留空
- [x] T041 [US5] 更新 `src/components/ReportExportModal.jsx` 與 `docs/reportExportGAS.gs`：新增當月 5 表即時預覽筆數、檔名改為 `悠康居家社區整合型服務中心A單位派案B單位-每月情形回復表_<民國年月>`、單次複製範本同時提供 Google Sheet 連結與 Excel 下載、清除表 4 C 欄舊資料驗證並修正表 5 從 Row 7 起寫入保護 Row 6 總計列
- [x] T042 [US4] 全站更名為「悠康A單位個案管理系統」（`index.html`, `src/App.jsx`），修正 `firebase.json` `/index.html` `no-cache` 標頭，並於 `.github/workflows/*.yml` 補接 `VITE_GAS_REPORT_EXPORT_URL`
- [x] T043 [US5] 更新 `tests/unit/reportExportService.test.js`、`tests/unit/deadlineCalculator.test.js` 與 `tests/integration/caseForm.test.jsx` 驗證上述全部邏輯

---

## Phase 12: 合作單位治理、轉介單位管理、Excel 總表匯出與雲端同名防呆 (2026-11 ~ 2026-12)

**目標**: 獨立建立「轉介單位」模組，全面補齊單位意向書簽署、統計儀表板、防直書排版、Excel 總表匯出，並徹底解決多人協同新增時同名重複與 ID 碰撞覆蓋問題。

- [x] T044 [US7] 新增轉介單位完整模組：`src/pages/ReferralUnits.jsx`、`src/components/ReferralUnitEditModal.jsx`，於 `src/App.jsx` 新增「轉介單位」頁籤，並於 `src/constants/dispatchConstants.js` 定義轉介分類常數
- [x] T045 [US7] 於 `src/pages/Units.jsx` 與 `src/components/UnitEditModal.jsx` 補上「意向書簽署」勾選欄位與頂部 4 格統計儀表板（含 BA 內轉率）
- [x] T046 [US7] 修正 `src/pages/Units.jsx` 與 `src/pages/ReferralUnits.jsx` 表格擠壓問題：單位名稱設 `min-w-[240px]` 橫向自然換行、星級移至名稱正下方與 ID 同列、表頭與操作按鈕全面 `whitespace-nowrap`
- [x] T047 [US7] 安裝 `xlsx` 並實作 `src/utils/unitExcelExporter.js`，於派案單位與轉介單位頁面新增一鍵匯出 `.xlsx` 單位總表按鈕（含自動欄寬與 Excel 篩選）
- [x] T048 [US7] 實作 `src/utils/unitNameNormalizer.js`（去空白／隱藏字元、統一臺→台與全半形括號），並於 `src/contexts/UnitContext.jsx` 實作寫入前 Firestore 雲端即時同名鎖、雲端最大 ID + 1 防撞與 `referralUnits` 啟動同步載入
- [x] T049 [US7] 於 `src/pages/Units.jsx` 與 `src/pages/ReferralUnits.jsx` 實作新增單位儲存中狀態、雲端寫入確認、綠色成功通知橫幅與「立即定位查看」功能，驗證全部 11 測試檔 / 51 項測試 100% 通過
- [x] T050 [US7] 於 `src/pages/Units.jsx` 採用方案 C 精簡操作欄（常駐「編輯」「啟用/停派」，將「管理員編輯」「刪除」收進 fixed 定位「⋯」更多選單防裁切與防誤刪）並同步更新 `tests/integration/unitsPage.test.jsx`

---

## 依賴關係與執行順序

### 階段依賴關係

- **專案設定 (Phase 1)**: 無相依性——可立即開始。
- **基礎建設 (Phase 2)**: 依賴設定階段完成——會「阻擋」所有使用者故事的實作。
- **使用者故事 (Phase 3+)**: 均依賴基礎建設階段的完成。
  - 各使用者故事隨後可並行進行（若有人力分工）。
  - 或按優先順序（P1 → P2）依序實作。
- **收尾階段 (Final Phase)**: 依賴於所有選定實作的使用者故事完成。

### 使用者故事相依性

- **使用者故事 1 (P1)**: 可在基礎建設（Phase 2）完成後開始——不依賴其他故事。
- **使用者故事 2 (P1)**: 可在基礎建設（Phase 2）完成後開始——在表單中整合，但邏輯獨立。
- **使用者故事 3 (P2)**: 依賴 US1（於表單中提供 AI 潤飾）與 US2。
- **使用者故事 4 (P2)**: 依賴 US1、US2、US3 元件完整性，用以呈現並搜尋所有資料。

### 並行機會

- 所有標記為 [P] 的任務可以並行開發。例如，在 US1 階段，`deadlineCalculator.test.js` 的撰寫 (T009) 可以與 `caseForm.test.js` 的撰寫 (T010) 並行。

---

## 並行範例：使用者故事 1

```bash
# 同時啟動使用者故事 1 的所有測試：
任務: "於 tests/unit/deadlineCalculator.test.js 撰寫自動時效展延計算邏輯的單元測試"
任務: "於 tests/integration/caseForm.test.js 撰寫個案表單輸入與逾時攔截的整合測試"

# 同時啟動使用者故事 1 的核心邏輯與表單元件：
任務: "實效計算工具函式於 src/utils/deadlineCalculator.js"
任務: "建立個案表單元件於 src/components/CaseForm.jsx"
```

---

## 實作策略

### MVP 優先 (僅限使用者故事 1)

1. 完成 Phase 1: 專案設定
2. 完成 Phase 2: 基礎建設 (關鍵——阻擋所有故事)
3. 完成 Phase 3: 使用者故事 1 (個案建立與時效管控)
4. **停止並驗證**: 獨立測試使用者故事 1 確保時效管控合規。
