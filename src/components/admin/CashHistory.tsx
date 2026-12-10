'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ChevronDown, History, Trash2 } from 'lucide-react';
import { deleteCashAdjustment, deleteCashSettlement, deleteCashTransfer } from '@/app/actions/cash';
import { money } from '@/components/admin/ChandaHoldersCard';
import { IconButton, Notice, selectCls, useConfirm } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import type { CashAdjustment, CashPosition, CashSettlement, CashTransfer } from '@/lib/cash';
import { cashHolderLabel } from '@/lib/cash-holder';
import { formatDMY } from '@/lib/dates';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

type HistoryEntry =
    | { kind: 'transfer'; record: CashTransfer }
    | { kind: 'settlement'; record: CashSettlement }
    | { kind: 'adjustment'; record: CashAdjustment };

function historyDetails(entry: HistoryEntry) {
    switch (entry.kind) {
        case 'transfer': {
            const { record } = entry;
            return {
                label: 'Transfer',
                name: `${cashHolderLabel(record.from)} → ${cashHolderLabel(record.to)}`,
                note: record.remarks,
                remove: () => deleteCashTransfer(record.rowIndex, { timestamp: record.timestamp, from: record.from, to: record.to, amount: record.amount }),
            };
        }
        case 'settlement': {
            const { record } = entry;
            const difference = record.amount - record.appBalance;
            const comparison = Math.round(difference) === 0
                ? 'Rakam mil gayi'
                : `App mein ${money(record.appBalance)} tha, farq ${difference > 0 ? '+' : ''}${money(difference)}`;
            return {
                label: 'Hisaab milaan',
                name: cashHolderLabel(record.holder),
                note: [comparison, record.note].filter(Boolean).join(' · '),
                remove: () => deleteCashSettlement(record.rowIndex, { timestamp: record.timestamp, holder: record.holder, amount: record.amount }),
            };
        }
        case 'adjustment': {
            const { record } = entry;
            return {
                label: 'Balance sudhaar',
                name: cashHolderLabel(record.holder),
                note: record.reason,
                remove: () => deleteCashAdjustment(record.rowIndex, { timestamp: record.timestamp, holder: record.holder, amount: record.amount }),
            };
        }
    }
}

export function CashHistory({ position }: { position: CashPosition }) {
    const router = useRouter();
    const [limit, setLimit] = useState(PAGE_SIZE);
    const [filter, setFilter] = useState('all');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [confirm, confirmDialog] = useConfirm();
    const allEntries: HistoryEntry[] = [
        ...position.transfers.map((record): HistoryEntry => ({ kind: 'transfer', record })),
        ...position.settlements.map((record): HistoryEntry => ({ kind: 'settlement', record })),
        ...position.adjustments.map((record): HistoryEntry => ({ kind: 'adjustment', record })),
    ];
    const entries = filter === 'all' ? allEntries : allEntries.filter((entry) => entry.kind === filter);
    entries.sort(({ record: a }, { record: b }) => b.date.localeCompare(a.date) || b.timestamp.localeCompare(a.timestamp));

    async function deleteEntry(entry: HistoryEntry, details: ReturnType<typeof historyDetails>, amount: string) {
        const { record } = entry;
        let description: ReactNode = <>{details.name} · {formatDMY(record.date)} · {amount}</>;
        if (entry.kind === 'settlement' && Math.round(entry.record.amount - entry.record.appBalance) !== 0) {
            description = <>{description}<br />Is milaan se darj balance sudhaar ko alag se hata sakte hain.</>;
        }
        const confirmed = await confirm({
            title: `${details.label} hataayein?`,
            message: description,
            confirmLabel: 'Hataayein',
            danger: true,
        });
        if (!confirmed) return;

        setBusy(true);
        setMessage(null);
        try {
            const result = await details.remove();
            if (result.success) {
                setMessage({ ok: true, text: 'Record hata diya gaya.' });
                router.refresh();
            } else {
                setMessage({ ok: false, text: result.error || 'Record nahi hat paaya.' });
            }
        } catch {
            setMessage({ ok: false, text: 'Record nahi hat paaya. Page refresh karke dobara check karein.' });
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <details className="group rounded-xl border border-border/70 bg-card">
                <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                    <History className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="flex-1">Pichle records</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="border-t border-border/60">
                    {message && <Notice tone={message.ok ? 'success' : 'error'} className="mx-4 mt-3" onClose={() => setMessage(null)}>{message.text}</Notice>}
                    {allEntries.length > 0 && (
                        <div className="border-b border-border/60 px-4 py-2.5 sm:px-5">
                            <select aria-label="Record ka type" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(PAGE_SIZE); }} className={cn(selectCls, 'min-w-40 border px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50')}>
                                <option value="all">Sab records</option>
                                <option value="transfer">Transfer</option>
                                <option value="settlement">Hisaab milaan</option>
                                <option value="adjustment">Balance sudhaar</option>
                            </select>
                        </div>
                    )}
                    {entries.length === 0 ? (
                        <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">Abhi koi record darj nahi hai.</p>
                    ) : (
                        <ul className="divide-y divide-border/60">
                            {entries.slice(0, limit).map((entry) => {
                                const { record } = entry;
                                const details = historyDetails(entry);
                                const amount = `${entry.kind === 'adjustment' && record.amount > 0 ? '+' : ''}${money(record.amount)}`;
                                return (
                                    <li key={`${entry.kind}-${record.rowIndex}-${record.timestamp}`} className="flex items-center gap-2 px-4 py-3 sm:gap-3 sm:px-5">
                                        <div className="min-w-0 flex-1 break-words">
                                            <p className="text-xs text-muted-foreground">{details.label}{record.date && ` · ${formatDMY(record.date)}`}</p>
                                            <p className="text-sm font-semibold">{details.name}</p>
                                            {details.note && <p className="mt-0.5 text-xs text-muted-foreground">{details.note}</p>}
                                        </div>
                                        <span className={cn('max-w-[35%] break-words text-right text-sm font-semibold tabular-nums', record.amount < 0 ? 'text-destructive' : 'text-primary')}>
                                            {amount}
                                        </span>
                                        <IconButton label={`${details.label} hataayein · ${details.name}`} tone="danger" disabled={busy} onClick={() => deleteEntry(entry, details, amount)} className="-mr-2 shrink-0">
                                            <Trash2 className="size-4" aria-hidden="true" />
                                        </IconButton>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                    {entries.length > limit && (
                        <div className="border-t border-border/60 p-2 text-center">
                            <Button type="button" variant="ghost" onClick={() => setLimit((count) => count + PAGE_SIZE)}>Aur records dekhein</Button>
                        </div>
                    )}
                </div>
            </details>
            {confirmDialog}
        </>
    );
}
