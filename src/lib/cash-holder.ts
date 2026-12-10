/** Stored holder name used by existing Google Sheets records. */
export const BANK_HOLDER = 'SaqlainiApp (Bank)';

/** The bank holder tracks only the Chanda share of the account. */
export const BANK_CHANDA_LABEL = 'Bank mein Chanda';

export function cashHolderLabel(name: string): string {
    return name === BANK_HOLDER ? BANK_CHANDA_LABEL : name;
}
