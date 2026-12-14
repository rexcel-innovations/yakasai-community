-- CreateTable
CREATE TABLE "PageView" (
    "day" DATE NOT NULL,
    "path" VARCHAR(80) NOT NULL,
    "lang" VARCHAR(2) NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PageView_pkey" PRIMARY KEY ("day","path","lang")
);
