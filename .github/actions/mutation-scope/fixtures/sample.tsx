export interface Props {
    readonly items: readonly string[];
    readonly active?: string;
}

export function List({ items, active }: Props) {
    const visible = items.filter(item =>
        item.length > 0 && item !== 'hidden',
    );

    return (
        <ul className={active ? 'list active' : 'list'}>
            {visible.map(item => (
                <li key={item} aria-current={item === active ? 'true' : undefined}>
                    {item.toUpperCase()}
                </li>
            ))}
        </ul>
    );
}
