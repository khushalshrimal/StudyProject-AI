import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

const localEnv = path.resolve(process.cwd(), '.env.local');
const defaultEnv = path.resolve(process.cwd(), '.env');

if (fs.existsSync(localEnv)) {
  dotenv.config({ path: localEnv });
}
if (fs.existsSync(defaultEnv)) {
  dotenv.config({ path: defaultEnv });
}
