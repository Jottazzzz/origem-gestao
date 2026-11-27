import {eq} from 'drizzle-orm';
import {getDb} from '@/db';
import {systemSettings} from '@/db/schema';
import {defaultSettings,settingsSchema} from './system-settings';
export async function readSettings(){
 const [row]=await getDb().select().from(systemSettings).where(eq(systemSettings.id,'main'));
 if(!row)return structuredClone(defaultSettings);
 return settingsSchema.parse(JSON.parse(row.payload));
}
