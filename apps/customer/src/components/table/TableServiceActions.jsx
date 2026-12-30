import { useState } from 'react';
import { BellRing, FileText, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import useCartStore from '../../context/cartStore';

export default function TableServiceActions() {
  const diningSessionToken = useCartStore((state) => state.diningSessionToken);
  const [requesting, setRequesting] = useState('');

  const requestService = async (type) => {
    if (!diningSessionToken || requesting) return;
    setRequesting(type);
    try {
      const { data } = await api.post('/session/request', { diningSessionToken, type });
      toast.success(
        data.alreadyOpen
          ? type === 'waiter'
            ? 'A waiter is already on the way.'
            : 'Your bill has already been requested.'
          : type === 'waiter'
            ? 'A waiter has been notified.'
            : 'Your bill has been requested.'
      );
    } catch (error) {
      toast.error(error.message || 'Unable to send your request.');
    } finally {
      setRequesting('');
    }
  };

  if (!diningSessionToken) return null;

  return (
    <div className="flex w-full gap-2">
      <button
        type="button"
        onClick={() => requestService('waiter')}
        disabled={Boolean(requesting)}
        className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--surface-elevated)] active:scale-[0.98] disabled:opacity-50"
      >
        {requesting === 'waiter' ? (
          <Loader2 size={15} className="animate-spin text-[var(--text-secondary)]" />
        ) : (
          <BellRing size={15} strokeWidth={1.75} className="text-[var(--primary)]" />
        )}
        <span>Call waiter</span>
      </button>

      <button
        type="button"
        onClick={() => requestService('bill')}
        disabled={Boolean(requesting)}
        className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--primary)] bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)] active:scale-[0.98] disabled:opacity-50"
      >
        {requesting === 'bill' ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <FileText size={15} strokeWidth={1.75} />
        )}
        <span>Request bill</span>
      </button>
    </div>
  );
}
