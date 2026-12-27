# NettleGroup Minecraft Pass API

The Minecraft server uses the existing NettleGroup database and the `palitra-pass` service grant. The API does not create access by itself; a currently active Palitra pass is required.

## Server check

`GET` or `POST https://api.nettlegroup.space/api/minecraft/pass/check`

The check is based on the player's Minecraft Java nickname only. This supports both licensed accounts and offline/cracked launchers. No request is made to Mojang or Microsoft, and no Minecraft UUID is required.

For `GET`, pass `username` as a query parameter. For `POST`, send JSON:

```json
{"username":"ExamplePlayer"}
```

Required header:

```http
Authorization: Bearer <MINECRAFT_API_KEY>
```

Alternative header: `X-Nettle-API-Key: <MINECRAFT_API_KEY>`.

Successful response:

```json
{
  "allowed": true,
  "reason": "active",
  "username": "ExamplePlayer",
  "expiresAt": "2027-01-26T12:00:00.000Z"
}
```

A denied response has `allowed: false` and one of these reasons: `nickname_not_registered` or `no_active_pass`. API authentication failures are HTTP 401; missing server configuration is HTTP 503. The mod must fail closed when it cannot verify access.

Compatibility aliases are also available at `/api/pass/check`, `/api/minecraft/check`, and `/api/check-pass`. Any UUID included by an older mod is ignored.

## Player profile

An authenticated user with an active Palitra pass can link the nickname they use on the server in the NettleGroup account page. The nickname is syntax-checked only; it is not looked up in Mojang/Microsoft services.

- `GET /api/minecraft/profile`: current profile, pass state and next allowed change date.
- `POST /api/minecraft/profile`: body `{"minecraftUsername":"ExamplePlayer"}`.

The first nickname link is immediate. Later self-service nickname changes are limited to one every 72 hours. Repeating the current nickname does not consume the quota.

## Administrator profile edit

Administrators use the Minecraft profile editor in the NettleGroup account page. Search an account, select it, and save the new nickname with a reason. This changes the profile immediately and bypasses the 72-hour self-service cooldown. The change is written to `audit_logs`; there is no user-facing override/approval toggle.

Nickname-change requests use the same NettleGroup support channel as NettleVPN; there is no separate Minecraft support contact.

## Important note for offline/cracked servers

When `online-mode=false`, Minecraft does not authenticate the player's identity with Mojang. A person may be able to join using another player's nickname unless the server also uses a reliable login/authentication plugin. The pass endpoint checks the nickname submitted by the server; it cannot prove who is physically using that nickname.

## Configuration

Set `MINECRAFT_API_KEY` as a secret in the active Neon Function `nettleapi` environment. Do not commit the real key to GitHub or include it in a client-side file. Keep the key in the server-only mod configuration and use the Authorization header above.
