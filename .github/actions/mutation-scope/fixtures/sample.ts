/** A sample the widening tests instrument. */
export interface Options {
    readonly limit: number;
}

const DEFAULTS: Options = {
    limit: 10,
};

export class Counter {
    private count = 0;

    constructor(private readonly options: Options = DEFAULTS) {}

    increment(by = 1): number {
        if (
            by > 0 &&
            this.count + by <= this.options.limit
        ) {
            this.count += by;
        }

        return this.count;
    }
}

export function classify(value: number, labels: readonly string[] = ['low', 'high']): string {
    switch (true) {
        case value < 0:
            return 'negative';
        case value === 0: {
            return 'zero';
        }
        default:
            return value > 100
                ? labels[1] ?? 'high'
                : labels[0] ?? 'low';
    }
}

export async function poll(read: () => Promise<string>, attempts: number): Promise<string | undefined> {
    for (let attempt = 0; attempt < attempts; attempt++) {
        try {
            const result = await read();

            if (result !== '') {
                return result.trim().toUpperCase();
            }
        } catch (error) {
            console.warn(`attempt ${attempt} failed`, error);
        }
    }

    for (;;) {
        const value = await read();

        if (value.startsWith('done')) {
            return value;
        }
    }
}

export const handlers = {
    // A comment inside an object literal.
    add: (a: number, b: number) => a + b,
    describe(name?: string) {
        return name?.length ? `named ${name}` : 'anonymous';
    },
    items: [1, 2, 3].filter(item => item % 2 === 1).map(item => {
        return item * 2;
    }),
};

/**
 * A multi-line doc comment.
 */
export enum Level {
    Low = 1,
    High = 2,
}
