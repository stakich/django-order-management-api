# Password reset, explained

## The flow

```
1. /forgot-password        user types their email
2. POST /api/v1/auth/password-reset/          {email}
       → always 204; if the account exists, queue send_password_reset_email(user_id)
3. worker emails  https://<site>/reset-password?uid=Mw&token=cd6x1k-4f2a...
4. /reset-password?uid=..&token=..   user types the new password twice
5. POST /api/v1/auth/password-reset/confirm/  {uid, token, new_password, new_password_confirm}
       → 204 and the password is changed, or 400 "This reset link is invalid or has expired."
6. redirect to /login
```

## The two pieces of the link

**`uid`** is the user's ID in URL-safe base64: user 3 → `b"3"` → `Mw`.
```python
uid = urlsafe_base64_encode(force_bytes(user.pk))      # in the task
user_id = urlsafe_base64_decode(attrs["uid"]).decode() # in the serializer
```
It isn't secret; base64 is encoding, not encryption. It only tells the server *which* user
the token is for.

**`token`** is the secret part, from Django's `default_token_generator`. It looks like
`cd6x1k-4f2a9b...`:

- the part before the `-` is the creation time (seconds since 2001, in base 36)
- the part after it is an **HMAC**: a signature computed with `SECRET_KEY` over
  `user.pk + user.password (the hash) + user.last_login + timestamp + user.email`

Nothing is saved in the database. To check a token, Django computes the HMAC again from the
user's *current* data and compares. Some consequences:

| Event | Effect on the token |
|---|---|
| Nobody knows `SECRET_KEY` | Nobody can forge a token |
| More than `PASSWORD_RESET_TIMEOUT` (1 h) has passed | The timestamp check fails |
| The password changed (including by this reset) | The hash input changed, so the link is dead. That is what makes it **single-use** |
| The user logged in since | `last_login` changed, so the link is dead |

## The code

### Request: `PasswordResetRequestView` (`accounts/views.py`)

```python
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"            # 5/hour per IP (settings.py)
```
Without a limit, someone could use your server to flood a victim's inbox.

```python
        users = get_user_model().objects.filter(
            email__iexact=serializer.validated_data["email"], is_active=True
        )
```
`iexact`: `Me@Mail.com` and `me@mail.com` are the same address. Inactive (banned) users get no
link.

```python
            if user.has_usable_password():
```
Accounts created with `set_unusable_password()` (for example a "sign in with Google" account)
shouldn't suddenly get a password.

```python
                transaction.on_commit(
                    lambda user_id=user.pk: send_password_reset_email.delay(user_id), robust=True
                )
```
The email goes through the Celery queue (see `celery-and-redis.md`, section 4.6).

```python
        return Response(status=status.HTTP_204_NO_CONTENT)
```
**Same answer for every email.** If it said "no account with that email", anyone could check
whether `ceo@company.com` shops here. That is called *user enumeration*. Because the email is
sent by the worker, the response is equally fast either way, so timing gives nothing away
either.

### Confirm: `PasswordResetConfirmSerializer` (`accounts/serializers.py`)

```python
        try:
            user_id = urlsafe_base64_decode(attrs["uid"]).decode()
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist, DjangoValidationError):
            user = None
```
The uid comes from the URL, so it can be anything. Each exception is a kind of garbage:
invalid base64 (`ValueError`), a non-number like `"abc"` (`ValidationError` from the integer
field), a number too big for the database (`OverflowError`), no such user (`DoesNotExist`).
This is the same list Django's own `PasswordResetConfirmView` catches.

```python
        if user is None or not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError(
                {"token": "This reset link is invalid or has expired."}
            )
```
One message for "bad user" and "bad token", so the endpoint can't be used to probe for
accounts either. `check_token` compares signatures in constant time, so an attacker can't
learn the right token character by character from response times.

Then the same checks as change-password: the two passwords match, and
`validate_password(..., user=user)` runs the `AUTH_PASSWORD_VALIDATORS` (minimum length, not
too common, not all digits, not similar to the username).

### Confirm: `PasswordResetConfirmView`

```python
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
```
`set_password` hashes it (PBKDF2 by default); the raw password is never stored. Because the
hash changed:
1. the reset token is now invalid (single-use), and
2. every JWT issued before is rejected, because `SIMPLE_JWT["CHECK_REVOKE_TOKEN"] = True`
   puts a fingerprint of the password hash in each token. A thief who had your session is
   logged out.

## The frontend

- `src/pages/ForgotPasswordPage.tsx`: posts the email, then always shows "If an account uses
  that email, a reset link is on its way", matching the backend's same-answer rule.
- `src/pages/ResetPasswordPage.tsx`: reads `uid` and `token` from the URL with
  `useSearchParams`, posts them with the new password, and goes to `/login` on success.
- `src/api/auth.ts`: `requestPasswordReset` and `confirmPasswordReset`.
- The login page links to `/forgot-password`.

## Production settings

On the server's `.env`:
```
FRONTEND_URL=https://13.53.138.122           # where the link in the email points
DJANGO_DEFAULT_FROM_EMAIL=shop@yourdomain
DJANGO_SMTP_HOST=...                          # without these, emails only go to the worker log
DJANGO_SMTP_USERNAME=...
DJANGO_SMTP_PASSWORD=...
```
Free SMTP options for a portfolio project: Brevo, Mailjet, or a Gmail account with an app
password.
