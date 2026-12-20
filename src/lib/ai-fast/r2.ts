import crypto from "node:crypto";

function env(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function r2Configured(): boolean {
  return Boolean(
    env("R2_ACCOUNT_ID") && env("R2_ACCESS_KEY_ID") && env("R2_SECRET_ACCESS_KEY") && env("R2_BUCKET"),
  );
}

export function r2Prefix(): string {
  const raw = env("R2_PREFIX");
  return (raw || "agent-data/v1").replace(/^\/|\/$/g, "");
}

export function r2ObjectKey(relativePath: string): string {
  return `${r2Prefix()}/${relativePath}`;
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

function amzDates(now: Date): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

/** RFC 3986 encoding (AWS SigV4 query-string variant). */
export function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeUriPathSegment(segment: string): string {
  return encodeRfc3986(segment);
}

function s3CanonicalUri(bucket: string, objectKey: string): string {
  const segments = [bucket, ...objectKey.split("/")];
  return `/${segments.map(encodeUriPathSegment).join("/")}`;
}

export type SigV4PresignInputs = {
  method: "GET";
  host: string;
  canonicalUri: string;
  expiresSeconds: number;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service: string;
  amzDate: string;
  dateStamp: string;
};

/** Build query (without signature) and SigV4 signature for an S3 presigned URL. */
export function sigV4PresignQuery(inputs: SigV4PresignInputs): {
  canonicalQueryString: string;
  signature: string;
} {
  const credentialScope = `${inputs.dateStamp}/${inputs.region}/${inputs.service}/aws4_request`;
  const credential = `${inputs.accessKeyId}/${credentialScope}`;

  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": inputs.amzDate,
    "X-Amz-Expires": String(inputs.expiresSeconds),
    "X-Amz-SignedHeaders": "host",
  };

  const canonicalQueryString = Object.keys(query)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k]!)}`)
    .join("&");

  const canonicalHeaders = `host:${inputs.host}\n`;
  const signedHeaders = "host";
  const payloadHash = "UNSIGNED-PAYLOAD";

  const canonicalRequest = [
    inputs.method,
    inputs.canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    inputs.amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${inputs.secretAccessKey}`, inputs.dateStamp);
  const kRegion = hmac(kDate, inputs.region);
  const kService = hmac(kRegion, inputs.service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = hmac(kSigning, stringToSign).toString("hex");

  return { canonicalQueryString, signature };
}

/** AWS SigV4 query-string presigned GET for Cloudflare R2 (S3-compatible). */
export function presignR2Get(key: string, expiresSeconds: number, now = new Date()): string {
  const accountId = env("R2_ACCOUNT_ID");
  const accessKeyId = env("R2_ACCESS_KEY_ID");
  const secretAccessKey = env("R2_SECRET_ACCESS_KEY");
  const bucket = env("R2_BUCKET");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const objectKey = r2ObjectKey(key);
  const canonicalUri = s3CanonicalUri(bucket, objectKey);
  const { amzDate, dateStamp } = amzDates(now);

  const { canonicalQueryString, signature } = sigV4PresignQuery({
    method: "GET",
    host,
    canonicalUri,
    expiresSeconds,
    accessKeyId,
    secretAccessKey,
    region: "auto",
    service: "s3",
    amzDate,
    dateStamp,
  });

  return `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
}