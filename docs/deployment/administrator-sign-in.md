# Administrator sign-in

- Sign in: `/login?account=admin`. Settings: `/platform/account-security`.
- A Google account opens the administrator account only after it has been linked there. It is matched by Google's permanent account number, never by email.
- Linking, disconnecting, changing the password and two-step sign-in ask for a confirmation from the last 10 minutes. Linking and disconnecting need the password.
- `JWT_SECRET` also protects the two-step key. If it changes, recovery codes still work and two-step sign-in must be set up again.

## Email for password links and security notices

Off until these are set on the backend service. The AWS user also needs permission for `ses:SendEmail`, and the sender must be verified in Amazon SES.

| Variable | Value |
| --- | --- |
| `SECURITY_EMAIL_FROM` | The verified sender |
| `SECURITY_EMAIL_REGION` | The SES region, if it differs from `AWS_REGION` |

## Last resort

`node dist/src/scripts/operations/recover-platform-admin.js` sets the password from the `PLATFORM_ADMIN_RECOVERY_*` variables, and only
when `ALLOW_PLATFORM_ADMIN_RECOVERY=true`. Add `PLATFORM_ADMIN_RECOVERY_CLEAR_TWO_STEP=true` if the phone and the recovery codes are both lost. It does not run during deployments.

## A Google account that already opens a teacher or trainee account

Linking offers to close that account and move the Google account to Super Admin. The old account is deactivated and loses its Google link and matching email.
Its documents and payments stay. The audit log records it as `auth.google.account_closed`. Accounts managed by a school are never closed this way.
