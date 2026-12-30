import fsPromises from 'node:fs/promises';
import process from 'node:process';

const base = process.env.OKAZU_DIARY_WEB_BASE_URL;
if (!base) {
  throw new Error('OKAZU_DIARY_WEB_BASE_URL environment variable must be set');
}

const base_parsed = new URL(base);

const baseMetadata = {
  client_name: 'Okazu-Diary.org',
  client_uri: base_parsed,
  logo_uri: new URL('icon.svg', base),
  application_type: 'web',
  grant_types: ['authorization_code', 'refresh_token'],
  scope: [
    'atproto',
    `repo?${[
      'org.okazu-diary.actor.profile',
      'org.okazu-diary.feed.entry',
      'org.okazu-diary.feed.like',
      'org.okazu-diary.material.collection',
      'org.okazu-diary.material.collectionItem',
      'org.okazu-diary.material.external',
    ]
      .map((collection) => `collection=${collection}`)
      .join('&')}`,
    // 'include:org.okazu-diary.authFull',
  ].join(' '),
  response_types: ['code'],
  redirect_uris: [base_parsed],
  token_endpoint_auth_method: 'none',
  dpop_bound_access_tokens: true,
};

const metadata = {
  client_id:
    base_parsed.protocol === 'http:'
      ? // https://atproto.com/specs/oauth#localhost-client-development
        `http://localhost?${new URLSearchParams([
          ...baseMetadata.redirect_uris.map(
            /** @returns {[string, string]} */
            (uri) => ['redirect_uri', uri.href],
          ),
          ['scope', baseMetadata.scope],
        ]).toString()}`
      : new URL('oauth-client-metadata.json', base).href,
  ...baseMetadata,
};

await fsPromises.mkdir('public', { recursive: true });

await fsPromises.writeFile(
  'app/config/oauth-client-metadata.json',
  JSON.stringify(
    metadata,
    null,
    process.env.NODE_ENV === 'development' ? 2 : 0,
  ),
);
