// UI routing is not a security boundary. Spring Security enforces all actual permissions.
export function homeFor(user) {
  if (!user) return '/login'
  if (user.approvalStatus !== 'APPROVED') return '/approval'
  if (user.role === 'ADMIN') return '/admin'
  if (user.role === 'VOTER') return '/voter'
  return '/unauthorized'
}
export function nextFor(nextStep) {
  if (nextStep === 'TOTP_ENROLLMENT') return '/auth/setup'
  if (nextStep === 'TOTP_VERIFICATION') return '/auth/verify'
  throw new Error('Unexpected authentication step.')
}
export function hasRole(user, role) {
  return user?.approvalStatus === 'APPROVED' && user.role === role
}
export function secondsRemaining(expiresAt, now = Date.now()) {
  const expiry = Date.parse(expiresAt)
  return Number.isFinite(expiry) ? Math.max(0, Math.ceil((expiry - now) / 1000)) : 0
}
export function passwordBytes(password) { return new TextEncoder().encode(password).length }
export function registrationErrors(form) {
  const errors = {}
  if (!form.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (!form.studentId.trim()) errors.studentId = 'Enter your student ID.'
  if (form.password.length < 12) errors.password = 'Use at least 12 characters.'
  else if (passwordBytes(form.password) > 72 || form.password.includes('\0')) errors.password = 'Use a password up to 72 UTF-8 bytes, without null characters.'
  if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match.'
  return errors
}
export function validOtp(value) { return /^[0-9]{6}$/.test(value) }
export function validRecovery(value) { return /^(?:[0-9a-f]{24}|[0-9a-f]{4}(?:-[0-9a-f]{4}){5})$/i.test(value) }
