const TEST_FILE = /^(.+)\.(?:test|spec)\.[cm]?[jt]sx?$/;

const TEST_DIRECTORIES: ReadonlySet<string> = new Set(['test', 'tests', '__tests__']);

/** Whether a path names a test: `<name>.test.<ext>` or `<name>.spec.<ext>` for a script extension. */
export const isTestFile = (file: string): boolean => TEST_FILE.test(file);

/** Files keyed by their path without its last extension; dotfiles and extensionless files are left out. */
export function indexByStem(files: Iterable<string>): Map<string, string[]> {
    const index = new Map<string, string[]>();

    for (const file of files) {
        const dot = file.lastIndexOf('.');

        if (dot > file.lastIndexOf('/') + 1) {
            const stem = file.slice(0, dot);
            index.set(stem, [...(index.get(stem) ?? []), file]);
        }
    }

    return index;
}

/**
 * The files a test is named for: `<name>.<ext>` beside it, or at the same path
 * with one `test`, `tests` or `__tests__` directory dropped.
 */
export function namedSources(test: string, index: ReadonlyMap<string, readonly string[]>): string[] {
    const stem = TEST_FILE.exec(test)?.[1];

    if (stem === undefined) {
        return [];
    }

    const parts = stem.split('/');
    const stems = new Set([stem]);

    parts.slice(0, -1).forEach((part, position) => {
        if (TEST_DIRECTORIES.has(part)) {
            stems.add(parts.filter((_, other) => other !== position).join('/'));
        }
    });

    return [...stems].flatMap(candidate => index.get(candidate) ?? []);
}
