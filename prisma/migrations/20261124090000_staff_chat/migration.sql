-- CreateEnum
CREATE TYPE "StaffRoomKind" AS ENUM ('MASTERS', 'DIRECT');

-- CreateTable
CREATE TABLE "StaffRoom" (
    "id" TEXT NOT NULL,
    "kind" "StaffRoomKind" NOT NULL,
    "directKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StaffRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffRoomMember" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lastReadAt" TIMESTAMP(3),

    CONSTRAINT "StaffRoomMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffMessage" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StaffRoom_directKey_key" ON "StaffRoom"("directKey");

-- CreateIndex
CREATE INDEX "StaffRoomMember_userId_idx" ON "StaffRoomMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffRoomMember_roomId_userId_key" ON "StaffRoomMember"("roomId", "userId");

-- CreateIndex
CREATE INDEX "StaffMessage_roomId_createdAt_idx" ON "StaffMessage"("roomId", "createdAt");

-- AddForeignKey
ALTER TABLE "StaffRoomMember" ADD CONSTRAINT "StaffRoomMember_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "StaffRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffRoomMember" ADD CONSTRAINT "StaffRoomMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "StaffRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
