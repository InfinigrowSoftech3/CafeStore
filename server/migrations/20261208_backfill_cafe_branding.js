import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Tenant from '../models/Tenant.js';
import Branch from '../models/Branch.js';
import { ensureMainBranch } from '../routes/branches.js';
import { BACKEND_THEME_PALETTES } from '../config/themes.js';
import { runWithTenant } from '../utils/tenantContext.js';

dotenv.config();

/**
 * Backward-compatible migration: backfills default `branding` config and Main Branch
 * for any existing cafes created before Multi-Cafe Dynamic Branding was added.
 */
export const backfillCafeBranding = async () => {
  const tenants = await Tenant.find({}).lean();
  let updatedCount = 0;

  for (const tenant of tenants) {
    const patch = {};
    const cafeDisplayName = tenant.branding?.cafeDisplayName || tenant.settings?.cafeName || tenant.name;
    const theme = BACKEND_THEME_PALETTES[tenant.branding?.theme] ? tenant.branding.theme : 'emerald';
    const palette = BACKEND_THEME_PALETTES[theme];
    const appearance = tenant.branding?.appearance === 'dark' ? 'dark' : 'light';
    const logo = tenant.branding?.logo || tenant.settings?.logoUrl || '';
    const tagline = tenant.branding?.tagline || tenant.settings?.tagline || '';

    if (!tenant.branding || !tenant.branding.theme || !tenant.branding.cafeDisplayName) {
      patch.branding = {
        logo,
        cafeDisplayName,
        tagline,
        primaryColor: tenant.branding?.primaryColor || palette.primaryColor,
        theme,
        appearance,
      };
    }

    if (!tenant.settings?.cafeName && cafeDisplayName) {
      patch['settings.cafeName'] = cafeDisplayName;
    }

    if (Object.keys(patch).length > 0) {
      await Tenant.updateOne({ _id: tenant._id }, { $set: patch });
      updatedCount += 1;
    }

    const branchExists = await runWithTenant(tenant._id, async () => await Branch.exists({}));
    if (!branchExists) {
      await ensureMainBranch(tenant._id, cafeDisplayName || 'Main');
    }
  }

  return { totalCafes: tenants.length, updatedCount };
};

if (process.argv[1]?.includes('20261208_backfill_cafe_branding')) {
  connectDB()
    .then(() => backfillCafeBranding())
    .then((result) => {
      console.log('[Migration] Café branding backfill complete:', result);
      return mongoose.connection.close();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration] Café branding backfill failed:', err);
      process.exit(1);
    });
}
