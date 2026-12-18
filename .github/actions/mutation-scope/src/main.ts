import * as core from '@actions/core';

import { mutationScope } from './scope.ts';

export async function run(): Promise<void> {
    try {
        const scope = await mutationScope(process.cwd(), core.getInput('base', { required: true }));

        core.info(`Mutable files from ${scope.config}.`);

        for (const { file, reason } of scope.whole) {
            core.warning(`Mutating ${file} whole: ${reason}.`);
        }

        for (const { file, sources } of scope.tests) {
            core.info(
                sources.length === 0
                    ? `Changed test ${file} is named for no mutable file.`
                    : `Changed test ${file} mutates ${sources.join(', ')} whole.`,
            );
        }

        core.info(scope.entries.length === 0 ? 'No mutable source files changed.' : scope.entries.join('\n'));
        core.setOutput('scope', scope.entries.join('\n'));
    } catch (error) {
        core.setFailed(error instanceof Error ? error.message : String(error));
    }
}
