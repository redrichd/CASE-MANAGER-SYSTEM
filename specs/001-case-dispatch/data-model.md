# 資料模型 (Data Model)：悠康A單位個案管理系統

## 核心實體

### 1. Case (個案 / 派案與轉介紀錄)
> 同一案號 (`id`) 可並存多筆紀錄，每筆以 `_recordId` 識別，可同時保留一般派案（`recordCategory: 'dispatch'`）與多筆轉介服務（`recordCategory: 'referral'`）互不覆蓋。

| 欄位名稱 | 型別 | 說明 | 驗證規則 |
|---------|------|------|----------|
| `_recordId` | String | 單筆紀錄唯一鍵 | 系統自動產生 |
| `id` | String | 案號 (例: 115X30474) | 必填 |
| `recordCategory` | String | 紀錄類型 | `'dispatch'` 或 `'referral'` |
| `name` | String | 個案姓名 | 必填 |
| `gender` | String | 性別 | `'M'` 或 `'F'` |
| `supervisor` | String | 督導/個管員姓名 | 必填 |
| `area` | String | 責任區域 | 依個管員自動帶入 |
| `superApprovalDate` | String | 初評第一次督導核定通過日 | 格式 `YYYY-MM-DDTHH:mm:ss` |
| `approvalDate` | String | 計畫最初送審日 | 格式 `YYYY-MM-DDTHH:mm:ss` |
| `deadlineDate` | String | 系統規定完成期限 | 系統自動計算產出 |
| `submitDate` | String | 照顧計劃審核通過日 | 格式 `YYYY-MM-DDTHH:mm:ss` |
| `status` | String | 時效狀態 | `'時效內'`、`'超時效'` 或 `'已轉介'` |
| `delayReason` | String | 時效逾時說明 | 當 `status` 為 `'超時效'` 時必填 |
| `dispatchType` | String | 派案類別 | `'新案_初評'`, `'新案_出備'`, `'自行發掘'`, `'複評'`, `'出備轉初評'` |
| `serviceContent` | String | 服務內容碼別 | `'BA'`, `'BA09'`, `'BB'`, `'BC'`, `'BD'`, `'CA'`~`'CD'`, `'DA'`, `'GA03'`~`'GA09'`, `'SC03'`, `'SC09'`, `'轉介_其他長照'`, `'轉介_醫事C'` |
| `bUnitName` | String | 指派 B 單位名稱 | 關聯至 Unit |
| `dispatchResult` | String | 派案結果 | `'服務提供'`, `'服務提供(第二輪)'`, `'出備已派案'`, `'案主指定(本單位)'`, `'外單位自開案'`, `'無人力'`, `'逾時未回覆'`, `'單位因素無法接案'`, `'派案後取消'`, `'違規停派'` |
| `secondRoundReason` | String | 第二輪/無法接案原因說明 | 特定派案結果時必填 |
| `aUnitNotifyDate` | String | A單位照會服務單位日 | `YYYY-MM-DDTHH:mm:ss`；非 `新案_出備` 時不可早於審核通過日；對接表 5 J 欄（派案日期） |
| `firstServiceDate` | String | 首次服務日期 (實際進場日) | `YYYY-MM-DDTHH:mm:ss`；對接表 4 時效計算與表 5 K 欄（接案日期） |
| `overdueDays` | Number | 超過天數 (工作天，0.5 天為單位) | 扣除例假日與國定假日自動計算；`> 3` 天觸發紅字異常防呆 |
| `anomalyReasonType` | String | 異常原因分類 | `'案家'`, `'個案'`, `'單位'`, `'其他'`；`overdueDays > 3` 時強制必填不可為空 |
| `anomalyDate` | String | 異常發生日 (設定日期) | `YYYY-MM-DD`；`overdueDays > 3` 自動帶入照會後第 4 天並必填 |
| `anomalySummary` | String | 異常內容摘述 | 下拉（無人力／配合案家時間／其他手動輸入）；異常時必填 |
| `followUpStatus` | String | 後續追蹤 / 辦理情形 | 對接表 5 O 欄 |
| `otherNote` | String | 其他 | 對接表 5 P 欄 |
| `remarks` | String | 備註 | 對接表 1 U 欄與表 5 Q 欄 |
| `referralType` | String | 轉介服務類型 | `'其他長照服務連結'`（表 2）或 `'轉介醫事C巷弄長照站連結'`（表 3） |
| `referralUnitName` | String | 轉介服務單位名稱 | 關聯至 ReferralUnit 或自訂輸入 |
| `referralTarget` | String | 轉介資源項目 / 資源分類 | 對應表 2 H~U 欄（14 項）或表 3 I~M 欄（5 項） |
| `serviceCount` | Number | 服務筆數 | 整數 `>= 1`，預設 `1`，代入表 2 / 表 3 對應資源欄統計 |
| `referralDate` | String | 轉介日期 | `YYYY-MM-DD`，表 2/3 月份歸屬依據 |
| `referralReplyDate` | String | 轉介回復日期 / 轉介追蹤日期 | `YYYY-MM-DD`，對接表 2 W 欄與表 3 D 欄 |
| `referralReason` | String | 轉介原因摘要 | 對接表 2 G 欄 |
| `referralFollowUp` | String | 轉介追蹤回覆說明 / 追蹤情形 | 對接表 2 X 欄與表 3 P 欄 |
| `emailSentStatus` | String | 當月轉介單寄送承辦人信箱狀態 | 對接表 3 Q 欄 |
| `referralRemarks` | String | 轉介備註 | 對接表 2 V 欄與表 3 R 欄 |
| `hasReferralForm` | Boolean | 是否有轉介單 / 填寫轉介單 | 預設 `true` |
| `isCMSRecorded` | Boolean | 是否完成 CMS 服務紀錄登載 | 預設 `true` |
| `isClosed` | Boolean | 是否已結案 | 預設 `false` |

### 2. Unit (派案單位 — Firestore `units`)
| 欄位名稱 | 型別 | 說明 | 驗證規則 |
|---------|------|------|----------|
| `id` | String | 單位唯一識別碼 (`U001`...) | 必填，寫入前依雲端最新清單取 `maxId + 1` 防撞 |
| `name` | String | 單位名稱 | 必填；經 `normalizeUnitName`（去空白/零寬字元、臺→台、全半形括號統一）於本地＋雲端雙重防重 |
| `services` | Array<String> | 支援服務碼別陣列 | 預設 `['BA']` |
| `serviceAreas` | Array<String> | 服務區域陣列 | 預設 `['新莊區', '三重區', '永和區']` |
| `hasLetterOfIntent` | Boolean | 意向書簽署狀態 | 預設 `false`，支援列表 Checkbox 即時切換 |
| `isStopped` | Boolean | 是否停派 | 預設 `false` |
| `stopCount` | Number | 違規停派次數 | 違規停派時觸發 +1 |
| `rating` | Number | 單位評等星級 (0-3) | 可由新增/編輯彈窗調整 |
| `comments` | Array<Object> | 個管師留言板 | `{ author, content, timestamp }` |
| `overrideStats` | Object | 管理員手動覆寫統計數據 | 選填 |

### 3. ReferralUnit (轉介單位 — Firestore `referralUnits`)
| 欄位名稱 | 型別 | 說明 | 驗證規則 |
|---------|------|------|----------|
| `id` | String | 轉介單位識別碼 (`RU001`...) | 必填，寫入前依雲端最新清單取 `maxId + 1` 防撞 |
| `name` | String | 轉介單位名稱 | 必填；經 `normalizeUnitName` 於本地＋雲端雙重防重 |
| `services` | Array<String> | 支援轉介分類標籤陣列 | 涵蓋專業資源、醫療相關資源、醫事C巷弄長照站分類 |
| `serviceAreas` | Array<String> | 服務區域陣列 | 預設 `['新莊區', '三重區', '永和區']` |
| `hasLetterOfIntent` | Boolean | 意向書簽署狀態 | 預設 `false`，支援列表即時切換 |
| `isStopped` | Boolean | 是否停用 | 預設 `false` |
| `rating` | Number | 單位評等星級 (0-3) | 選填 |
| `comments` | Array<Object> | 個管師留言板 | `{ author, content, timestamp }` |

## 狀態轉換

- **活躍個案 -> 結案**: 當使用者觸發結案動作，並通過二次確認防呆後，`isClosed` 設為 `true`。個案移至「已結案存檔」頁面。
- **結案個案 -> 資料補全與重複編輯**: 結案個案保持 `isClosed: true` 歸檔狀態，但使用者隨時可在「已結案存檔」頁點擊「編輯」或「補全」開啟表單更新任何欄位（如 B單位回復日期、轉介資源等）。
- **結案個案 -> 恢復在案 (Reopen)**: 點擊「重開」按鈕並確認後，系統呼叫 `reopenCase` 將 `isClosed` 變更為 `false`，個案重新回歸「進行中個案」列表。
- **單位輪排狀態**:
  - 成功次數為 0: 首發梯隊（悠康機構優先，其餘次數少者優先）。
  - 違規停派: 自動變更 `isStopped = true` 且 `stopCount + 1`。
