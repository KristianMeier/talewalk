# T2/T3 – API, login, database

- Errors carry a code only; the app owns every text (i18n).
- Guests are made by our own route (a real Better Auth user with an .invalid address and a random
  password), not the anonymous plugin: that plugin deletes or links users by itself on sign-in.
- Only seven auth routes are open; everything else Better Auth and the OTP plugin expose is 404.
- Moving a guest is one SQL function, so it is atomic (neon-http has no transactions).
- Sessions store no IP or user agent; provider tokens are not stored, except Apple's refresh token
  (encrypted, only to revoke it on deletion). Rate-limit keys are HMACs.
- Apple login is on only when the .p8 exists: otherwise deletion could not revoke the token.
- Deleting an account never fails because Apple does not answer.
