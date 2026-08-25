import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DIR = path.resolve(__dirname, '..');

export const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
export const DATABASE_PATH = process.env.DATABASE_PATH || path.join(BASE_DIR, 'bot_database.db');
export const PORT = parseInt(process.env.PORT || '3000', 10);

export const DEFAULT_WARN_THRESHOLD = parseInt(process.env.DEFAULT_WARN_THRESHOLD || '3', 10);
export const DEFAULT_WARN_ACTION = process.env.DEFAULT_WARN_ACTION || 'mute';
export const DEFAULT_REPEAT_MAX_COUNT = parseInt(process.env.DEFAULT_REPEAT_MAX_COUNT || '10', 10);
