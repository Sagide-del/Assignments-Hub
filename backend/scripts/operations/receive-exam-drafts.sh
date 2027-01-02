#!/usr/bin/env bash
# One-time job in a private node:22-bookworm container: receives one prepared file through the private bucket, checks it, and adds its
# contents as drafts with load-exam-drafts.cjs, or with LOADER=load-topic-drafts.cjs. Needs DATABASE_URL, FILE_SHA256, RELEASE_SHA and S3_*. Prints counts only.
set -euo pipefail
mkdir -p /job && cd /job && git clone -q https://github.com/Sagide-del/Assignments-Hub src && git -C src checkout -q "${RELEASE_SHA:?}"
export LOADER="${LOADER:-load-exam-drafts.cjs}"; cp src/backend/scripts/operations/"$LOADER" . && cp src/backend/prisma/schema.prisma .
npm init -y >/dev/null && npm i --silent --no-audit --no-fund prisma@5.22.0 @prisma/client@5.22.0 @aws-sdk/client-s3@3 @aws-sdk/s3-request-presigner@3 && npx prisma generate --schema schema.prisma >/dev/null 2>&1
cat > receive.cjs <<'N'
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3"), { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { createHash, randomUUID } = require("crypto"), fs = require("fs"), { execFileSync } = require("child_process");
const s3 = new S3Client({ region: process.env.S3_REGION, endpoint: process.env.S3_ENDPOINT, credentials: { accessKeyId: process.env.S3_KEY, secretAccessKey: process.env.S3_SECRET }, requestChecksumCalculation: "WHEN_REQUIRED" });
const at = { Bucket: process.env.S3_BUCKET, Key: `transfer/${randomUUID()}.json` };
(async () => {
  // Good for this one new file, for ten minutes, and only to write it.
  console.log(`[exam-drafts] upload ${await getSignedUrl(s3, new PutObjectCommand(at), { expiresIn: 600 })}`);
  let body;
  for (let i = 0; i < 120 && !body; i++) { await new Promise((r) => setTimeout(r, 5000)); body = await s3.send(new GetObjectCommand(at)).then((r) => r.Body.transformToByteArray(), () => null); }
  if (!body) throw Error("no file arrived");
  await s3.send(new DeleteObjectCommand(at));
  if (createHash("sha256").update(body).digest("hex") !== process.env.FILE_SHA256) throw Error("the file is not the expected one");
  fs.writeFileSync("/job/drafts.json", body, { mode: 0o600 });
  for (const more of [[], ["--apply"], []]) execFileSync("node", [process.env.LOADER, "/job/drafts.json", ...more], { stdio: "inherit" });
  console.log("[exam-drafts] RESULT: DONE");
})().catch((e) => { console.log(`[exam-drafts] RESULT: FAILED ${e.message.slice(0, 120)}`); process.exit(1); });
N
node receive.cjs
