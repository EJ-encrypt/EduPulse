-- CreateTable
CREATE TABLE "Mock" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "mockNumber" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "date" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MockClass" (
    "id" TEXT NOT NULL,
    "mockId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MockClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MockClassRequiredSubject" (
    "id" TEXT NOT NULL,
    "mockClassId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "category" "BeceSubjectCategory" NOT NULL,

    CONSTRAINT "MockClassRequiredSubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MockClassCompletion" (
    "id" TEXT NOT NULL,
    "mockClassId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MockClassCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MockResult" (
    "id" TEXT NOT NULL,
    "mockId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "rawScore" DECIMAL(65,30) NOT NULL,
    "maxScore" DECIMAL(65,30) NOT NULL,
    "grade" INTEGER,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MockResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Mock_schoolId_idx" ON "Mock"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Mock_schoolId_mockNumber_key" ON "Mock"("schoolId", "mockNumber");

-- CreateIndex
CREATE INDEX "MockClass_mockId_idx" ON "MockClass"("mockId");

-- CreateIndex
CREATE INDEX "MockClass_classId_idx" ON "MockClass"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "MockClass_mockId_classId_key" ON "MockClass"("mockId", "classId");

-- CreateIndex
CREATE INDEX "MockClassRequiredSubject_mockClassId_idx" ON "MockClassRequiredSubject"("mockClassId");

-- CreateIndex
CREATE UNIQUE INDEX "MockClassRequiredSubject_mockClassId_subjectId_key" ON "MockClassRequiredSubject"("mockClassId", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "MockClassCompletion_mockClassId_key" ON "MockClassCompletion"("mockClassId");

-- CreateIndex
CREATE INDEX "MockResult_mockId_classId_idx" ON "MockResult"("mockId", "classId");

-- CreateIndex
CREATE INDEX "MockResult_studentId_idx" ON "MockResult"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "MockResult_mockId_studentId_subjectId_key" ON "MockResult"("mockId", "studentId", "subjectId");

-- AddForeignKey
ALTER TABLE "Mock" ADD CONSTRAINT "Mock_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockClass" ADD CONSTRAINT "MockClass_mockId_fkey" FOREIGN KEY ("mockId") REFERENCES "Mock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockClass" ADD CONSTRAINT "MockClass_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockClassRequiredSubject" ADD CONSTRAINT "MockClassRequiredSubject_mockClassId_fkey" FOREIGN KEY ("mockClassId") REFERENCES "MockClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockClassRequiredSubject" ADD CONSTRAINT "MockClassRequiredSubject_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockClassCompletion" ADD CONSTRAINT "MockClassCompletion_mockClassId_fkey" FOREIGN KEY ("mockClassId") REFERENCES "MockClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockResult" ADD CONSTRAINT "MockResult_mockId_fkey" FOREIGN KEY ("mockId") REFERENCES "Mock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockResult" ADD CONSTRAINT "MockResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockResult" ADD CONSTRAINT "MockResult_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockResult" ADD CONSTRAINT "MockResult_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MockResult" ADD CONSTRAINT "MockResult_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
