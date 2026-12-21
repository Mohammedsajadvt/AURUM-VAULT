import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { BackupService } from '../finance/backup.service.js';

function readArg(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const eqMatch = process.argv.find((arg) => arg.startsWith(prefix));
  if (eqMatch) {
    return eqMatch.slice(prefix.length).trim();
  }
  const idx = process.argv.indexOf(`--${flag}`);
  if (idx >= 0 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('--')) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

async function main() {
  const month = readArg('month');
  const userId = readArg('userId');
  const email = readArg('email');
  const outDir = readArg('out');

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const backupService = app.get(BackupService);
    const summary = await backupService.runScheduledBackups({
      month,
      userId,
      email,
      outDir,
      source: 'CLI',
    });

    console.log(JSON.stringify(summary, null, 2));
    if (summary.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await app.close();
  }
}

main().catch((err: unknown) => {
  console.error(
    'Monthly PDF backup CLI failed:',
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
