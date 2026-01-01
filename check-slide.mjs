import { drizzle } from 'drizzle-orm/mysql2';
import { slides } from './drizzle/schema.js';
import { eq } from 'drizzle-orm';
import dotenv from 'dotenv';

dotenv.config();

const db = drizzle(process.env.DATABASE_URL);
const result = await db.select().from(slides).where(eq(slides.projectId, 3)).limit(1);
console.log(JSON.stringify(result[0]?.data, null, 2));
process.exit(0);
