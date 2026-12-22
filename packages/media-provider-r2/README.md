# Cloudflare R2 media provider

`@miadi/media-provider-r2` implements the `MediaProvider` storage port for a private Cloudflare R2 bucket. Register the factory as `r2` when building `MediaService`.

```ts
import { MediaService } from "@miadi/media-provider"
import { r2ProviderFromConfig } from "@miadi/media-provider-r2"

const service = await MediaService.fromConfig(config, {
  r2: r2ProviderFromConfig,
}, process.env)
```

A provider entry supplies the bucket name and a credential reference.

```json
{
  "id": "factory-r2",
  "kind": "r2",
  "scope": "factory",
  "credential_ref": "MIADI_MEDIA_R2_FACTORY",
  "settings": { "bucket": "miadi-media" }
}
```

For this entry, provide `MIADI_MEDIA_R2_FACTORY_ACCOUNT_ID`, `MIADI_MEDIA_R2_FACTORY_ACCESS_KEY_ID`, and `MIADI_MEDIA_R2_FACTORY_SECRET_ACCESS_KEY` in the server environment. Use credentials scoped to that bucket with object read and write access. Keep public access disabled in Cloudflare. The adapter uses the account's S3 endpoint and signs GET URLs for the lifetime and disposition requested by the service. The platform authorizes the reader before calling the service. [Cloudflare presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

By default, writes use `sha256/<first two hex>/<digest>`. An explicit named placement from the service may supply a relative path. Only digest keys are eligible for deletion through the provider. The adapter verifies SHA-256 and byte count before committing. It uses a single request through 8 MiB and multipart above 8 MiB, with one retryable part buffered at a time. A refused multipart upload aborts its own session. Conditional commits protect existing objects. If a key is occupied, the adapter streams the existing object to verify that it holds the same bytes before reusing it. R2's ETag is returned separately from the SHA-256. [Cloudflare S3 compatibility](https://developers.cloudflare.com/r2/api/s3/api/)

## Tests

```sh
pnpm install --filter "@miadi/media-provider-r2..."
pnpm --filter @miadi/media-provider-r2 test
```

The offline tests run without credentials. To also run live conformance, configure a private test bucket with the following environment variables and rerun the same test command.

- `MIADI_MEDIA_R2_TEST_BUCKET`
- `MIADI_MEDIA_R2_TEST_ACCOUNT_ID`
- `MIADI_MEDIA_R2_TEST_ACCESS_KEY_ID`
- `MIADI_MEDIA_R2_TEST_SECRET_ACCESS_KEY`

Live cases use temporary objects, exercise multipart and ranges, and fetch a presigned GET. They delete their test objects, including the separately named fixture.
