# NettleGroup Minecraft Pass API

The Minecraft server uses the same NettleGroup database and the existing `palitra-pass` service grant. The API does not create access by itself; a currently active Palitra pass is required.

## Server check

`GET` or `POST https://api.nettlegroup.space/api/minecraft/pass/check`

For `GET`, pass the values as query parameters. For `POST`, send JSON in the request body. In both cases:

- `username`: player's current Minecraft Java username.
- `uuid`: UUID obtained by the server from the authenticated Minecraft profile. It may be sent with or without hyphens.

Required header:

```http
Authorization: Bearer <MINECRAFT_API_KEY>\n\n# Alternative: X-Nettle-API-Key: <MINECRAFT_API_KEY>
```

Successful response:

```json
{
  "allowed": true,
  "reason": "active",
  "username": "ExamplePlayer",
  "expiresAt": "2027-01-26T12:00:00.000Z"
}
```

A denied response has `allowed: false` and one of these reasons: `nickname_not_registered`, `minecraft_identity_mismatch`, or `no_active_pass`. API authentication failures are HTTP 401; missing server configuration is HTTP 503. The server mod must fail closed when it cannot verify access.

For `POST`, the JSON body is `{\"username\":\"ExamplePlayer\",\"uuid\":\"<32-hex-uuid>\"}`. Compatibility aliases are also available at `/api/pass/check`, `/api/minecraft/check`, and `/api/check-pass`.

## Player profile

An authenticated user with an active Palitra pass can link a Minecraft username in the NettleGroup account page. The API resolves the username to its current Mojang/Minecraft Services UUID before saving it.

- `GET /api/minecraft/profile`: current profile, pass state and next allowed change date.
- `POST /api/minecraft/profile`: body `{"minecraftUsername":"ExamplePlayer"}`.

The first nickname link is immediate. Later self-service nickname changes are limited to one every 72 hours. Repeating the current nickname does not consume the quota.

## Administrator profile edit

Administrators use the Minecraft profile editor in the NettleGroup account page. Search an account, select it, and save the new nickname with a reason. This changes the profile immediately and bypasses the 72-hour self-service cooldown. The change is written to `audit_logs`; there is no user-facing override/approval toggle.

## Configuration

Set `MINECRAFT_API_KEY` as a secret in the active Neon Function `nettleapi` environment. Do not commit the real key to GitHub or include it in a client-side file. Put the same key in the server-only mod configuration and use the Authorization header above.

The server should run in online-mode so the server-supplied UUID represents the authenticated Minecraft account. Never trust a UUID supplied by the player's client directly.
