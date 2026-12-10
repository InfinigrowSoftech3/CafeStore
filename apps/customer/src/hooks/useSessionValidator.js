import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import useCartStore from '../context/cartStore';

/**
 * Keeps the active DiningSession synchronized with the server so closed/released
 * tables don't retain stale dining session tokens on customer devices.
 */
export function useSessionValidator() {
  const tableToken = useCartStore((s) => s.tableToken);
  const diningSessionToken = useCartStore((s) => s.diningSessionToken);
  const tableNumber = useCartStore((s) => s.tableNumber);
  const setDiningSessionToken = useCartStore((s) => s.setDiningSessionToken);
  const checkedRef = useRef('');

  useEffect(() => {
    if (!diningSessionToken || !tableToken) return;
    const key = `${tableToken}:${diningSessionToken}`;
    if (checkedRef.current === key) return;
    checkedRef.current = key;

    api.post('/session', {
      tableToken,
      ...(tableNumber ? { tableNumber } : {}),
      diningSessionToken,
      preventConflict: true,
    })
      .then((res) => {
        if (res.data?.diningSessionToken && res.data.diningSessionToken !== diningSessionToken) {
          setDiningSessionToken(res.data.diningSessionToken);
        }
      })
      .catch((err) => {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        if (status === 409 && code === 'TABLE_OCCUPIED') {
          setDiningSessionToken(null);
          toast.error('This table session was closed or belongs to another party. Please rescan your table QR.');
        }
      });
  }, [tableToken, diningSessionToken, tableNumber, setDiningSessionToken]);
}
