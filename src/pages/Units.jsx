import { useState, useEffect } from 'react';
import { useUnits } from '../contexts/UnitContext';
import { useCases } from '../contexts/CaseContext';
import { useAuth } from '../contexts/AuthContext';
import { calculateUnitStats, sortUnits } from '../utils/unitSorter';
import { Search, Plus, Ban, CheckCircle, Calendar, X, Star, Edit3, Trash2, AlertTriangle, Building2, FileText, TrendingUp, Download, Loader2, MoreHorizontal } from 'lucide-react';
import { exportDispatchUnitsToExcel } from '../utils/unitExcelExporter';
import { normalizeUnitName, cleanUnitDisplayName } from '../utils/unitNameNormalizer';
import { SERVICE_CONTENTS, SERVICE_AREAS } from '../constants/dispatchConstants';
import UnitEditModal from '../components/UnitEditModal';
import ConfirmDialog from '../components/ConfirmDialog';

const SERVICE_FILTERS = [
  { key: 'ALL', label: '全部' },
  { key: 'BA', label: '居服 (BA)' },
  { key: 'BB', label: '日照 (BB)' },
  { key: 'BC', label: '家托 (BC)' },
  { key: 'CA', label: '專業 (CA)' },
  { key: 'CB', label: '專業 (CB)' },
  { key: 'CC', label: '專業 (CC)' },
  { key: 'CD', label: '專業 (CD)' },
  { key: 'DA', label: '交通 (DA)' },
  { key: 'GA09', label: '居喘 (GA09)' },
  { key: 'GA03_04', label: '日照喘 (GA03/04)' },
  { key: 'GA05', label: '機構喘 (GA05)' },
  { key: 'GA06', label: '小多機能 (GA06)' },
  { key: 'GA07', label: '巷弄長照 (GA07)' },
  { key: 'SC09', label: '短照 (SC09)' },
  { key: '轉介', label: '轉介' },
];

export default function Units() {
  const { units, toggleStopUnit, addUnit, updateUnit, deleteUnit } = useUnits();
  const { cases } = useCases();
  const { isAdmin } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);
  const [deletingUnit, setDeletingUnit] = useState(null);
  const [actionMenu, setActionMenu] = useState(null); // { unit, top, right, openUp }

  useEffect(() => {
    if (!actionMenu) return;
    const closeMenu = () => setActionMenu(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionMenu]);

  const handleOpenActionMenu = (e, unit) => {
    e.stopPropagation();
    if (actionMenu && actionMenu.unit.id === unit.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 130;
    setActionMenu({
      unit,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUp,
    });
  };

  // 管理員編輯數據狀態
  const [adminEditingUnit, setAdminEditingUnit] = useState(null);
  const [overrideDispatch, setOverrideDispatch] = useState(0);
  const [overrideSuccess, setOverrideSuccess] = useState(0);
  const [overrideThis, setOverrideThis] = useState(0);
  const [overrideOther, setOverrideOther] = useState(0);
  const [overrideStop, setOverrideStop] = useState(0);
  
  // 新單位表單狀態
  const [newName, setNewName] = useState('');
  const [newServices, setNewServices] = useState(['BA']);
  const [newServiceAreas, setNewServiceAreas] = useState(['新莊區', '三重區', '永和區']);
  const [newIsStopped, setNewIsStopped] = useState(false);
  const [newHasLetterOfIntent, setNewHasLetterOfIntent] = useState(false);
  const [newRating, setNewRating] = useState(0);
  const [newAuthor, setNewAuthor] = useState('');
  const [newComment, setNewComment] = useState('');
  const [isSavingUnit, setIsSavingUnit] = useState(false);
  const [addErrorMsg, setAddErrorMsg] = useState('');
  const [toastNotice, setToastNotice] = useState(null);

  // 篩選狀態 (服務與區域皆支援複選)
  const [selectedServiceFilters, setSelectedServiceFilters] = useState(['ALL']);
  const [selectedAreaFilters, setSelectedAreaFilters] = useState(['ALL']);
  const [areaFilterMode, setAreaFilterMode] = useState('AND'); // 'AND': 同時服務所選多區域 | 'OR': 服務任一區域

  const handleToggleAreaFilter = (areaName) => {
    setSelectedAreaFilters((prev) => {
      if (areaName === 'ALL') {
        return ['ALL'];
      }
      const withoutAll = prev.filter((a) => a !== 'ALL');
      if (withoutAll.includes(areaName)) {
        const next = withoutAll.filter((a) => a !== areaName);
        return next.length === 0 ? ['ALL'] : next;
      } else {
        return [...withoutAll, areaName];
      }
    });
  };

  const handleToggleServiceFilter = (key) => {
    setSelectedServiceFilters((prev) => {
      if (key === 'ALL') {
        return ['ALL'];
      }
      const withoutAll = prev.filter((k) => k !== 'ALL');
      if (withoutAll.includes(key)) {
        const next = withoutAll.filter((k) => k !== key);
        return next.length === 0 ? ['ALL'] : next;
      } else {
        return [...withoutAll, key];
      }
    });
  };

  // 根據選擇的服務類別來過濾 cases 作為統計底數 (支援複選聯集)
  const getFilteredCasesForStats = () => {
    if (selectedServiceFilters.includes('ALL')) {
      return cases;
    }
    return cases.filter((c) => {
      const code = c.serviceContent;
      return selectedServiceFilters.some((filterKey) => {
        if (filterKey === 'BA') return code === 'BA';
        if (filterKey === 'BB') return code === 'BB';
        if (filterKey === 'BC') return code === 'BC';
        if (filterKey === 'CA') return code === 'CA';
        if (filterKey === 'CB') return code === 'CB';
        if (filterKey === 'CC') return code === 'CC';
        if (filterKey === 'CD') return code === 'CD';
        if (filterKey === 'DA') return code === 'DA';
        if (filterKey === 'GA09') return code === 'GA09';
        if (filterKey === 'GA03_04') return code === 'GA03' || code === 'GA04';
        if (filterKey === 'GA05') return code === 'GA05';
        if (filterKey === 'GA06') return code === 'GA06';
        if (filterKey === 'GA07') return code === 'GA07';
        if (filterKey === 'SC09') return code === 'SC09';
        if (filterKey === '轉介') return code === '轉介' || code?.startsWith('轉介_') || c.recordCategory === 'referral';
        return false;
      });
    });
  };

  // 1. 計算所有單位的即時統計數據與排序
  const filteredCasesForStats = getFilteredCasesForStats();
  const statsUnits = calculateUnitStats(units, filteredCasesForStats);

  // 2. 根據選擇的區域與服務類別，過濾單位 (區域支援複選篩選多區域單位)
  const serviceFilteredUnits = statsUnits.filter((u) => {
    if (!selectedAreaFilters.includes('ALL')) {
      if (!u.serviceAreas || u.serviceAreas.length === 0) {
        return false;
      }
      if (areaFilterMode === 'AND') {
        // 同時涵蓋所選的所有區域 (篩選出有服務多區域的單位)
        const hasAllAreas = selectedAreaFilters.every((a) => u.serviceAreas.includes(a));
        if (!hasAllAreas) return false;
      } else {
        // 包含任一所選區域
        const hasAnyArea = selectedAreaFilters.some((a) => u.serviceAreas.includes(a));
        if (!hasAnyArea) return false;
      }
    }
    if (selectedServiceFilters.includes('ALL')) return true;

    return selectedServiceFilters.some((filterKey) => {
      if (filterKey === 'GA03_04') {
        return u.services && (u.services.includes('GA03') || u.services.includes('GA04'));
      }
      if (filterKey === '轉介') {
        return u.services && (u.services.includes('轉介') || u.services.includes('REFERRAL'));
      }
      return u.services && u.services.includes(filterKey);
    });
  });

  const sortedUnits = sortUnits(serviceFilteredUnits);

  // 2. 搜尋過濾：單位名稱
  const filteredUnits = sortedUnits.filter((u) =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 檢查新增單位名稱是否重複 (忽略半形/全形空白、隱藏字元與台/臺差異)
  const trimmedNewName = cleanUnitDisplayName(newName);
  const normalizedNewName = normalizeUnitName(trimmedNewName);
  const isDuplicateNewName = normalizedNewName !== '' && units.some(
    (u) => normalizeUnitName(u.name) === normalizedNewName
  );

  // 處理新增單位 (等待資料庫寫入確認並給予成功/失敗回饋)
  const handleAddUnit = async (e) => {
    e.preventDefault();
    if (!trimmedNewName || isSavingUnit) return;

    if (isDuplicateNewName) {
      setAddErrorMsg(`系統中已存在相同名稱的單位「${trimmedNewName}」，請勿重複新增！`);
      return;
    }

    setIsSavingUnit(true);
    setAddErrorMsg('');

    const initialComments = [];
    if (newAuthor.trim() && newComment.trim()) {
      initialComments.push({
        author: newAuthor.trim(),
        content: newComment.trim(),
        timestamp: new Date().toISOString(),
      });
    }

    const result = await addUnit({
      name: trimmedNewName,
      services: newServices,
      serviceAreas: newServiceAreas,
      isStopped: newIsStopped,
      hasLetterOfIntent: newHasLetterOfIntent,
      rating: newRating,
      comments: initialComments,
    });

    setIsSavingUnit(false);

    if (!result || !result.success) {
      setAddErrorMsg(result?.error || '儲存單位失敗，請檢查網路後重試！');
      return;
    }

    const createdUnit = result.unit;
    const hasActiveFilters =
      Boolean(searchTerm.trim()) ||
      !selectedAreaFilters.includes('ALL') ||
      !selectedServiceFilters.includes('ALL');

    // 重設狀態並關閉彈窗
    setNewName('');
    setNewServices(['BA']);
    setNewServiceAreas(['新莊區', '三重區', '永和區']);
    setNewIsStopped(false);
    setNewHasLetterOfIntent(false);
    setNewRating(0);
    setNewAuthor('');
    setNewComment('');
    setAddErrorMsg('');
    setIsAddOpen(false);

    // 顯示儲存成功提醒（附一鍵定位功能，避免因排序/篩選誤以為未儲存）
    setToastNotice({
      type: 'success',
      title: '單位儲存成功！',
      message: `已成功建立「${createdUnit.name}」（ID: ${createdUnit.id}）並寫入系統。${
        hasActiveFilters ? '（目前畫面有套用篩選或搜尋，可點擊「立即定位查看」）' : ''
      }`,
      locateUnitName: createdUnit.name,
    });
  };

  // 匯出派案單位 Excel 總表（便於篩選尚未輸入系統的單位）
  const handleExportAllUnitsExcel = () => {
    const allStatsUnits = sortUnits(calculateUnitStats(units, cases));
    const { fileName, count } = exportDispatchUnitsToExcel(allStatsUnits, { scopeLabel: '全部' });
    setToastNotice({
      type: 'success',
      title: '單位總表匯出成功！',
      message: `已下載 ${fileName}（共 ${count} 家單位）。`,
      locateUnitName: null,
    });
  };

  const handleServiceChange = (service) => {
    setNewServices((prev) =>
      prev.includes(service)
        ? prev.filter((s) => s !== service)
        : [...prev, service]
    );
  };

  const handleOpenAdminEdit = (u) => {
    setAdminEditingUnit(u);
    setOverrideDispatch(u.dispatchCount || 0);
    setOverrideSuccess(u.successCount || 0);
    setOverrideThis(u.designatedThis || 0);
    setOverrideOther(u.designatedOther || 0);
    setOverrideStop(u.stopCount || 0);
  };

  const handleSaveAdminEdit = (e) => {
    e.preventDefault();
    updateUnit(adminEditingUnit.id, {
      overrideStats: {
        dispatchCount: Number(overrideDispatch),
        successCount: Number(overrideSuccess),
        designatedThis: Number(overrideThis),
        designatedOther: Number(overrideOther),
        stopCount: Number(overrideStop),
        latestSuccessTime: adminEditingUnit.latestSuccessTime || 0
      }
    });
    setAdminEditingUnit(null);
  };

  const handleResetAdminEdit = () => {
    setOverrideDispatch(0);
    setOverrideSuccess(0);
    setOverrideThis(0);
    setOverrideOther(0);
    setOverrideStop(0);
  };

  const YUKANG_NAME = "悠康事業有限公司附設新北市私立悠康居家長照機構";
  const getInternalRate = () => {
    const dispatchTypes = new Set(["新案_初評", "新案_出備", "自行發掘"]);
    const filteredCases = cases.filter(c => 
      dispatchTypes.has(c.dispatchType) && 
      c.serviceContent === 'BA'
    );
    const denominator = filteredCases.length;
    if (denominator === 0) return '0.0';
    
    const numerator = filteredCases.filter(c => {
      const result = c.dispatchResult;
      const isYukang = c.bUnitName === YUKANG_NAME;
      // 內轉率邏輯：僅「自家悠康」於第一時間接案（服務提供 (第一輪)）時短計分子
      return isYukang && result === '服務提供';
    }).length;
    return ((numerator / denominator) * 100).toFixed(1);
  };

  const internalRate = getInternalRate();
  const activeCount = units.filter((u) => !u.isStopped).length;
  const letterCount = units.filter((u) => u.hasLetterOfIntent).length;

  return (
    <div className="space-y-6">
      
      {/* 頂部數據概覽卡片 (儀表板功能，對應轉介單位頁面佈局) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">總派案單位</span>
            <Building2 className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-800">{units.length}</div>
          <div className="text-xs text-slate-400 mt-1">登記之長照派案機構</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">合作中單位</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600">{activeCount}</div>
          <div className="text-xs text-slate-400 mt-1">狀態正常可派案單位</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">簽署意向書單位</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-600">{letterCount}</div>
          <div className="text-xs text-slate-400 mt-1">已簽訂合作意向書單位</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">BA 內轉率</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600 font-mono">{internalRate}%</div>
          <div className="text-xs text-slate-400 mt-1">全案 BA 新案接案比例</div>
        </div>
      </div>

      {/* 儲存 / 匯出成功通知橫幅 */}
      {toastNotice && (
        <div
          role="status"
          className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-sm animate-in fade-in duration-200 ${
            toastNotice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold mr-1.5">{toastNotice.title}</span>
              <span>{toastNotice.message}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {toastNotice.locateUnitName && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAreaFilters(['ALL']);
                  setSelectedServiceFilters(['ALL']);
                  setSearchTerm(toastNotice.locateUnitName);
                }}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                立即定位查看
              </button>
            )}
            <button
              type="button"
              onClick={() => setToastNotice(null)}
              className="p-1 text-emerald-700 hover:bg-emerald-100 rounded-lg transition cursor-pointer"
              title="關閉通知"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 頂部操作列 */}
      <div className="flex flex-col sm:flex-row justify-between items-center bg-[#f8fafc] border border-slate-200 rounded-xl p-3 mb-4 gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setAddErrorMsg('');
              setIsAddOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-lg text-sm transition shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-purple-600" />
            新增合作單位
          </button>

          <button
            type="button"
            onClick={handleExportAllUnitsExcel}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-sm transition shadow-sm cursor-pointer whitespace-nowrap"
            title="匯出目前系統中所有派案合作單位總表 (.xlsx)，便於篩選比對尚未登錄之單位"
          >
            <Download className="w-4 h-4" />
            匯出單位總表 (.xlsx)
          </button>

          <div className="px-3 py-1.5 bg-emerald-50 border border-emerald-250 rounded-xl text-xs font-bold text-emerald-700 flex items-center gap-1.5 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>BA 內轉率：</span>
            <span className="font-mono text-sm font-black">{internalRate}%</span>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-650">搜尋：</span>
          <div className="relative">
            <input
              type="text"
              placeholder="搜尋單位名稱..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="rounded-lg border border-slate-250 pl-3 pr-8 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-64 shadow-inner"
            />
            <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>
        </div>
      </div>

      {/* 服務類別與區域篩選標籤 */}
      <div className="bg-[#f8fafc] border border-slate-200 rounded-2xl p-4 space-y-4">
        {/* 區域篩選 */}
        <div>
          <div className="text-xs font-bold text-slate-500 mb-2 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5">
              <span>📍 服務區域篩選：</span>
              <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded font-bold">可複選</span>
              <span className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                {selectedAreaFilters.includes('ALL')
                  ? '顯示所有區域之單位'
                  : areaFilterMode === 'AND'
                    ? '篩選出同時服務所選所有區域的單位'
                    : '篩選出有服務所選任一區域的單位'}
              </span>
            </div>
            {!selectedAreaFilters.includes('ALL') && selectedAreaFilters.length > 1 && (
              <div className="flex items-center gap-1 text-xs">
                <span className="text-slate-400">複選規則：</span>
                <button
                  type="button"
                  onClick={() => setAreaFilterMode((m) => (m === 'AND' ? 'OR' : 'AND'))}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    areaFilterMode === 'AND'
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-700 hover:bg-indigo-100 shadow-xs'
                      : 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100 shadow-xs'
                  }`}
                  title="點擊可切換交集(同時符合)或聯集(符合任一)"
                >
                  {areaFilterMode === 'AND' ? '🔗 同時服務多區域 (AND)' : '🔀 服務任一區域 (OR)'}
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleToggleAreaFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer shadow-sm ${
                selectedAreaFilters.includes('ALL')
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-indigo-600/10'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              全部區域
            </button>
            {SERVICE_AREAS.map((areaName) => {
              const isActive = selectedAreaFilters.includes(areaName);
              return (
                <button
                  key={areaName}
                  type="button"
                  onClick={() => handleToggleAreaFilter(areaName)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer shadow-sm ${
                    isActive
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-indigo-600/10'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  {areaName}
                </button>
              );
            })}
          </div>
        </div>

        {/* 碼別篩選 */}
        <div>
          <div className="text-xs font-bold text-slate-500 mb-2.5 flex items-center gap-1.5">
            <span>🏷️ 統計服務類別篩選：</span>
            <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded font-bold">可複選</span>
            <span className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-medium">切換後僅統計該服務的數據且僅顯示提供該服務的單位</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SERVICE_FILTERS.map((f) => {
              const isActive = selectedServiceFilters.includes(f.key);
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => handleToggleServiceFilter(f.key)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer shadow-sm ${
                    isActive
                      ? 'bg-purple-600 border-purple-600 text-white shadow-purple-600/10'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 單位列表 */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f1f5f9] border-b border-slate-200 text-xs font-bold text-slate-650 uppercase">
                <th className="px-2.5 py-3.5 text-center w-12 whitespace-nowrap">順位</th>
                <th className="px-3 py-3.5 min-w-[200px] whitespace-nowrap">單位名稱</th>
                <th className="px-2.5 py-3.5 text-center min-w-[110px] whitespace-nowrap">服務內容</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">總派案</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">成功輪派</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">指定本單位</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">指定它單位</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">違規停派</th>
                <th className="px-3 py-3.5 whitespace-nowrap">最後成功接案日</th>
                <th className="px-2 py-3.5 text-center whitespace-nowrap">意向書</th>
                <th className="px-3 py-3.5 text-right whitespace-nowrap">合作狀態 / 操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredUnits.length === 0 ? (
                <tr>
                  <td colSpan="11" className="px-6 py-12 text-center text-slate-400">
                    目前無符合條件之單位
                  </td>
                </tr>
              ) : (
                filteredUnits.map((u, index) => {
                  // 決定序號，若是停派狀態則顯示 "-"
                  const displayIndex = u.isStopped ? '-' : index + 1;
                  
                  return (
                    <tr
                      key={u.id}
                      className={`transition ${
                        u.isStopped
                          ? 'opacity-50 bg-slate-50/50 grayscale'
                          : 'hover:bg-slate-50/50'
                      }`}
                    >
                      <td className="px-2.5 py-3.5 text-center font-bold text-slate-500 whitespace-nowrap">
                        {displayIndex}
                      </td>
                      <td className="px-3 py-3.5 min-w-[200px] max-w-[260px]">
                        <div className="font-semibold text-slate-850 leading-snug break-words">
                          {u.name}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-slate-400 font-mono">ID: {u.id}</span>
                          {u.rating > 0 && (
                            <div className="flex gap-0.5" title={`${u.rating}星級優秀單位`}>
                              {Array.from({ length: u.rating }).map((_, i) => (
                                <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-3.5 text-center min-w-[110px]">
                        <div className="flex flex-wrap justify-center gap-1">
                          {u.services.map((s) => (
                            <span
                              key={s}
                              className="px-1.5 py-0.5 bg-slate-100 text-slate-650 rounded-md text-[10px] font-bold whitespace-nowrap"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-2 py-3.5 text-center font-medium text-slate-700 whitespace-nowrap">
                        {u.dispatchCount || 0}
                      </td>
                      <td className="px-2 py-3.5 text-center font-bold text-purple-600 whitespace-nowrap">
                        {u.successCount || 0}
                      </td>
                      <td className="px-2 py-3.5 text-center font-medium text-slate-700 whitespace-nowrap">
                        {u.designatedThis || 0}
                      </td>
                      <td className="px-2 py-3.5 text-center font-medium text-slate-700 whitespace-nowrap">
                        {u.designatedOther || 0}
                      </td>
                      <td className="px-2 py-3.5 text-center font-medium text-rose-500 whitespace-nowrap">
                        {u.stopCount || 0}
                      </td>
                      <td className="px-3 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {u.latestSuccessTime
                              ? new Date(u.latestSuccessTime).toLocaleString('zh-TW', {
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '無紀錄'}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-3.5 text-center whitespace-nowrap">
                        <label className="inline-flex items-center justify-center cursor-pointer select-none" title={u.hasLetterOfIntent ? "已簽署意向書 (點擊可切換)" : "未簽署意向書 (點擊可切換)"}>
                          <input
                            type="checkbox"
                            checked={!!u.hasLetterOfIntent}
                            onChange={(e) => updateUnit(u.id, { hasLetterOfIntent: e.target.checked })}
                            className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 cursor-pointer"
                          />
                        </label>
                      </td>
                      <td className="px-3 py-3.5 text-right whitespace-nowrap">
                        <div className="flex justify-end gap-1.5 items-center flex-nowrap">
                          <button
                            onClick={() => setEditingUnit(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200 rounded-xl text-xs font-semibold hover:shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                            title="編輯單位"
                          >
                            <Edit3 className="w-3.5 h-3.5 shrink-0" />
                            編輯
                          </button>

                          {isAdmin ? (
                            <button
                              onClick={() => {
                                if (u.isStopped || window.confirm(`是否確定要停派單位「${u.name}」？`)) {
                                  toggleStopUnit(u.id, u.stopCount);
                                }
                              }}
                              title={u.isStopped ? '目前停派中，點擊切換為啟用' : '目前啟用中，點擊切換為停派'}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold shadow-sm transition-all border cursor-pointer whitespace-nowrap shrink-0 ${
                                u.isStopped
                                  ? 'bg-rose-50 border-rose-250 text-rose-600 hover:bg-rose-100'
                                  : 'bg-emerald-50 border-emerald-250 text-emerald-600 hover:bg-emerald-100'
                              }`}
                            >
                              {u.isStopped ? (
                                <>
                                  <Ban className="w-3.5 h-3.5 shrink-0" />
                                  停派中
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                  啟用中
                                </>
                              )}
                            </button>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 ${
                                u.isStopped
                                  ? 'bg-rose-50 border-rose-250 text-rose-600'
                                  : 'bg-emerald-50 border-emerald-250 text-emerald-600'
                              }`}
                            >
                              {u.isStopped ? (
                                <>
                                  <Ban className="w-3.5 h-3.5 shrink-0" />
                                  停派中
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                  啟用中
                                </>
                              )}
                            </span>
                          )}

                          <button
                            type="button"
                            aria-label="更多操作"
                            title="更多操作（管理員編輯 / 刪除）"
                            onClick={(e) => handleOpenActionMenu(e, u)}
                            className={`inline-flex items-center justify-center p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
                              actionMenu?.unit?.id === u.id
                                ? 'bg-slate-200 border-slate-300 text-slate-800'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 浮動「更多操作」選單 (使用 fixed 避免被表格 overflow 裁切) */}
      {actionMenu && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: actionMenu.top,
            right: actionMenu.right,
            transform: actionMenu.openUp ? 'translateY(-100%)' : 'none',
          }}
          className="z-50 min-w-[152px] bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 text-xs font-bold animate-in fade-in zoom-in-95 duration-100"
        >
          {isAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = actionMenu.unit;
                setActionMenu(null);
                handleOpenAdminEdit(target);
              }}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-amber-700 hover:bg-amber-50 transition cursor-pointer text-left"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              管理員編輯
            </button>
          )}
          {isAdmin && <div className="my-1 border-t border-slate-100" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = actionMenu.unit;
              setActionMenu(null);
              setDeletingUnit(target);
            }}
            className="w-full flex items-center gap-2 px-3.5 py-2 text-rose-600 hover:bg-rose-50 transition cursor-pointer text-left"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            刪除
          </button>
        </div>
      )}

      {/* 新增單位彈窗 */}
      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-4 flex justify-between items-center text-white shrink-0">
              <h3 className="font-bold text-white mb-0">新增合作單位</h3>
              <button
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 hover:bg-white/10 rounded-full text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddUnit} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1 flex items-center justify-between">
                  <span>單位名稱 <span className="text-red-500">*</span></span>
                  {isDuplicateNewName && (
                    <span className="text-xs font-bold text-rose-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      單位名稱已存在
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none transition ${
                    isDuplicateNewName
                      ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:ring-2 focus:ring-rose-500'
                      : 'border-slate-200 bg-slate-50/50 focus:ring-2 focus:ring-purple-500'
                  }`}
                  placeholder="請輸入單位完整名稱"
                />
                {isDuplicateNewName && (
                  <p className="text-xs font-bold text-rose-600 mt-1.5 mb-0 flex items-center gap-1">
                    ⚠️ 系統中已存在「{trimmedNewName}」，請勿重複新增同樣的單位！
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  可提供服務 (複選)
                </label>
                <div className="flex flex-wrap gap-3 max-h-36 overflow-y-auto border border-slate-100 p-3 rounded-xl bg-slate-50/50">
                  {SERVICE_CONTENTS.map((code) => (
                    <label key={code} className="flex items-center gap-1.5 text-sm cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newServices.includes(code)}
                        onChange={() => handleServiceChange(code)}
                        className="rounded text-purple-650 focus:ring-purple-500"
                      />
                      {code}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  服務區域 (複選)
                </label>
                <div className="flex flex-wrap gap-4 border border-slate-100 p-3 rounded-xl bg-slate-50/50">
                  {SERVICE_AREAS.map((areaName) => (
                    <label key={areaName} className="flex items-center gap-1.5 text-sm font-medium cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newServiceAreas.includes(areaName)}
                        onChange={() => {
                          setNewServiceAreas((prev) =>
                            prev.includes(areaName) ? prev.filter((a) => a !== areaName) : [...prev, areaName]
                          );
                        }}
                        className="rounded text-purple-650 focus:ring-purple-500"
                      />
                      {areaName}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 py-1">
                <label className="flex items-center gap-1.5 text-sm cursor-pointer select-none font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={newHasLetterOfIntent}
                    onChange={(e) => setNewHasLetterOfIntent(e.target.checked)}
                    className="w-4 h-4 rounded text-purple-650 focus:ring-purple-500"
                  />
                  意向書簽署
                </label>
              </div>

              <div className="flex items-center gap-2 py-1">
                <label className="flex items-center gap-1.5 text-sm cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newIsStopped}
                    onChange={(e) => setNewIsStopped(e.target.checked)}
                    className="rounded text-purple-650 focus:ring-purple-500"
                  />
                  直接設定為停派/未合作
                </label>
              </div>

              {/* 星級評分功能 (選填) */}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  單位評分 (選填)
                </label>
                <div className="flex gap-1.5 py-1">
                  {[1, 2, 3].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setNewRating(newRating === val ? 0 : val)}
                      className="focus:outline-none cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          val <= newRating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 hover:text-amber-300'
                        } transition`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* 留言板功能 (選填) */}
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  初始留言 (選填)
                </label>
                <input
                  type="text"
                  placeholder="個管師姓名 (實名)"
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-purple-500 transition"
                />
                <textarea
                  placeholder="請輸入留言內容..."
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-purple-500 transition"
                />
              </div>

              {addErrorMsg && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{addErrorMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-4 shrink-0">
                <button
                  type="button"
                  disabled={isSavingUnit}
                  onClick={() => {
                    setAddErrorMsg('');
                    setIsAddOpen(false);
                  }}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl transition text-xs font-semibold disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={isDuplicateNewName || isSavingUnit}
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-md transition ${
                    isDuplicateNewName || isSavingUnit
                      ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                      : 'bg-purple-600 hover:bg-purple-700 text-white cursor-pointer'
                  }`}
                >
                  {isSavingUnit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isSavingUnit ? '儲存中...' : '確認建立'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 編輯單位彈窗 */}
      {editingUnit && (
        <UnitEditModal
          unit={editingUnit}
          isOpen={!!editingUnit}
          onClose={() => setEditingUnit(null)}
        />
      )}

      {/* 管理員編輯數據彈窗 */}
      {adminEditingUnit && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[95vh] flex flex-col">
            <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-4 flex justify-between items-center text-white shrink-0">
              <h3 className="font-bold text-white mb-0">管理員編輯 - {adminEditingUnit.name}</h3>
              <button
                onClick={() => setAdminEditingUnit(null)}
                className="p-1.5 hover:bg-white/10 rounded-full text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleSaveAdminEdit} className="p-6 space-y-4 overflow-y-auto flex-1 text-sm">
              <div className="bg-amber-50 border border-amber-150 text-amber-800 px-3.5 py-2.5 rounded-xl text-xs flex justify-between items-center gap-2">
                <span>點擊右側按鈕可一鍵將此單位所有統計數值歸零：</span>
                <button
                  type="button"
                  onClick={handleResetAdminEdit}
                  className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer shrink-0 font-bold"
                >
                  一鍵歸零
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    總派案數
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={overrideDispatch}
                    onChange={(e) => setOverrideDispatch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    成功輪派數
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={overrideSuccess}
                    onChange={(e) => setOverrideSuccess(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    指定本單位數
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={overrideThis}
                    onChange={(e) => setOverrideThis(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    指定它單位數
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={overrideOther}
                    onChange={(e) => setOverrideOther(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    違規停派數
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={overrideStop}
                    onChange={(e) => setOverrideStop(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 mt-6 shrink-0">
                <button
                  type="button"
                  onClick={() => setAdminEditingUnit(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl transition text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shadow-md transition cursor-pointer"
                >
                  儲存變更
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 刪除確認彈窗 */}
      <ConfirmDialog
        isOpen={!!deletingUnit}
        title="確認刪除單位"
        message={`確定要刪除單位「${deletingUnit?.name}」嗎？此動作無法復原。`}
        onConfirm={() => {
          if (deletingUnit) {
            deleteUnit(deletingUnit.id);
            setDeletingUnit(null);
          }
        }}
        onCancel={() => setDeletingUnit(null)}
      />

    </div>
  );
}
