-- Leave legacy quotes unknown until the next successful provider response.
ALTER TABLE "PriceCache"
  ADD COLUMN "quotedAt" TIMESTAMP(3),
  ADD COLUMN "delayMinutes" INTEGER;
