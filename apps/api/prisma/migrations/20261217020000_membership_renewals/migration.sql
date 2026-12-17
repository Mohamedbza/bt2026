-- Renewal orders: a membership fee on its own (no course / product, price 0, fee > 0).
ALTER TABLE "Order" DROP CONSTRAINT "Order_item_matches_track";
ALTER TABLE "Order" ADD CONSTRAINT "Order_item_matches_track"
  CHECK (("track" = 'COURSE' AND "courseId" IS NOT NULL AND "productId" IS NULL)
      OR ("track" = 'PRODUCT' AND "productId" IS NOT NULL AND "courseId" IS NULL)
      OR ("courseId" IS NULL AND "productId" IS NULL AND "unitPrice" = 0 AND "activationFee" > 0));
