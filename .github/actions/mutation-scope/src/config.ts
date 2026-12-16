import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Stryker's `path:line[:column]-line[:column]` suffix. */
export const MUTATION_RANGE = /(.*?):((\d+)(?::(\d+))?-(\d+)(?::(\d+))?)$/;

/** The config files Stryker looks for, in its order. */
export const CONFIG_FILE_NAMES: readonly string[] = ['', '.'].flatMap(prefix =>
    ['.conf', '.config'].flatMap(suffix =>
        ['json', 'js', 'mjs', 'cjs'].map(extension => `${prefix}stryker${suffix}.${extension}`),
    ),
);

/** The Stryker options that decide which files it mutates. */
export interface SelectionOptions {
    readonly file: string;
    readonly mutate: readonly string[];
    readonly ignorePatterns: readonly string[];
    readonly tempDirName: string;
    readonly incrementalFile: string;
    readonly htmlReportFile: string;
    readonly jsonReportFile: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isStrings = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every(item => typeof item === 'string');

async function load(file: string): Promise<unknown> {
    if (path.extname(file) === '.json') {
        try {
            return JSON.parse(fs.readFileSync(file, 'utf8'));
        } catch (error) {
            throw new Error(`${path.basename(file)} is not valid JSON: ${(error as Error).message}`);
        }
    }

    const module: { default?: unknown } = await import(pathToFileURL(file).href);

    // Stryker keeps a shallow copy of the default export's own properties.
    return typeof module.default === 'object' ? { ...module.default } : module.default;
}

// As Stryker looks: only a missing file moves on to the next name.
function exists(file: string): boolean {
    try {
        fs.accessSync(file);
        return true;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
            return false;
        }

        throw error;
    }
}

const option = (options: Record<string, unknown>, key: string, fallback: unknown): unknown =>
    options[key] === undefined ? fallback : options[key];

function text(value: unknown, file: string, key: string): string {
    if (typeof value !== 'string') {
        throw new Error(`${file} sets \`${key}\` to something other than a string.`);
    }

    return value;
}

function reporter(options: Record<string, unknown>, file: string, key: string): Record<string, unknown> {
    const value = option(options, key, {});

    if (!isObject(value)) {
        throw new Error(`${file} sets \`${key}\` to something other than an object.`);
    }

    return value;
}

/** Reads the selection options from the config file Stryker would find in `cwd`. */
export async function readSelectionOptions(cwd: string): Promise<SelectionOptions> {
    const file = CONFIG_FILE_NAMES.find(name => exists(path.join(cwd, name)));

    if (file === undefined) {
        throw new Error(`No Stryker config file found; looked for ${CONFIG_FILE_NAMES.join(', ')}.`);
    }

    const options = await load(path.join(cwd, file));

    if (!isObject(options)) {
        throw new Error(`${file} does not hold an options object.`);
    }

    const { mutate, ignorePatterns = [] } = options;

    if (!isStrings(mutate) || mutate.length === 0) {
        throw new Error(`${file} has no \`mutate\` list of globs.`);
    }

    const ranged = mutate.find(pattern => !pattern.startsWith('!') && MUTATION_RANGE.test(pattern));

    if (ranged !== undefined) {
        throw new Error(`${file} limits \`mutate\` entry '${ranged}' to a line range, which the scope cannot narrow.`);
    }

    // Stryker turns these into ignore patterns and a report file name; the scope reads only the current options.
    const html = options['htmlReporter'];

    for (const [key, set] of [
        ['files', options['files'] !== undefined],
        ['htmlReporter.baseDir', isObject(html) && html['baseDir'] !== undefined],
    ] as const) {
        if (set) {
            throw new Error(`${file} sets the deprecated \`${key}\`, which the scope does not read.`);
        }
    }

    if (!isStrings(ignorePatterns)) {
        throw new Error(`${file} sets \`ignorePatterns\` to something other than a list of strings.`);
    }

    return {
        file,
        mutate,
        ignorePatterns,
        tempDirName: text(option(options, 'tempDirName', '.stryker-tmp'), file, 'tempDirName'),
        incrementalFile: text(
            option(options, 'incrementalFile', 'reports/stryker-incremental.json'),
            file,
            'incrementalFile',
        ),
        htmlReportFile: text(
            option(reporter(options, file, 'htmlReporter'), 'fileName', 'reports/mutation/mutation.html'),
            file,
            'htmlReporter.fileName',
        ),
        jsonReportFile: text(
            option(reporter(options, file, 'jsonReporter'), 'fileName', 'reports/mutation/mutation.json'),
            file,
            'jsonReporter.fileName',
        ),
    };
}
