'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRightLeft, ChevronDown, ClipboardCheck, Landmark, Pencil, Scale, UserPlus, Wallet } from 'lucide-react';
import { addCashAdjustment, addCashHolder, addCashSettlement, addCashTransfer, updateCashHolderOpening } from '@/app/actions/cash';
import { CashHistory } from '@/components/admin/CashHistory';
import { money } from '@/components/admin/ChandaHoldersCard';
import { Field, Modal, Notice, Panel, SubmitButton, inputCls, selectCls } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CashPosition, HolderBalance } from '@/lib/cash';
import { BANK_CHANDA_LABEL, BANK_HOLDER, cashHolderLabel } from '@/lib/cash-holder';
import { formatDMY, formatDMYTime, istToday } from '@/lib/dates';
import { cn } from '@/lib/utils';

const summaryClass = 'flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden';
const cashSelectClass = cn(selectCls, 'w-full border px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50');

const actions = {
    transfer: { title: 'Chanda transfer karein', description: 'Pehle se darj Chanda ek naam se doosre naam ya bank mein bhejein.' },
    settlement: { title: 'Hisaab milayein', description: 'Cash gin kar ya bank ka Chanda hissa check karke rakam darj karein.' },
    adjustment: { title: 'Balance sudhaarein', description: 'Kisi ek naam ke balance mein rakam jodein ya ghataayein.' },
    holder: { title: 'Naya naam jodein', description: 'Naye naam ka balance ₹0 se shuru hoga.' },
    opening: { title: 'Shuru ki rakam badlein', description: 'Jab cash ka hisaab rakhna shuru kiya tha, us waqt ki rakam sudhaarein.' },
};

type CashAction = { kind: Exclude<keyof typeof actions, 'opening'> } | { kind: 'opening'; name: string; opening: number };

function AmountLine({ label, amount, className }: { label: ReactNode; amount: string; className?: string }) {
    return (
        <div className={cn('flex justify-between gap-3', className)}>
            <dt className="min-w-0">{label}</dt>
            <dd className="shrink-0 font-semibold tabular-nums">{amount}</dd>
        </div>
    );
}

export function CashClient({ position, saqlainiAvailable }: {
    position: CashPosition;
    saqlainiAvailable: number | null;
}) {
    const [activeAction, setActiveAction] = useState<CashAction | null>(null);
    const [message, setMessage] = useState('');
    const bank = position.holders.find((holder) => holder.name === BANK_HOLDER);
    const people = position.holders.filter((holder) => holder.name !== BANK_HOLDER);
    const cashAvailable = people.reduce((sum, holder) => sum + holder.balance, 0);
    const bankTotal = bank && saqlainiAvailable !== null ? bank.balance + saqlainiAvailable : null;
    const hasAdjustments = Math.round(position.adjustmentsNet * 100) !== 0;
    const gap = Math.round(position.unaccounted * 100) / 100;
    const missingHolders = position.unassignedEntries.length;

    function openAction(action: CashAction) {
        setMessage('');
        setActiveAction(action);
    }

    function editOpening(holder: HolderBalance) {
        openAction({ kind: 'opening', name: holder.name, opening: holder.opening });
    }

    return (
        <div className="space-y-4 [font-family:system-ui,sans-serif]">
            <div className="grid items-start gap-3 md:grid-cols-2">
                <section aria-labelledby="chanda-balance" className="rounded-2xl bg-primary px-4 py-4 text-primary-foreground sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h2 id="chanda-balance" className="text-sm font-medium">Chanda ka balance</h2>
                            <p className="mt-0.5 break-words text-3xl font-bold tabular-nums sm:text-4xl">{money(position.chandaAvailable)}</p>
                        </div>
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                            <Wallet className="size-5" aria-hidden="true" />
                        </span>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-primary-foreground/90">
                        <span>Kul jama <strong className="tabular-nums">{money(position.chandaCollected)}</strong></span>
                        <span>Kharch <strong className="tabular-nums">{money(position.chandaSpent)}</strong></span>
                    </p>
                    <dl className="mt-3 space-y-2 border-t border-white/25 pt-3 text-sm">
                        <AmountLine label="Logon ke paas cash" amount={money(cashAvailable)} />
                        <AmountLine label={BANK_CHANDA_LABEL} amount={bank ? money(bank.balance) : '—'} />
                        {hasAdjustments && (
                            <AmountLine label="Cash aur bank mein shamil sudhaar" amount={`${position.adjustmentsNet > 0 ? '+' : ''}${money(position.adjustmentsNet)}`} className="border-t border-white/25 pt-2 text-xs text-primary-foreground/90" />
                        )}
                    </dl>
                </section>

                <section aria-labelledby="bank-balance" className="rounded-2xl border border-border/70 bg-card shadow-sm">
                    <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-5">
                        <div className="min-w-0">
                            <h2 id="bank-balance" className="text-sm font-medium">Bank mein kul</h2>
                            <p className="mt-0.5 break-words text-3xl font-bold tabular-nums text-primary sm:text-4xl">{bankTotal === null ? '—' : money(bankTotal)}</p>
                            <p className="mt-1 text-xs text-muted-foreground">App ke hisaab se</p>
                        </div>
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Landmark className="size-5" aria-hidden="true" />
                        </span>
                    </div>
                    <dl className="border-t border-border/60 px-4 py-3 text-sm sm:px-5">
                        <AmountLine label="SaqlainiApp ka paisa" amount={saqlainiAvailable === null ? '—' : money(saqlainiAvailable)} className={bank ? 'pr-7' : undefined} />
                        {!bank && <AmountLine label="Chanda ka hissa" amount="—" className="mt-2" />}
                    </dl>
                    {bank && (
                        <div className="border-t border-border/60">
                            <HolderDetails holder={bank} label="Chanda ka hissa" openingAsOf={position.openingAsOf} onEditOpening={() => editOpening(bank)} />
                        </div>
                    )}
                    {bankTotal === null && (
                        <p className="border-t border-border/60 px-4 py-2 text-xs text-muted-foreground sm:px-5">
                            {bank ? 'SaqlainiApp ka balance abhi load nahi hua.' : 'Bank mein Chanda ka balance abhi darj nahi hai.'}
                        </p>
                    )}
                </section>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <Button type="button" className="h-auto min-h-11 gap-1.5 whitespace-normal rounded-xl px-2 py-2 text-[13px] leading-tight has-[>svg]:px-2 sm:text-sm" onClick={() => openAction({ kind: 'transfer' })}>
                    <ArrowRightLeft aria-hidden="true" /> Chanda transfer
                </Button>
                <Button type="button" variant="outline" className="h-auto min-h-11 gap-1.5 whitespace-normal rounded-xl px-2 py-2 text-[13px] leading-tight has-[>svg]:px-2 sm:text-sm" onClick={() => openAction({ kind: 'settlement' })}>
                    <ClipboardCheck aria-hidden="true" /> Hisaab milayein
                </Button>
            </div>

            {message && <Notice tone="success" onClose={() => setMessage('')}>{message}</Notice>}

            <Panel title="Cash kiske paas hai?" flush>
                {people.length === 0 ? (
                    <div className="p-4 text-sm text-muted-foreground sm:px-5">
                        <p>Abhi koi naam darj nahi hai.</p>
                        <Button type="button" variant="link" className="mt-1 h-11 p-0" onClick={() => openAction({ kind: 'holder' })}>
                            <UserPlus aria-hidden="true" /> Naya naam jodein
                        </Button>
                    </div>
                ) : (
                    <ul className="divide-y divide-border/60">
                        {people.map((holder) => (
                            <li key={holder.name}>
                                <HolderDetails holder={holder} label={holder.name} openingAsOf={position.openingAsOf} onEditOpening={() => editOpening(holder)} />
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            {(gap !== 0 || missingHolders > 0) && (
                <Notice tone="warning">
                    {gap !== 0 && (
                        <p>
                            {hasAdjustments ? 'Sudhaar lagane ke baad bhi' : 'Chanda ke balance ke muqable'} cash aur bank mein <strong>{money(Math.abs(gap))} {gap > 0 ? 'kam' : 'zyada'}</strong> darj hai.
                        </p>
                    )}
                    {missingHolders > 0 && (
                        <details className="group">
                            <summary className={cn(summaryClass, 'justify-start gap-1.5 py-1 font-semibold')}>
                                {missingHolders === 1 ? '1 entry mein naam chhoot gaya' : `${missingHolders} entries mein naam chhoot gaya`}
                                <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
                            </summary>
                            <ul className="space-y-1 pt-1 text-xs">
                                {position.unassignedEntries.map((entry, index) => (
                                    <li key={`${entry.kind}-${entry.timestamp}-${index}`}>
                                        <Link href={entry.kind === 'chanda' ? '/admin/form-chanda' : '/admin/form-expenses'} className="font-medium underline underline-offset-2">
                                            {entry.kind === 'chanda' ? 'Chanda' : 'Kharch'}
                                        </Link>
                                        {' · '}{formatDMY(entry.date)}{' · '}{entry.name}{' · '}{money(entry.amount)}
                                    </li>
                                ))}
                            </ul>
                            <p className="mt-2 text-xs">Entry edit karke cash rakhne wale ka naam ya “{BANK_CHANDA_LABEL}” chunein.</p>
                        </details>
                    )}
                </Notice>
            )}

            <CashHistory position={position} />

            <details className="group rounded-xl border border-border/70 bg-card">
                <summary className={cn(summaryClass, 'px-4 py-3 text-sm font-semibold sm:px-5')}>
                    Aur kaam <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="flex flex-wrap gap-2 border-t border-border/60 px-4 py-3 sm:px-5">
                    <Button type="button" variant="outline" className="min-h-10" onClick={() => openAction({ kind: 'adjustment' })}>
                        <Scale aria-hidden="true" /> Balance sudhaarein
                    </Button>
                    <Button type="button" variant="outline" className="min-h-10" onClick={() => openAction({ kind: 'holder' })}>
                        <UserPlus aria-hidden="true" /> Naya naam jodein
                    </Button>
                </div>
            </details>

            {activeAction && (
                <CashActionForm
                    key={activeAction.kind}
                    action={activeAction}
                    position={position}
                    saqlainiAvailable={saqlainiAvailable}
                    onClose={() => setActiveAction(null)}
                    onSave={(text) => { setActiveAction(null); setMessage(text); }}
                    onAddName={() => openAction({ kind: 'holder' })}
                />
            )}
        </div>
    );
}

function HolderDetails({ holder, label, openingAsOf, onEditOpening }: {
    holder: HolderBalance;
    label: string;
    openingAsOf: string | null;
    onEditOpening: () => void;
}) {
    return (
        <details className="group">
            <summary className={cn(summaryClass, 'min-h-12 rounded-none px-4 py-3 hover:bg-muted/30 sm:px-5')}>
                <span className="min-w-0 flex-1 break-words">
                    <span className="block text-sm font-semibold">{label}</span>
                    {!holder.listed && <span className="block text-xs text-amber-800">Naam list se bahar hai</span>}
                    {Math.round(holder.adjusted * 100) !== 0 && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                            Sudhaar shamil <strong className="tabular-nums">{holder.adjusted > 0 ? '+' : ''}{money(holder.adjusted)}</strong>
                        </span>
                    )}
                    {holder.lastSettlement && (
                        <span className="mt-0.5 block text-xs text-muted-foreground">Aakhri milaan {formatDMY(holder.lastSettlement.date)} · {money(holder.lastSettlement.amount)}</span>
                    )}
                </span>
                <span className={cn('max-w-[40%] break-words text-right text-base font-bold tabular-nums', holder.balance < 0 ? 'text-destructive' : 'text-primary')}>
                    {money(holder.balance)}
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-3 bg-muted/30 px-4 py-3 text-sm sm:px-5">
                <dl className="space-y-1.5 text-muted-foreground [&_dd]:text-foreground">
                    <AmountLine label="Shuru ki rakam" amount={money(holder.opening)} />
                    <AmountLine label="Chanda mila" amount={money(holder.received)} />
                    <AmountLine label="Kharch hua" amount={money(holder.spent)} />
                    <AmountLine label="Transfer se mila" amount={money(holder.transferredIn)} />
                    <AmountLine label="Transfer mein diya" amount={money(holder.transferredOut)} />
                    <AmountLine label="Balance mein sudhaar" amount={`${holder.adjusted > 0 ? '+' : ''}${money(holder.adjusted)}`} />
                </dl>
                {openingAsOf && (
                    <p className="text-xs text-muted-foreground">Shuru ki rakam mein {formatDMYTime(openingAsOf)} tak ki entries shamil hain.</p>
                )}
                {holder.listed && (
                    <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={onEditOpening}>
                        <Pencil aria-hidden="true" /> Shuru ki rakam badlein
                    </Button>
                )}
            </div>
        </details>
    );
}

function CashActionForm({ action, position, saqlainiAvailable, onClose, onSave, onAddName }: {
    action: CashAction;
    position: CashPosition;
    saqlainiAvailable: number | null;
    onClose: () => void;
    onSave: (message: string) => void;
    onAddName: () => void;
}) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [holderName, setHolderName] = useState('');
    const [counted, setCounted] = useState('');
    const holders = position.holders.filter((holder) => holder.listed);
    const selectedHolder = holders.find((holder) => holder.name === holderName);
    const difference = selectedHolder && counted !== '' ? Number(counted) - selectedHolder.balance : null;
    const { kind } = action;
    const { title, description } = actions[kind];
    const bankSettlement = kind === 'settlement' && selectedHolder?.name === BANK_HOLDER;
    const amountLabel = bankSettlement ? 'Bank mein Chanda ki rakam (₹)' : kind === 'settlement' ? 'Gini hui rakam (₹)' : 'Rakam (₹)';
    const requiredNames = kind === 'transfer' ? 2 : kind === 'settlement' || kind === 'adjustment' ? 1 : 0;
    const needsNames = holders.length < requiredNames;

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || needsNames) return;

        const form = new FormData(event.currentTarget);
        const read = (name: string) => String(form.get(name) ?? '');
        const date = read('date');
        const amount = read('amount');
        const holder = read('holder');
        const from = read('from');
        const to = read('to');
        setError('');

        if (kind === 'transfer' && from === to) {
            setError('Paisa jahan se aaya aur jahan gaya, dono alag chunein.');
            return;
        }

        setBusy(true);
        try {
            let result;
            let message;
            switch (action.kind) {
                case 'transfer':
                    result = await addCashTransfer({ date, from, to, amount, remarks: read('note') });
                    message = 'Transfer darj ho gaya.';
                    break;
                case 'settlement':
                    result = await addCashSettlement({ date, holder, amount, note: read('note') });
                    message = 'Hisaab darj ho gaya.';
                    break;
                case 'adjustment':
                    result = await addCashAdjustment({ date, holder, amount, direction: read('direction') === 'out' ? 'out' : 'in', reason: read('reason') });
                    message = 'Balance ka sudhaar darj ho gaya.';
                    break;
                case 'holder':
                    result = await addCashHolder(read('name'));
                    message = 'Naam jud gaya.';
                    break;
                case 'opening':
                    result = await updateCashHolderOpening(action.name, Number(amount));
                    message = 'Shuru ki rakam badal gayi.';
                    break;
            }
            if (!result.success) {
                setError(result.error || 'Entry save nahi ho paayi.');
                return;
            }
            onSave(result.warning ? `${message} ${result.warning}` : message);
            router.refresh();
        } catch {
            setError('Entry save nahi ho paayi. Page refresh karke dobara check karein.');
        } finally {
            setBusy(false);
        }
    }

    function personField(name: string, label: string, onChange?: (value: string) => void) {
        return (
            <Field label={label} htmlFor={`cash-${name}`} required>
                <select id={`cash-${name}`} name={name} required defaultValue="" className={cashSelectClass} onChange={onChange && ((event) => onChange(event.target.value))}>
                    <option value="" disabled>Naam ya bank chunein</option>
                    {holders.map((holder) => <option key={holder.name} value={holder.name}>{cashHolderLabel(holder.name)}</option>)}
                </select>
            </Field>
        );
    }

    return (
        <Modal
            open
            onClose={onClose}
            busy={busy}
            title={action.kind === 'opening' ? `${title} · ${cashHolderLabel(action.name)}` : title}
            description={needsNames ? undefined : description}
            footer={
                <>
                    <Button type="button" variant="outline" size="lg" onClick={onClose} disabled={busy}>Band karein</Button>
                    {needsNames ? (
                        <Button type="button" size="lg" onClick={onAddName}>Naya naam jodein</Button>
                    ) : (
                        <SubmitButton form="cash-action-form" loading={busy} loadingText="Save ho raha hai…" className="w-auto">Darj karein</SubmitButton>
                    )}
                </>
            }
        >
            {needsNames ? (
                <p className="text-sm text-muted-foreground">
                    {kind === 'transfer' ? 'Transfer ke liye shuru aur manzil, dono list mein darj hone chahiye.' : 'Pehle paisa rakhne wale ka naam jodein.'}
                </p>
            ) : (
                <form id="cash-action-form" onSubmit={submit} className="[font-family:system-ui,sans-serif]">
                    <fieldset disabled={busy} className="min-w-0 space-y-4">
                        {kind === 'transfer' && (
                            <>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {personField('from', 'Paisa kahan se aaya?')}
                                    {personField('to', 'Paisa kahan gaya?')}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Naya Chanda seedha bank mein mila ho to <Link href="/admin/form-chanda" className="font-medium text-primary underline underline-offset-2">Chanda form</Link> mein “{BANK_CHANDA_LABEL}” chunein.
                                </p>
                            </>
                        )}
                        {(kind === 'settlement' || kind === 'adjustment') && personField('holder', 'Kiska hisaab?', kind === 'settlement' ? setHolderName : undefined)}
                        {kind === 'adjustment' && (
                            <Field label="Kya karna hai?" htmlFor="cash-direction" required>
                                <select id="cash-direction" name="direction" className={cashSelectClass}>
                                    <option value="in">Rakam jodein (+)</option>
                                    <option value="out">Rakam ghataayein (−)</option>
                                </select>
                            </Field>
                        )}
                        {kind === 'holder' ? (
                            <Field label="Naam" htmlFor="cash-new-name" required>
                                <Input id="cash-new-name" name="name" maxLength={60} required className={inputCls} />
                            </Field>
                        ) : (
                            <div className={cn('grid gap-4', kind !== 'opening' && 'sm:grid-cols-2')}>
                                <Field label={amountLabel} htmlFor="cash-amount" required>
                                    <Input
                                        id="cash-amount"
                                        name="amount"
                                        type="number"
                                        inputMode={kind === 'opening' ? 'decimal' : 'numeric'}
                                        min={kind === 'opening' ? undefined : kind === 'settlement' ? 0 : 1}
                                        step={kind === 'opening' ? 'any' : 1}
                                        defaultValue={action.kind === 'opening' ? action.opening : undefined}
                                        onChange={kind === 'settlement' ? (event) => setCounted(event.target.value) : undefined}
                                        aria-describedby={bankSettlement ? 'cash-bank-settlement-hint' : undefined}
                                        required
                                        className={inputCls}
                                    />
                                </Field>
                                {kind !== 'opening' && (
                                    <Field label="Tareekh" htmlFor="cash-date" required>
                                        <Input id="cash-date" name="date" type="date" defaultValue={istToday()} required className={cn(inputCls, 'min-w-0')} />
                                    </Field>
                                )}
                            </div>
                        )}
                        {bankSettlement && (
                            <p id="cash-bank-settlement-hint" className="text-xs text-muted-foreground">
                                Bank ke kul balance mein se SaqlainiApp ka hissa{saqlainiAvailable !== null && <> <strong>{money(saqlainiAvailable)}</strong></>} ghata kar Chanda ki rakam likhein.
                            </p>
                        )}
                        {kind === 'settlement' && selectedHolder && (
                            <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-sm" aria-live="polite">
                                <p>App mein abhi <strong>{money(selectedHolder.balance)}</strong> darj hai.</p>
                                {difference !== null && (
                                    <p className="mt-1">
                                        {Math.round(difference) === 0
                                            ? 'Rakam mil rahi hai.'
                                            : `Darj karne par ${money(Math.abs(difference))} balance ${difference > 0 ? 'mein judega' : 'se ghatega'}.`}
                                    </p>
                                )}
                            </div>
                        )}
                        {(kind === 'transfer' || kind === 'settlement') && (
                            <Field label="Note (optional)" htmlFor="cash-note">
                                <Input id="cash-note" name="note" className={inputCls} />
                            </Field>
                        )}
                        {kind === 'adjustment' && (
                            <Field label="Sudhaar ka karan" htmlFor="cash-reason" required>
                                <Input id="cash-reason" name="reason" required className={inputCls} />
                            </Field>
                        )}
                    </fieldset>
                    {error && <Notice tone="error" className="mt-4">{error}</Notice>}
                </form>
            )}
        </Modal>
    );
}
