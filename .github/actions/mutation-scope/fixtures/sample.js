export function total(items, tax = 0.2) {
    let sum = 0;

    for (const item of items) {
        sum += item.price *
            (item.quantity ?? 1);
    }

    return sum > 0
        ? Math.round(sum * (1 + tax))
        : 0;
}

export const Label = ({ text }) => <span>{text || 'none'}</span>;
