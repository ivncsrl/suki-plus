import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Trash2, Plus, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { peso } from '@/lib/format';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

type GcashType = 'cash_in' | 'cash_out' | 'mobile_load' | 'bills_payment';

const TYPE_LABEL: Record<GcashType, string> = {
  cash_in: 'Cash-In',
  cash_out: 'Cash-Out',
  mobile_load: 'Mobile Load',
  bills_payment: 'Bills Payment',
};

const TYPES: GcashType[] = ['cash_in', 'cash_out', 'mobile_load', 'bills_payment'];

const todayStr = () => new Date().toISOString().split('T')[0];

type Row = {
  id: string;
  type: GcashType;
  transaction_date: string;
  amount: number;
  fee: number;
  customer_name: string | null;
  reference_number: string | null;
  notes: string | null;
};

type Draft = {
  type: GcashType;
  transaction_date: string;
  amount: string;
  fee: string;
  customer_name: string;
  reference_number: string;
  notes: string;
};

const emptyDraft = (): Draft => ({
  type: 'cash_in',
  transaction_date: todayStr(),
  amount: '',
  fee: '',
  customer_name: '',
  reference_number: '',
  notes: '',
});

interface Props {
  rows: Row[];
  userId: string;
  onChanged: () => void;
}

const COLS: { key: keyof Draft; label: string; width: string; type: 'text' | 'number' | 'date' | 'select' }[] = [
  { key: 'transaction_date', label: 'Date', width: 'min-w-[140px]', type: 'date' },
  { key: 'type', label: 'Type', width: 'min-w-[140px]', type: 'select' },
  { key: 'amount', label: 'Amount', width: 'min-w-[120px]', type: 'number' },
  { key: 'fee', label: 'Fee', width: 'min-w-[100px]', type: 'number' },
  { key: 'customer_name', label: 'Customer', width: 'min-w-[180px]', type: 'text' },
  { key: 'reference_number', label: 'Reference', width: 'min-w-[180px]', type: 'text' },
  { key: 'notes', label: 'Notes', width: 'min-w-[240px]', type: 'text' },
];

const GCashTable = ({ rows, userId, onChanged }: Props) => {
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; key: keyof Draft } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const beginEdit = (row: Row, key: keyof Draft) => {
    const v = (row as any)[key];
    setEditing({ id: row.id, key });
    setEditValue(v == null ? '' : String(v));
  };

  const commitEdit = async () => {
    if (!editing) return;
    const row = rows.find(r => r.id === editing.id);
    if (!row) { setEditing(null); return; }
    const key = editing.key;
    let value: any = editValue;
    if (key === 'amount' || key === 'fee') {
      const n = parseFloat(editValue);
      if (isNaN(n) || n < 0) { toast.error('Invalid number'); setEditing(null); return; }
      value = n;
    } else if (key === 'type') {
      if (!TYPES.includes(editValue as GcashType)) { setEditing(null); return; }
    } else if (key === 'transaction_date') {
      if (!editValue) { setEditing(null); return; }
    } else {
      value = editValue.trim() || null;
    }
    if ((row as any)[key] === value) { setEditing(null); return; }
    const { error } = await supabase.from('gcash_transactions').update({ [key]: value } as any).eq('id', row.id);
    if (error) { toast.error(error.message); }
    else { toast.success('Updated'); onChanged(); }
    setEditing(null);
  };

  const cancelEdit = () => setEditing(null);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); commitEdit(); }
    else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
  };

  const addRow = async () => {
    const amount = parseFloat(draft.amount);
    if (!amount || amount <= 0) { toast.error('Enter a valid amount'); return; }
    const fee = parseFloat(draft.fee) || 0;
    setSaving(true);
    const { error } = await supabase.from('gcash_transactions').insert({
      user_id: userId,
      type: draft.type,
      transaction_date: draft.transaction_date,
      amount,
      fee,
      customer_name: draft.customer_name.trim() || null,
      reference_number: draft.reference_number.trim() || null,
      notes: draft.notes.trim() || null,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Transaction added');
    setDraft(emptyDraft());
    onChanged();
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    const { error } = await supabase.from('gcash_transactions').delete().eq('id', confirmDelete);
    if (error) { toast.error(error.message); return; }
    toast.success('Deleted');
    setConfirmDelete(null);
    onChanged();
  };

  const renderCell = (row: Row, col: typeof COLS[number]) => {
    const isEditing = editing?.id === row.id && editing?.key === col.key;
    const raw = (row as any)[col.key];
    if (isEditing) {
      if (col.type === 'select') {
        return (
          <select
            ref={inputRef as any}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={onKey}
            className="w-full px-1 py-0.5 border border-primary rounded bg-background text-sm"
          >
            {TYPES.map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        );
      }
      return (
        <input
          ref={inputRef as any}
          type={col.type === 'number' ? 'text' : col.type}
          inputMode={col.type === 'number' ? 'decimal' : undefined}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={onKey}
          className="w-full px-1 py-0.5 border border-primary rounded bg-background text-sm outline-none"
        />
      );
    }
    let display: any = raw;
    if (col.key === 'type') display = TYPE_LABEL[raw as GcashType];
    else if (col.key === 'amount' || col.key === 'fee') display = raw > 0 ? peso(raw) : <span className="text-muted-foreground">—</span>;
    else if (!raw) display = <span className="text-muted-foreground">—</span>;
    return (
      <div
        onClick={() => beginEdit(row, col.key)}
        className="px-2 py-1 rounded cursor-text hover:bg-primary/5 min-h-[28px] whitespace-normal break-words"
        title="Click to edit"
      >
        {display}
      </div>
    );
  };

  const setDraftField = (k: keyof Draft, v: string) => setDraft(d => ({ ...d, [k]: v }));

  return (
    <div className="bg-card rounded-lg shadow-mui-1 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-muted text-left">
              {COLS.map(c => (
                <th key={c.key} className={`px-2 py-2 font-semibold text-xs uppercase tracking-wide text-muted-foreground ${c.width}`}>
                  {c.label}
                </th>
              ))}
              <th className="px-2 py-2 w-14"></th>
            </tr>
          </thead>
          <tbody>
            {/* New row */}
            <tr className="bg-primary/5 border-b border-border">
              <td className="px-1 py-1">
                <input type="date" value={draft.transaction_date}
                  onChange={e => setDraftField('transaction_date', e.target.value)}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <select value={draft.type} onChange={e => setDraftField('type', e.target.value)}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm">
                  {TYPES.map(t => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                </select>
              </td>
              <td className="px-1 py-1">
                <input inputMode="decimal" placeholder="0.00" value={draft.amount}
                  onChange={e => setDraftField('amount', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRow()}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <input inputMode="decimal" placeholder="0.00" value={draft.fee}
                  onChange={e => setDraftField('fee', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRow()}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <input placeholder="Name" value={draft.customer_name}
                  onChange={e => setDraftField('customer_name', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRow()}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <input placeholder="Ref #" value={draft.reference_number}
                  onChange={e => setDraftField('reference_number', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRow()}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <input placeholder="Notes" value={draft.notes}
                  onChange={e => setDraftField('notes', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRow()}
                  className="w-full px-1 py-1 border border-border rounded bg-background text-sm" />
              </td>
              <td className="px-1 py-1">
                <button
                  onClick={addRow}
                  disabled={saving}
                  className="w-full grid place-items-center h-8 rounded bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  aria-label="Add transaction"
                >
                  {saving ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </td>
            </tr>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={COLS.length + 1} className="text-center py-8 text-muted-foreground">
                  No transactions yet. Add one using the row above.
                </td>
              </tr>
            ) : rows.map(row => (
              <tr key={row.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                {COLS.map(c => (
                  <td key={c.key} className="px-1 py-0.5 align-middle">
                    {renderCell(row, c)}
                  </td>
                ))}
                <td className="px-1 py-0.5 align-middle">
                  <button
                    onClick={() => setConfirmDelete(row.id)}
                    className="p-1.5 rounded hover:bg-destructive/10"
                    aria-label="Delete"
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-3 py-2 text-xs text-muted-foreground bg-muted/40 border-t border-border">
        Tip: Click any cell to edit. Press <kbd className="px-1 py-0.5 bg-background border border-border rounded">Enter</kbd> to save, <kbd className="px-1 py-0.5 bg-background border border-border rounded">Esc</kbd> to cancel.
      </div>

      <Dialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this transaction?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">The wallet balance will be adjusted automatically. This cannot be undone.</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="destructive" onClick={doDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GCashTable;
