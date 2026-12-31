import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import Units from '../../src/pages/Units';
import { CaseProvider } from '../../src/contexts/CaseContext';
import { UnitProvider } from '../../src/contexts/UnitContext';

const renderWithProviders = (ui) => {
  return render(
    <CaseProvider>
      <UnitProvider>
        {ui}
      </UnitProvider>
    </CaseProvider>
  );
};

describe('Units Page Integration Test', () => {
  it('should allow adding a unit with rating and initial comment, and display it in the list', async () => {
    renderWithProviders(<Units />);

    // Click "新增合作單位"
    const addBtn = screen.getByRole('button', { name: /新增合作單位/ });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    // Modal should open
    expect(screen.getByText('新增合作單位', { selector: 'h3' })).toBeInTheDocument();

    // Fill form fields
    const nameInput = screen.getByPlaceholderText('請輸入單位完整名稱');
    const ratingBtns = screen.getAllByRole('button').filter(btn => btn.querySelector('svg.lucide-star'));
    const authorInput = screen.getByPlaceholderText('個管師姓名 (實名)');
    const commentInput = screen.getByPlaceholderText('請輸入留言內容...');

    await act(async () => {
      fireEvent.change(nameInput, { target: { value: '超優秀居家護理所' } });
      // Click 3rd star to set 3 stars
      fireEvent.click(ratingBtns[2]);
      fireEvent.change(authorInput, { target: { value: '王個管' } });
      fireEvent.change(commentInput, { target: { value: '這是一個超級棒的單位！' } });
    });

    // Submit form
    const submitBtn = screen.getByRole('button', { name: '確認建立' });
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    // Check if new unit is added with 3 stars
    expect(screen.getByText('超優秀居家護理所')).toBeInTheDocument();
    
    // Check if rating stars are rendered in unit row (should render 3 stars)
    const unitRow = screen.getByText('超優秀居家護理所').closest('tr');
    const stars = unitRow.querySelectorAll('svg.lucide-star');
    expect(stars.length).toBe(3);

    // Open Edit Modal for this unit
    const editBtn = within(unitRow).getByRole('button', { name: '編輯' });
    await act(async () => {
      fireEvent.click(editBtn);
    });

    // Should see initial comment in the edit modal comments list
    expect(screen.getByText(/王個管/)).toBeInTheDocument();
    expect(screen.getByText(/這是一個超級棒的單位/)).toBeInTheDocument();

    // Select the rating buttons in the Edit modal
    const editRatingBtns = screen.getAllByRole('button').filter(btn => btn.title && btn.title.includes('星'));
    // Click the 3rd star button again (currently rating is 3) to toggle to 0
    await act(async () => {
      fireEvent.click(editRatingBtns[2]);
    });

    // Save changes
    const saveBtn = screen.getByRole('button', { name: /儲存資料/ });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // The rating stars should be gone (0 stars)
    const updatedStars = unitRow.querySelectorAll('svg.lucide-star');
    expect(updatedStars.length).toBe(0);
  });

  it('should allow admin editing unit stats and resetting them to 0', async () => {
    renderWithProviders(<Units />);

    // Find the first unit row (e.g. U001)
    const unitRow = screen.getByText('ID: U001').closest('tr');
    
    // Open "更多操作" menu and click "管理員編輯"
    const moreBtn = within(unitRow).getByRole('button', { name: '更多操作' });
    await act(async () => {
      fireEvent.click(moreBtn);
    });
    const adminEditBtn = screen.getByRole('menuitem', { name: '管理員編輯' });
    await act(async () => {
      fireEvent.click(adminEditBtn);
    });

    // Check modal title
    expect(screen.getByText(/管理員編輯 - /)).toBeInTheDocument();

    // Find form inputs
    const inputs = screen.getAllByRole('spinbutton');
    // Spinbuttons are: 總派案數, 成功輪派數, 指定本單位數, 指定它單位數, 違規停派數
    expect(inputs.length).toBe(5);

    // Modify values
    await act(async () => {
      fireEvent.change(inputs[0], { target: { value: '15' } }); // Dispatch
      fireEvent.change(inputs[1], { target: { value: '8' } });  // Success
      fireEvent.change(inputs[2], { target: { value: '4' } });  // Designated This
      fireEvent.change(inputs[3], { target: { value: '3' } });  // Designated Other
      fireEvent.change(inputs[4], { target: { value: '1' } });  // Stop
    });

    // Save changes
    const saveBtn = screen.getByRole('button', { name: '儲存變更' });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    // Check if table cells updated
    // Table columns:
    // index 0: 順位
    // index 1: 單位名稱
    // index 2: 服務內容
    // index 3: 總派案
    // index 4: 成功輪派
    // index 5: 指定本單位
    // index 6: 指定它單位
    // index 7: 違規停派
    const cellsBeforeReset = unitRow.querySelectorAll('td');
    expect(cellsBeforeReset[3].textContent).toBe('15');
    expect(cellsBeforeReset[4].textContent).toBe('8');
    expect(cellsBeforeReset[5].textContent).toBe('4');
    expect(cellsBeforeReset[6].textContent).toBe('3');
    expect(cellsBeforeReset[7].textContent).toBe('1');

    // Re-open Admin Edit via "更多操作" menu
    await act(async () => {
      fireEvent.click(within(unitRow).getByRole('button', { name: '更多操作' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: '管理員編輯' }));
    });

    // Re-query inputs since the modal was closed and reopened
    const inputs2 = screen.getAllByRole('spinbutton');
    expect(inputs2.length).toBe(5);

    // Click "一鍵歸零"
    const resetBtn = screen.getByRole('button', { name: '一鍵歸零' });
    await act(async () => {
      fireEvent.click(resetBtn);
    });

    // Values of inputs should be "0"
    inputs2.forEach(input => {
      expect(input.value).toBe('0');
    });

    // Save again
    const saveBtn2 = screen.getByRole('button', { name: '儲存變更' });
    await act(async () => {
      fireEvent.click(saveBtn2);
    });

    // Value counts in the row should be updated to 0 (or at least render 0)
    // Note: 0 might match multiple cells, so we can verify the text content
    const cells = unitRow.querySelectorAll('td');
    // dispatchCount (idx 3), successCount (idx 4), designatedThis (idx 5), designatedOther (idx 6), stopCount (idx 7)
    expect(cells[3].textContent).toBe('0');
    expect(cells[4].textContent).toBe('0');
    expect(cells[5].textContent).toBe('0');
    expect(cells[6].textContent).toBe('0');
    expect(cells[7].textContent).toBe('0');
  });

  it('should prompt confirmation modal when clicking delete and remove unit upon confirmation', async () => {
    renderWithProviders(<Units />);

    // Find U003 unit row
    const unitRow = screen.getByText('ID: U003').closest('tr');
    expect(screen.getByText('萬華社區關懷協會')).toBeInTheDocument();

    // Open "更多操作" menu in U003 row and click "刪除"
    const moreBtn = within(unitRow).getByRole('button', { name: '更多操作' });
    await act(async () => {
      fireEvent.click(moreBtn);
    });
    const deleteBtn = screen.getByRole('menuitem', { name: '刪除' });
    await act(async () => {
      fireEvent.click(deleteBtn);
    });

    // Confirmation dialog should be visible
    expect(screen.getByText('確認刪除單位')).toBeInTheDocument();
    expect(screen.getByText(/確定要刪除單位「萬華社區關懷協會」嗎？/)).toBeInTheDocument();

    // Click "確定" in the confirmation dialog
    const confirmBtn = screen.getByRole('button', { name: '確定' });
    await act(async () => {
      fireEvent.click(confirmBtn);
    });

    // U003 unit should be removed from the DOM
    expect(screen.queryByText('萬華社區關懷協會')).not.toBeInTheDocument();
  });

  it('should display 三重區 instead of 三蘆區 in service areas, and support multi-selecting service filters', async () => {
    renderWithProviders(<Units />);

    // 驗證服務區域篩選包含「三重區」且不包含「三蘆區」
    expect(screen.getByRole('button', { name: '三重區' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '三蘆區' })).not.toBeInTheDocument();

    // 驗證新增 Modal 裡面的服務區域也是「三重區」
    const addBtn = screen.getByRole('button', { name: /新增合作單位/ });
    await act(async () => {
      fireEvent.click(addBtn);
    });
    expect(screen.getByLabelText('三重區')).toBeInTheDocument();
    expect(screen.queryByLabelText('三蘆區')).not.toBeInTheDocument();

    // 關閉 Modal
    const cancelBtn = screen.getByRole('button', { name: '取消' });
    await act(async () => {
      fireEvent.click(cancelBtn);
    });

    // 驗證統計服務類別篩選支援複選
    const baFilterBtn = screen.getByRole('button', { name: /居服 \(BA\)/ });
    const daFilterBtn = screen.getByRole('button', { name: /交通 \(DA\)/ });

    // 點選 BA
    await act(async () => {
      fireEvent.click(baFilterBtn);
    });
    expect(baFilterBtn.className).toContain('bg-purple-600');

    // 複選點選 DA
    await act(async () => {
      fireEvent.click(daFilterBtn);
    });
    expect(baFilterBtn.className).toContain('bg-purple-600');
    expect(daFilterBtn.className).toContain('bg-purple-600');
  });

  it('should prevent adding duplicate unit name with instant UI warning and disabled submit button', async () => {
    renderWithProviders(<Units />);

    const addBtn = screen.getByRole('button', { name: /新增合作單位/ });
    await act(async () => {
      fireEvent.click(addBtn);
    });

    const nameInput = screen.getByPlaceholderText('請輸入單位完整名稱');
    const submitBtn = screen.getByRole('button', { name: '確認建立' });

    // 輸入系統中已存在的單位名稱（例如：大同居家照顧服務所）
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: '  大同居家照顧服務所  ' } });
    });

    // 驗證出現即時防呆警告
    expect(screen.getByText('單位名稱已存在')).toBeInTheDocument();
    expect(screen.getByText(/系統中已存在「大同居家照顧服務所」，請勿重複新增同樣的單位！/)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // 換成不重複的名稱後警告消失且可點擊
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: '全新獨立合作單位' } });
    });
    expect(screen.queryByText('單位名稱已存在')).not.toBeInTheDocument();
    expect(submitBtn).not.toBeDisabled();
  });

  it('should support multi-selecting service areas to filter units with multiple service areas', async () => {
    renderWithProviders(<Units />);

    const xinzhuangBtn = screen.getByRole('button', { name: '新莊區' });
    const sanchongBtn = screen.getByRole('button', { name: '三重區' });

    // 複選：點選新莊區與三重區
    await act(async () => {
      fireEvent.click(xinzhuangBtn);
      fireEvent.click(sanchongBtn);
    });

    // 兩者皆為選取狀態
    expect(xinzhuangBtn.className).toContain('bg-indigo-600');
    expect(sanchongBtn.className).toContain('bg-indigo-600');

    // 驗證預設同時服務多區域 (AND) 標籤與模式切換按鈕
    expect(screen.getByText(/篩選出同時服務所選所有區域的單位/)).toBeInTheDocument();
    const modeBtn = screen.getByTitle(/點擊可切換交集/);
    expect(modeBtn).toBeInTheDocument();

    // 點擊切換為 OR 模式
    await act(async () => {
      fireEvent.click(modeBtn);
    });
    expect(screen.getByText(/篩選出有服務所選任一區域的單位/)).toBeInTheDocument();

    // 點選全部區域重設
    const allBtn = screen.getByRole('button', { name: '全部區域' });
    await act(async () => {
      fireEvent.click(allBtn);
    });
    expect(allBtn.className).toContain('bg-indigo-600');
    expect(xinzhuangBtn.className).not.toContain('bg-indigo-600');
  });

  it('should display 永和區 button and filter units correctly', async () => {
    renderWithProviders(<Units />);

    // 驗證永和區按鈕存在且板中永區按鈕不存在
    const yongheBtn = screen.getByRole('button', { name: '永和區' });
    expect(yongheBtn).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '板中永區' })).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(yongheBtn);
    });
    expect(yongheBtn.className).toContain('bg-indigo-600');
  });
});

