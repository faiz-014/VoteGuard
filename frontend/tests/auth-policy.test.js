import test from 'node:test'
import assert from 'node:assert/strict'
import { homeFor, hasRole, nextFor, registrationErrors, secondsRemaining, validOtp, validRecovery } from '../src/auth/policy.js'

test('role routing never grants pending or rejected accounts business routes', () => {
  assert.equal(homeFor(null), '/login')
  assert.equal(homeFor({role:'ADMIN', approvalStatus:'APPROVED'}), '/admin')
  assert.equal(homeFor({role:'VOTER', approvalStatus:'APPROVED'}), '/voter')
  for (const status of ['PENDING', 'REJECTED']) {
    const user = {role:'VOTER', approvalStatus:status}
    assert.equal(homeFor(user), '/approval')
    assert.equal(hasRole(user, 'VOTER'), false)
  }
  assert.equal(hasRole({role:'VOTER',approvalStatus:'APPROVED'}, 'ADMIN'), false)
  assert.equal(homeFor({role:'UNKNOWN',approvalStatus:'APPROVED'}), '/unauthorized')
})
test('password-only challenge routes exclusively to real second-factor pages', () => {
  assert.equal(nextFor('TOTP_ENROLLMENT'), '/auth/setup')
  assert.equal(nextFor('TOTP_VERIFICATION'), '/auth/verify')
  assert.throws(() => nextFor('ADMIN'))
})
test('OTP retains leading zero, recovery code is full single-use key format', () => {
  assert.equal(validOtp('012345'), true)
  assert.equal(validOtp('12345'), false)
  assert.equal(validOtp('1234567'), false)
  assert.equal(validRecovery('0123-4567-89AB-CDEF-0123-4567'), true)
  assert.equal(validRecovery('123456'), false)
})
test('challenge timer and password form validation', () => {
  assert.equal(secondsRemaining('2026-12-19T00:05:00Z', Date.parse('2026-12-19T00:00:00Z')), 300)
  assert.equal(secondsRemaining('invalid'), 0)
  assert.equal(secondsRemaining('2026-12-19T00:00:00Z', Date.parse('2026-12-19T00:05:00Z')), 0)
  assert.deepEqual(registrationErrors({fullName:'Test',studentId:'ST01',password:'a secure test password',confirmPassword:'a secure test password'}), {})
  assert.ok(registrationErrors({fullName:'Test',studentId:'ST01',password:'a'.repeat(11),confirmPassword:'different'}).confirmPassword)
  assert.ok(registrationErrors({fullName:'Test',studentId:'ST01',password:'é'.repeat(40),confirmPassword:'é'.repeat(40)}).password)
})
