import cron from 'node-cron';
import { processExpiredOffers } from '../services/exchangeService.js';

let cronTask = null;

export const startOfferExpiryJob = () => {
  const schedule = process.env.OFFER_EXPIRY_CRON || '* * * * *';

  if (!cron.validate(schedule)) {
    console.warn(`Invalid OFFER_EXPIRY_CRON "${schedule}", falling back to "* * * * *"`);
  }

  const effectiveSchedule = cron.validate(schedule) ? schedule : '* * * * *';

  // Run an initial sweep shortly after startup so any missed deadlines during downtime are processed
  setTimeout(async () => {
    try {
      const count = await processExpiredOffers();
      if (count > 0) {
        console.log(`[OfferExpiryJob] Startup sweep timed out ${count} expired offer(s).`);
      }
    } catch (err) {
      console.error('[OfferExpiryJob] Startup sweep error:', err.message);
    }
  }, 3000);

  cronTask = cron.schedule(effectiveSchedule, async () => {
    try {
      const count = await processExpiredOffers();
      if (count > 0) {
        console.log(`[OfferExpiryJob] Timed out ${count} expired offer(s).`);
      }
    } catch (err) {
      console.error('[OfferExpiryJob] Sweep error:', err.message);
    }
  });

  console.log(`Offer expiry cron job started (${effectiveSchedule})`);
  return cronTask;
};

export const stopOfferExpiryJob = () => {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
};
