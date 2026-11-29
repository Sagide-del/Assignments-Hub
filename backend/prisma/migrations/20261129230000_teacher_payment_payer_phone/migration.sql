-- Historical payer numbers remain unknown; never substitute account contacts.
ALTER TABLE "Teacher_Payment" ADD COLUMN "payer_phone" TEXT;
