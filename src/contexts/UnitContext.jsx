/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useContext, useEffect } from 'react';
import { db, isFirebaseConfigured } from '../services/firebase';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { normalizeUnitName, cleanUnitDisplayName } from '../utils/unitNameNormalizer';

const UnitContext = createContext();

const initialUnits = [
  { id: 'U001', name: '大同居家照顧服務所', services: ['BA'], serviceAreas: ['新莊區', '三重區', '永和區'], isStopped: false, comments: [] },
  { id: 'U002', name: '中山長照居家機構', services: ['BA', 'DA'], serviceAreas: ['新莊區', '三重區'], isStopped: false, comments: [] },
  { id: 'U003', name: '萬華社區關懷協會', services: ['BA'], serviceAreas: ['新莊區'], isStopped: false, comments: [] },
  { id: 'U004', name: '大安居家喘息服務處', services: ['DA'], serviceAreas: ['三重區', '永和區'], isStopped: false, comments: [] },
  { id: 'U005', name: '信義停派居家機構', services: ['BA', 'DA'], serviceAreas: ['永和區'], isStopped: true, comments: [] },
  { id: 'U007', name: '悠康事業有限公司附設新北市私立悠康居家長照機構', services: ['BA', 'GA09', 'SC09'], serviceAreas: ['新莊區', '三重區', '永和區'], isStopped: false, comments: [], rating: 3 },
];

const initialReferralUnits = [
  {
    id: 'RU001',
    name: '新北市立聯合醫院 (失智據點/居家醫療)',
    services: ['失智症社區服務據點', '居家醫療', '2-3級轉介巷弄長照站'],
    serviceAreas: ['新莊區', '三重區', '永和區'],
    hasLetterOfIntent: true,
    isStopped: false,
    rating: 3,
    comments: [],
  },
  {
    id: 'RU002',
    name: '新北市輔具資源中心',
    services: ['二手輔具/輔具資源中心'],
    serviceAreas: ['新莊區', '三重區', '永和區'],
    hasLetterOfIntent: true,
    isStopped: false,
    rating: 3,
    comments: [],
  },
  {
    id: 'RU003',
    name: '三重慈濟社區長照服務站',
    services: ['家照服務', '志工關懷訪視', '急難救助', '提供社照C巷弄長照站資訊'],
    serviceAreas: ['三重區'],
    hasLetterOfIntent: false,
    isStopped: false,
    rating: 2,
    comments: [],
  },
  {
    id: 'RU004',
    name: '安寧緩和醫療推廣診所',
    services: ['安寧緩和', '健保居家護理'],
    serviceAreas: ['新莊區', '三重區'],
    hasLetterOfIntent: true,
    isStopped: false,
    rating: 2,
    comments: [],
  },
  {
    id: 'RU005',
    name: '永和醫事C巷弄長照站',
    services: ['2-3級轉介巷弄長照站', '提供社照C巷弄長照站資訊'],
    serviceAreas: ['永和區'],
    hasLetterOfIntent: true,
    isStopped: false,
    rating: 2,
    comments: [],
  },
];

export function UnitProvider({ children }) {
  const [units, setUnits] = useState(() => {
    const local = localStorage.getItem('local_units');
    if (local) {
      const parsed = JSON.parse(local);
      const migrated = parsed.map(u => ({
        ...u,
        serviceAreas: (u.serviceAreas || ['新莊區', '三重區', '永和區']).map(a => a === '三蘆區' ? '三重區' : (a === '板中永區' ? '永和區' : a))
      }));
      if (JSON.stringify(migrated) !== local) {
        localStorage.setItem('local_units', JSON.stringify(migrated));
      }
      return migrated;
    }
    return initialUnits;
  });

  const [referralUnits, setReferralUnits] = useState(() => {
    const local = localStorage.getItem('local_referral_units');
    if (local) {
      try {
        return JSON.parse(local);
      } catch (e) {
        console.error('Error parsing local_referral_units:', e);
      }
    }
    return initialReferralUnits;
  });

  useEffect(() => {
    if (!isFirebaseConfigured()) return;

    const fetchUnits = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'units'));
        const isInitialized = localStorage.getItem('units_db_initialized') === 'true';

        if (querySnapshot.empty && !isInitialized) {
          // Seed the database with writeBatch
          const batch = writeBatch(db);
          for (const u of initialUnits) {
            batch.set(doc(db, 'units', u.id), u);
          }
          await batch.commit();
          localStorage.setItem('units_db_initialized', 'true');
          setUnits(initialUnits);
          localStorage.setItem('local_units', JSON.stringify(initialUnits));
        } else if (!querySnapshot.empty) {
          const fetchedUnits = [];
          const batch = writeBatch(db);
          let hasMigration = false;
          for (const docSnapshot of querySnapshot.docs) {
            const data = docSnapshot.data();
            let updatedUnit = { ...data };
            let unitChanged = false;

            // 自動將資料庫中舊的 D 碼搬遷修正為 DA 碼，防止歷史數據殘留
            if (data.services && data.services.includes('D')) {
              updatedUnit.services = data.services.map(s => s === 'D' ? 'DA' : s);
              unitChanged = true;
            }
            if (!data.serviceAreas || !Array.isArray(data.serviceAreas)) {
              updatedUnit.serviceAreas = ['新莊區', '三重區', '永和區'];
              unitChanged = true;
            } else if (data.serviceAreas.includes('三蘆區') || data.serviceAreas.includes('板中永區')) {
              updatedUnit.serviceAreas = data.serviceAreas.map(a => a === '三蘆區' ? '三重區' : (a === '板中永區' ? '永和區' : a));
              unitChanged = true;
            }

            if (unitChanged) {
              batch.set(doc(db, 'units', data.id), updatedUnit);
              hasMigration = true;
            }
            fetchedUnits.push(updatedUnit);
          }
          if (hasMigration) {
            await batch.commit();
          }
          // Sort by id to ensure a deterministic list order
          fetchedUnits.sort((a, b) => a.id.localeCompare(b.id));
          setUnits(fetchedUnits);
          localStorage.setItem('local_units', JSON.stringify(fetchedUnits));
          localStorage.setItem('units_db_initialized', 'true');
        }

      } catch (error) {
        console.error('Error fetching/migrating units in Firestore:', error);
      }
    };

    const fetchReferralUnits = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, 'referralUnits'));
        const isInitialized = localStorage.getItem('referral_units_db_initialized') === 'true';

        if (querySnapshot.empty && !isInitialized) {
          const batch = writeBatch(db);
          for (const u of initialReferralUnits) {
            batch.set(doc(db, 'referralUnits', u.id), u);
          }
          await batch.commit();
          localStorage.setItem('referral_units_db_initialized', 'true');
          setReferralUnits(initialReferralUnits);
          localStorage.setItem('local_referral_units', JSON.stringify(initialReferralUnits));
        } else if (!querySnapshot.empty) {
          const fetched = querySnapshot.docs.map((d) => d.data());
          fetched.sort((a, b) => (a.id || '').localeCompare(b.id || ''));
          setReferralUnits(fetched);
          localStorage.setItem('local_referral_units', JSON.stringify(fetched));
          localStorage.setItem('referral_units_db_initialized', 'true');
        }
      } catch (error) {
        console.error('Error fetching referralUnits in Firestore:', error);
      }
    };

    fetchUnits();
    fetchReferralUnits();
  }, []);

  const toggleStopUnit = async (id, currentStopCount = 0) => {
    let currentIsStopped = false;
    let nextStopCount = currentStopCount;
    const updated = units.map((u) => {
      if (u.id === id) {
        currentIsStopped = u.isStopped;
        nextStopCount = !currentIsStopped ? currentStopCount + 1 : currentStopCount;
        const updatedUnit = { 
          ...u, 
          isStopped: !u.isStopped, 
          stopCount: nextStopCount 
        };
        if (u.overrideStats) {
          updatedUnit.overrideStats = {
            ...u.overrideStats,
            stopCount: nextStopCount
          };
        }
        return updatedUnit;
      }
      return u;
    });

    setUnits(updated);
    localStorage.setItem('local_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        const updatePayload = {
          isStopped: !currentIsStopped,
          stopCount: nextStopCount
        };
        const targetUnit = units.find(u => u.id === id);
        if (targetUnit && targetUnit.overrideStats) {
          updatePayload.overrideStats = {
            ...targetUnit.overrideStats,
            stopCount: nextStopCount
          };
        }
        await updateDoc(doc(db, 'units', id), updatePayload);
      } catch (error) {
        console.error('Error toggling stop unit in Firestore:', error);
      }
    }
  };

  const updateUnit = async (id, updatedFields) => {
    const nextDbFields = { ...updatedFields };

    // 若有修改單位名稱，執行嚴格正規化防呆（含雲端即時比對）
    if (typeof updatedFields.name === 'string') {
      const cleaned = cleanUnitDisplayName(updatedFields.name);
      const norm = normalizeUnitName(cleaned);
      if (!norm) {
        return { success: false, error: '單位名稱不可為空' };
      }

      const localDup = units.find((u) => u.id !== id && normalizeUnitName(u.name) === norm);
      if (localDup) {
        return { success: false, error: `系統中已存在相同名稱的單位「${localDup.name}」（ID: ${localDup.id}）` };
      }

      if (isFirebaseConfigured()) {
        try {
          const snap = await getDocs(collection(db, 'units'));
          const latest = snap.docs.map((d) => d.data());
          const cloudDup = latest.find((u) => u.id !== id && normalizeUnitName(u.name) === norm);
          if (cloudDup) {
            latest.sort((a, b) => (a.id || '').localeCompare(b.id || ''));
            setUnits(latest);
            localStorage.setItem('local_units', JSON.stringify(latest));
            return { success: false, error: `雲端已存在相同名稱的單位「${cloudDup.name}」（ID: ${cloudDup.id}）` };
          }
        } catch (error) {
          console.error('Error verifying unit name in Firestore:', error);
          return { success: false, error: `連線資料庫檢查失敗：${error.message}` };
        }
      }
      nextDbFields.name = cleaned;
    }

    const targetUnit = units.find((u) => u.id === id);
    if (targetUnit && targetUnit.overrideStats && typeof nextDbFields.stopCount === 'number') {
      nextDbFields.overrideStats = {
        ...targetUnit.overrideStats,
        stopCount: nextDbFields.stopCount,
      };
    }

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'units', id), nextDbFields);
      } catch (error) {
        console.error('Error updating unit in Firestore:', error);
        return { success: false, error: `更新雲端資料庫失敗：${error.message}` };
      }
    }

    setUnits((prev) => {
      const updated = prev.map((u) => (u.id === id ? { ...u, ...nextDbFields } : u));
      localStorage.setItem('local_units', JSON.stringify(updated));
      return updated;
    });

    return { success: true };
  };

  const addUnit = async (newUnit) => {
    const trimmedName = cleanUnitDisplayName(newUnit.name);
    const normTarget = normalizeUnitName(trimmedName);
    if (!normTarget) {
      return { success: false, error: '請輸入有效的單位名稱' };
    }

    const localDup = units.find((u) => normalizeUnitName(u.name) === normTarget);
    if (localDup) {
      return {
        success: false,
        error: `系統中已存在相同名稱的單位「${localDup.name}」（ID: ${localDup.id}）`,
      };
    }

    let sourceUnits = units;

    // 寫入前拉取雲端最新清單：同時杜絕「多人同時輸入同名單位」與「ID 碰撞互相覆蓋」
    if (isFirebaseConfigured()) {
      try {
        const snap = await getDocs(collection(db, 'units'));
        const cloudUnits = snap.docs.map((d) => d.data());
        const cloudDup = cloudUnits.find((u) => normalizeUnitName(u.name) === normTarget);
        if (cloudDup) {
          cloudUnits.sort((a, b) => (a.id || '').localeCompare(b.id || ''));
          setUnits(cloudUnits);
          localStorage.setItem('local_units', JSON.stringify(cloudUnits));
          return {
            success: false,
            error: `雲端已存在相同名稱的單位「${cloudDup.name}」（ID: ${cloudDup.id}），已為您同步最新清單！`,
          };
        }
        sourceUnits = cloudUnits.length > 0 ? cloudUnits : units;
      } catch (error) {
        console.error('Error checking units in Firestore:', error);
        return { success: false, error: `連線資料庫檢查失敗：${error.message}` };
      }
    }

    const ids = sourceUnits.map((u) => {
      const match = String(u.id || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const nextNum = (ids.length > 0 ? Math.max(...ids) : 0) + 1;
    const newId = `U${String(nextNum).padStart(3, '0')}`;

    const formattedUnit = {
      ...newUnit,
      name: trimmedName,
      id: newId,
      services: newUnit.services || [],
      serviceAreas: newUnit.serviceAreas || ['新莊區', '三重區', '永和區'],
      isStopped: Boolean(newUnit.isStopped),
      hasLetterOfIntent: Boolean(newUnit.hasLetterOfIntent),
      comments: newUnit.comments || [],
      rating: newUnit.rating || 0,
    };

    if (isFirebaseConfigured()) {
      try {
        await setDoc(doc(db, 'units', newId), formattedUnit);
      } catch (error) {
        console.error('Error adding unit to Firestore:', error);
        return { success: false, error: `寫入雲端資料庫失敗：${error.message}` };
      }
    }

    setUnits((prev) => {
      const base = isFirebaseConfigured() ? sourceUnits : prev;
      const updated = [...base.filter((u) => u.id !== newId), formattedUnit].sort((a, b) =>
        (a.id || '').localeCompare(b.id || '')
      );
      localStorage.setItem('local_units', JSON.stringify(updated));
      return updated;
    });

    return { success: true, unit: formattedUnit };
  };

  const addComment = async (unitId, comment) => {
    let updatedComments = [];
    const updated = units.map((u) => {
      if (u.id === unitId) {
        updatedComments = [...(u.comments || []), comment];
        return { ...u, comments: updatedComments };
      }
      return u;
    });

    setUnits(updated);
    localStorage.setItem('local_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'units', unitId), { comments: updatedComments });
      } catch (error) {
        console.error('Error adding comment to Firestore:', error);
      }
    }
  };

  const updateComment = async (unitId, commentIndex, updatedFields) => {
    let updatedComments = [];
    const updated = units.map((u) => {
      if (u.id !== unitId) return u;
      updatedComments = (u.comments || []).map((c, i) =>
        i === commentIndex ? { ...c, ...updatedFields } : c
      );
      return { ...u, comments: updatedComments };
    });

    setUnits(updated);
    localStorage.setItem('local_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'units', unitId), { comments: updatedComments });
      } catch (error) {
        console.error('Error updating comment in Firestore:', error);
      }
    }
  };

  const deleteUnit = async (id) => {
    const updated = units.filter((u) => u.id !== id);
    setUnits(updated);
    localStorage.setItem('local_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await deleteDoc(doc(db, 'units', id));
      } catch (error) {
        console.error('Error deleting unit in Firestore:', error);
      }
    }
  };

  // 轉介合作單位 (Referral Units) 增刪查改
  const addReferralUnit = async (newUnit) => {
    const trimmedName = cleanUnitDisplayName(newUnit.name);
    const normTarget = normalizeUnitName(trimmedName);
    if (!normTarget) {
      return { success: false, error: '請輸入有效的轉介單位名稱' };
    }

    const localDup = referralUnits.find((u) => normalizeUnitName(u.name) === normTarget);
    if (localDup) {
      return {
        success: false,
        error: `系統中已存在相同名稱的轉介單位「${localDup.name}」（ID: ${localDup.id}）`,
      };
    }

    let sourceList = referralUnits;
    if (isFirebaseConfigured()) {
      try {
        const snap = await getDocs(collection(db, 'referralUnits'));
        const cloudList = snap.docs.map((d) => d.data());
        const cloudDup = cloudList.find((u) => normalizeUnitName(u.name) === normTarget);
        if (cloudDup) {
          cloudList.sort((a, b) => (a.id || '').localeCompare(b.id || ''));
          setReferralUnits(cloudList);
          localStorage.setItem('local_referral_units', JSON.stringify(cloudList));
          return {
            success: false,
            error: `雲端已存在相同名稱的轉介單位「${cloudDup.name}」（ID: ${cloudDup.id}），已為您同步最新清單！`,
          };
        }
        sourceList = cloudList.length > 0 ? cloudList : referralUnits;
      } catch (error) {
        console.error('Error checking referralUnits in Firestore:', error);
        return { success: false, error: `連線資料庫檢查失敗：${error.message}` };
      }
    }

    const ids = sourceList.map((u) => {
      const match = String(u.id || '').match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const nextNum = (ids.length > 0 ? Math.max(...ids) : 0) + 1;
    const newId = `RU${String(nextNum).padStart(3, '0')}`;

    const formattedUnit = {
      ...newUnit,
      name: trimmedName,
      id: newId,
      services: newUnit.services || [],
      serviceAreas: newUnit.serviceAreas || ['新莊區', '三重區', '永和區'],
      isStopped: Boolean(newUnit.isStopped),
      hasLetterOfIntent: Boolean(newUnit.hasLetterOfIntent),
      comments: newUnit.comments || [],
      rating: newUnit.rating || 0,
    };

    if (isFirebaseConfigured()) {
      try {
        await setDoc(doc(db, 'referralUnits', newId), formattedUnit);
      } catch (error) {
        console.error('Error adding referral unit to Firestore:', error);
        return { success: false, error: `寫入雲端資料庫失敗：${error.message}` };
      }
    }

    setReferralUnits((prev) => {
      const base = isFirebaseConfigured() ? sourceList : prev;
      const updated = [...base.filter((u) => u.id !== newId), formattedUnit].sort((a, b) =>
        (a.id || '').localeCompare(b.id || '')
      );
      localStorage.setItem('local_referral_units', JSON.stringify(updated));
      return updated;
    });

    return { success: true, unit: formattedUnit };
  };

  const updateReferralUnit = async (id, updatedFields) => {
    const nextFields = { ...updatedFields };
    if (typeof updatedFields.name === 'string') {
      const cleaned = cleanUnitDisplayName(updatedFields.name);
      const norm = normalizeUnitName(cleaned);
      if (!norm) return { success: false, error: '單位名稱不可為空' };

      const localDup = referralUnits.find((u) => u.id !== id && normalizeUnitName(u.name) === norm);
      if (localDup) {
        return { success: false, error: `系統中已存在相同名稱的轉介單位「${localDup.name}」（ID: ${localDup.id}）` };
      }
      nextFields.name = cleaned;
    }

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'referralUnits', id), nextFields);
      } catch (error) {
        console.error('Error updating referral unit in Firestore:', error);
        return { success: false, error: `更新雲端資料庫失敗：${error.message}` };
      }
    }

    setReferralUnits((prev) => {
      const updated = prev.map((u) => (u.id === id ? { ...u, ...nextFields } : u));
      localStorage.setItem('local_referral_units', JSON.stringify(updated));
      return updated;
    });

    return { success: true };
  };

  const toggleStopReferralUnit = async (id, currentStopCount = 0) => {
    let currentIsStopped = false;
    let nextStopCount = currentStopCount;
    const updated = referralUnits.map((u) => {
      if (u.id === id) {
        currentIsStopped = u.isStopped;
        nextStopCount = !currentIsStopped ? currentStopCount + 1 : currentStopCount;
        return {
          ...u,
          isStopped: !u.isStopped,
          stopCount: nextStopCount,
        };
      }
      return u;
    });

    setReferralUnits(updated);
    localStorage.setItem('local_referral_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'referralUnits', id), {
          isStopped: !currentIsStopped,
          stopCount: nextStopCount,
        });
      } catch (error) {
        console.error('Error toggling stop referral unit in Firestore:', error);
      }
    }
  };

  const deleteReferralUnit = async (id) => {
    const updated = referralUnits.filter((u) => u.id !== id);
    setReferralUnits(updated);
    localStorage.setItem('local_referral_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await deleteDoc(doc(db, 'referralUnits', id));
      } catch (error) {
        console.error('Error deleting referral unit in Firestore:', error);
      }
    }
  };

  const addReferralUnitComment = async (unitId, comment) => {
    let updatedComments = [];
    const updated = referralUnits.map((u) => {
      if (u.id === unitId) {
        updatedComments = [...(u.comments || []), comment];
        return { ...u, comments: updatedComments };
      }
      return u;
    });

    setReferralUnits(updated);
    localStorage.setItem('local_referral_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'referralUnits', unitId), { comments: updatedComments });
      } catch (error) {
        console.error('Error adding referral unit comment in Firestore:', error);
      }
    }
  };

  const updateReferralUnitComment = async (unitId, commentIndex, updatedFields) => {
    let updatedComments = [];
    const updated = referralUnits.map((u) => {
      if (u.id !== unitId) return u;
      updatedComments = (u.comments || []).map((c, i) =>
        i === commentIndex ? { ...c, ...updatedFields } : c
      );
      return { ...u, comments: updatedComments };
    });

    setReferralUnits(updated);
    localStorage.setItem('local_referral_units', JSON.stringify(updated));

    if (isFirebaseConfigured()) {
      try {
        await updateDoc(doc(db, 'referralUnits', unitId), { comments: updatedComments });
      } catch (error) {
        console.error('Error updating referral unit comment in Firestore:', error);
      }
    }
  };

  return (
    <UnitContext.Provider
      value={{
        units,
        setUnits,
        toggleStopUnit,
        updateUnit,
        addUnit,
        deleteUnit,
        addComment,
        updateComment,

        // 轉介單位
        referralUnits,
        setReferralUnits,
        addReferralUnit,
        updateReferralUnit,
        toggleStopReferralUnit,
        deleteReferralUnit,
        addReferralUnitComment,
        updateReferralUnitComment,
      }}
    >
      {children}
    </UnitContext.Provider>
  );
}

export function useUnits() {
  return useContext(UnitContext);
}
