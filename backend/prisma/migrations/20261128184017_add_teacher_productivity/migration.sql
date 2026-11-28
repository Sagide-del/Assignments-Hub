-- CreateTable
CREATE TABLE "Teacher_Subscription" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "amount_paid" DOUBLE PRECISION NOT NULL DEFAULT 199,
    "mpesa_receipt" TEXT,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Teacher_Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher_Payment" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 199,
    "checkout_request_id" TEXT,
    "mpesa_receipt" TEXT,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Teacher_Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Scheme_of_Work" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "grade_level" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "weeks_json" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Scheme_of_Work_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TPAD_Portfolio" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "evidence_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TPAD_Portfolio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_Subscription_teacher_id_key" ON "Teacher_Subscription"("teacher_id");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_Payment_checkout_request_id_key" ON "Teacher_Payment"("checkout_request_id");

-- AddForeignKey
ALTER TABLE "Teacher_Subscription" ADD CONSTRAINT "Teacher_Subscription_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Teacher_Payment" ADD CONSTRAINT "Teacher_Payment_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Scheme_of_Work" ADD CONSTRAINT "Scheme_of_Work_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TPAD_Portfolio" ADD CONSTRAINT "TPAD_Portfolio_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

