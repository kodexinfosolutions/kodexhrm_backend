import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

export function ensureUploadDirs() {
  const dirs = [
    './uploads/others',
    './uploads/signatures/principal',
    './uploads/signatures/staff',
    './uploads/documents/aadhar',
    './uploads/documents/tc',
    './uploads/documents/birth',
    './uploads/documents/staff',
    './uploads/fuel-logs',
    process.env.STAFF_DOCS_PATH || join(process.cwd(), 'uploads/staff_documents'),
    process.env.STUDENT_DOCS_PATH || join(process.cwd(), 'uploads/student_documents'),
  ];
  for (const dir of dirs) {
    try {
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
    } catch (err) {
      console.warn(`⚠️ Could not create upload directory "${dir}": ${(err as Error).message}`);
    }
  }
}
