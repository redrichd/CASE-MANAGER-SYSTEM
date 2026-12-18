/**
 * Google Apps Script Web App for 悠康A單位個案管理系統 - 5 張月報表匯出
 *
 * 部署 / 更新說明：
 * 1. 前往 Google Apps Script (https://script.google.com/) 開啟現有專案。
 * 2. 將此檔案完整程式碼覆蓋貼上至 Code.gs 並儲存。
 * 3. 點擊右上角「部署」->「管理部署作業」-> 點選編輯(鉛筆) -> 版本選擇「建立新版本」->「部署」。
 *    (若是首次部署，請選「新增部署作業」-> 種類「Web 應用程式」-> 執行身分「我」-> 誰能存取「所有人」)
 * 4. 確認 React 專案的 .env 已設定：
 *    VITE_GAS_REPORT_EXPORT_URL="https://script.google.com/macros/s/..."
 */

const TEMPLATE_FILE_ID = "10gAo61b7d3_V4DMcxApDmfqNiDANAoet5z3vmcxVSrM";

/**
 * 輔助函式：安全設定月份標籤（支援合併儲存格）
 */
function setMonthHeader(sheet, monthStr, candidates) {
  const formattedText = `(${monthStr})`;
  for (let i = 0; i < candidates.length; i++) {
    try {
      const cellRef = candidates[i];
      const range = sheet.getRange(cellRef);
      if (range.isPartOfMerge()) {
        const mergedRanges = range.getMergedRanges();
        for (let j = 0; j < mergedRanges.length; j++) {
          mergedRanges[j].setValue(formattedText).setHorizontalAlignment("right");
        }
      } else {
        range.setValue(formattedText).setHorizontalAlignment("right");
      }
    } catch (err) {}
  }
}

/**
 * 輔助函式：安全清除指定起始列以下的舊資料（至少清除 100 列或至最後一列）
 */
function clearDataRows(sheet, startRow, numCols) {
  const lastRow = sheet.getLastRow();
  const rowsToClear = Math.max(100, lastRow - startRow + 1);
  if (rowsToClear > 0) {
    sheet.getRange(startRow, 1, rowsToClear, numCols).clearContent();
  }
}

function doPost(e) {
  try {
    let contents;
    if (e.parameter && e.parameter.payload) {
      contents = JSON.parse(e.parameter.payload);
    } else if (e.postData && e.postData.contents) {
      contents = JSON.parse(e.postData.contents);
    } else {
      throw new Error("找不到有效的報表資料");
    }

    const {
      targetMonthStr, // 例: "115年12月"
      fileName = "",
      aUnitFullName = "悠康事業有限公司附設新北市私立悠康居家長照機構",
      sheet1Data = [],
      sheet2Data = [],
      sheet3Data = [],
      sheet4Data = [],
      sheet5Data = [],
      exportType = "both", // 'both' | 'sheet' | 'excel'
    } = contents;

    // 1. 複製雲端硬碟中的 5-Tab 範本檔（單次複製，同時支援 Google Sheet 與 Excel 下載）
    const templateFile = DriveApp.getFileById(TEMPLATE_FILE_ID);
    const cleanMonth = String(targetMonthStr || "").replace(/[()]/g, "");
    const newFileName =
      fileName || `悠康居家社區整合型服務中心A單位派案B單位-每月情形回復表_${cleanMonth}`;
    const newFile = templateFile.makeCopy(newFileName);
    const newSpreadsheet = SpreadsheetApp.openById(newFile.getId());

    // 2. 處理 Sheet 1: 派案情形回復表 (21 欄 A~U，資料從第 8 列開始，保護第 6 列總計與第 7 列小計)
    const sheet1 = newSpreadsheet.getSheetByName("派案情形回復表");
    if (sheet1) {
      setMonthHeader(sheet1, cleanMonth, ["A2"]);
      clearDataRows(sheet1, 8, 21);
      if (sheet1Data.length > 0) {
        sheet1.getRange(8, 1, sheet1Data.length, 21).setValues(sheet1Data);

        // 同一或關聯單位（悠康）於第 1 列以黃底紅字標註
        for (let i = 0; i < sheet1Data.length; i++) {
          const bUnitName = String(sheet1Data[i][5] || "");
          if (bUnitName.indexOf("悠康") !== -1) {
            const cell = sheet1.getRange(8 + i, 6);
            cell.setBackground("#FFFF00").setFontColor("#CC0000").setFontWeight("bold");
          }
        }
      }
    }

    // 3. 處理 Sheet 2: 其他長照服務資源連結表 (26 欄 A~Z，資料從第 6 列開始，保護第 1~4 列標頭與第 5 列總計)
    const sheet2 = newSpreadsheet.getSheetByName("其他長照服務資源連結表");
    if (sheet2) {
      clearDataRows(sheet2, 6, 26);

      if (sheet2Data.length > 0) {
        sheet2.getRange(6, 1, sheet2Data.length, 26).setValues(sheet2Data);
      }

      // 第 5 列總計 H5:U5 (Cols 8 ~ 21) 設定動態 SUM 公式，避免範本殘留寫死數值
      const endRow2 = Math.max(6 + sheet2Data.length - 1, 24);
      const sumFormulas2 = [];
      for (let colIdx = 8; colIdx <= 21; colIdx++) {
        const colLetter = String.fromCharCode(64 + colIdx); // H=72 .. U=85
        sumFormulas2.push(`=SUM(${colLetter}6:${colLetter}${endRow2})`);
      }
      sheet2.getRange(5, 8, 1, 14).setFormulas([sumFormulas2]);
    }

    // 4. 處理 Sheet 3: 轉介醫事C巷弄長照站連結表 (18 欄 A~R，資料從第 6 列開始，保護第 1~4 列標頭與第 5 列總計)
    const sheet3 = newSpreadsheet.getSheetByName("轉介醫事C巷弄長照站連結表");
    if (sheet3) {
      setMonthHeader(sheet3, cleanMonth, ["A2"]);
      clearDataRows(sheet3, 6, 18);

      if (sheet3Data.length > 0) {
        sheet3.getRange(6, 1, sheet3Data.length, 18).setValues(sheet3Data);
      }

      // 第 5 列總計 I5:M5 (Cols 9 ~ 13) 設定動態 SUM 公式
      const endRow3 = Math.max(6 + sheet3Data.length - 1, 20);
      const sumFormulas3 = ["I", "J", "K", "L", "M"].map(
        (col) => `=SUM(${col}6:${col}${endRow3})`
      );
      sheet3.getRange(5, 9, 1, 5).setFormulas([sumFormulas3]);
    }

    // 5. 處理 Sheet 4: 追蹤B碼服務時效性回復表 (9 欄 A~I，資料從第 7 列開始，保護第 4~5 列標頭與第 6 列總計)
    const sheet4 = newSpreadsheet.getSheetByName("追蹤B碼服務時效性回復表");
    if (sheet4) {
      sheet4.getRange("A3").setValue(`(${cleanMonth})`);
      sheet4.getRange("C3").setValue(aUnitFullName);
      clearDataRows(sheet4, 7, 9);

      // 清除 C 欄第 7 列以下的舊資料驗證下拉選單，避免寫入 BA/CA/CC 等碼別時被 Google Sheet 範本規則拒寫或標紅錯
      const clearValRows = Math.max(100, sheet4.getLastRow() - 6);
      sheet4.getRange(7, 3, clearValRows, 1).clearDataValidations();

      if (sheet4Data.length > 0) {
        sheet4.getRange(7, 1, sheet4Data.length, 9).setValues(sheet4Data);
        // D 欄（總人數）設定公式 =SUM(E{row}:I{row}) 以符合表頭「設定公式勿動」
        const totalColFormulas = sheet4Data.map((_, idx) => [
          `=SUM(E${7 + idx}:I${7 + idx})`,
        ]);
        sheet4.getRange(7, 4, sheet4Data.length, 1).setFormulas(totalColFormulas);
      }

      // 第 6 列總計 D6:I6 設定動態 SUM 公式
      const endRow4 = Math.max(7 + sheet4Data.length - 1, 50);
      const sumFormulas4 = ["D", "E", "F", "G", "H", "I"].map(
        (col) => `=SUM(${col}7:${col}${endRow4})`
      );
      sheet4.getRange(6, 4, 1, 6).setFormulas([sumFormulas4]);
    }

    // 6. 處理 Sheet 5: 追蹤服務異常回復表 (17 欄 A~Q，資料從第 7 列開始，絕對保護第 3~5 列標頭與第 6 列總計)
    const sheet5 = newSpreadsheet.getSheetByName("追蹤服務異常回復表");
    if (sheet5) {
      setMonthHeader(sheet5, cleanMonth, ["A2"]);
      clearDataRows(sheet5, 7, 17);

      if (sheet5Data.length > 0) {
        sheet5.getRange(7, 1, sheet5Data.length, 17).setValues(sheet5Data);
      }
    }

    SpreadsheetApp.flush();

    const fileId = newFile.getId();
    const sheetUrl = newSpreadsheet.getUrl();
    const excelDownloadUrl = `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx`;
    const autoRedirectScript =
      exportType === "excel"
        ? `<script>setTimeout(function(){ window.location.href = "${excelDownloadUrl}"; }, 500);</script>`
        : exportType === "sheet"
          ? `<script>setTimeout(function(){ window.location.href = "${sheetUrl}"; }, 500);</script>`
          : "";

    return HtmlService.createHtmlOutput(
      `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${newFileName} - 產製完成</title>
        </head>
        <body style="font-family: 'Microsoft JhengHei', system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f1f5f9; color: #1e293b; padding: 16px;">
          <div style="text-align: center; background: white; padding: 36px 32px; border-radius: 24px; box-shadow: 0 12px 30px -8px rgba(15,23,42,0.12); border: 1px solid #e2e8f0; max-width: 480px; width: 100%;">
            <div style="width: 52px; height: 52px; margin: 0 auto 16px; background: #10b981; color: white; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 26px; font-weight: bold;">✓</div>
            <h2 style="color: #1e3a8a; margin: 0 0 6px 0; font-size: 20px;">${newFileName} 產製完成！</h2>
            <p style="color: #64748b; font-size: 13px; margin: 0 0 20px 0;">系統已將當月資料自動填入 5 張官方報表範本，請選擇以下方式使用：</p>

            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 12px 16px; margin-bottom: 22px; text-align: left; font-size: 12px; color: #475569; line-height: 1.8;">
              <div>1. 派案情形回復表：<b>${sheet1Data.length}</b> 家 B 單位</div>
              <div>2. 其他長照服務資源連結表：<b>${sheet2Data.length}</b> 筆</div>
              <div>3. 轉介醫事C巷弄長照站連結表：<b>${sheet3Data.length}</b> 筆</div>
              <div>4. 追蹤B碼服務時效性回復表：<b>${sheet4Data.length}</b> 組單位碼別</div>
              <div>5. 追蹤服務異常回復表：<b>${sheet5Data.length}</b> 筆異常</div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 10px;">
              <a href="${excelDownloadUrl}" style="display: block; background: #059669; color: white; padding: 12px 20px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 14px;">⬇ 下載 Excel (.xlsx) 檔案</a>
              <a href="${sheetUrl}" target="_blank" rel="noopener noreferrer" style="display: block; background: #2563eb; color: white; padding: 12px 20px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 14px;">🔗 開啟 Google Sheet 線上檢視 / 編輯</a>
            </div>
            ${autoRedirectScript}
          </div>
        </body>
      </html>`
    );
  } catch (error) {
    return HtmlService.createHtmlOutput(`<h3>報表生成失敗: ${error.message}</h3>`);
  }
}
