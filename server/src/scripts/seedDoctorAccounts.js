import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { provisionExistingDoctorAccounts } from '../services/accountProvisioningService.js';

const dryRun = process.argv.includes('--dry-run');

async function run() {
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--confirm-production')) {
    console.error('Refusing to run doctor provisioning in production without --confirm-production.');
    process.exit(1);
  }

  await connectDB();
  const report = await provisionExistingDoctorAccounts({ dryRun });
  console.log(
    JSON.stringify(
      {
        dryRun,
        totalDoctors: report.totalDoctors,
        created: report.created,
        skipped: report.skipped,
        conflicts: report.conflicts,
        failed: report.failed,
        details: report.details
      },
      null,
      2
    )
  );
  await mongoose.disconnect().catch(() => null);
}

run().catch((err) => {
  console.error('Doctor account provisioning failed:', err.message);
  process.exit(1);
});
